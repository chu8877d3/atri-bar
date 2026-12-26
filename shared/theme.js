import { KEY_THEME, broadcastMessage, getStorage } from './sync.js';

export const THEME_POPOVER_SIZE = { width: 288, height: 196 };

export const THEMES = [
  { id: 'cloud', label: 'CLOUD', mode: 'light' },
  { id: 'sakura', label: 'SAKURA', mode: 'light' },
  { id: 'matcha', label: 'MATCHA', mode: 'light' },
  { id: 'midnight', label: 'MIDNIGHT', mode: 'dark' },
  { id: 'twilight', label: 'TWILIGHT', mode: 'dark' },
  { id: 'obsidian', label: 'OBSIDIAN', mode: 'dark' },
];

export const THEME_ID_SET = new Set(THEMES.map(t => t.id));

export function isDarkTheme(themeId) {
  return THEMES.find(t => t.id === themeId)?.mode === 'dark';
}

export function getThemeCycle(themeCycle) {
  if (Array.isArray(themeCycle)) {
    const valid = Array.from(new Set(themeCycle.map(id => String(id).toLowerCase()).filter(id => THEME_ID_SET.has(id))));
    if (valid.length > 0) return valid;
  }
  return THEMES.map(t => t.id);
}

export function loadTheme() {
  try {
    const val = getStorage()?.getItem(KEY_THEME);
    if (THEMES.some(t => t.id === val)) return val;
  } catch {
    // Ignore storage failures.
  }
  return 'cloud';
}

export function saveTheme(themeId) {
  const valid = THEMES.find(t => t.id === themeId) ?? THEMES[0];
  try {
    getStorage()?.setItem(KEY_THEME, valid.id);
  } catch {
    // Ignore storage failures.
  }
  broadcastMessage({ type: 'THEME_CHANGED', theme: valid.id });
  return valid;
}
