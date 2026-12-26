import assert from 'node:assert/strict';
import test from 'node:test';
import { collectAudioDevices, computeAudioPopoverSize } from '../shared/audio-core.js';
import { clampPopoverPhysX, createPopoverBridge } from '../bar/popover-bridge.js';

const storage = new Map();
const sent = [];
globalThis.window = {
  innerWidth: 1200,
  localStorage: {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: key => storage.delete(key),
  },
};
window.BroadcastChannel = class {
  postMessage(message) { sent.push(message); }
};

function setup(t) {
  storage.clear();
  sent.length = 0;
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 10_000 });
  const startWidget = t.mock.fn(async () => {});
  const bridge = barId => createPopoverBridge({
    barId,
    getDensity: () => 'regular',
    getZebarRef: () => ({ startWidget }),
  });
  return { a: bridge('A'), b: bridge('B'), starts: () => startWidget.mock.callCount() };
}

test('both bars share a single startup, including a click before READY', async t => {
  const { a, b, starts } = setup(t);
  await a.prewarm();
  await b.togglePanel('calendar');
  assert.equal(starts(), 1);
  for (const bar of [a, b]) await bar.handleBroadcast({ type: 'POPOVER_READY', open: false });
  assert.deepEqual(sent.filter(m => m.type === 'SHOW_POPOVER').map(m => m.barId), ['B']);
});

test('a lost READY cannot block the next click forever', async t => {
  const { a, starts } = setup(t);
  await a.prewarm();
  t.mock.timers.tick(9000);
  await a.togglePanel('audio');
  assert.equal(starts(), 2);
});

test('a state update can deliver a pending request when READY was missed', async t => {
  const { a, b, starts } = setup(t);
  await a.prewarm();
  await b.togglePanel('theme');
  await b.handleBroadcast({ type: 'POPOVER_STATE', barId: 'A', open: true, panel: 'tray' });
  assert.equal(sent.at(-1)?.panel, 'theme');
  await b.handleBroadcast({ type: 'POPOVER_READY', open: false });
  assert.equal(starts(), 1);
  assert.deepEqual(sent.filter(m => m.type === 'SHOW_POPOVER').map(m => m.panel), ['theme']);
});

test('a late bar reuses a popover already shown on another monitor', async t => {
  const { b, starts } = setup(t);
  await b.handleBroadcast({ type: 'POPOVER_READY', barId: 'A', open: true, panel: 'calendar' });
  assert.equal(b.getOpenPanel(), null);
  await b.prewarm();
  await b.togglePanel('calendar');
  assert.equal(starts(), 0);
  assert.equal(sent.at(-1).type, 'SHOW_POPOVER');
  assert.equal(sent.at(-1).barId, 'B');
});

test('a cancelled request does not reopen the popover on READY', async t => {
  const { a } = setup(t);
  await a.togglePanel('calendar');
  a.hideIfOpen();
  await a.handleBroadcast({ type: 'POPOVER_READY', open: false });
  assert.equal(sent.some(m => m.type === 'SHOW_POPOVER'), false);
});

test('a dead popover is queried, restarted once and shown at the original request', async t => {
  const { a, starts } = setup(t);
  await a.handleBroadcast({ type: 'POPOVER_READY', open: false });
  await a.togglePanel('calendar');
  t.mock.timers.tick(2000);
  assert.equal(sent.at(-1).type, 'POPOVER_QUERY');
  assert.equal(starts(), 0);
  t.mock.timers.tick(2000);
  assert.equal(starts(), 1);
  await a.handleBroadcast({ type: 'POPOVER_READY', open: false });
  assert.deepEqual(sent.filter(m => m.type === 'SHOW_POPOVER').map(m => m.panel), ['calendar', 'calendar']);
  // Even if the replacement stops answering, do not enter a restart loop.
  t.mock.timers.tick(2000);
  t.mock.timers.tick(2000);
  t.mock.timers.tick(9000);
  assert.equal(starts(), 1);
});

test('a delayed reply or cancelled show cancels crash recovery', async t => {
  const { a, starts } = setup(t);
  await a.handleBroadcast({ type: 'POPOVER_READY', open: false });
  await a.togglePanel('calendar');
  t.mock.timers.tick(2000);
  await a.handleBroadcast({ type: 'POPOVER_READY', open: true, panel: 'calendar', barId: 'A' });
  t.mock.timers.tick(2000);
  assert.equal(a.getOpenPanel(), 'calendar');
  await a.togglePanel('audio');
  t.mock.timers.tick(2000);
  a.hideIfOpen('audio');
  t.mock.timers.tick(4000);
  assert.equal(starts(), 0);
  assert.equal(sent.filter(m => m.type === 'SHOW_POPOVER').length, 2);
});

test('popover anchors stay within the current monitor', () => {
  assert.equal(clampPopoverPhysX(20, 300, 0, 2560, 4), 4);
  assert.equal(clampPopoverPhysX(2550, 300, 0, 2560, 4), 2256);
  assert.equal(clampPopoverPhysX(1280, 300, 0, 2560, 4), 1130);
  assert.equal(clampPopoverPhysX(2600, 300, 2560, 1920, 4), 2564);
});

test('audio device deduplication and dimensions', () => {
  const collected = collectAudioDevices({
    defaultPlaybackDevice: { deviceId: 'spk1', name: 'Speakers', volume: 64.4, isMuted: false },
    playbackDevices: [
      { deviceId: 'spk1', name: 'Speakers', volume: 64.4, isMuted: false },
      { id: 'hp1', name: 'Headphones', volume: 120, isMuted: true },
    ],
    defaultRecordingDevice: { deviceId: 'mic1', name: 'Mic Array', volume: 80, isMuted: true },
    recordingDevices: [
      { deviceId: 'mic1', name: 'Mic Array', volume: 80, isMuted: true },
    ],
  });
  assert.equal(collected.playback.length, 2);
  assert.equal(collected.playback[0].isDefault, true);
  assert.equal(collected.playback[0].volume, 64);
  assert.equal(collected.playback[1].id, 'hp1');
  assert.equal(collected.playback[1].volume, 100);
  assert.equal(collected.playback[1].isMuted, true);
  assert.equal(collected.recording.length, 1);
  assert.equal(collected.recording[0].isMuted, true);

  assert.deepEqual(computeAudioPopoverSize(0, 0), { width: 304, height: 120 });
  const sized = computeAudioPopoverSize(2, 1);
  assert.equal(sized.width, 304);
  assert.ok(sized.height >= 240 && sized.height <= 368);
});
