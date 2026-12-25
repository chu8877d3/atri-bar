import { broadcastMessage } from './tray-core.js';

export const CALENDAR_POPOVER_SIZE = { width: 296, height: 364 };
export const TIMER_PRESETS = [15, 25, 45];
const KEY_FOCUS_TIMER = 'atri-bar-focus-timer-v1';

const MONTHS_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const DEFAULT_TIMER_STATE = {
  status: 'idle',
  presetMin: 25,
  remainingMs: 25 * 60_000,
  endAt: null,
};

function getStorage() {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function shiftMonth(year, month, delta) {
  const total = year * 12 + month + delta;
  const nextYear = Math.floor(total / 12);
  const nextMonth = ((total % 12) + 12) % 12;
  return { year: nextYear, month: nextMonth };
}

export function formatCalendarHeading(year, month, locale) {
  if (locale === 'zh') {
    return `${year}年 ${month + 1}月`;
  }
  return `${MONTHS_EN[month] ?? ''} ${year}`.trim();
}

export function getCalendarWeekdays(locale, weekStartsOn = locale === 'zh' ? 1 : 0) {
  const base = locale === 'zh'
    ? ['日', '一', '二', '三', '四', '五', '六']
    : ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
  if (weekStartsOn === 1) {
    return [...base.slice(1), base[0]];
  }
  return base;
}

export function buildCalendarGrid(year, month, weekStartsOn = 1, todayDate = new Date()) {
  const firstDayOfWeek = new Date(year, month, 1).getDay();
  const offset = (firstDayOfWeek - weekStartsOn + 7) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const prev = shiftMonth(year, month, -1);
  const next = shiftMonth(year, month, 1);
  const daysInPrevMonth = new Date(prev.year, prev.month + 1, 0).getDate();

  const todayY = todayDate.getFullYear();
  const todayM = todayDate.getMonth();
  const todayD = todayDate.getDate();

  const cells = [];
  for (let i = 0; i < 42; i++) {
    let cellYear = year;
    let cellMonth = month;
    let day = i - offset + 1;
    let inMonth = true;

    if (day <= 0) {
      cellYear = prev.year;
      cellMonth = prev.month;
      day = daysInPrevMonth + day;
      inMonth = false;
    } else if (day > daysInMonth) {
      cellYear = next.year;
      cellMonth = next.month;
      day = day - daysInMonth;
      inMonth = false;
    }

    const dow = (weekStartsOn + i) % 7;
    cells.push({
      year: cellYear,
      month: cellMonth,
      day,
      inMonth,
      isToday: cellYear === todayY && cellMonth === todayM && day === todayD,
      isWeekend: dow === 0 || dow === 6,
    });
  }
  return cells;
}

export function sanitizeTimerState(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const presetMin = TIMER_PRESETS.includes(Number(s.presetMin)) ? Number(s.presetMin) : 25;
  const status =
    s.status === 'running' || s.status === 'paused' || s.status === 'done' ? s.status : 'idle';
  const defaultMs = presetMin * 60_000;
  const remainingMs =
    Number.isFinite(s.remainingMs) && s.remainingMs >= 0
      ? Math.min(180 * 60_000, Math.round(s.remainingMs))
      : defaultMs;
  const endAt = status === 'running' && Number.isFinite(s.endAt) ? Math.round(s.endAt) : null;
  if (status === 'running' && endAt === null) {
    return { status: 'idle', presetMin, remainingMs: defaultMs, endAt: null };
  }
  return { status, presetMin, remainingMs, endAt };
}

export function getTimerRemainingMs(state, now = Date.now()) {
  const clean = sanitizeTimerState(state);
  if (clean.status === 'running' && Number.isFinite(clean.endAt)) {
    return Math.max(0, clean.endAt - now);
  }
  if (clean.status === 'done') return 0;
  return clean.remainingMs;
}

export function isTimerFinished(state, now = Date.now()) {
  const clean = sanitizeTimerState(state);
  return clean.status === 'running' && Number.isFinite(clean.endAt) && clean.endAt <= now;
}

export function startTimer(state, now = Date.now()) {
  const clean = sanitizeTimerState(state);
  const baseMs =
    clean.status === 'done' || clean.remainingMs <= 0 ? clean.presetMin * 60_000 : clean.remainingMs;
  return {
    status: 'running',
    presetMin: clean.presetMin,
    remainingMs: baseMs,
    endAt: now + baseMs,
  };
}

export function pauseTimer(state, now = Date.now()) {
  const clean = sanitizeTimerState(state);
  if (clean.status !== 'running') return clean;
  const rem = getTimerRemainingMs(clean, now);
  if (rem <= 0) {
    return {
      status: 'done',
      presetMin: clean.presetMin,
      remainingMs: 0,
      endAt: null,
    };
  }
  return {
    status: 'paused',
    presetMin: clean.presetMin,
    remainingMs: rem,
    endAt: null,
  };
}

export function resetTimer(state, presetMin = state?.presetMin) {
  const clean = sanitizeTimerState({ presetMin });
  return {
    status: 'idle',
    presetMin: clean.presetMin,
    remainingMs: clean.presetMin * 60_000,
    endAt: null,
  };
}

export function completeTimer(state) {
  const clean = sanitizeTimerState(state);
  return {
    status: 'done',
    presetMin: clean.presetMin,
    remainingMs: 0,
    endAt: null,
  };
}

export function formatTimerClock(ms) {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function loadTimerState() {
  try {
    const raw = getStorage()?.getItem(KEY_FOCUS_TIMER);
    if (!raw) return { ...DEFAULT_TIMER_STATE };
    return sanitizeTimerState(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_TIMER_STATE };
  }
}

export function saveTimerState(state, shouldBroadcast = true) {
  const clean = sanitizeTimerState(state);
  try {
    getStorage()?.setItem(KEY_FOCUS_TIMER, JSON.stringify(clean));
  } catch {
    // Ignore storage failures.
  }
  if (shouldBroadcast) {
    broadcastMessage({ type: 'TIMER_STATE_CHANGED', timer: clean });
  }
  return clean;
}
