import test from 'node:test';
import assert from 'node:assert/strict';
import { createCalendarPanel } from '../popover/calendar-panel.js';
import {
  buildCalendarGrid, shiftMonth, formatCalendarHeading, getCalendarWeekdays,
  startTimer, pauseTimer, resetTimer, completeTimer, getTimerRemainingMs,
  isTimerFinished, formatTimerClock, saveTimerState, loadTimerState,
} from '../shared/calendar-core.js';

function setupStorage(t) {
  const data = new Map();
  globalThis.window = {
    localStorage: { getItem: k => data.get(k), setItem: (k, v) => data.set(k, v) },
  };
  t.after(() => { delete globalThis.window; });
}

test('calendar ticks and re-renders do not claim the main bar completion notification', t => {
  t.mock.timers.enable({ apis: ['Date', 'setInterval'], now: 10_000 });
  setupStorage(t);
  saveTimerState({ status: 'running', presetMin: 25, remainingMs: 250, endAt: 10_250 }, false);
  const readout = {};
  const el = { querySelector: () => readout };
  const panel = createCalendarPanel(el, { getLocale: () => 'en' });
  panel.onShow();
  t.mock.timers.tick(250);
  panel.render();
  assert.equal(loadTimerState().status, 'running');
  assert.equal(readout.textContent, '00:00');
  panel.onHide();
});

test('calendar grid math handles leap years, year rollovers, and weekday start', () => {
  assert.deepEqual(shiftMonth(2026, 11, 1), { year: 2027, month: 0 });
  assert.deepEqual(shiftMonth(2026, 0, -1), { year: 2025, month: 11 });
  assert.equal(formatCalendarHeading(2026, 11, 'zh'), '2026年 12月');
  assert.equal(formatCalendarHeading(2026, 11, 'en'), 'December 2026');
  assert.deepEqual(getCalendarWeekdays('zh', 1), ['一', '二', '三', '四', '五', '六', '日']);
  assert.deepEqual(getCalendarWeekdays('en', 0), ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']);

  // Leap year Feb 2024 has 29 days; non-leap Feb 2025 has 28 days.
  const leapFeb = buildCalendarGrid(2024, 1, 1, new Date(2024, 1, 29));
  assert.equal(leapFeb.length, 42);
  const leapInMonth = leapFeb.filter(c => c.inMonth);
  assert.equal(leapInMonth.length, 29);
  assert.equal(leapFeb.filter(c => c.isToday).length, 1);
  assert.equal(leapFeb.find(c => c.isToday).day, 29);

  const nonLeapFeb = buildCalendarGrid(2025, 1, 0, new Date(2025, 1, 15));
  assert.equal(nonLeapFeb.length, 42);
  assert.equal(nonLeapFeb.filter(c => c.inMonth).length, 28);
});

test('timer transitions and persistence', t => {
  setupStorage(t);
  const t0 = 1_700_000_000_000;
  let st = resetTimer(null, 25);
  assert.equal(st.status, 'idle');
  assert.equal(formatTimerClock(getTimerRemainingMs(st, t0)), '25:00');

  st = startTimer(st, t0);
  assert.equal(st.status, 'running');
  assert.equal(getTimerRemainingMs(st, t0 + 61_000), 25 * 60_000 - 61_000);
  assert.equal(formatTimerClock(getTimerRemainingMs(st, t0 + 61_000)), '23:59');
  assert.equal(isTimerFinished(st, t0 + 25 * 60_000 - 1), false);
  assert.equal(isTimerFinished(st, t0 + 25 * 60_000), true);

  st = pauseTimer(st, t0 + 60_000);
  assert.equal(st.status, 'paused');
  assert.equal(st.remainingMs, 24 * 60_000);

  saveTimerState(st, false);
  assert.deepEqual(loadTimerState(), st);

  const done = completeTimer(st);
  assert.equal(done.status, 'done');
  assert.equal(getTimerRemainingMs(done, t0), 0);
  const restarted = startTimer(done, t0);
  assert.equal(restarted.status, 'running');
  assert.equal(restarted.remainingMs, 25 * 60_000);
});
