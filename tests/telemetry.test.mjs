import assert from 'node:assert/strict';
import test from 'node:test';
import { parseNvidiaLine } from '../bar/gpu-monitor.js';
import { createTelemetryPanel, formatKeyboardLayout, extractPrimaryIpv4, nextNetworkView } from '../bar/telemetry-panel.js';
import { createStrings } from '../shared/i18n.js';

function setup(t, modules) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const shellExec = t.mock.fn(async () => ({ stdout: '20,1500,4096,40,Mock' }));
  const node = { dataset: {}, classList: { add() {}, remove() {} }, querySelector: () => null };
  globalThis.document = { getElementById: () => node };
  t.after(() => { delete globalThis.document; });
  const panel = createTelemetryPanel({
    barId: 'A',
    getUserConfig: () => ({ modules, gpuBatteryPollSec: 15 }),
    loadStorage: (_, fallback) => fallback,
    getStrings: () => createStrings('en'),
    getTheme: () => 'cloud',
    getZebarRef: () => ({ shellExec }),
  });
  t.after(() => panel.cleanup());
  const power = isCharging => panel.render({
    battery: { chargePercent: 65, isCharging, state: isCharging ? 'charging' : 'discharging' },
  });
  power(false);
  panel.startGpuMonitor();
  return { panel, power, calls: () => shellExec.mock.callCount() };
}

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
