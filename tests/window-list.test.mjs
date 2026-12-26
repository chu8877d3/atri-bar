import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDisplayWorkspaces, summarizeWorkspaceApps } from '../bar/wm-panel.js';
import { collectWindows, computeIslandPush, createWindowScroller } from '../bar/window-list.js';

test('workspace badges count distinct identities even when icons or initials match', () => {
  const summary = (...names) => summarizeWorkspaceApps(names.map(processName => ({ processName })));
  const browsers = summary('chrome', 'Chrome.exe', 'msedge', 'firefox');
  assert.deepEqual(browsers.appNames, ['Chrome', 'Edge', 'Firefox']);
  assert.equal(browsers.visibleApps.length, 1);
  assert.equal(browsers.extraCount, 2);
  assert.equal(summary('Weixin', 'WeChat').extraCount, 0);
  assert.equal(summary('ZebraTool', 'ZincTool', 'ZincTool', 'Weixin').extraCount, 1);
  assert.equal(summary('Chrome', 'Code', 'Excel').visibleApps.length, 2);
});

// Model a WebView that rounds scroll offsets to whole CSS pixels.
function fixture(hz, initial = 0) {
  let now = 0;
  let pending = null;
  let offset = initial;
  const list = {
    clientWidth: 300,
    scrollWidth: 900,
    get scrollLeft() {
      return Math.min(offset, this.scrollWidth - this.clientWidth);
    },
    set scrollLeft(value) {
      offset = Math.round(value);
    },
  };
  const scroll = createWindowScroller(list, {
    performance: { now: () => now },
    requestAnimationFrame(callback) {
      assert.equal(pending, null);
      pending = callback;
      return 0;
    },
    cancelAnimationFrame() {
      pending = null;
    },
  });
  function tick() {
    const callback = pending;
    pending = null;
    now += 1000 / hz;
    callback(now);
  }
  function settle() {
    for (let n = 0; n < hz * 2 && pending; n++) tick();
    assert.equal(pending, null, 'scrolling must settle');
    return list.scrollLeft;
  }
  return { list, scroll, tick, settle, idle: () => pending === null };
}

for (const hz of [60, 120, 144, 240]) {
  test(`wheel settles on an integer scroll surface at ${hz} Hz`, () => {
    const { scroll, settle } = fixture(hz);
    scroll.wheel(100);
    assert.equal(settle(), 55);
  });
}

test('equal opposite wheel events cancel the pending frame at a nonzero position', () => {
  const { scroll, idle, settle } = fixture(144, 100);
  scroll.wheel(100);
  scroll.wheel(-100);
  assert.ok(idle());
  assert.equal(settle(), 100);
});

test('a closing window or growing viewport clamps the active scroll target', () => {
  const { list, scroll, tick, settle } = fixture(144);
  scroll.scrollTo(250);
  tick();
  list.scrollWidth = 380;
  assert.equal(settle(), 80);
  scroll.wheel(-100);
  tick();
  list.clientWidth = 380;
  assert.equal(settle(), 0);
});

test('a workspace change cancels motion and discards queued wheel input', () => {
  const { list, scroll, tick, idle, settle } = fixture(60);
  scroll.wheel(500);
  tick();
  scroll.stop();
  assert.ok(idle());
  list.scrollLeft = 0;
  scroll.wheel(100);
  assert.equal(settle(), 55);
});

test('only actual overlap pushes islands, and a hidden center adds no extra gap', () => {
  assert.deepEqual(computeIslandPush(260, 8, 300, 100, 500), { center: 0, right: 0 });
  assert.deepEqual(computeIslandPush(450, 8, 300, 100, 500), { center: 158, right: 66 });
  assert.deepEqual(computeIslandPush(510, 8, 0, 0, 500), { center: 0, right: 18 });
});

test('wm-panel buildDisplayWorkspaces inserts virtual neighbors while skipping other monitors', () => {
  const wm = {
    currentWorkspaces: [
      { name: '2', hasFocus: true, isDisplayed: true, children: [] },
    ],
    allWorkspaces: [
      { name: '2', hasFocus: true, isDisplayed: true, children: [] },
      { name: '3', hasFocus: false, isDisplayed: true, children: [] },
    ],
    displayedWorkspace: { name: '2', hasFocus: true, isDisplayed: true, children: [] },
  };
  const { displayWorkspaces } = buildDisplayWorkspaces(wm, true);
  assert.deepEqual(
    displayWorkspaces.map(w => ({ name: w.name, empty: Boolean(w.isVirtualEmpty) })),
    [
      { name: '1', empty: true },
      { name: '2', empty: false },
    ],
  );

  const disabled = buildDisplayWorkspaces(wm, false);
  assert.deepEqual(disabled.displayWorkspaces.map(w => w.name), ['2']);

  const nested = {
    type: 'split',
    children: [
      { type: 'window', id: 'a' },
      { type: 'split', children: [{ type: 'window', id: 'b' }] },
    ],
  };
  assert.deepEqual(collectWindows(nested).map(w => w.id), ['a', 'b']);
});
