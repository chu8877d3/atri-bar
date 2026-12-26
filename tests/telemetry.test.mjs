import assert from 'node:assert/strict';
import test from 'node:test';
import { parseNvidiaLine } from '../bar/gpu-monitor.js';
import { createTelemetryPanel, formatKeyboardLayout, extractPrimaryIpv4, nextNetworkView } from '../bar/telemetry-panel.js';
import { createStrings } from '../shared/i18n.js';
import { ICONS, batteryIcon, wifiIcon } from '../shared/ui-icons.js';
import { createAudioPanel } from '../popover/audio-panel.js';

function setup(t, modules) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const shellExec = t.mock.fn(async () => ({ stdout: '20,1500,4096,40,Mock' }));
  const node = { dataset: {}, classList: { add() {}, remove() {} }, querySelector: () => null };
  const audioEl = { ...node, dataset: {} };
  globalThis.document = { getElementById: id => id === 'mod-audio' ? audioEl : node };
  t.after(() => { delete globalThis.document; });
  const panel = createTelemetryPanel({
    barId: 'A',
    getUserConfig: () => ({ modules, gpuBatteryPollSec: 15 }),
    loadStorage: (_, fallback) => fallback,
    getStrings: () => createStrings('en'),
    getZebarRef: () => ({ shellExec }),
  });
  t.after(() => panel.cleanup());
  const power = isCharging => panel.render({
    battery: { chargePercent: 65, isCharging, state: isCharging ? 'charging' : 'discharging' },
  });
  power(false);
  panel.startGpuMonitor();
  return { panel, audioEl, power, calls: () => shellExec.mock.callCount() };
}

test('bar and mixer distinguish zero, quiet playback, louder playback and mute', t => {
  const { panel, audioEl } = setup(t, { gpu: false });
  const container = {};
  const mixer = createAudioPanel(container, {});
  const { volZero, volLow, volHigh, volMute, mic, micOff } = ICONS;
  assert.equal(new Set([volZero, volLow, volHigh, volMute, mic, micOff]).size, 6);
  for (const [volume, isMuted, expected] of [
    [0, false, volZero], [1, false, volLow], [26, false, volLow], [34, false, volLow],
    [35, false, volHigh], [100, false, volHigh], [0, true, volMute], [26, true, volMute],
  ]) {
    for (const micMuted of [false, true]) {
      const audio = {
        defaultPlaybackDevice: { name: 'Speakers', volume, isMuted },
        defaultRecordingDevice: { name: 'Mic', volume: 50, isMuted: micMuted },
      };
      panel.render({ audio });
      mixer.render(audio);
      assert.ok(audioEl.innerHTML.startsWith(expected));
      assert.equal(audioEl.innerHTML.includes(micOff), micMuted);
      assert.ok(container.innerHTML.includes(expected));
      assert.ok(container.innerHTML.includes(micMuted ? micOff : mic));
    }
  }
});

test('network and battery icons keep signal and charge states distinct', () => {
  const signals = [0, 25, 50, 78].map(wifiIcon);
  assert.equal(new Set([ICONS.wifiOff, ...signals]).size, 5);
  assert.equal(wifiIcon(100), signals[3]);
  assert.equal(batteryIcon(-1, false), batteryIcon(0, false));
  assert.equal(batteryIcon(101, false), batteryIcon(100, false));
  assert.notEqual(batteryIcon(20, false), batteryIcon(80, false));
  assert.notEqual(batteryIcon(20, true), batteryIcon(80, true));
  assert.notEqual(batteryIcon(100, false), batteryIcon(100, true));
});

for (const battery of [true, false]) {
  test(`GPU polling tracks power independently of battery visibility (${battery})`, async t => {
    const { power, calls } = setup(t, { gpu: true, battery });
    await Promise.resolve();
    assert.equal(calls(), 1);
    t.mock.timers.tick(14_999);
    assert.equal(calls(), 1);
    t.mock.timers.tick(1);
    assert.equal(calls(), 2);
    await Promise.resolve();
    power(true);
    t.mock.timers.tick(3000);
    assert.equal(calls(), 3);
  });
}

test('disabled GPU ignores power changes and resume broadcasts', t => {
  const { panel, power, calls } = setup(t, { gpu: false, battery: true });
  t.mock.timers.tick(15_000);
  power(true);
  panel.handleBroadcast({ type: 'GPU_PAUSED', paused: false, barId: 'B' });
  t.mock.timers.tick(3000);
  assert.equal(calls(), 0);
});

test('cleanup during a GPU query cannot restart polling', async t => {
  const { panel, calls } = setup(t, { gpu: true, battery: true });
  panel.cleanup();
  await Promise.resolve();
  t.mock.timers.tick(30_000);
  assert.equal(calls(), 1);
});

test('a GPU pause during a query survives a power change until resumed', async t => {
  const { panel, power, calls } = setup(t, { gpu: true, battery: false });
  const pause = paused => panel.handleBroadcast({ type: 'GPU_PAUSED', paused, barId: 'B' });
  pause(true);
  await Promise.resolve();
  power(true);
  t.mock.timers.tick(30_000);
  assert.equal(calls(), 1);
  pause(false);
  t.mock.timers.tick(3000);
  assert.equal(calls(), 2);
});

test('gpu-monitor parseNvidiaLine parses valid CSV and rejects junk', () => {
  const ok = parseNvidiaLine('24, 3580, 12227, 54, NVIDIA GeForce RTX 5070 Ti');
  assert.deepEqual(ok, {
    usage: 24,
    memUsed: 3580,
    memTotal: 12227,
    temp: 54,
    name: 'NVIDIA GeForce RTX 5070 Ti',
  });
  assert.equal(parseNvidiaLine(''), null);
  assert.equal(parseNvidiaLine('bad,data'), null);
  assert.equal(parseNvidiaLine('NaN, 1, 2, 3, GPU'), null);
});

test('keyboard layout badges', () => {
  assert.deepEqual(formatKeyboardLayout('en-US\u0000\u0000'), { full: 'en-US', badge: 'EN' });
  assert.deepEqual(formatKeyboardLayout('zh-CN'), { full: 'zh-CN', badge: 'ZH' });
  assert.deepEqual(formatKeyboardLayout(''), { full: '', badge: '' });
});

test('network views and IPv4 extraction', () => {
  assert.equal(
    extractPrimaryIpv4({
      defaultInterface: { ipv4Addresses: ['127.0.0.1', '169.254.10.2', '192.168.1.42/24'] },
    }),
    '192.168.1.42',
  );
  assert.equal(
    extractPrimaryIpv4({
      defaultInterface: { ipv4Addresses: [] },
      interfaces: [
        { type: 'loopback', ipv4Addresses: ['127.0.0.1'] },
        { type: 'wifi', ipv4Addresses: [{ address: '10.0.0.8' }] },
      ],
    }),
    '10.0.0.8',
  );
  assert.equal(extractPrimaryIpv4({ defaultInterface: { ipv4Addresses: ['999.1.1.1'] } }), '');

  assert.equal(nextNetworkView('down', true), 'both');
  assert.equal(nextNetworkView('both', true), 'ip');
  assert.equal(nextNetworkView('ip', true), 'down');
  assert.equal(nextNetworkView('both', false), 'down');
});
