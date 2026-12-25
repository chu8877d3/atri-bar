export const THEMES = [
  { id: 'cloud', label: 'CLOUD', mode: 'light' },
  { id: 'sakura', label: 'SAKURA', mode: 'light' },
  { id: 'matcha', label: 'MATCHA', mode: 'light' },
  { id: 'midnight', label: 'MIDNIGHT', mode: 'dark' },
  { id: 'twilight', label: 'TWILIGHT', mode: 'dark' },
  { id: 'obsidian', label: 'OBSIDIAN', mode: 'dark' },
];

const THEME_ID_SET = new Set(THEMES.map(t => t.id));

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

export const MAX_PINNED_TRAY = 4;

const KEY_THEME = 'minimal-tonal-bar-theme';
const KEY_TRAY_PREFS = 'atri-bar-tray-prefs-v2';
const KEY_TRAY_ORDER = 'atri-bar-tray-order-v1';
const KEY_TRAY_MODE = 'atri-bar-tray-mode-v1';
const KEY_TRAY_MODE_BASE = 'atri-bar-tray-mode-base-v1';
const KEY_APPEARANCE = 'atri-bar-appearance-override-v1';
const KEY_APPEARANCE_BASE = 'atri-bar-appearance-base-v1';
const KEY_UI_CACHE = 'atri-bar-ui-cache-v1';
const CHANNEL_NAME = 'atri-bar-sync';

const ICON_GC_TTL_MS = 60_000;
const LATCH_GC_TTL_MS = 30_000;

const REDUNDANT_SYS_RE = /^(扬声器|耳机|speakers|headphones|volume|音量|静音|muted|电池|电源|battery|power|网络|network|internet access|wi-fi|wlan|以太网|ethernet|安全删除硬件|safely remove hardware|输入指示|input indicator|touch keyboard|触摸键盘)/i;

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

let syncChannel = null;
try {
  if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
    syncChannel = new BroadcastChannel(CHANNEL_NAME);
  }
} catch {
  syncChannel = null;
}

