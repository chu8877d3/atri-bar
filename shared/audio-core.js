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
