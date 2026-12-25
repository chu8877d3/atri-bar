import { ICONS, escapeHtml } from './ui-icons.js';

const MAX_PLAYBACK_DEVICES = 4;
const MAX_RECORDING_DEVICES = 3;

function normalizeDevice(dev, kind, defaultId) {
  if (!dev || typeof dev !== 'object') return null;
  const id = String(dev.deviceId ?? dev.id ?? '').trim();
  const name = String(dev.name ?? '').trim();
  if (!id && !name) return null;
  const volume = Number.isFinite(dev.volume) ? Math.max(0, Math.min(100, Math.round(dev.volume))) : 0;
  const isMuted = Boolean(dev.isMuted);
  const isDefault = Boolean(
    (defaultId && id && id === defaultId) ||
      (kind === 'playback' ? dev.isDefaultPlayback : dev.isDefaultRecording),
  );
  return { id, name: name || (kind === 'recording' ? 'Microphone' : 'Audio Output'), volume, isMuted, isDefault, kind };
}

export function collectAudioDevices(audioOutput) {
  if (!audioOutput || typeof audioOutput !== 'object') {
    return { playback: [], recording: [] };
  }

  const defPlayId = String(audioOutput.defaultPlaybackDevice?.deviceId ?? audioOutput.defaultPlaybackDevice?.id ?? '').trim();
  const defRecId = String(audioOutput.defaultRecordingDevice?.deviceId ?? audioOutput.defaultRecordingDevice?.id ?? '').trim();

  const dedupe = (primary, list, kind, defId, limit) => {
    const out = [];
    const seen = new Set();
    const push = raw => {
      if (out.length >= limit) return;
      const norm = normalizeDevice(raw, kind, defId);
      if (!norm) return;
      const key = norm.id || `${kind}:${norm.name.toLowerCase()}`;
      if (seen.has(key)) return;
      seen.add(key);
      out.push(norm);
    };
    if (primary) {
      const first = normalizeDevice(primary, kind, defId);
      if (first) {
        first.isDefault = true;
        const key = first.id || `${kind}:${first.name.toLowerCase()}`;
        seen.add(key);
        out.push(first);
      }
    }
    if (Array.isArray(list)) {
      for (const item of list) push(item);
    }
    return out;
  };

  return {
    playback: dedupe(audioOutput.defaultPlaybackDevice, audioOutput.playbackDevices, 'playback', defPlayId, MAX_PLAYBACK_DEVICES),
    recording: dedupe(audioOutput.defaultRecordingDevice, audioOutput.recordingDevices, 'recording', defRecId, MAX_RECORDING_DEVICES),
  };
}

export function computeAudioPopoverSize(playbackCount, recordingCount) {
  const p = Math.max(0, Number(playbackCount) || 0);
  const r = Math.max(0, Number(recordingCount) || 0);
  const totalRows = p + r;
  if (totalRows === 0) {
    return { width: 304, height: 120 };
  }
  const sections = (p > 0 ? 1 : 0) + (r > 0 ? 1 : 0);
  const divider = sections === 2 ? 17 : 0;
  // Header (30) + section titles (sections * 18) + rows (totalRows * 46) + divider + card/backdrop padding (56)
  const height = Math.min(368, Math.max(150, 30 + sections * 18 + totalRows * 46 + divider + 56));
  return { width: 304, height };
}

function volumeIconFor(dev) {
  if (dev.kind === 'recording') {
    return dev.isMuted ? ICONS.micOff : ICONS.mic;
  }
  if (dev.isMuted || dev.volume === 0) return dev.isMuted ? ICONS.volMute : ICONS.volLow;
  if (dev.volume < 35) return ICONS.volLow;
  if (dev.volume < 70) return ICONS.volMid;
  return ICONS.volHigh;
}