function getStorage() {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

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
    brandIcon,
    themeCycle,
    autoTheme: sanitizeAutoThemeConfig(cfg.autoTheme),
    trayMode: cfg.trayMode === 'inline' ? 'inline' : 'popover',
    trayShowCount: Boolean(cfg.trayShowCount),
    trayHideSystemIcons: Boolean(cfg.trayHideSystemIcons),
    memoryDisplay: cfg.memoryDisplay === 'gb' ? 'gb' : 'pct',
    mediaShowControls: cfg.mediaShowControls !== false,
    showAdjacentWorkspaces: cfg.showAdjacentWorkspaces !== false,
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
            brandIcon: cachedUserConfig.brandIcon,
            themeCycle: cachedUserConfig.themeCycle,
            autoTheme: cachedUserConfig.autoTheme,
            trayMode: cachedUserConfig.trayMode,
            trayShowCount: cachedUserConfig.trayShowCount,
            trayHideSystemIcons: cachedUserConfig.trayHideSystemIcons,
            memoryDisplay: cachedUserConfig.memoryDisplay,
            mediaShowControls: cachedUserConfig.mediaShowControls,
            showAdjacentWorkspaces: cachedUserConfig.showAdjacentWorkspaces,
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

export function loadTrayMode(defaultMode = 'popover') {
  const cleanDefault = defaultMode === 'inline' ? 'inline' : 'popover';
  const storage = getStorage();
  try {
    const prevBase = storage?.getItem(KEY_TRAY_MODE_BASE);
    if (prevBase && prevBase !== cleanDefault) {
      storage.removeItem(KEY_TRAY_MODE);
      storage.setItem(KEY_TRAY_MODE_BASE, cleanDefault);
      return cleanDefault;
    }
    if (!prevBase) {
      storage?.setItem(KEY_TRAY_MODE_BASE, cleanDefault);
    }
    const saved = storage?.getItem(KEY_TRAY_MODE);
    if (saved === 'popover' || saved === 'inline') return saved;
  } catch {
    // Ignore storage failures.
  }
  return cleanDefault;
}

export function saveTrayMode(mode) {
  const clean = mode === 'inline' ? 'inline' : 'popover';
  const storage = getStorage();
  try {
    storage?.setItem(KEY_TRAY_MODE, clean);
    storage?.setItem(KEY_TRAY_MODE_BASE, cachedUserConfig.trayMode);
  } catch {
    // Ignore storage failures.
  }
  return clean;
}

function appearanceBaseSig(baseCfg = cachedUserConfig) {
  const cfg = baseCfg && typeof baseCfg === 'object' ? baseCfg : cachedUserConfig;
  const density = cfg.density === 'compact' ? 'compact' : 'regular';
  const font = cfg.font === 'sans' ? 'sans' : 'mono';
  const brand = typeof cfg.brandIcon === 'string' && cfg.brandIcon.trim() ? cfg.brandIcon.trim() : 'windows';
  return `${density}|${font}|${brand}`;
}

function sanitizeAppearanceOverrides(raw) {
  const o = raw && typeof raw === 'object' ? raw : {};
  const out = {};
  if (o.density === 'compact' || o.density === 'regular') out.density = o.density;
  if (o.font === 'sans' || o.font === 'mono') out.font = o.font;
  if (typeof o.brandIcon === 'string' && o.brandIcon.trim()) out.brandIcon = o.brandIcon.trim();
  return out;
}

export function loadAppearanceOverrides(baseCfg = cachedUserConfig) {
  const storage = getStorage();
  const curBase = appearanceBaseSig(baseCfg);
  try {
    const prevBase = storage?.getItem(KEY_APPEARANCE_BASE);
    if (prevBase && prevBase !== curBase) {
      storage.removeItem(KEY_APPEARANCE);
      storage.setItem(KEY_APPEARANCE_BASE, curBase);
      return {};
    }
    if (!prevBase) {
      storage?.setItem(KEY_APPEARANCE_BASE, curBase);
    }
    const raw = storage?.getItem(KEY_APPEARANCE);
    if (!raw) return {};
    return sanitizeAppearanceOverrides(JSON.parse(raw));
  } catch {
    return {};
  }
}

export function saveAppearanceOverrides(patch, baseCfg = cachedUserConfig) {
  const storage = getStorage();
  const prev = loadAppearanceOverrides(baseCfg);
  const next = sanitizeAppearanceOverrides({ ...prev, ...(patch || {}) });
  try {
    storage?.setItem(KEY_APPEARANCE, JSON.stringify(next));
    storage?.setItem(KEY_APPEARANCE_BASE, appearanceBaseSig(baseCfg));
  } catch {
    // Ignore storage failures.
  }
  return next;
}

export function resetAppearanceOverrides() {
  const storage = getStorage();
  try {
    storage?.removeItem(KEY_APPEARANCE);
  } catch {
    // Ignore storage failures.
  }
  return {};
}

export function broadcastMessage(msg) {
  try {
    syncChannel?.postMessage(msg);
  } catch {
    // Ignore channel errors.
  }
}

export function onBroadcastMessage(handler) {
  if (syncChannel) {
    syncChannel.addEventListener('message', e => handler(e.data));
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', e => {
      if (e.key === KEY_THEME) {
        handler({ type: 'THEME_CHANGED', theme: loadTheme() });
      } else if (e.key === KEY_TRAY_PREFS) {
        handler({ type: 'TRAY_PREFS_CHANGED', prefs: loadTrayPrefs() });
      } else if (e.key === 'atri-bar-focus-timer-v1') {
        handler({ type: 'TIMER_STATE_CHANGED' });
      } else if (e.key === KEY_APPEARANCE) {
        handler({ type: 'APPEARANCE_CHANGED', overrides: loadAppearanceOverrides() });
      }
    });
  }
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

export function loadTrayPrefs() {
  const defaults = {
    pinned: [],
    hidden: [],
    hideSystemIcons: cachedUserConfig.trayHideSystemIcons,
  };
  try {
    const raw = getStorage()?.getItem(KEY_TRAY_PREFS);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    const configHide = cachedUserConfig.trayHideSystemIcons;
    const baseChanged =
      typeof parsed.configHideSystemIcons === 'boolean' && parsed.configHideSystemIcons !== configHide;
    return {
      pinned: Array.isArray(parsed.pinned) ? parsed.pinned.slice(0, MAX_PINNED_TRAY) : [],
      hidden: Array.isArray(parsed.hidden) ? parsed.hidden : [],
      hideSystemIcons: baseChanged
        ? configHide
        : typeof parsed.hideSystemIcons === 'boolean'
          ? parsed.hideSystemIcons
          : configHide,
    };
  } catch {
    return defaults;
  }
}

