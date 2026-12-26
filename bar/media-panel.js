import { resolveApp, resolveKnownAppName } from '../shared/app-registry.js';
import {
  extractSessionProcHints,
  findMediaSourceWindow,
  getMediaSessionKey,
  getValidMediaSessions,
} from './media-utils.js';
import { ICONS, escapeHtml } from '../shared/ui-icons.js';
import { collectWindows } from './window-list.js';

function resolveMediaSourceName(session, matchedWin) {
  if (matchedWin) {
    return resolveApp(matchedWin).name;
  }
  const hints = extractSessionProcHints(session?.sessionId);
  if (hints.length > 0) {
    return resolveKnownAppName(hints);
  }
  return '';
}

export function createMediaPanel(deps) {
  let selectedMediaKey = null;
  let prevPlayingMediaKeys = new Set();
  let lastWheelSwitchAt = 0;

  function syncMediaMarquee(capsule) {
    const textEl = capsule?.querySelector('.media-text');
    if (!textEl) return;
    const overflow = Math.ceil(textEl.scrollWidth - textEl.clientWidth);
    if (overflow > 2) {
      const duration = Math.max(3.2, Math.min(12, +(overflow / 28 + 1.8).toFixed(2)));
      textEl.style.setProperty('--marquee-shift', `-${overflow}px`);
      textEl.style.setProperty('--marquee-duration', `${duration}s`);
      textEl.classList.add('is-overflow');
    } else {
      textEl.style.removeProperty('--marquee-shift');
      textEl.style.removeProperty('--marquee-duration');
      textEl.classList.remove('is-overflow');
    }
  }

  function cycleMediaSession(step) {
    const lastOutput = deps.getLastOutput();
    if (!lastOutput?.media) return;
    const sessions = getValidMediaSessions(lastOutput.media);
    if (sessions.length <= 1) return;
    const curIdx = sessions.findIndex(s => getMediaSessionKey(s) === selectedMediaKey);
    const nextIdx = curIdx >= 0 ? (curIdx + step + sessions.length) % sessions.length : 0;
    selectedMediaKey = getMediaSessionKey(sessions[nextIdx]);
    render(lastOutput);
  }

  function render(output) {
    const modules = deps.getUserConfig().modules ?? {};
    const capsule = document.getElementById('media-capsule');
    const divider = document.getElementById('divider-media');
    const strings = deps.getStrings();

    if (modules.media === false) {
      selectedMediaKey = null;
      prevPlayingMediaKeys.clear();
      capsule.dataset.sig = '';
      delete capsule.dataset.sessionId;
      delete capsule.dataset.playerWinId;
      capsule.classList.add('hidden');
      divider.classList.add('hidden');
      return;
    }

    const media = output?.media;
    const sessions = getValidMediaSessions(media);

    if (sessions.length === 0) {
      selectedMediaKey = null;
      prevPlayingMediaKeys.clear();
      capsule.dataset.sig = '';
      delete capsule.dataset.sessionId;
      delete capsule.dataset.playerWinId;
      capsule.classList.add('hidden');
      divider.classList.add('hidden');
      return;
    }

    const newlyPlaying = sessions.find(s => s.isPlaying && !prevPlayingMediaKeys.has(getMediaSessionKey(s)));
    const currentSelected = selectedMediaKey
      ? sessions.find(s => getMediaSessionKey(s) === selectedMediaKey)
      : null;

    let smtcSession = null;
    if (newlyPlaying) {
      smtcSession = newlyPlaying;
    } else if (currentSelected) {
      smtcSession = currentSelected;
    } else {
      const currentKey = getMediaSessionKey(media?.currentSession);
      const currentInList = currentKey ? sessions.find(s => getMediaSessionKey(s) === currentKey) : null;
      smtcSession =
        (currentInList?.isPlaying ? currentInList : null) ??
        sessions.find(s => s.isPlaying) ??
        currentInList ??
        sessions[0];
    }

    selectedMediaKey = getMediaSessionKey(smtcSession);
    prevPlayingMediaKeys = new Set(sessions.filter(s => s.isPlaying).map(getMediaSessionKey));

    const sessionIdx = sessions.findIndex(s => getMediaSessionKey(s) === selectedMediaKey);
    const label = [smtcSession.title, smtcSession.artist].filter(Boolean).join(' · ');
    const isPlaying = Boolean(smtcSession.isPlaying);
    const sessionId = typeof smtcSession.sessionId === 'string' ? smtcSession.sessionId : '';
    const sourceWin = findMediaSourceWindow(smtcSession, output?.glazewm?.allWindows);
    const sourceName = resolveMediaSourceName(smtcSession, sourceWin);
    const sourceHeader = sourceName
      ? sessions.length > 1
        ? `${sourceName} (${sessionIdx + 1}/${sessions.length})`
        : sourceName
      : sessions.length > 1
        ? strings.mediaSource(sessionIdx + 1, sessions.length)
        : '';
    const showControls = deps.getUserConfig().mediaShowControls !== false;
    const hintParts = [];
    if (sourceWin) hintParts.push(strings.mediaFocusHint);
    if (!showControls) hintParts.push(strings.mediaMiddleToggleHint);
    if (sessions.length > 1) hintParts.push(strings.mediaSwitchHint);
    const secondLine = [sourceHeader, ...hintParts].filter(Boolean).join(' · ');
    const tip = secondLine ? `${label}\n${secondLine}` : label;
    const sourceWinId = sourceWin?.id ?? '';
    const sig = `${strings.locale}|smtc|${selectedMediaKey}|${label}|${isPlaying ? 1 : 0}|${sessionIdx}/${sessions.length}|${sourceName}|${sourceWinId}|${showControls ? 1 : 0}`;

    if (capsule.dataset.sig !== sig) {
      capsule.dataset.sig = sig;
      const classes = ['media-capsule'];
      if (sourceWinId) classes.push('can-focus');
      if (!showControls) classes.push('no-controls');
      capsule.className = classes.join(' ');
      capsule.dataset.sessionId = sessionId;
      if (sourceWinId) capsule.dataset.playerWinId = sourceWinId;
      else delete capsule.dataset.playerWinId;
      const playingClass = isPlaying ? 'playing' : '';
      const playBtnIcon = isPlaying ? ICONS.pause : ICONS.play;
      const playBtnTitle = isPlaying ? strings.mediaPause : strings.mediaPlay;
      const actionsHtml = showControls
        ? `
        <span class="media-actions">
          <button type="button" class="media-btn" data-media="prev" title="${escapeHtml(strings.mediaPrev)}">${ICONS.prev}</button>
          <button type="button" class="media-btn" data-media="toggle" title="${escapeHtml(playBtnTitle)}">${playBtnIcon}</button>
          <button type="button" class="media-btn" data-media="next" title="${escapeHtml(strings.mediaNext)}">${ICONS.next}</button>
        </span>`
        : '';

      capsule.innerHTML = `
        <span class="eq-bars ${playingClass}" aria-hidden="true"><span></span><span></span><span></span></span>
        <span class="media-text" title="${escapeHtml(tip)}"><span class="media-marquee">${escapeHtml(label)}</span></span>${actionsHtml}
      `;
      requestAnimationFrame(() => syncMediaMarquee(capsule));
    }
    capsule.classList.remove('hidden');
    divider.classList.toggle('hidden', modules.clock === false);
  }

  function bindEvents() {
    const mediaCapsuleEl = document.getElementById('media-capsule');
    mediaCapsuleEl.addEventListener('click', async e => {
      const lastOutput = deps.getLastOutput();
      const btn = e.target.closest('[data-media]');
      if (btn && lastOutput?.media) {
        const action = btn.dataset.media;
        const sessionId = e.currentTarget.dataset.sessionId;
        const args = sessionId ? { sessionId } : undefined;
        if (action === 'prev') lastOutput.media.previous?.(args);
        if (action === 'toggle') lastOutput.media.togglePlayPause?.(args);
        if (action === 'next') lastOutput.media.next?.(args);
        return;
      }

      const winId = e.currentTarget.dataset.playerWinId;
      if (winId && lastOutput?.glazewm) {
        const wm = lastOutput.glazewm;
        const ownerWs = (wm.allWorkspaces ?? wm.currentWorkspaces ?? []).find(ws =>
          collectWindows(ws).some(w => w.id === winId),
        );
        if (ownerWs && !ownerWs.isDisplayed) {
          await wm.runCommand(`focus --workspace ${ownerWs.name}`);
        }
        const freshTarget = (deps.getLastOutput()?.glazewm?.allWindows ?? wm.allWindows ?? []).find(
          w => w.id === winId,
        );
        if (freshTarget?.state?.type === 'minimized') {
          await wm.runCommand('toggle-minimized', winId);
        }
        await wm.runCommand(`focus --container-id ${winId}`);
      }
    });

    mediaCapsuleEl.addEventListener('mouseenter', () => {
      syncMediaMarquee(mediaCapsuleEl);
    });

    mediaCapsuleEl.addEventListener('auxclick', e => {
      if (e.button !== 1) return;
      const lastOutput = deps.getLastOutput();
      if (!lastOutput?.media) return;
      e.preventDefault();
      const sessionId = e.currentTarget.dataset.sessionId;
      const args = sessionId ? { sessionId } : undefined;
      lastOutput.media.togglePlayPause?.(args);
    });

    mediaCapsuleEl.addEventListener('contextmenu', e => {
      e.preventDefault();
      cycleMediaSession(1);
    });

    mediaCapsuleEl.addEventListener(
      'wheel',
      e => {
        const lastOutput = deps.getLastOutput();
        if (!lastOutput?.media) return;
        const sessions = getValidMediaSessions(lastOutput.media);
        if (sessions.length <= 1) return;
        e.preventDefault();
        const now = Date.now();
        if (now - lastWheelSwitchAt < 140) return;
        lastWheelSwitchAt = now;
        cycleMediaSession(e.deltaY > 0 ? 1 : -1);
      },
      { passive: false },
    );
  }

  return { render, bindEvents };
}