export function createAudioPanel(containerEl, deps) {
  let lastAudioOutput = null;
  let draggingKey = null;
  let lastInputSentAt = 0;

  function getLocale() {
    return deps.getLocale?.() === 'zh' ? 'zh' : 'en';
  }

  function renderDeviceRow(dev, isZh, showDefaultTag) {
    const muteClass = dev.isMuted ? 'is-muted' : '';
    const kindClass = dev.kind === 'recording' ? 'is-mic' : 'is-out';
    const pct = dev.isMuted ? 0 : dev.volume;
    const defBadge = showDefaultTag && dev.isDefault ? `<span class="audio-def-tag">${isZh ? '默认' : 'Default'}</span>` : '';
    const muteTip = dev.isMuted ? (isZh ? '取消静音' : 'Unmute') : (isZh ? '静音' : 'Mute');
    return `
      <div class="audio-row ${kindClass} ${muteClass}" data-audio-id="${escapeHtml(dev.id)}" data-audio-kind="${dev.kind}">
        <div class="audio-row-head">
          <span class="audio-name" title="${escapeHtml(dev.name)}">${escapeHtml(dev.name)}</span>
          ${defBadge}
        </div>
        <div class="audio-row-ctrl">
          <button type="button" class="audio-mute-btn ${muteClass}" data-audio-mute="${escapeHtml(dev.id)}" data-muted="${dev.isMuted ? '1' : '0'}" title="${escapeHtml(muteTip)}">${volumeIconFor(dev)}</button>
          <input type="range" class="audio-slider ${kindClass}" min="0" max="100" value="${dev.volume}" style="--pct:${pct}%" data-audio-slider="${escapeHtml(dev.id)}" aria-label="${escapeHtml(dev.name)}" />
          <span class="audio-pct">${dev.isMuted ? 'MUTE' : `${dev.volume}%`}</span>
        </div>
      </div>
    `;
  }

  function render(audioOutput = lastAudioOutput) {
    if (!containerEl) return;
    lastAudioOutput = audioOutput;
    if (draggingKey) return;

    const isZh = getLocale() === 'zh';
    const { playback, recording } = collectAudioDevices(audioOutput);

    if (playback.length === 0 && recording.length === 0) {
      containerEl.innerHTML = `<div class="audio-wrap"><div class="empty-state">${isZh ? '未检测到音频设备' : 'No audio devices found'}</div></div>`;
      return;
    }

    const title = isZh ? '音频与麦克风' : 'Audio & Mic';
    const outLabel = isZh ? '输出设备' : 'Output';
    const micLabel = isZh ? '输入 / 麦克风' : 'Input / Mic';

    const sections = [];
    if (playback.length > 0) {
      sections.push(`
        <div class="audio-group">
          <div class="app-section-label">${escapeHtml(outLabel)}</div>
          ${playback.map(d => renderDeviceRow(d, isZh, playback.length > 1)).join('')}
        </div>
      `);
    }
    if (recording.length > 0) {
      if (sections.length > 0) sections.push('<div class="cal-divider" aria-hidden="true"></div>');
      sections.push(`
        <div class="audio-group">
          <div class="app-section-label">${escapeHtml(micLabel)}</div>
          ${recording.map(d => renderDeviceRow(d, isZh, recording.length > 1)).join('')}
        </div>
      `);
    }

    containerEl.innerHTML = `
      <div class="audio-wrap">
        <div class="panel-header">
          <span class="panel-title">${escapeHtml(title)}</span>
        </div>
        ${sections.join('')}
      </div>
    `;
  }

  function bindEvents() {
    if (!containerEl) return;

    containerEl.addEventListener('click', e => {
      const btn = e.target.closest('[data-audio-mute]');
      if (!btn || !lastAudioOutput?.setMute) return;
      const deviceId = btn.dataset.audioMute;
      const wasMuted = btn.dataset.muted === '1';
      const opts = deviceId ? { deviceId } : undefined;
      lastAudioOutput.setMute(!wasMuted, opts);
    });

    containerEl.addEventListener('pointerdown', e => {
      const slider = e.target.closest('[data-audio-slider]');
      if (slider) draggingKey = slider.dataset.audioSlider || '__default__';
    });

    const endDrag = () => {
      if (!draggingKey) return;
      draggingKey = null;
      if (lastAudioOutput) render(lastAudioOutput);
    };
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);

    containerEl.addEventListener('input', e => {
      const slider = e.target.closest('[data-audio-slider]');
      if (!slider) return;
      const val = Math.max(0, Math.min(100, Math.round(Number(slider.value))));
      slider.style.setProperty('--pct', `${val}%`);
      const row = slider.closest('.audio-row');
      const pctEl = row?.querySelector('.audio-pct');
      if (pctEl) pctEl.textContent = `${val}%`;

      if (!lastAudioOutput?.setVolume) return;
      const now = Date.now();
      if (now - lastInputSentAt < 40) return;
      lastInputSentAt = now;
      const deviceId = slider.dataset.audioSlider;
      lastAudioOutput.setVolume(val, deviceId ? { deviceId } : undefined);
    });

    containerEl.addEventListener('change', e => {
      const slider = e.target.closest('[data-audio-slider]');
      if (!slider || !lastAudioOutput?.setVolume) return;
      const val = Math.max(0, Math.min(100, Math.round(Number(slider.value))));
      const deviceId = slider.dataset.audioSlider;
      lastAudioOutput.setVolume(val, deviceId ? { deviceId } : undefined);
    });
  }

  function getSize(audioOutput = lastAudioOutput) {
    const { playback, recording } = collectAudioDevices(audioOutput);
    return computeAudioPopoverSize(playback.length, recording.length);
  }

  function getPreviewAudio() {
    return {
      defaultPlaybackDevice: { deviceId: 'spk-1', name: 'Realtek High Definition Audio', volume: 72, isMuted: false, isDefaultPlayback: true },
      playbackDevices: [
        { deviceId: 'spk-1', name: 'Realtek High Definition Audio', volume: 72, isMuted: false, isDefaultPlayback: true },
        { deviceId: 'hp-2', name: 'WH-1000XM5 Stereo', volume: 48, isMuted: false },
      ],
      defaultRecordingDevice: { deviceId: 'mic-1', name: 'Microphone Array (Intel SST)', volume: 85, isMuted: true, isDefaultRecording: true },
      recordingDevices: [
        { deviceId: 'mic-1', name: 'Microphone Array (Intel SST)', volume: 85, isMuted: true, isDefaultRecording: true },
      ],
    };
  }

  return { bindEvents, render, getSize, getPreviewAudio };
}