export function saveTrayPrefs(prefs) {
  const clean = {
    pinned: Array.from(new Set(prefs.pinned ?? [])).slice(0, MAX_PINNED_TRAY),
    hidden: Array.from(new Set(prefs.hidden ?? [])),
    hideSystemIcons: Boolean(prefs.hideSystemIcons),
    configHideSystemIcons: cachedUserConfig.trayHideSystemIcons,
  };
  try {
    getStorage()?.setItem(KEY_TRAY_PREFS, JSON.stringify(clean));
  } catch {
    // Ignore storage failures.
  }
  broadcastMessage({ type: 'TRAY_PREFS_CHANGED', prefs: clean });
  return clean;
}

export function togglePinTrayKey(stableKey) {
  const prefs = loadTrayPrefs();
  const idx = prefs.pinned.indexOf(stableKey);
  if (idx >= 0) {
    prefs.pinned.splice(idx, 1);
  } else {
    prefs.hidden = prefs.hidden.filter(k => k !== stableKey);
    if (prefs.pinned.length >= MAX_PINNED_TRAY) {
      prefs.pinned.shift();
    }
    prefs.pinned.push(stableKey);
  }
  return saveTrayPrefs(prefs);
}

function loadOrderList() {
  try {
    const raw = getStorage()?.getItem(KEY_TRAY_ORDER);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(k => typeof k === 'string') : [];
  } catch {
    return [];
  }
}

function saveOrderList(list) {
  try {
    // Merge with latest persisted order so main-bar and tray-popover never clobber each other.
    const latest = loadOrderList();
    const merged = [...latest];
    const seen = new Set(latest);
    for (const key of list) {
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(key);
      }
    }
    getStorage()?.setItem(KEY_TRAY_ORDER, JSON.stringify(merged.slice(-160)));
  } catch {
    // Ignore storage failures.
  }
}

function hashBytes(bytes) {
  if (!bytes || bytes.length === 0) return '';
  let h = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i++) {
    h ^= bytes[i];
    h = Math.imul(h, 0x01000193);
  }
  return `${bytes.length.toString(16)}_${(h >>> 0).toString(16)}`;
}

function getIconHash(icon) {
  if (icon.iconHash) return String(icon.iconHash);
  if (icon.iconBytes && icon.iconBytes.length > 0) return hashBytes(icon.iconBytes);
  if (typeof icon.iconUrl === 'string' && !icon.iconUrl.startsWith('blob:')) return icon.iconUrl;
  return '';
}

function stripAdminPrefix(text) {
  return String(text ?? '')
    .replace(/^(administrator|管理员)\s*[:：]\s*/i, '')
    .trim();
}

export function deriveStableKey(tooltip, hash, id) {
  const tip = stripAdminPrefix(tooltip);
  if (tip) {
    const firstLine = tip.split(/[\r\n]+/)[0].replace(/\s+/g, ' ').trim();
    const appPart = firstLine.split(/\s+[-—–:：|]\s+/)[0].trim();
    const norm = (appPart || firstLine).toLowerCase().slice(0, 48);
    if (norm) return `app:${norm}`;
  }
  return hash ? `hash:${hash}` : `id:${id}`;
}

export function deriveTrayLabel(tooltip) {
  const tip = stripAdminPrefix(String(tooltip ?? '').replace(/\s+/g, ' ').trim());
  if (!tip) return '';
  const head = tip.split(/\s+[-—–|]\s+|[:：]\s*/)[0].trim();
  return head || tip;
}

export function computePopoverDimensions(itemCount) {
  const count = Math.max(1, itemCount);
  const cols = Math.min(5, count);
  const rows = Math.min(5, Math.ceil(count / cols));
  // Card: 8px padding each side + cols*36 + (cols-1)*4; Window shadow margins: 20px L/R, 8px T, 26px B
  const cardW = 16 + cols * 36 + (cols - 1) * 4;
  const cardH = 16 + rows * 36 + (rows - 1) * 4;
  return {
    cols,
    rows,
    width: Math.max(124, cardW + 40),
    height: Math.max(102, cardH + 34),
  };
}

