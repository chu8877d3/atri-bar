import {
  TIMER_PRESETS,
  buildCalendarGrid,
  completeTimer,
  formatCalendarHeading,
  formatTimerClock,
  getCalendarWeekdays,
  getTimerRemainingMs,
  isTimerFinished,
  loadTimerState,
  pauseTimer,
  resetTimer,
  saveTimerState,
  shiftMonth,
  startTimer,
} from './calendar-core.js';
import { ICONS, escapeHtml } from './ui-icons.js';

const ICON_CHEVRON_L =
  '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 3.5L5.5 8 10 12.5"/></svg>';
const ICON_CHEVRON_R =
  '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3.5L10.5 8 6 12.5"/></svg>';
const ICON_RESET =
  '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.2 8a4.8 4.8 0 1 0 1.4-3.4L3 6.2"/><path d="M3 3.2v3h3"/></svg>';

export function createCalendarPanel(containerEl, deps) {
  const nowInit = new Date();
  let viewYear = nowInit.getFullYear();
  let viewMonth = nowInit.getMonth();
  let timerState = loadTimerState();
  let tickId = null;
  let visible = false;

  function getLocale() {
    return deps.getLocale?.() === 'zh' ? 'zh' : 'en';
  }

  function stopTick() {
    if (tickId !== null) {
      clearInterval(tickId);
      tickId = null;
    }
  }

  function ensureTick() {
    if (visible && timerState.status === 'running') {
      if (tickId === null) {
        tickId = setInterval(() => {
          if (isTimerFinished(timerState, Date.now())) {
            timerState = saveTimerState(completeTimer(timerState), true);
            stopTick();
            render();
            return;
          }
          updateTimerReadout();
        }, 250);
      }
    } else {
      stopTick();
    }
  }

  function updateTimerReadout() {
    const readoutEl = containerEl.querySelector('#timer-readout');
    if (!readoutEl) return;
    const rem = getTimerRemainingMs(timerState, Date.now());
    const text = formatTimerClock(rem);
    if (readoutEl.textContent !== text) {
      readoutEl.textContent = text;
    }
  }

  function render() {
    if (!containerEl) return;
    const locale = getLocale();
    const isZh = locale === 'zh';
    const today = new Date();
    const weekStartsOn = isZh ? 1 : 0;
    const isCurrentMonth = viewYear === today.getFullYear() && viewMonth === today.getMonth();
    const heading = formatCalendarHeading(viewYear, viewMonth, locale);
    const weekdays = getCalendarWeekdays(locale, weekStartsOn);
    const cells = buildCalendarGrid(viewYear, viewMonth, weekStartsOn, today);

    if (isTimerFinished(timerState, Date.now())) {
      timerState = saveTimerState(completeTimer(timerState), true);
    }

    const remMs = getTimerRemainingMs(timerState, Date.now());
    const timerText = formatTimerClock(remMs);
    const status = timerState.status;

    const actionLabel =
      status === 'running'
        ? isZh ? '暂停' : 'Pause'
        : status === 'paused'
          ? isZh ? '继续' : 'Resume'
          : status === 'done'
            ? isZh ? '重来' : 'Again'
            : isZh ? '开始' : 'Start';

    const statusBadge =
      status === 'done'
        ? `<span class="timer-done-tag">${isZh ? '已完成' : 'Done'}</span>`
        : '';

    const prevTitle = isZh ? '上个月' : 'Previous month';
    const nextTitle = isZh ? '下个月' : 'Next month';
    const todayLabel = isZh ? '今天' : 'Today';
    const focusLabel = isZh ? '专注计时' : 'Focus';
    const resetTitle = isZh ? '重置计时' : 'Reset timer';
    const appTitle = isZh ? '外观快切' : 'Appearance';

    containerEl.innerHTML = `
      <div class="cal-wrap">
        <div class="cal-header">
          <button type="button" class="cal-title" data-cal="today" title="${escapeHtml(todayLabel)}">${escapeHtml(heading)}</button>
          <div class="cal-nav">
            <button type="button" class="cal-nav-btn" data-cal="prev" title="${escapeHtml(prevTitle)}" aria-label="${escapeHtml(prevTitle)}">${ICON_CHEVRON_L}</button>
            <button type="button" class="cal-today-btn ${isCurrentMonth ? 'is-current' : ''}" data-cal="today">${escapeHtml(todayLabel)}</button>
            <button type="button" class="cal-nav-btn" data-cal="next" title="${escapeHtml(nextTitle)}" aria-label="${escapeHtml(nextTitle)}">${ICON_CHEVRON_R}</button>
            <button type="button" class="cal-nav-btn cal-app-btn" data-cal="appearance" title="${escapeHtml(appTitle)}" aria-label="${escapeHtml(appTitle)}">${ICONS.palette}</button>
          </div>
        </div>
        <div class="cal-weekdays" aria-hidden="true">
          ${weekdays.map(w => `<span class="cal-wd">${escapeHtml(w)}</span>`).join('')}
        </div>
        <div class="cal-grid">
          ${cells
            .map(c => {
              const cls = ['cal-day'];
              if (!c.inMonth) cls.push('outside');
              if (c.isWeekend) cls.push('weekend');
              if (c.isToday) cls.push('today');
              return `<button type="button" class="${cls.join(' ')}" data-cal-year="${c.year}" data-cal-month="${c.month}">${c.day}</button>`;
            })
            .join('')}
        </div>
        <div class="cal-divider" aria-hidden="true"></div>
        <div class="timer-section">
          <div class="timer-top">
            <span class="timer-label">${escapeHtml(focusLabel)}${statusBadge}</span>
            <div class="timer-presets">
              ${TIMER_PRESETS.map(
                m =>
                  `<button type="button" class="timer-preset ${timerState.presetMin === m ? 'active' : ''}" data-timer-preset="${m}">${m}m</button>`,
              ).join('')}
            </div>
          </div>
          <div class="timer-controls">
            <span class="timer-readout status-${status}" id="timer-readout">${timerText}</span>
            <div class="timer-btns">
              <button type="button" class="timer-primary status-${status}" data-timer="toggle">${escapeHtml(actionLabel)}</button>
              <button type="button" class="timer-reset" data-timer="reset" title="${escapeHtml(resetTitle)}" aria-label="${escapeHtml(resetTitle)}">${ICON_RESET}</button>
            </div>
          </div>
        </div>
      </div>
    `;

    ensureTick();
  }

  function bindEvents() {
    if (!containerEl) return;
    containerEl.addEventListener('click', e => {
      const calBtn = e.target.closest('[data-cal]');
      if (calBtn) {
        const act = calBtn.dataset.cal;
        if (act === 'prev') {
          const next = shiftMonth(viewYear, viewMonth, -1);
          viewYear = next.year;
          viewMonth = next.month;
        } else if (act === 'next') {
          const next = shiftMonth(viewYear, viewMonth, 1);
          viewYear = next.year;
          viewMonth = next.month;
        } else if (act === 'today') {
          const now = new Date();
          viewYear = now.getFullYear();
          viewMonth = now.getMonth();
        } else if (act === 'appearance') {
          deps.onOpenAppearance?.();
          return;
        }
        render();
        return;
      }

      const dayBtn = e.target.closest('[data-cal-year]');
      if (dayBtn && dayBtn.classList.contains('outside')) {
        viewYear = Number(dayBtn.dataset.calYear);
        viewMonth = Number(dayBtn.dataset.calMonth);
        render();
        return;
      }

      const presetBtn = e.target.closest('[data-timer-preset]');
      if (presetBtn) {
        const presetMin = Number(presetBtn.dataset.timerPreset);
        timerState = saveTimerState(resetTimer(timerState, presetMin), true);
        render();
        return;
      }

      const timerBtn = e.target.closest('[data-timer]');
      if (timerBtn) {
        const act = timerBtn.dataset.timer;
        if (act === 'toggle') {
          if (timerState.status === 'running') {
            timerState = saveTimerState(pauseTimer(timerState, Date.now()), true);
          } else {
            timerState = saveTimerState(startTimer(timerState, Date.now()), true);
          }
          render();
        } else if (act === 'reset') {
          timerState = saveTimerState(resetTimer(timerState, timerState.presetMin), true);
          render();
        }
      }
    });
  }

  function onShow(resetToToday = true) {
    visible = true;
    timerState = loadTimerState();
    if (resetToToday) {
      const now = new Date();
      viewYear = now.getFullYear();
      viewMonth = now.getMonth();
    }
    render();
  }

  function onHide() {
    visible = false;
    stopTick();
  }

  function syncTimerState(nextState) {
    timerState = nextState ?? loadTimerState();
    if (visible) render();
  }

  function setPreviewState(nextState) {
    visible = true;
    timerState = nextState ?? { status: 'running', presetMin: 25, remainingMs: 18 * 60_000 + 42_000, endAt: Date.now() + 18 * 60_000 + 42_000 };
    render();
    stopTick();
  }

  return {
    bindEvents,
    render,
    onShow,
    onHide,
    syncTimerState,
    setPreviewState,
  };
}
