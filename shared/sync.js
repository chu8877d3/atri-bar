const CHANNEL_NAME = 'atri-bar-sync';
export const KEY_THEME = 'minimal-tonal-bar-theme';
export const KEY_TRAY_PREFS = 'atri-bar-tray-prefs-v2';
export const KEY_FOCUS_TIMER = 'atri-bar-focus-timer-v1';

export function getStorage() {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

let channel;
function getChannel() {
  if (channel === undefined) {
    try {
      channel = typeof window !== 'undefined' && window.BroadcastChannel
        ? new window.BroadcastChannel(CHANNEL_NAME)
        : null;
    } catch {
      channel = null;
    }
  }
  return channel;
}

export function broadcastMessage(msg) {
  try {
    getChannel()?.postMessage(msg);
  } catch {
    // Ignore channel errors.
  }
}

// Storage notifications carry no payload. Each consumer reloads its own state.
export function onBroadcastMessage(handler) {
  getChannel()?.addEventListener('message', e => handler(e.data));
  window.addEventListener('storage', e => {
    if (e.key === KEY_THEME) handler({ type: 'THEME_CHANGED' });
    if (e.key === KEY_TRAY_PREFS) handler({ type: 'TRAY_PREFS_CHANGED' });
    if (e.key === KEY_FOCUS_TIMER) handler({ type: 'TIMER_STATE_CHANGED' });
  });
}