export function createTrayProcessor(onVisibilityResolved) {
  const iconCache = new Map();
  const lastGoodById = new Map();
  const knownOrder = loadOrderList();
  const orderMap = new Map(knownOrder.map((k, idx) => [k, idx]));

  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 16;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  function ensureOrderIndex(stableKey) {
    let idx = orderMap.get(stableKey);
    if (idx === undefined) {
      idx = knownOrder.length;
      knownOrder.push(stableKey);
      orderMap.set(stableKey, idx);
      saveOrderList(knownOrder);
    }
    return idx;
  }

  function checkVisible(hash, url) {
    const entry = iconCache.get(hash);
    if (!entry || entry.checking || entry.visible !== null) return;
    entry.checking = true;

    const img = new Image();
    img.onload = () => {
      let visible = false;
      try {
        if (img.naturalWidth > 0 && img.naturalHeight > 0 && ctx) {
          ctx.clearRect(0, 0, 16, 16);
          ctx.drawImage(img, 0, 0, 16, 16);
          const data = ctx.getImageData(0, 0, 16, 16).data;
          for (let i = 3; i < data.length; i += 4) {
            if (data[i] > 10) {
              visible = true;
              break;
            }
          }
        } else {
          visible = img.naturalWidth > 0;
        }
      } catch {
        visible = img.naturalWidth > 0;
      }
      entry.visible = visible;
      entry.checking = false;
      if (visible) {
        onVisibilityResolved?.();
      }
    };
    img.onerror = () => {
      entry.visible = false;
      entry.checking = false;
    };
    img.src = url;
  }

  function sweepStaleCaches(now, activeHashes, activeIds) {
    for (const [id, rec] of lastGoodById.entries()) {
      if (!activeIds.has(id) && now - rec.lastSeenAt > LATCH_GC_TTL_MS) {
        lastGoodById.delete(id);
      }
    }
    for (const [hash, entry] of iconCache.entries()) {
      if (!activeHashes.has(hash) && !entry.checking && now - entry.lastSeenAt > ICON_GC_TTL_MS) {
        if (entry.owned && typeof entry.url === 'string' && entry.url.startsWith('blob:')) {
          try { URL.revokeObjectURL(entry.url); } catch {}
        }
        iconCache.delete(hash);
      }
    }
  }

  function createOwnedUrl(icon) {
    if (icon.iconBlob instanceof Blob && icon.iconBlob.size > 0) {
      return { url: URL.createObjectURL(icon.iconBlob), owned: true };
    }
    if (icon.iconBytes && icon.iconBytes.length > 0) {
      const bytes = icon.iconBytes instanceof Uint8Array ? icon.iconBytes : new Uint8Array(icon.iconBytes);
      const blob = new Blob([bytes], { type: 'image/png' });
      return { url: URL.createObjectURL(blob), owned: true };
    }
    if (typeof icon.iconUrl === 'string' && icon.iconUrl) {
      return { url: icon.iconUrl, owned: false };
    }
    return { url: '', owned: false };
  }

  return function processTrayIcons(rawIcons, prefs) {
    const now = Date.now();
    const activeHashes = new Set();
    const activeIds = new Set();
    const normalized = [];

    for (const icon of rawIcons ?? []) {
      const id = String(icon.id);
      activeIds.add(id);

      const rawMultilineTooltip = String(icon.tooltip ?? '').trim();
      const rawTooltip = rawMultilineTooltip.replace(/\s+/g, ' ').trim();
      const hash = getIconHash(icon);
      const hasBytes =
        Array.isArray(icon.iconBytes) || ArrayBuffer.isView(icon.iconBytes)
          ? icon.iconBytes.length > 0
          : Boolean(icon.iconBlob?.size || icon.iconUrl);

      let resolvedHash = '';
      let resolvedUrl = '';
      let resolvedTooltip = rawTooltip;
      let resolvedMultilineTooltip = rawMultilineTooltip;

      if (hash && hasBytes) {
        let entry = iconCache.get(hash);
        if (entry) {
          entry.lastSeenAt = now;
        } else {
          const { url, owned } = createOwnedUrl(icon);
          if (url) {
            entry = { url, owned, visible: null, checking: false, lastSeenAt: now };
            iconCache.set(hash, entry);
            checkVisible(hash, entry.url);
          }
        }

        // Strict verified-image gate: only render bitmaps proven non-blank & decodable.
        if (entry?.visible === true) {
          resolvedHash = hash;
          resolvedUrl = entry.url;
          activeHashes.add(hash);
          lastGoodById.set(id, {
            hash,
            url: entry.url,
            tooltip: rawTooltip || lastGoodById.get(id)?.tooltip || '',
            multilineTooltip: rawMultilineTooltip || lastGoodById.get(id)?.multilineTooltip || '',
            lastSeenAt: now,
          });
        } else {
          // Anti-blink latch: keep last known good owned bitmap while an icon blinks or validates.
          const latch = lastGoodById.get(id);
          if (latch && iconCache.get(latch.hash)?.visible === true) {
            latch.lastSeenAt = now;
            iconCache.get(latch.hash).lastSeenAt = now;
            activeHashes.add(latch.hash);
            resolvedHash = latch.hash;
            resolvedUrl = latch.url;
            if (!resolvedTooltip) resolvedTooltip = latch.tooltip;
            if (!resolvedMultilineTooltip) resolvedMultilineTooltip = latch.multilineTooltip || latch.tooltip;
          }
        }
      } else {
        const latch = lastGoodById.get(id);
        if (latch && iconCache.get(latch.hash)?.visible === true) {
          latch.lastSeenAt = now;
          iconCache.get(latch.hash).lastSeenAt = now;
          activeHashes.add(latch.hash);
          resolvedHash = latch.hash;
          resolvedUrl = latch.url;
          if (!resolvedTooltip) resolvedTooltip = latch.tooltip;
          if (!resolvedMultilineTooltip) resolvedMultilineTooltip = latch.multilineTooltip || latch.tooltip;
        }
      }

      if (!resolvedUrl) continue;

      const isSystem = Boolean(resolvedTooltip) && REDUNDANT_SYS_RE.test(resolvedTooltip);
      const stableKey = deriveStableKey(resolvedMultilineTooltip || resolvedTooltip, resolvedHash, id);

      normalized.push({
        id,
        hash: resolvedHash,
        url: resolvedUrl,
        tooltip: resolvedTooltip,
        label: deriveTrayLabel(resolvedTooltip),
        stableKey,
        isSystem,
      });
    }

    sweepStaleCaches(now, activeHashes, activeIds);

    // Conservative deduplication: only collapse dead/restarted clones sharing the same bitmap hash
    // and compatible tooltip (never collapse distinct apps or different bitmaps).
    const seenId = new Set();
    const hasNamedForHash = new Set();
    for (const item of normalized) {
      if (item.tooltip) hasNamedForHash.add(item.hash);
    }

    const deduped = [];
    const seenHashTip = new Set();
    for (let i = normalized.length - 1; i >= 0; i--) {
      const item = normalized[i];
      if (seenId.has(item.id)) continue;
      seenId.add(item.id);

      const normTip = item.tooltip.toLowerCase();
      if (!normTip && hasNamedForHash.has(item.hash)) continue;

      const cloneKey = `${item.hash}|${normTip}`;
      if (seenHashTip.has(cloneKey)) continue;
      seenHashTip.add(cloneKey);
      deduped.push(item);
    }
    deduped.reverse();

    // Stabilize ordering across ticks and restarts.
    for (const item of deduped) {
      item.order = ensureOrderIndex(item.stableKey);
    }
    deduped.sort((a, b) => a.order - b.order);

    const pinnedSet = new Set(prefs.pinned ?? []);
    const hiddenSet = new Set(prefs.hidden ?? []);

    const pinned = [];
    const overflow = [];
    const hidden = [];

    for (const item of deduped) {
      if (prefs.hideSystemIcons && item.isSystem && !pinnedSet.has(item.stableKey)) {
        continue;
      }
      if (hiddenSet.has(item.stableKey)) {
        hidden.push(item);
      } else if (pinnedSet.has(item.stableKey)) {
        pinned.push(item);
      } else {
        overflow.push(item);
      }
    }

    pinned.sort((a, b) => (prefs.pinned ?? []).indexOf(a.stableKey) - (prefs.pinned ?? []).indexOf(b.stableKey));

    return { all: deduped, pinned, overflow, hidden };
  };
}
