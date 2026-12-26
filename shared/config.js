import { getStorage } from './sync.js';
import { THEME_ID_SET } from './theme.js';

const KEY_UI_CACHE = 'atri-bar-ui-cache-v1';

const DEFAULT_UI_FONT_STACK = "'Segoe UI Variable Text', 'Segoe UI', 'Microsoft YaHei UI', sans-serif";
const DEFAULT_MONO_FONT_STACK = "'JetBrains Mono', 'Cascadia Code', 'Sarasa Mono SC', Consolas, monospace";
const GENERIC_FONTS = new Set(['serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'system-ui', 'ui-sans-serif', 'ui-monospace']);

export const DEFAULT_MODULES = {
  workspaces: true,
  windowList: true,
  media: true,
  clock: true,
  systray: true,
  audio: true,
  network: true,
  memory: true,
  cpu: true,
  gpu: true,
  battery: true,
  weather: true,
  keyboard: false,
};

export const DEFAULT_CONFIG = {
  locale: 'auto',
  density: 'regular',
  font: 'mono',
  fontFamily: '',
  monoFontFamily: '',
  brandIcon: 'windows',
  themeCycle: [],
  autoTheme: {
    enabled: false,
    light: 'cloud',
    dark: 'midnight',
  },
  trayMode: 'popover',
  trayShowCount: false,
  trayHideSystemIcons: false,
  memoryDisplay: 'pct',
  mediaShowControls: true,
  showAdjacentWorkspaces: true,
  windowListPush: true,
  gpuBatteryPollSec: 15,
  weather: {
    enabled: true,
    latitude: null,
    longitude: null,
  },
  modules: { ...DEFAULT_MODULES },
  apps: {},
};

function cloneDefaultConfig() {
  return {
    ...DEFAULT_CONFIG,
    themeCycle: [],
    autoTheme: { ...DEFAULT_CONFIG.autoTheme },
    weather: { ...DEFAULT_CONFIG.weather },
    modules: { ...DEFAULT_MODULES },
    apps: {},
  };
}

let cachedUserConfig = loadCachedUiConfig();

function loadCachedUiConfig() {
  try {
    const raw = getStorage()?.getItem(KEY_UI_CACHE);
    if (!raw) return cloneDefaultConfig();
    const parsed = JSON.parse(raw);
    return sanitizeConfig(parsed);
  } catch {
    return cloneDefaultConfig();
  }
}

function sanitizeWeatherConfig(raw) {
  const w = raw && typeof raw === 'object' ? raw : {};
  const enabled = w.enabled !== false;
  const latOk = typeof w.latitude === 'number' && Number.isFinite(w.latitude) && w.latitude >= -90 && w.latitude <= 90;
  const lonOk = typeof w.longitude === 'number' && Number.isFinite(w.longitude) && w.longitude >= -180 && w.longitude <= 180;
  return {
    enabled,
    latitude: latOk && lonOk ? w.latitude : null,
    longitude: latOk && lonOk ? w.longitude : null,
  };
}

export function buildWeatherProviderConfig(weatherCfg, refreshInterval = 1800000) {
  const clean = sanitizeWeatherConfig(weatherCfg);
  if (!clean.enabled) return null;
  const cfg = { type: 'weather', refreshInterval };
  if (clean.latitude !== null && clean.longitude !== null) {
    cfg.latitude = clean.latitude;
    cfg.longitude = clean.longitude;
  }
  return cfg;
}

function sanitizeAutoThemeConfig(raw) {
  const a = raw && typeof raw === 'object' ? raw : {};
  const light = typeof a.light === 'string' && THEME_ID_SET.has(a.light.toLowerCase()) ? a.light.toLowerCase() : 'cloud';
  const dark = typeof a.dark === 'string' && THEME_ID_SET.has(a.dark.toLowerCase()) ? a.dark.toLowerCase() : 'midnight';
  return {
    enabled: Boolean(a.enabled),
    light,
    dark,
  };
}

function sanitizeModulesConfig(raw) {
  const m = raw && typeof raw === 'object' ? raw : {};
  const out = {};
  for (const [key, defVal] of Object.entries(DEFAULT_MODULES)) {
    out[key] = typeof m[key] === 'boolean' ? m[key] : defVal;
  }
  return out;
}

export function sanitizeFontFamily(raw) {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.replace(/[{};<>\r\n\\]/g, '').trim().slice(0, 120);
  return cleaned;
}

export function buildFontStack(custom, fallback) {
  const clean = sanitizeFontFamily(custom);
  if (!clean) return '';
  const names = clean
    .split(',')
    .map(part => part.trim().replace(/^['"]+|['"]+$/g, '').trim())
    .filter(Boolean)
    .map(name => (GENERIC_FONTS.has(name.toLowerCase()) ? name.toLowerCase() : `'${name.replace(/'/g, '')}'`));
  if (names.length === 0) return '';
  return `${names.join(', ')}, ${fallback}`;
}

export function applyCustomFonts(cfg, rootEl = typeof document !== 'undefined' ? document.documentElement : null, bodyEl = typeof document !== 'undefined' ? document.body : null) {
  if (!rootEl) return;
  const uiStack = buildFontStack(cfg?.fontFamily, DEFAULT_UI_FONT_STACK);
  const monoStack = buildFontStack(cfg?.monoFontFamily, DEFAULT_MONO_FONT_STACK);

  if (uiStack) rootEl.style.setProperty('--font-ui', uiStack);
  else rootEl.style.removeProperty('--font-ui');

  if (bodyEl) {
    if (monoStack) bodyEl.style.setProperty('--font-mono', monoStack);
    else bodyEl.style.removeProperty('--font-mono');
  }
}

export function sanitizeConfig(raw) {
  const cfg = raw && typeof raw === 'object' ? raw : {};
  const loc = cfg.locale === 'zh' || cfg.locale === 'en' ? cfg.locale : 'auto';
  const brandIcon = typeof cfg.brandIcon === 'string' && cfg.brandIcon.trim() ? cfg.brandIcon.trim() : 'windows';
  const themeCycle = Array.isArray(cfg.themeCycle)
    ? Array.from(new Set(cfg.themeCycle.map(id => String(id).toLowerCase()).filter(id => THEME_ID_SET.has(id))))
    : [];
  return {
    locale: loc,
    density: cfg.density === 'compact' ? 'compact' : 'regular',
    font: cfg.font === 'sans' ? 'sans' : 'mono',
    fontFamily: sanitizeFontFamily(cfg.fontFamily),
    monoFontFamily: sanitizeFontFamily(cfg.monoFontFamily),
    brandIcon,
    themeCycle,
    autoTheme: sanitizeAutoThemeConfig(cfg.autoTheme),
    trayMode: cfg.trayMode === 'inline' ? 'inline' : 'popover',
    trayShowCount: Boolean(cfg.trayShowCount),
    trayHideSystemIcons: Boolean(cfg.trayHideSystemIcons),
    memoryDisplay: cfg.memoryDisplay === 'gb' ? 'gb' : 'pct',
    mediaShowControls: cfg.mediaShowControls !== false,
    showAdjacentWorkspaces: cfg.showAdjacentWorkspaces !== false,
    windowListPush: cfg.windowListPush !== false,
    gpuBatteryPollSec:
      Number.isFinite(cfg.gpuBatteryPollSec) && cfg.gpuBatteryPollSec >= 3
        ? Math.min(120, Math.round(cfg.gpuBatteryPollSec))
        : 15,
    weather: sanitizeWeatherConfig(cfg.weather),
    modules: sanitizeModulesConfig(cfg.modules),
    apps: cfg.apps && typeof cfg.apps === 'object' ? cfg.apps : {},
  };
}

export function resolveLocale(setting = cachedUserConfig.locale) {
  if (setting === 'zh' || setting === 'en') return setting;
  return typeof navigator !== 'undefined' && /^zh/i.test(navigator.language || '') ? 'zh' : 'en';
}

export function getUserConfig() {
  return cachedUserConfig;
}

export async function loadUserConfig() {
  const storage = getStorage();
  try {
    const res = await fetch('./user-config.json', { cache: 'no-store' });
    if (res.ok) {
      const parsed = await res.json();
      cachedUserConfig = sanitizeConfig(parsed);
      try {
        storage?.setItem(
          KEY_UI_CACHE,
          JSON.stringify({
            locale: cachedUserConfig.locale,
            density: cachedUserConfig.density,
            font: cachedUserConfig.font,
            fontFamily: cachedUserConfig.fontFamily,
            monoFontFamily: cachedUserConfig.monoFontFamily,
            brandIcon: cachedUserConfig.brandIcon,
            themeCycle: cachedUserConfig.themeCycle,
            autoTheme: cachedUserConfig.autoTheme,
            trayMode: cachedUserConfig.trayMode,
            trayShowCount: cachedUserConfig.trayShowCount,
            trayHideSystemIcons: cachedUserConfig.trayHideSystemIcons,
            memoryDisplay: cachedUserConfig.memoryDisplay,
            mediaShowControls: cachedUserConfig.mediaShowControls,
            showAdjacentWorkspaces: cachedUserConfig.showAdjacentWorkspaces,
            windowListPush: cachedUserConfig.windowListPush,
            gpuBatteryPollSec: cachedUserConfig.gpuBatteryPollSec,
            weather: cachedUserConfig.weather,
            modules: cachedUserConfig.modules,
          }),
        );
      } catch {
        // Ignore storage failures.
      }
      return cachedUserConfig;
    }
    if (res.status === 404) {
      cachedUserConfig = cloneDefaultConfig();
      try {
        storage?.removeItem(KEY_UI_CACHE);
      } catch {
        // Ignore storage failures.
      }
      return cachedUserConfig;
    }
  } catch {
    // Missing or unreadable optional config file; reset to defaults rather than keeping stale cache.
    cachedUserConfig = cloneDefaultConfig();
    try {
      storage?.removeItem(KEY_UI_CACHE);
    } catch {
      // Ignore storage failures.
    }
  }
  return cachedUserConfig;
}

export async function loadUserCustomCss() {
  if (typeof document === 'undefined' || typeof fetch !== 'function') return false;
  try {
    const res = await fetch('./user-custom.css', { cache: 'no-store' });
    if (!res.ok) return false;
    const css = await res.text();
    if (!css.trim()) return false;
    let styleEl = document.getElementById('user-custom-css');
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'user-custom-css';
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = css;
    return true;
  } catch {
    return false;
  }
}
