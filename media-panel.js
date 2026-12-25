import { resolveApp, resolveKnownAppName } from './app-registry.js';
import {
  extractSessionProcHints,
  findMediaSourceWindow,
  getMediaSessionKey,
  getValidMediaSessions,
} from './media-utils.js';
import { ICONS, escapeHtml } from './ui-icons.js';
import { collectWindows } from './wm-panel.js';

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
    const hintParts = [];
    if (sourceWin) hintParts.push(strings.mediaFocusHint);
    if (sessions.length > 1) hintParts.push(strings.mediaSwitchHint);
    const secondLine = [sourceHeader, ...hintParts].filter(Boolean).join(' · ');
    const tip = secondLine ? `${label}\n${secondLine}` : label;
    const sourceWinId = sourceWin?.id ?? '';
    const sig = `${strings.locale}|smtc|${selectedMediaKey}|${label}|${isPlaying ? 1 : 0}|${sessionIdx}/${sessions.length}|${sourceName}|${sourceWinId}`;

    if (capsule.dataset.sig !== sig) {
      capsule.dataset.sig = sig;
      capsule.className = sourceWinId ? 'media-capsule can-focus' : 'media-capsule';
      capsule.dataset.sessionId = sessionId;
      if (sourceWinId) capsule.dataset.playerWinId = sourceWinId;
      else delete capsule.dataset.playerWinId;
      const playingClass = isPlaying ? 'playing' : '';
      const playBtnIcon = isPlaying ? ICONS.pause : ICONS.play;
      const playBtnTitle = isPlaying ? strings.mediaPause : strings.mediaPlay;

      capsule.innerHTML = `
        <span class="eq-bars ${playingClass}" aria-hidden="true"><span></span><span></span><span></span></span>
        <span class="media-text" title="${escapeHtml(tip)}">${escapeHtml(label)}</span>
        <span class="media-actions">
          <button type="button" class="media-btn" data-media="prev" title="${escapeHtml(strings.mediaPrev)}">${ICONS.prev}</button>
          <button type="button" class="media-btn" data-media="toggle" title="${escapeHtml(playBtnTitle)}">${playBtnIcon}</button>
          <button type="button" class="media-btn" data-media="next" title="${escapeHtml(strings.mediaNext)}">${ICONS.next}</button>
        </span>
      `;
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

    mediaCapsuleEl.addEventListener('contextmenu', e => {
      e.preventDefault();
      const lastOutput = deps.getLastOutput();
      if (!lastOutput?.media) return;
      const sessions = getValidMediaSessions(lastOutput.media);
      if (sessions.length <= 1) return;
      const curIdx = sessions.findIndex(s => getMediaSessionKey(s) === selectedMediaKey);
      const nextIdx = curIdx >= 0 ? (curIdx + 1) % sessions.length : 0;
      selectedMediaKey = getMediaSessionKey(sessions[nextIdx]);
      render(lastOutput);
    });
  }

  return { render, bindEvents };
}
