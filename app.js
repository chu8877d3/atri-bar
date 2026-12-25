import {
  configureNativeMetaProbe,
  formatWindowLabel,
  loadUserAppOverrides,
  renderAppIconSvg,
  resolveApp,
  resolveKnownAppName,
  setAppLocale,
} from './app-registry.js';
import {
  extractSessionProcHints,
  findMediaSourceWindow,
  getMediaSessionKey,
  getValidMediaSessions,
} from './media-utils.js';
import {
  THEMES,
  broadcastMessage,
  computePopoverDimensions,
  createTrayProcessor,
  getUserConfig,
  loadTheme,
  loadTrayMode,
  loadTrayPrefs,
  loadUserConfig,
  onBroadcastMessage,
  resolveLocale,
  saveTheme,
  saveTrayMode,
  togglePinTrayKey,
} from './tray-core.js';

const CLOCK_SEC_STORAGE_KEY = 'minimal-tonal-bar-clock-seconds';
const GPU_DETAIL_STORAGE_KEY = 'minimal-tonal-bar-gpu-detail';
const GPU_PAUSED_STORAGE_KEY = 'atri-bar-gpu-paused';
const MEM_GB_STORAGE_KEY = 'atri-bar-mem-gb';
const POPOVER_PREWARM_LOCK_KEY = 'atri-bar-popover-prewarm-lock';
const GPU_LEADER_LOCK_KEY = 'atri-bar-gpu-leader-v1';
const GPU_LEADER_TTL_MS = 12_000;
const WEEKDAYS_ZH = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
const WEEKDAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const SPARK_POINTS = 12;
const SPARK_W = 24;
const SPARK_H = 12;
const GPU_MAX_FAILURES = 3;
const BAR_ID = `bar-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

let userConfig = getUserConfig();
let currentLocale = resolveLocale(userConfig.locale);
let currentTheme = loadTheme();
let currentDensity = userConfig.density;
let currentFont = userConfig.font;
let trayMode = loadTrayMode(userConfig.trayMode);
let trayPrefs = loadTrayPrefs();
let showSeconds = loadStorage(CLOCK_SEC_STORAGE_KEY, '0') === '1';
let showGpuDetail = loadStorage(GPU_DETAIL_STORAGE_KEY, '0') === '1';
let gpuPaused = loadStorage(GPU_PAUSED_STORAGE_KEY, '0') === '1';
let showMemGb = (() => {
  const saved = loadStorage(MEM_GB_STORAGE_KEY, '');
  if (saved === '1') return true;
  if (saved === '0') return false;
  return userConfig.memoryDisplay === 'gb';
})();

let popoverAlive = false;
let popoverOpen = false;
let prewarmInFlight = false;
let pendingShowAfterReady = false;
let popoverToggleLock = 0;
let inlineTrayOpen = false;
let lastTrayCount = 0;
let lastFocusedWinId = null;

let toastTimer = null;
let lastOutput = null;
let lastGlazeWmRef = null;
const closedWindowIds = new Set();
let cpuHistory = [];
let gpuHistory = [];
let lastGpuData = null;
let gpuTimer = null;
let gpuPolling = false;
let gpuFailCount = 0;
let gpuDisabled = false;
let isOnBatteryPower = false;
let lastCpuSampleRef = null;
let zebarRef = null;
let windowById = new Map();
let trayItemById = new Map();

const processTray = createTrayProcessor(() => {
  if (lastOutput) renderSystray(lastOutput);
});

function loadStorage(key, fallback) {
  try {
    return window.localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

function saveStorage(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage failures in restricted webviews.
  }
}

function showToast(text) {
  const toast = document.getElementById('theme-toast');
  if (!toast) return;
  toast.textContent = text;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 1150);
}

function svg(body, size = 14, extraClass = '') {
  return `<svg class="svg-icon ${extraClass}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

const ICONS = {
  windows: `<svg class="svg-icon" width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <rect x="2.5" y="2.5" width="8.6" height="8.6" rx="1.6"/>
    <rect x="12.9" y="2.5" width="8.6" height="8.6" rx="1.6"/>
    <rect x="2.5" y="12.9" width="8.6" height="8.6" rx="1.6"/>
    <rect x="12.9" y="12.9" width="8.6" height="8.6" rx="1.6"/>
  </svg>`,
  chevronDown: svg('<polyline points="6 9 12 15 18 9"/>', 12, 'tray-chevron'),
  chevronLeft: svg('<polyline points="15 6 9 12 15 18"/>', 12, 'tray-chevron'),
  splitH: svg(
    '<rect x="3" y="4" width="18" height="16" rx="3"/><line x1="12" y1="4" x2="12" y2="20"/>',
    13,
  ),
  splitV: svg(
    '<rect x="3" y="4" width="18" height="16" rx="3"/><line x1="3" y1="12" x2="21" y2="12"/>',
    13,
  ),
  prev: svg(
    '<polygon points="19 20 9 12 19 4" fill="currentColor" stroke="none"/><line x1="5" y1="5" x2="5" y2="19" stroke-width="2.2"/>',
    10,
  ),
  next: svg(
    '<polygon points="5 4 15 12 5 20" fill="currentColor" stroke="none"/><line x1="19" y1="5" x2="19" y2="19" stroke-width="2.2"/>',
    10,
  ),
  play: svg('<polygon points="7 4 20 12 7 20" fill="currentColor" stroke="none"/>', 10),
  pause: svg(
    '<rect x="6" y="4" width="4" height="16" rx="1.2" fill="currentColor" stroke="none"/><rect x="14" y="4" width="4" height="16" rx="1.2" fill="currentColor" stroke="none"/>',
    10,
  ),
  volMute: svg(
    '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/>',
    13,
  ),
  volLow: svg('<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>', 13),
  volMid: svg(
    '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>',
    13,
  ),
  volHigh: svg(
    '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>',
    13,
  ),
  ethernet: svg(
    '<rect x="3" y="4" width="18" height="12" rx="2.5"/><path d="M8 20h8M12 16v4"/><line x1="7" y1="8" x2="7" y2="11"/><line x1="10.3" y1="8" x2="10.3" y2="11"/><line x1="13.7" y1="8" x2="13.7" y2="11"/><line x1="17" y1="8" x2="17" y2="11"/>',
    13,
  ),
  vpn: svg(
    '<path d="M12 3l7.5 3.3v5.4c0 4.6-3.2 8.2-7.5 9.6-4.3-1.4-7.5-5-7.5-9.6V6.3L12 3z"/><path d="M9.5 12l2 2 3.8-4"/>',
    13,
  ),
  wifiOff: svg(
    '<line x1="2" y1="2" x2="22" y2="22"/><path d="M8.5 16.5a5 5 0 0 1 7 0"/><path d="M2 8.8a15 15 0 0 1 4.17-2.65"/><path d="M10.7 5c2.9-.2 5.9.5 8.5 2"/><path d="M5 12.86a10 10 0 0 1 5.17-2.69"/><path d="M19 12.86a10 10 0 0 0-2-1.52"/><circle cx="12" cy="19.5" r="0.9" fill="currentColor" stroke="none"/>',
    13,
  ),
  sun: svg(
    '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"/>',
    13,
  ),
  moon: svg('<path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z"/>', 13),
  cloud: svg(
    '<path d="M17.5 19H7a4.5 4.5 0 0 1-.8-8.92A6 6 0 0 1 17.7 8.4a4.2 4.2 0 0 1-.2 10.6z"/>',
    13,
  ),
  rain: svg(
    '<path d="M17.5 15H7a4.5 4.5 0 0 1-.8-8.92A6 6 0 0 1 17.7 4.4a4.2 4.2 0 0 1-.2 10.6z"/><path d="M8.5 18.5l-1 2.5M12.5 18.5l-1 2.5M16.5 18.5l-1 2.5"/>',
    13,
  ),
  snow: svg(
    '<path d="M17.5 15H7a4.5 4.5 0 0 1-.8-8.92A6 6 0 0 1 17.7 4.4a4.2 4.2 0 0 1-.2 10.6z"/><circle cx="8.5" cy="19" r="0.9" fill="currentColor" stroke="none"/><circle cx="12.5" cy="20.2" r="0.9" fill="currentColor" stroke="none"/><circle cx="16.2" cy="18.8" r="0.9" fill="currentColor" stroke="none"/>',
    13,
  ),
  thunder: svg(
    '<path d="M17.5 15H7a4.5 4.5 0 0 1-.8-8.92A6 6 0 0 1 17.7 4.4a4.2 4.2 0 0 1-.2 10.6z"/><polyline points="12.5 15 10.2 19 13.4 19 11.4 22.5"/>',
    13,
  ),
};

function wifiIcon(strength) {
  const s = Number.isFinite(strength) ? strength : 0;
  const muted = 'stroke-opacity="0.26"';
  const dot = '<circle cx="12" cy="19.2" r="1.15" fill="currentColor" stroke="none"/>';
  const arc1 = `<path d="M8.53 16.11a6 6 0 0 1 6.95 0" ${s >= 25 ? '' : muted}/>`;
  const arc2 = `<path d="M5 12.55a11 11 0 0 1 14.08 0" ${s >= 50 ? '' : muted}/>`;
  const arc3 = `<path d="M1.42 9a16 16 0 0 1 21.16 0" ${s >= 78 ? '' : muted}/>`;
  return svg(arc3 + arc2 + arc1 + dot, 13);
}

function batteryIcon(percent, isCharging) {
  const pct = Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0));
  const fillW = Math.round((pct / 100) * 14 * 10) / 10;
  const boltColor = currentTheme === 'midnight' ? '#121820' : '#ffffff';
  const bolt = isCharging
    ? `<polyline points="11.4 7.4 8.9 12 11.8 12 9.5 16.6" stroke="${boltColor}" stroke-width="2" fill="none"/>`
    : '';
  const body = `
    <rect x="2" y="6.5" width="18" height="11" rx="3" stroke="currentColor" stroke-width="1.8" fill="none"/>
    <path d="M22 10.3v3.4" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>
    <rect x="4" y="8.5" width="${fillW}" height="7" rx="1.4" fill="currentColor" stroke="none"/>
    ${bolt}
  `;
  return svg(body, 15);
}

function escapeHtml(text) {
  return String(text ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatRate(bytesPerSec) {
  if (!Number.isFinite(bytesPerSec) || bytesPerSec < 1024) return '';
  const kb = bytesPerSec / 1024;
  if (kb < 1000) return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)}K`;
  const mb = kb / 1024;
  if (mb < 1000) return `${mb < 10 ? mb.toFixed(1) : Math.round(mb)}M`;
  return `${(mb / 1024).toFixed(1)}G`;
}

function formatDurationMs(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return '';
  const totalMin = Math.round(ms / 60000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function collectWindows(node, list = []) {
  if (!node) return list;
  if (node.type === 'window') {
    list.push(node);
    return list;
  }
  for (const child of node.children ?? []) {
    collectWindows(child, list);
  }
  return list;
}

function getWeatherIcon(status) {
  switch (status) {
    case 'clear_day': return ICONS.sun;
    case 'clear_night': return ICONS.moon;
    case 'cloudy_day':
    case 'cloudy_night': return ICONS.cloud;
    case 'light_rain_day':
    case 'light_rain_night':
    case 'heavy_rain_day':
    case 'heavy_rain_night': return ICONS.rain;
    case 'snow_day':
    case 'snow_night': return ICONS.snow;
    case 'thunder_day':
    case 'thunder_night': return ICONS.thunder;
    default: return ICONS.cloud;
  }
}

function buildSparkPaths(values) {
  const pts = values.length > 0 ? values : [0];
  const count = Math.max(2, pts.length);
  const stepX = SPARK_W / (count - 1);
  const coords = pts.map((v, i) => {
    const clamped = Math.max(0, Math.min(100, v));
    const x = i * stepX;
    const y = SPARK_H - 1.5 - (clamped / 100) * (SPARK_H - 3);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  if (coords.length === 1) {
    coords.push(`${SPARK_W.toFixed(1)},${coords[0].split(',')[1]}`);
  }
  const line = `M${coords.join(' L')}`;
  const area = `${line} L${SPARK_W.toFixed(1)},${SPARK_H.toFixed(1)} L0,${SPARK_H.toFixed(1)} Z`;
  return { line, area };
}

function applyAppearance(density, font) {
  currentDensity = density === 'compact' ? 'compact' : 'regular';
  currentFont = font === 'sans' ? 'sans' : 'mono';
  document.body.setAttribute('data-density', currentDensity);
  document.body.setAttribute('data-font', currentFont);
}

function applyTheme(themeId, notify = false, persist = true) {
  const valid = persist ? saveTheme(themeId) : (THEMES.find(t => t.id === themeId) ?? THEMES[0]);
  currentTheme = valid.id;
  document.body.setAttribute('data-theme', currentTheme);

  const batEl = document.getElementById('mod-battery');
  if (batEl) batEl.dataset.sig = '';
  if (lastOutput) renderBattery(lastOutput);
  if (notify) showToast(valid.label);
}

function cycleTheme() {
  const idx = THEMES.findIndex(t => t.id === currentTheme);
  const next = THEMES[(idx + 1) % THEMES.length];
  applyTheme(next.id, true, true);
}

function updateClock() {
  const now = new Date();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const wd = (currentLocale === 'zh' ? WEEKDAYS_ZH : WEEKDAYS_EN)[now.getDay()];
  const hh = String(now.getHours()).padStart(2, '0');
  const mi = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');

  const dateEl = document.getElementById('clock-date');
  const timeEl = document.getElementById('clock-time');
  const dateText = currentLocale === 'zh' ? `${mm}/${dd} ${wd}` : `${wd} ${mm}/${dd}`;
  if (dateEl && dateEl.textContent !== dateText) dateEl.textContent = dateText;
  if (timeEl) {
    const html = showSeconds
      ? `${hh}<span class="clock-colon">:</span>${mi}<span class="clock-colon">:</span>${ss}`
      : `${hh}<span class="clock-colon">:</span>${mi}`;
    if (timeEl.dataset.sig !== html) {
      timeEl.dataset.sig = html;
      timeEl.innerHTML = html;
    }
  }
}

function renderLeft(output) {
  const wm = output.glazewm;
  const wsEl = document.getElementById('workspaces');
  const controlsEl = document.getElementById('wm-controls');
  const divWin = document.getElementById('divider-window');
  const listEl = document.getElementById('window-list');

  if (!wm) {
    wsEl.innerHTML = '';
    wsEl.dataset.sig = '';
    controlsEl.innerHTML = '';
    controlsEl.dataset.sig = '';
    listEl.innerHTML = '';
    listEl.dataset.sig = '';
    divWin.classList.add('hidden');
    listEl.classList.add('hidden');
    windowById.clear();
    return;
  }

  if (wm !== lastGlazeWmRef) {
    lastGlazeWmRef = wm;
    if (closedWindowIds.size > 0) {
      const liveIds = new Set((wm.allWindows ?? []).map(w => w.id));
      for (const id of Array.from(closedWindowIds)) {
        if (!liveIds.has(id) || wm.focusedContainer?.id === id) {
          closedWindowIds.delete(id);
        }
      }
    }
  }

  const workspaces = wm.currentWorkspaces ?? [];
  const activeWs = wm.displayedWorkspace ?? wm.focusedWorkspace ?? workspaces.find(w => w.isDisplayed || w.hasFocus);

  let displayWorkspaces = workspaces;
  if (userConfig.showAdjacentWorkspaces && activeWs && /^[1-9]\d*$/.test(String(activeWs.name))) {
    const curNum = Number(activeWs.name);
    const allKnownNames = new Set(
      [...workspaces, ...(wm.allWorkspaces ?? [])].map(w => String(w.name)),
    );
    let maxWs = 9;
    for (const name of allKnownNames) {
      if (/^[1-9]\d*$/.test(name)) {
        const n = Number(name);
        if (n > maxWs) maxWs = n;
      }
    }

    const extras = [];
    for (const neighbor of [curNum - 1, curNum + 1]) {
      if (neighbor >= 1 && neighbor <= maxWs && !allKnownNames.has(String(neighbor))) {
        extras.push({
          name: String(neighbor),
          displayName: null,
          hasFocus: false,
          isDisplayed: false,
          isVirtualEmpty: true,
          children: [],
        });
      }
    }

    if (extras.length > 0) {
      const combined = [...workspaces, ...extras];
      const allNumeric = combined.every(w => /^[1-9]\d*$/.test(String(w.name)));
      if (allNumeric) {
        combined.sort((a, b) => Number(a.name) - Number(b.name));
        displayWorkspaces = combined;
      } else {
        const out = [];
        const prevExtra = extras.find(e => Number(e.name) === curNum - 1);
        const nextExtra = extras.find(e => Number(e.name) === curNum + 1);
        for (const ws of workspaces) {
          if (ws.name === activeWs.name && prevExtra) out.push(prevExtra);
          out.push(ws);
          if (ws.name === activeWs.name && nextExtra) out.push(nextExtra);
        }
        displayWorkspaces = out;
      }
    }
  }

  const wsMeta = displayWorkspaces.map(ws => {
    const wins = ws.isVirtualEmpty ? [] : collectWindows(ws).filter(w => !closedWindowIds.has(w.id));
    const seenIconKeys = new Set();
    const uniqueApps = [];
    for (const w of wins) {
      const app = resolveApp(w);
      const iconSig = app.iconKind === 'vector' ? `v:${app.iconType}` : `m:${app.monogram}`;
      if (!seenIconKeys.has(iconSig)) {
        seenIconKeys.add(iconSig);
        uniqueApps.push({ app, iconSig });
      }
    }
    const appNames = wins.map(w => resolveApp(w).name);
    return { ws, wins, uniqueApps, appNames };
  });

  const wsSig = wsMeta
    .map(
      ({ ws, wins, uniqueApps, appNames }) =>
        `${ws.name}:${ws.displayName ?? ''}:${ws.hasFocus ? 1 : 0}:${ws.isDisplayed ? 1 : 0}:${ws.isVirtualEmpty ? 1 : 0}:${wins.length}:${uniqueApps.map(u => u.iconSig).join(',')}:${appNames.join(',')}`,
    )
    .join('|');

  if (wsEl.dataset.sig !== wsSig) {
    wsEl.dataset.sig = wsSig;
    wsEl.innerHTML = wsMeta
      .map(({ ws, uniqueApps, appNames }) => {
        const classes = ['workspace'];
        if (ws.hasFocus) classes.push('focused');
        if (ws.isDisplayed) classes.push('displayed');
        if (ws.isVirtualEmpty) classes.push('empty');
        const label = escapeHtml(ws.displayName ?? ws.name);
        const nameAttr = escapeHtml(ws.name);
        const visibleApps = uniqueApps.slice(0, 2);
        const extraCount = Math.max(0, uniqueApps.length - 2);
        const iconsHtml =
          visibleApps.length > 0
            ? `<span class="ws-icons">${visibleApps.map(u => renderAppIconSvg(u.app, 10)).join('')}${extraCount > 0 ? `<span class="ws-more">+${extraCount}</span>` : ''}</span>`
            : '';
        const namesTip = appNames.filter(Boolean).join(', ');
        const tip = ws.isVirtualEmpty
          ? `Workspace ${ws.name} (Empty)`
          : namesTip
            ? `Workspace ${ws.name}: ${namesTip}`
            : `Workspace ${ws.name}`;
        return `<button type="button" class="${classes.join(' ')}" data-ws="${nameAttr}" title="${escapeHtml(tip)}"><span>${label}</span>${iconsHtml}</button>`;
      })
      .join('');
  }

  const modeSig = (wm.bindingModes ?? []).map(m => `${m.name}:${m.displayName ?? ''}`).join('|');
  const ctrlSig = `${wm.isPaused ? 1 : 0}|${modeSig}|${wm.tilingDirection ?? ''}`;
  if (controlsEl.dataset.sig !== ctrlSig) {
    controlsEl.dataset.sig = ctrlSig;
    const ctrlParts = [];
    if (wm.isPaused) {
      ctrlParts.push(
        '<button type="button" class="wm-badge paused" data-wm-cmd="wm-toggle-pause" title="Resume GlazeWM">PAUSED</button>',
      );
    }
    for (const mode of wm.bindingModes ?? []) {
      const modeName = escapeHtml(mode.name);
      const modeLabel = escapeHtml(mode.displayName ?? mode.name);
      ctrlParts.push(
        `<button type="button" class="wm-badge mode" data-wm-cmd="wm-disable-binding-mode --name ${modeName}" title="Exit ${modeLabel} mode">${modeLabel}</button>`,
      );
    }
    const splitIcon = wm.tilingDirection === 'horizontal' ? ICONS.splitH : ICONS.splitV;
    const splitTitle = wm.tilingDirection === 'horizontal' ? 'Tiling: Horizontal (click to toggle)' : 'Tiling: Vertical (click to toggle)';
    ctrlParts.push(
      `<button type="button" class="icon-btn" data-wm-cmd="toggle-tiling-direction" title="${splitTitle}">${splitIcon}</button>`,
    );
    controlsEl.innerHTML = ctrlParts.join('');
  }

  let activeWindows = collectWindows(activeWs).filter(w => !closedWindowIds.has(w.id));
  if (
    activeWindows.length === 0 &&
    wm.focusedContainer?.type === 'window' &&
    !closedWindowIds.has(wm.focusedContainer.id) &&
    activeWs &&
    wm.focusedWorkspace?.id === activeWs.id
  ) {
    activeWindows = [wm.focusedContainer];
  }

  windowById = new Map(activeWindows.map(w => [w.id, w]));

  if (activeWindows.length === 0) {
    listEl.dataset.sig = '';
    listEl.innerHTML = '';
    divWin.classList.add('hidden');
    listEl.classList.add('hidden');
    return;
  }

  const resolvedList = activeWindows.map(w => ({ win: w, app: resolveApp(w) }));
  const appCounts = new Map();
  for (const { app } of resolvedList) {
    appCounts.set(app.id, (appCounts.get(app.id) ?? 0) + 1);
  }

  const focusedId = wm.focusedContainer?.id;
  if (focusedId && focusedId !== lastFocusedWinId) {
    const hadPrev = lastFocusedWinId !== null;
    lastFocusedWinId = focusedId;
    if (hadPrev && popoverOpen) {
      broadcastMessage({ type: 'HIDE_TRAY_POPOVER', barId: BAR_ID });
    }
  }
  const renderedMeta = resolvedList.map(({ win, app }) => {
    const dupCount = appCounts.get(app.id) ?? 1;
    const label = formatWindowLabel(win, app, dupCount);
    const isFocused = Boolean(win.hasFocus || (focusedId && win.id === focusedId));
    const stateType = win.state?.type ?? 'tiling';
    return { win, app, label, isFocused, stateType };
  });

  const winSig = renderedMeta
    .map(m => `${m.win.id}:${m.isFocused ? 1 : 0}:${m.stateType}:${m.label}:${m.win.title ?? ''}:${m.app.iconKind}:${m.app.iconType}:${m.app.monogram}`)
    .join('|');

  const widths = currentDensity === 'compact' ? [148, 108, 84, 70] : [185, 136, 104, 84];
  const maxW = widths[Math.min(widths.length - 1, Math.max(0, activeWindows.length - 1))];
  listEl.style.setProperty('--win-max-w', `${maxW}px`);

  if (listEl.dataset.sig !== winSig) {
    listEl.dataset.sig = winSig;
    listEl.innerHTML = renderedMeta
      .map(({ win, app, label, isFocused, stateType }) => {
        const classes = ['win-item'];
        if (isFocused) classes.push('focused');
        if (stateType === 'minimized') classes.push('minimized');

        const tip = [
          win.title || app.name,
          `${app.name} · ${stateType}`,
          'Left-click focus/min · Middle-click close · Right-click float',
        ].join('\n');

        return `<button type="button" class="${classes.join(' ')}" data-win-id="${escapeHtml(win.id)}" title="${escapeHtml(tip)}">${renderAppIconSvg(app, 13)}<span class="win-title">${escapeHtml(label)}</span></button>`;
      })
      .join('');
  }

  divWin.classList.remove('hidden');
  listEl.classList.remove('hidden');
}

function reconcileTrayButtons(containerEl, items, tipSuffix = '') {
  const sig = items.map(i => `${i.id}:${i.hash}:${i.url}:${i.tooltip}`).join('|');
  if (containerEl.dataset.sig === sig) return;
  containerEl.dataset.sig = sig;

  const existing = new Map();
  for (const child of Array.from(containerEl.children)) {
    existing.set(child.dataset.trayId, child);
  }

  const nodes = [];
  for (const item of items) {
    let btn = existing.get(item.id);
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tray-item';
      btn.dataset.trayId = item.id;
      const img = document.createElement('img');
      img.alt = '';
      btn.appendChild(img);
    }
    btn.title = tipSuffix ? `${item.tooltip || item.label}\n${tipSuffix}` : (item.tooltip || item.label || '');
    const img = btn.firstElementChild;
    if (img && (img.dataset.hash !== item.hash || img.src !== item.url)) {
      img.dataset.hash = item.hash;
      img.src = item.url;
    }
    nodes.push(btn);
  }
  containerEl.replaceChildren(...nodes);
}

function updateInlineTrayFades() {
  const el = document.getElementById('tray-inline');
  if (!el || trayMode !== 'inline' || !inlineTrayOpen) {
    el?.classList.remove('fade-left', 'fade-right');
    return;
  }
  const maxScroll = el.scrollWidth - el.clientWidth;
  if (maxScroll <= 2) {
    el.classList.remove('fade-left', 'fade-right');
    return;
  }
  el.classList.toggle('fade-left', el.scrollLeft > 2);
  el.classList.toggle('fade-right', el.scrollLeft < maxScroll - 2);
}

function renderSystray(output) {
  const wrap = document.getElementById('mod-systray');
  const pinnedEl = document.getElementById('tray-pinned');
  const inlineEl = document.getElementById('tray-inline');
  const toggleBtn = document.getElementById('btn-tray-toggle');
  const rawIcons = output.systray?.icons ?? [];

  if (rawIcons.length === 0) {
    wrap.classList.add('hidden');
    trayItemById.clear();
    lastTrayCount = 0;
    return;
  }

  const { pinned, overflow } = processTray(rawIcons, trayPrefs);
  const allVisible = [...pinned, ...overflow];
  lastTrayCount = allVisible.length;

  if (allVisible.length === 0) {
    wrap.classList.add('hidden');
    trayItemById.clear();
    return;
  }

  wrap.classList.remove('hidden');
  wrap.classList.toggle('mode-inline', trayMode === 'inline');
  wrap.classList.toggle('mode-popover', trayMode === 'popover');
  wrap.classList.toggle('popover-open', trayMode === 'popover' && popoverOpen);
  wrap.classList.toggle('inline-open', trayMode === 'inline' && inlineTrayOpen);

  trayItemById = new Map(allVisible.map(i => [i.id, i]));

  const unpinHint = currentLocale === 'zh' ? '中键取消置顶' : 'Middle-click to unpin';
  if (trayMode === 'popover') {
    reconcileTrayButtons(pinnedEl, pinned, unpinHint);
    reconcileTrayButtons(inlineEl, []);
  } else {
    reconcileTrayButtons(pinnedEl, pinned, unpinHint);
    reconcileTrayButtons(inlineEl, overflow);
    requestAnimationFrame(updateInlineTrayFades);
  }

  const showCount = userConfig.trayShowCount && overflow.length > 0 && !(trayMode === 'inline' && inlineTrayOpen);
  const chevron = trayMode === 'inline' ? ICONS.chevronLeft : ICONS.chevronDown;
  const countText = showCount ? String(overflow.length) : '';
  const isOpen = trayMode === 'popover' ? popoverOpen : inlineTrayOpen;

  if (isOpen && trayMode === 'popover') {
    toggleBtn.removeAttribute('title');
  } else if (currentLocale === 'zh') {
    toggleBtn.title =
      trayMode === 'popover'
        ? '系统托盘（右键切换顶栏内展开）'
        : '展开/收起系统托盘（右键切换悬浮面板）';
  } else {
    toggleBtn.title =
      trayMode === 'popover'
        ? 'System tray (right-click for inline drawer)'
        : 'Toggle system tray (right-click for floating popover)';
  }

  const toggleSig = `${trayMode}|${countText}|${isOpen ? 1 : 0}`;
  if (toggleBtn.dataset.sig !== toggleSig) {
    toggleBtn.dataset.sig = toggleSig;
    toggleBtn.innerHTML = countText ? `${chevron}<span class="tray-count">${countText}</span>` : chevron;
  }
}

let selectedMediaKey = null;
let prevPlayingMediaKeys = new Set();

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

function renderMedia(output) {
  const media = output.media;
  const sessions = getValidMediaSessions(media);
  const capsule = document.getElementById('media-capsule');
  const divider = document.getElementById('divider-media');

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
  const sourceWin = findMediaSourceWindow(smtcSession, output.glazewm?.allWindows);
  const sourceName = resolveMediaSourceName(smtcSession, sourceWin);
  const sourceHeader = sourceName
    ? sessions.length > 1
      ? `${sourceName} (${sessionIdx + 1}/${sessions.length})`
      : sourceName
    : sessions.length > 1
      ? `Source ${sessionIdx + 1}/${sessions.length}`
      : '';
  const hintParts = [];
  if (sourceWin) hintParts.push('Left-click focus');
  if (sessions.length > 1) hintParts.push('Right-click switch');
  const secondLine = [sourceHeader, ...hintParts].filter(Boolean).join(' · ');
  const tip = secondLine ? `${label}\n${secondLine}` : label;
  const sourceWinId = sourceWin?.id ?? '';
  const sig = `smtc|${selectedMediaKey}|${label}|${isPlaying ? 1 : 0}|${sessionIdx}/${sessions.length}|${sourceName}|${sourceWinId}`;
  if (capsule.dataset.sig !== sig) {
    capsule.dataset.sig = sig;
    capsule.className = sourceWinId ? 'media-capsule can-focus' : 'media-capsule';
    capsule.dataset.sessionId = sessionId;
    if (sourceWinId) capsule.dataset.playerWinId = sourceWinId;
    else delete capsule.dataset.playerWinId;
    const playingClass = isPlaying ? 'playing' : '';
    const playBtnIcon = isPlaying ? ICONS.pause : ICONS.play;
    const playBtnTitle = isPlaying ? 'Pause' : 'Play';

    capsule.innerHTML = `
      <span class="eq-bars ${playingClass}" aria-hidden="true"><span></span><span></span><span></span></span>
      <span class="media-text" title="${escapeHtml(tip)}">${escapeHtml(label)}</span>
      <span class="media-actions">
        <button type="button" class="media-btn" data-media="prev" title="Previous">${ICONS.prev}</button>
        <button type="button" class="media-btn" data-media="toggle" title="${playBtnTitle}">${playBtnIcon}</button>
        <button type="button" class="media-btn" data-media="next" title="Next">${ICONS.next}</button>
      </span>
    `;
  }
  capsule.classList.remove('hidden');
  divider.classList.remove('hidden');
}

function renderAudio(output) {
  const el = document.getElementById('mod-audio');
  const dev = output.audio?.defaultPlaybackDevice;
  if (!dev || !Number.isFinite(dev.volume)) {
    el.dataset.sig = '';
    el.classList.add('hidden');
    return;
  }

  const vol = Math.max(0, Math.min(100, Math.round(dev.volume)));
  const isMuted = Boolean(dev.isMuted);
  const sig = `${dev.name ?? ''}|${vol}|${isMuted ? 1 : 0}`;
  if (el.dataset.sig === sig) return;
  el.dataset.sig = sig;

  let icon = ICONS.volHigh;
  if (isMuted || vol === 0) {
    icon = isMuted ? ICONS.volMute : ICONS.volLow;
  } else if (vol < 35) {
    icon = ICONS.volLow;
  } else if (vol < 70) {
    icon = ICONS.volMid;
  }

  el.className = `module interactive ${isMuted ? 'muted' : 'state-blush'}`;
  el.title = `${dev.name ?? 'Audio'}: ${isMuted ? 'Muted' : `${vol}%`} (Click mute, scroll adjust)`;
  const barWidth = isMuted ? 0 : vol;
  el.innerHTML = `${icon}<span class="vol-track"><span class="vol-fill" style="width:${barWidth}%"></span></span><span class="vol-val">${isMuted ? 'MUTE' : `${vol}%`}</span>`;
}

function renderNetwork(output) {
  const el = document.getElementById('mod-network');
  const net = output.network;
  if (!net) {
    el.dataset.sig = '';
    el.classList.add('hidden');
    return;
  }

  const iface = net.defaultInterface;
  const gw = net.defaultGateway;
  const type = iface?.type;
  const nameHint = `${iface?.friendlyName ?? ''} ${iface?.name ?? ''}`.toUpperCase();

  let icon = ICONS.wifiOff;
  let tag = 'OFF';
  let stateClass = 'state-bad';
  const strength = gw?.signalStrength ?? 0;

  if (type === 'ethernet') {
    icon = ICONS.ethernet;
    tag = 'ETH';
    stateClass = 'state-accent';
  } else if (type === 'proprietary_virtual' || type === 'tunnel') {
    icon = ICONS.vpn;
    tag = nameHint.includes('META') || nameHint.includes('CLASH') || nameHint.includes('TUN') ? 'TUN' : 'VPN';
    stateClass = 'state-accent';
  } else if (type === 'wifi') {
    icon = wifiIcon(strength);
    tag = gw?.ssid || `${strength}%`;
    stateClass = strength >= 50 ? 'state-accent' : 'state-warn';
  } else if (iface && type && type !== 'loopback') {
    icon = ICONS.ethernet;
    tag = type === 'wwan' || type === 'wimax' ? 'CELL' : 'NET';
    stateClass = 'state-accent';
  }

  const rxBytes = net.traffic?.received?.bytes ?? 0;
  const txBytes = net.traffic?.transmitted?.bytes ?? 0;
  const rxStr = formatRate(rxBytes);
  const txStr = formatRate(txBytes);
  const speedText = rxStr ? `↓${rxStr}` : '↓0K';
  const speedClass = rxStr ? 'net-speed' : 'net-speed idle';

  const sig = `${type ?? ''}|${tag}|${strength}|${speedText}|${txStr}|${iface?.friendlyName ?? ''}`;
  if (el.dataset.sig === sig) return;
  el.dataset.sig = sig;

  const tipParts = [iface?.friendlyName || iface?.name || type || 'No network'];
  if (gw?.ssid) tipParts.push(`SSID: ${gw.ssid} (${strength}%)`);
  if (rxStr) tipParts.push(`Down: ${rxStr}/s`);
  if (txStr) tipParts.push(`Up: ${txStr}/s`);

  el.className = `module ${stateClass}`;
  el.title = tipParts.join('\n');
  el.innerHTML = `${icon}<span class="net-tag">${escapeHtml(tag)}</span><span class="${speedClass}">${speedText}</span>`;
}

function renderMemory(output) {
  const el = document.getElementById('mod-memory');
  const mem = output.memory;
  if (!mem || !Number.isFinite(mem.usage)) {
    el.dataset.sig = '';
    el.classList.add('hidden');
    return;
  }

  const pct = Math.max(0, Math.min(100, Math.round(mem.usage)));
  const lit = Math.max(1, Math.min(5, Math.round(pct / 20)));
  const state = pct >= 88 ? 'state-bad pulse' : pct >= 74 ? 'state-warn' : '';
  const usedGb = Number.isFinite(mem.usedMemory) ? (mem.usedMemory / 1073741824).toFixed(1) : null;
  const totalGb = Number.isFinite(mem.totalMemory) ? (mem.totalMemory / 1073741824).toFixed(1) : null;
  const displayGb = showMemGb && usedGb !== null;
  const valueText = displayGb ? `${usedGb}G` : `${pct}%`;

  const sig = `${pct}|${usedGb ?? ''}|${totalGb ?? ''}|${displayGb ? 1 : 0}`;
  if (el.dataset.sig === sig) return;
  el.dataset.sig = sig;

  el.className = `module interactive ${state}`.trim();
  const baseTip = usedGb && totalGb ? `RAM: ${usedGb} / ${totalGb} GB (${pct}%)` : `RAM: ${pct}%`;
  el.title = `${baseTip}\nClick to toggle % / GB`;

  const existingCells = el.querySelectorAll('.seg-cell');
  const valEl = el.querySelector('.mem-val');
  if (existingCells.length === 5 && valEl) {
    existingCells.forEach((cell, idx) => cell.classList.toggle('on', idx < lit));
    valEl.className = `mem-val pct-val${displayGb ? ' gb-val' : ''}`;
    valEl.textContent = valueText;
    return;
  }

  const cells = Array.from({ length: 5 }, (_, idx) => `<span class="seg-cell ${idx < lit ? 'on' : ''}"></span>`).join('');
  el.innerHTML = `<span class="hud-tag">MEM</span><span class="seg-bar" aria-hidden="true">${cells}</span><span class="mem-val pct-val${displayGb ? ' gb-val' : ''}">${valueText}</span>`;
}

function renderCpu(output, recordHistory = true) {
  const el = document.getElementById('mod-cpu');
  const cpu = output.cpu;
  if (!cpu || !Number.isFinite(cpu.usage)) {
    el.classList.add('hidden');
    return;
  }

  const pct = Math.max(0, Math.min(100, Math.round(cpu.usage)));
  if (recordHistory) {
    if (cpuHistory.length === 0) {
      cpuHistory = Array.from({ length: SPARK_POINTS }, () => pct);
    } else {
      cpuHistory.push(pct);
      if (cpuHistory.length > SPARK_POINTS) cpuHistory.shift();
    }
  }

  const state = pct >= 85 ? 'state-bad pulse' : pct >= 60 ? 'state-warn' : 'state-accent';
  const { line, area } = buildSparkPaths(cpuHistory);

  el.className = `module ${state}`;
  el.title = `CPU Usage: ${pct}%`;

  const areaEl = el.querySelector('.spark-area');
  const lineEl = el.querySelector('.spark-line');
  const valEl = el.querySelector('.cpu-val');
  if (areaEl && lineEl && valEl) {
    areaEl.setAttribute('d', area);
    lineEl.setAttribute('d', line);
    valEl.textContent = `${pct}%`;
    return;
  }

  el.innerHTML = `
    <span class="hud-tag">CPU</span>
    <svg class="spark-svg" viewBox="0 0 ${SPARK_W} ${SPARK_H}" aria-hidden="true">
      <path class="spark-area" d="${area}"></path>
      <path class="spark-line" d="${line}"></path>
    </svg>
    <span class="cpu-val pct-val">${pct}%</span>
  `;
}

function renderGpu(gpu, recordHistory = true) {
  const el = document.getElementById('mod-gpu');
  if (!gpu || !Number.isFinite(gpu.usage)) {
    el.classList.add('hidden');
    return;
  }

  lastGpuData = gpu;
  const pct = Math.max(0, Math.min(100, Math.round(gpu.usage)));
  if (recordHistory) {
    if (gpuHistory.length === 0) {
      gpuHistory = Array.from({ length: SPARK_POINTS }, () => pct);
    } else {
      gpuHistory.push(pct);
      if (gpuHistory.length > SPARK_POINTS) gpuHistory.shift();
    }
  }

  const hot = Number.isFinite(gpu.temp) && gpu.temp >= 86;
  const warm = Number.isFinite(gpu.temp) && gpu.temp >= 78;
  const state = pct >= 90 || hot ? 'state-bad pulse' : pct >= 70 || warm ? 'state-warn' : 'state-blush';
  const { line, area } = buildSparkPaths(gpuHistory);

  const tipParts = [gpu.name || 'GPU', `Load: ${pct}%`];
  if (Number.isFinite(gpu.memUsed) && Number.isFinite(gpu.memTotal) && gpu.memTotal > 0) {
    tipParts.push(`VRAM: ${(gpu.memUsed / 1024).toFixed(1)} / ${(gpu.memTotal / 1024).toFixed(1)} GB`);
  }
  if (Number.isFinite(gpu.temp)) tipParts.push(`Temp: ${Math.round(gpu.temp)}°C`);
  if (gpuPaused) {
    tipParts.push('Polling paused (right-click to resume)');
  } else if (isOnBatteryPower) {
    tipParts.push(`Battery power saver (${userConfig.gpuBatteryPollSec}s poll) · Right-click to pause`);
  } else {
    tipParts.push('Click toggle temp · Right-click pause polling');
  }

  const extraText = showGpuDetail && Number.isFinite(gpu.temp) ? `${Math.round(gpu.temp)}°` : '';

  el.className = `module interactive ${state}${gpuPaused ? ' gpu-paused' : ''}`;
  el.title = tipParts.join('\n');

  const areaEl = el.querySelector('.spark-area');
  const lineEl = el.querySelector('.spark-line');
  const valEl = el.querySelector('.gpu-val');
  const extraEl = el.querySelector('.gpu-extra');
  if (areaEl && lineEl && valEl && extraEl) {
    areaEl.setAttribute('d', area);
    lineEl.setAttribute('d', line);
    valEl.textContent = `${pct}%`;
    extraEl.textContent = extraText;
    extraEl.classList.toggle('hidden', !extraText);
    return;
  }

  el.innerHTML = `
    <span class="hud-tag">GPU</span>
    <svg class="spark-svg" viewBox="0 0 ${SPARK_W} ${SPARK_H}" aria-hidden="true">
      <path class="spark-area" d="${area}"></path>
      <path class="spark-line" d="${line}"></path>
    </svg>
    <span class="gpu-val pct-val">${pct}%</span>
    <span class="gpu-extra ${extraText ? '' : 'hidden'}">${escapeHtml(extraText)}</span>
  `;
}

function parseNvidiaLine(rawLine) {
  const line = String(rawLine ?? '').trim();
  if (!line) return null;
  const parts = line.split(',').map(s => s.trim());
  if (parts.length < 4) return null;
  const usage = Number(parts[0]);
  const memUsed = Number(parts[1]);
  const memTotal = Number(parts[2]);
  const temp = Number(parts[3]);
  const name = parts.slice(4).join(', ');
  if (!Number.isFinite(usage)) return null;
  return { usage, memUsed, memTotal, temp, name };
}

function claimGpuLeaderLease() {
  try {
    const now = Date.now();
    const raw = window.localStorage.getItem(GPU_LEADER_LOCK_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.barId && parsed.barId !== BAR_ID && Number(parsed.expiresAt) > now) {
        return false;
      }
    }
    const ttl = Math.max(GPU_LEADER_TTL_MS, (userConfig.gpuBatteryPollSec + 5) * 1000);
    window.localStorage.setItem(GPU_LEADER_LOCK_KEY, JSON.stringify({ barId: BAR_ID, expiresAt: now + ttl }));
    return true;
  } catch {
    return true;
  }
}

function releaseGpuLeaderLease() {
  try {
    const raw = window.localStorage.getItem(GPU_LEADER_LOCK_KEY);
    if (raw && JSON.parse(raw)?.barId === BAR_ID) {
      window.localStorage.removeItem(GPU_LEADER_LOCK_KEY);
    }
  } catch {
    // Ignore storage errors.
  }
}

function clearGpuDisplay() {
  lastGpuData = null;
  gpuHistory = [];
  const el = document.getElementById('mod-gpu');
  if (el) {
    el.className = 'module interactive hidden';
    el.innerHTML = '';
    el.title = '';
  }
}

function scheduleNextGpuPoll() {
  clearTimeout(gpuTimer);
  if (gpuDisabled || gpuPaused || !zebarRef) return;
  const delayMs = isOnBatteryPower ? userConfig.gpuBatteryPollSec * 1000 : 3000;
  gpuTimer = setTimeout(pollGpuOnce, delayMs);
}

async function pollGpuOnce() {
  if (gpuPolling || gpuDisabled || gpuPaused || !zebarRef?.shellExec) return;
  if (!claimGpuLeaderLease()) {
    scheduleNextGpuPoll();
    return;
  }
  gpuPolling = true;
  const queryArgs = [
    '--query-gpu=utilization.gpu,memory.used,memory.total,temperature.gpu,name',
    '--format=csv,noheader,nounits',
  ];

  let parsed = null;
  try {
    const res = await zebarRef.shellExec('nvidia-smi', queryArgs);
    const lines = String(res?.stdout ?? '').split(/\r?\n/);
    for (const line of lines) {
      parsed = parseNvidiaLine(line);
      if (parsed) break;
    }
  } catch {
    parsed = null;
  } finally {
    gpuPolling = false;
  }

  if (parsed) {
    gpuFailCount = 0;
    renderGpu(parsed, true);
    broadcastMessage({ type: 'GPU_DATA', barId: BAR_ID, data: parsed });
    scheduleNextGpuPoll();
  } else {
    gpuFailCount += 1;
    if (gpuFailCount >= GPU_MAX_FAILURES) {
      gpuDisabled = true;
      clearTimeout(gpuTimer);
      clearGpuDisplay();
      broadcastMessage({ type: 'GPU_UNAVAILABLE', barId: BAR_ID });
    } else {
      scheduleNextGpuPoll();
    }
  }
}

function renderGpuPausedPlaceholder() {
  const el = document.getElementById('mod-gpu');
  el.className = 'module interactive state-blush gpu-paused';
  el.title = 'GPU polling paused\nRight-click to resume';
  el.innerHTML = '<span class="hud-tag">GPU</span><span class="gpu-val pct-val">OFF</span>';
}

function startGpuMonitor() {
  if (gpuDisabled) return;
  if (gpuPaused) {
    if (lastGpuData) {
      renderGpu(lastGpuData, false);
    } else {
      renderGpuPausedPlaceholder();
    }
    return;
  }
  pollGpuOnce();
}

function renderBattery(output) {
  const el = document.getElementById('mod-battery');
  const bat = output.battery;
  if (!bat || !Number.isFinite(bat.chargePercent)) {
    el.dataset.sig = '';
    el.classList.add('hidden');
    return;
  }

  const pct = Math.round(bat.chargePercent);
  const isCharging = Boolean(bat.isCharging);
  const isFull = bat.state === 'full';

  const nowOnBattery = !isCharging && !isFull;
  if (nowOnBattery !== isOnBatteryPower) {
    isOnBatteryPower = nowOnBattery;
    if (lastGpuData) renderGpu(lastGpuData, false);
    if (!gpuPaused && !gpuDisabled) scheduleNextGpuPoll();
  }

  const sig = `${pct}|${isCharging ? 1 : 0}|${bat.state ?? ''}|${bat.chargeTime ?? ''}|${bat.remainingTime ?? ''}|${currentTheme}`;
  if (el.dataset.sig === sig) return;
  el.dataset.sig = sig;

  let state = 'state-accent';
  if (isCharging || isFull) {
    state = 'state-mint';
  } else if (pct <= 20) {
    state = 'state-bad pulse';
  } else if (pct <= 35) {
    state = 'state-warn';
  }

  const tipParts = [`Battery: ${pct}%`];
  if (bat.state) tipParts.push(`State: ${bat.state}`);
  if (isCharging && bat.chargeTime) tipParts.push(`Full in: ${formatDurationMs(bat.chargeTime)}`);
  if (!isCharging && bat.remainingTime) tipParts.push(`Remaining: ${formatDurationMs(bat.remainingTime)}`);

  el.className = `module ${state}`;
  el.title = tipParts.join('\n');
  el.innerHTML = `<span class="battery-wrap">${batteryIcon(pct, isCharging || isFull)}<span class="pct-val">${pct}%</span></span>`;
}

function renderWeather(output) {
  const el = document.getElementById('mod-weather');
  const weather = output.weather;
  if (!weather || !Number.isFinite(weather.celsiusTemp)) {
    el.dataset.sig = '';
    el.classList.add('hidden');
    return;
  }

  const temp = Math.round(weather.celsiusTemp);
  const sig = `${weather.status ?? ''}|${temp}`;
  if (el.dataset.sig === sig) return;
  el.dataset.sig = sig;

  el.className = 'module state-accent';
  el.title = `Weather: ${weather.status ?? 'unknown'} (${temp}°C)`;
  el.innerHTML = `${getWeatherIcon(weather.status)}<span class="weather-temp">${temp}°C</span>`;
}

function renderAll(output) {
  lastOutput = output;
  renderLeft(output);
  renderMedia(output);
  renderSystray(output);
  renderAudio(output);
  renderNetwork(output);
  renderMemory(output);

  const shouldRecord = output.cpu && output.cpu !== lastCpuSampleRef;
  if (output.cpu) lastCpuSampleRef = output.cpu;
  renderCpu(output, shouldRecord);

  renderBattery(output);
  renderWeather(output);
}

async function computePopoverAnchor() {
  const { width, height } = computePopoverDimensions(Math.max(1, lastTrayCount));
  const toggleEl = document.getElementById('btn-tray-toggle');
  const trayEl = document.getElementById('mod-systray');
  const rect = toggleEl?.getBoundingClientRect() ?? trayEl?.getBoundingClientRect();
  const anchorCenterX =
    rect && rect.width > 0 ? rect.left + rect.width / 2 : window.innerWidth - width / 2 - 12;
  const x = Math.max(4, Math.min(Math.round(window.innerWidth - width - 4), Math.round(anchorCenterX - width / 2)));
  const y = currentDensity === 'compact' ? 37 : 43;

  const fallbackScale = window.devicePixelRatio || 1;
  let barPhysX = Number.isFinite(window.screenX) ? Math.round(window.screenX * fallbackScale) : 0;
  let barPhysY = Number.isFinite(window.screenY) ? Math.round(window.screenY * fallbackScale) : 0;
  let barPhysW = Math.round(window.innerWidth * fallbackScale);
  const win = zebarRef?.currentWidget?.()?.tauriWindow;
  if (win) {
    try {
      const [pos, size] = await Promise.all([
        win.innerPosition?.() ?? win.outerPosition?.(),
        win.innerSize?.() ?? win.outerSize?.(),
      ]);
      if (pos && Number.isFinite(pos.x) && Number.isFinite(pos.y)) {
        barPhysX = pos.x;
        barPhysY = pos.y;
      }
      if (size && size.width > 0) {
        barPhysW = size.width;
      }
    } catch {
      // Fallback to screenX/screenY + DPR estimate.
    }
  }

  const pxPerCss = window.innerWidth > 0 ? barPhysW / window.innerWidth : fallbackScale;
  const physW = Math.ceil(width * pxPerCss);
  const physH = Math.ceil(height * pxPerCss);
  const anchorPhysX = barPhysX + anchorCenterX * pxPerCss;
  const minX = barPhysX + 4;
  const maxX = Math.max(minX, barPhysX + barPhysW - physW - 4);
  const physX = Math.max(minX, Math.min(maxX, Math.round(anchorPhysX - physW / 2)));
  const physY = Math.round(barPhysY + y * pxPerCss);

  return {
    barId: BAR_ID,
    x,
    y,
    width,
    height,
    anchorCenterX,
    screenWidth: window.innerWidth,
    barPhysX,
    barPhysY,
    barPhysW,
    pxPerCss,
    anchorPhysX,
    physX,
    physY,
    physW,
    physH,
  };
}

function acquirePopoverPrewarmLock() {
  try {
    const now = Date.now();
    const raw = window.localStorage.getItem(POPOVER_PREWARM_LOCK_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.barId && parsed.barId !== BAR_ID && Number(parsed.expiresAt) > now) {
        return false;
      }
    }
    window.localStorage.setItem(POPOVER_PREWARM_LOCK_KEY, JSON.stringify({ barId: BAR_ID, expiresAt: now + 8000 }));
    return true;
  } catch {
    return true;
  }
}

async function prewarmTrayPopover(force = false) {
  if (trayMode !== 'popover' || popoverAlive || prewarmInFlight || !zebarRef?.startWidget) return;
  if (!force && !acquirePopoverPrewarmLock()) return;
  prewarmInFlight = true;
  try {
    window.localStorage.setItem('atri-bar-popover-start-hidden', '1');
    await zebarRef.startWidget('tray-popover', {
      anchor: 'top_left',
      offsetX: '-10000px',
      offsetY: '-10000px',
      width: '252px',
      height: '206px',
      monitorSelection: { type: 'primary' },
      dockToEdge: { enabled: false, edge: null, windowMargin: '0px' },
    });
  } catch {
    prewarmInFlight = false;
    try {
      window.localStorage.removeItem('atri-bar-popover-start-hidden');
      window.localStorage.removeItem(POPOVER_PREWARM_LOCK_KEY);
    } catch {}
  }
}

async function toggleTray() {
  if (trayMode === 'inline') {
    inlineTrayOpen = !inlineTrayOpen;
    if (lastOutput) renderSystray(lastOutput);
    return;
  }

  const now = Date.now();
  if (now - popoverToggleLock < 280) return;
  popoverToggleLock = now;

  if (popoverOpen) {
    pendingShowAfterReady = false;
    broadcastMessage({ type: 'HIDE_TRAY_POPOVER', barId: BAR_ID });
    popoverOpen = false;
    if (lastOutput) renderSystray(lastOutput);
    return;
  }

  const pos = await computePopoverAnchor();

  if (popoverAlive) {
    broadcastMessage({ type: 'SHOW_TRAY_POPOVER', ...pos });
    return;
  }

  if (prewarmInFlight) {
    pendingShowAfterReady = true;
    return;
  }

  // Always start hidden and position via exact physical coordinates once READY (supports multi-monitor & custom DPI).
  pendingShowAfterReady = true;
  await prewarmTrayPopover(true);
}

function switchTrayMode() {
  const next = trayMode === 'popover' ? 'inline' : 'popover';
  trayMode = saveTrayMode(next);
  inlineTrayOpen = false;
  pendingShowAfterReady = false;
  if (trayMode === 'inline') {
    if (popoverOpen) {
      broadcastMessage({ type: 'HIDE_TRAY_POPOVER', barId: BAR_ID });
      popoverOpen = false;
    }
  } else {
    setTimeout(prewarmTrayPopover, 150);
  }
  if (lastOutput) renderSystray(lastOutput);
  showToast(trayMode === 'popover' ? 'TRAY: POPOVER' : 'TRAY: INLINE');
}

function bindTrayContainerEvents(el) {
  el.addEventListener('mouseover', e => {
    const btn = e.target.closest('[data-tray-id]');
    if (!btn || btn.contains(e.relatedTarget)) return;
    lastOutput?.systray?.onHoverEnter?.(btn.dataset.trayId);
  });

  el.addEventListener('mouseout', e => {
    const btn = e.target.closest('[data-tray-id]');
    if (!btn || btn.contains(e.relatedTarget)) return;
    lastOutput?.systray?.onHoverLeave?.(btn.dataset.trayId);
  });

  el.addEventListener('click', e => {
    const btn = e.target.closest('[data-tray-id]');
    if (btn && lastOutput?.systray) {
      lastOutput.systray.onLeftClick?.(btn.dataset.trayId);
    }
  });

  el.addEventListener('contextmenu', e => {
    const btn = e.target.closest('[data-tray-id]');
    if (btn && lastOutput?.systray) {
      e.preventDefault();
      lastOutput.systray.onRightClick?.(btn.dataset.trayId);
    }
  });

  el.addEventListener('auxclick', e => {
    if (e.button !== 1) return;
    const btn = e.target.closest('[data-tray-id]');
    if (!btn) return;
    e.preventDefault();
    const item = trayItemById.get(btn.dataset.trayId);
    if (item) {
      trayPrefs = togglePinTrayKey(item.stableKey);
      if (lastOutput) renderSystray(lastOutput);
    }
  });
}

function bindEvents() {
  document.getElementById('btn-theme').innerHTML = ICONS.windows;
  document.getElementById('btn-theme').addEventListener('click', cycleTheme);

  document.getElementById('btn-clock').addEventListener('click', () => {
    showSeconds = !showSeconds;
    saveStorage(CLOCK_SEC_STORAGE_KEY, showSeconds ? '1' : '0');
    updateClock();
  });

  const leftIsland = document.getElementById('island-left');
  leftIsland.addEventListener('click', async e => {
    const wsBtn = e.target.closest('[data-ws]');
    if (wsBtn && lastOutput?.glazewm) {
      lastOutput.glazewm.runCommand(`focus --workspace ${wsBtn.dataset.ws}`);
      return;
    }

    const cmdBtn = e.target.closest('[data-wm-cmd]');
    if (cmdBtn && lastOutput?.glazewm) {
      lastOutput.glazewm.runCommand(cmdBtn.dataset.wmCmd);
      return;
    }

    const winBtn = e.target.closest('[data-win-id]');
    if (winBtn && lastOutput?.glazewm) {
      const id = winBtn.dataset.winId;
      const win = windowById.get(id);
      if (!win) return;
      const focusedId = lastOutput.glazewm.focusedContainer?.id;
      const isFocused = Boolean(win.hasFocus || (focusedId && win.id === focusedId));
      const isMinimized = win.state?.type === 'minimized';

      if (isMinimized) {
        await lastOutput.glazewm.runCommand('toggle-minimized', id);
        await lastOutput.glazewm.runCommand(`focus --container-id ${id}`);
      } else if (isFocused) {
        await lastOutput.glazewm.runCommand('toggle-minimized', id);
      } else {
        await lastOutput.glazewm.runCommand(`focus --container-id ${id}`);
      }
    }
  });

  leftIsland.addEventListener('auxclick', async e => {
    if (e.button !== 1) return;
    const winBtn = e.target.closest('[data-win-id]');
    if (winBtn && lastOutput?.glazewm) {
      e.preventDefault();
      const id = winBtn.dataset.winId;
      closedWindowIds.add(id);
      renderLeft(lastOutput);
      try {
        await lastOutput.glazewm.runCommand('close', id);
      } catch {
        closedWindowIds.delete(id);
        if (lastOutput) renderLeft(lastOutput);
      }
    }
  });

  leftIsland.addEventListener('contextmenu', e => {
    const winBtn = e.target.closest('[data-win-id]');
    if (winBtn && lastOutput?.glazewm) {
      e.preventDefault();
      lastOutput.glazewm.runCommand('toggle-floating --centered', winBtn.dataset.winId);
    }
  });

  document.getElementById('workspaces').addEventListener(
    'wheel',
    e => {
      if (!lastOutput?.glazewm) return;
      e.preventDefault();
      const cmd = e.deltaY < 0 ? 'focus --prev-active-workspace' : 'focus --next-active-workspace';
      lastOutput.glazewm.runCommand(cmd);
    },
    { passive: false },
  );

  const mediaCapsuleEl = document.getElementById('media-capsule');
  mediaCapsuleEl.addEventListener('click', async e => {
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
      const freshTarget = (lastOutput?.glazewm?.allWindows ?? wm.allWindows ?? []).find(w => w.id === winId);
      if (freshTarget?.state?.type === 'minimized') {
        await wm.runCommand('toggle-minimized', winId);
      }
      await wm.runCommand(`focus --container-id ${winId}`);
    }
  });

  mediaCapsuleEl.addEventListener('contextmenu', e => {
    e.preventDefault();
    if (!lastOutput?.media) return;
    const sessions = getValidMediaSessions(lastOutput.media);
    if (sessions.length <= 1) return;
    const curIdx = sessions.findIndex(s => getMediaSessionKey(s) === selectedMediaKey);
    const nextIdx = curIdx >= 0 ? (curIdx + 1) % sessions.length : 0;
    selectedMediaKey = getMediaSessionKey(sessions[nextIdx]);
    renderMedia(lastOutput);
  });

  const toggleBtn = document.getElementById('btn-tray-toggle');
  toggleBtn.addEventListener('click', toggleTray);
  toggleBtn.addEventListener('contextmenu', e => {
    e.preventDefault();
    switchTrayMode();
  });

  bindTrayContainerEvents(document.getElementById('tray-pinned'));
  const inlineEl = document.getElementById('tray-inline');
  bindTrayContainerEvents(inlineEl);
  inlineEl.addEventListener(
    'wheel',
    e => {
      if (!inlineTrayOpen) return;
      e.preventDefault();
      inlineEl.scrollLeft += e.deltaY;
      updateInlineTrayFades();
    },
    { passive: false },
  );
  inlineEl.addEventListener('scroll', updateInlineTrayFades);

  const audioEl = document.getElementById('mod-audio');
  audioEl.addEventListener('click', () => {
    const audio = lastOutput?.audio;
    const dev = audio?.defaultPlaybackDevice;
    if (!audio?.setMute || !dev) return;
    const opts = dev.deviceId ? { deviceId: dev.deviceId } : undefined;
    audio.setMute(!dev.isMuted, opts);
  });

  audioEl.addEventListener(
    'wheel',
    e => {
      const audio = lastOutput?.audio;
      const dev = audio?.defaultPlaybackDevice;
      if (!audio?.setVolume || !dev || !Number.isFinite(dev.volume)) return;
      e.preventDefault();
      const delta = e.deltaY < 0 ? 2 : -2;
      const nextVol = Math.max(0, Math.min(100, Math.round(dev.volume + delta)));
      const opts = dev.deviceId ? { deviceId: dev.deviceId } : undefined;
      audio.setVolume(nextVol, opts);
    },
    { passive: false },
  );

  document.getElementById('mod-memory').addEventListener('click', () => {
    showMemGb = !showMemGb;
    saveStorage(MEM_GB_STORAGE_KEY, showMemGb ? '1' : '0');
    if (lastOutput) renderMemory(lastOutput);
  });

  const gpuEl = document.getElementById('mod-gpu');
  gpuEl.addEventListener('click', () => {
    showGpuDetail = !showGpuDetail;
    saveStorage(GPU_DETAIL_STORAGE_KEY, showGpuDetail ? '1' : '0');
    if (lastGpuData) renderGpu(lastGpuData, false);
  });
  gpuEl.addEventListener('contextmenu', e => {
    e.preventDefault();
    gpuPaused = !gpuPaused;
    saveStorage(GPU_PAUSED_STORAGE_KEY, gpuPaused ? '1' : '0');
    clearTimeout(gpuTimer);
    if (!gpuPaused) {
      gpuFailCount = 0;
      gpuDisabled = false;
      pollGpuOnce();
    } else if (lastGpuData) {
      renderGpu(lastGpuData, false);
    } else {
      renderGpuPausedPlaceholder();
    }
    broadcastMessage({ type: 'GPU_PAUSED', barId: BAR_ID, paused: gpuPaused });
    showToast(gpuPaused ? 'GPU: PAUSED' : 'GPU: LIVE');
  });

  onBroadcastMessage(async msg => {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'THEME_CHANGED' && msg.theme && msg.theme !== currentTheme) {
      applyTheme(msg.theme, false, false);
    } else if (msg.type === 'TRAY_PREFS_CHANGED') {
      trayPrefs = msg.prefs ?? loadTrayPrefs();
      if (lastOutput) renderSystray(lastOutput);
    } else if (msg.type === 'GPU_DATA' && msg.barId !== BAR_ID && msg.data && !gpuPaused) {
      gpuDisabled = false;
      gpuFailCount = 0;
      renderGpu(msg.data, true);
    } else if (msg.type === 'GPU_UNAVAILABLE' && msg.barId !== BAR_ID) {
      gpuDisabled = true;
      clearTimeout(gpuTimer);
      clearGpuDisplay();
    } else if (msg.type === 'GPU_PAUSED' && msg.barId !== BAR_ID) {
      gpuPaused = Boolean(msg.paused);
      clearTimeout(gpuTimer);
      if (gpuPaused) {
        if (lastGpuData) renderGpu(lastGpuData, false);
        else renderGpuPausedPlaceholder();
      } else {
        gpuDisabled = false;
        gpuFailCount = 0;
        scheduleNextGpuPoll();
      }
    } else if (msg.type === 'TRAY_POPOVER_READY') {
      prewarmInFlight = false;
      popoverAlive = true;
      if (pendingShowAfterReady) {
        pendingShowAfterReady = false;
        const pos = await computePopoverAnchor();
        broadcastMessage({ type: 'SHOW_TRAY_POPOVER', ...pos });
      } else if (!msg.barId || msg.barId === BAR_ID) {
        popoverOpen = Boolean(msg.open);
      }
      if (lastOutput) renderSystray(lastOutput);
    } else if (msg.type === 'TRAY_POPOVER_STATE') {
      prewarmInFlight = false;
      popoverAlive = true;
      if (!msg.barId || msg.barId === BAR_ID) {
        popoverOpen = Boolean(msg.open);
        if (!popoverOpen) popoverToggleLock = Date.now();
        if (lastOutput) renderSystray(lastOutput);
      } else if (msg.open && popoverOpen) {
        popoverOpen = false;
        if (lastOutput) renderSystray(lastOutput);
      }
    } else if (msg.type === 'TRAY_POPOVER_CLOSED') {
      prewarmInFlight = false;
      popoverAlive = false;
      popoverOpen = false;
      pendingShowAfterReady = false;
      popoverToggleLock = Date.now();
      if (lastOutput) renderSystray(lastOutput);
    }
  });

  window.addEventListener('beforeunload', () => {
    clearTimeout(gpuTimer);
    releaseGpuLeaderLease();
    broadcastMessage({ type: 'DESTROY_TRAY_POPOVER', barId: BAR_ID });
  });
}

function getPreviewOutput() {
  cpuHistory = [14, 22, 18, 35, 42, 28, 24, 48, 38, 26, 20, 29];
  const ws2Wins = [
    { id: 'w1', type: 'window', processName: 'Antigravity', title: 'atri-bar', hasFocus: true, state: { type: 'tiling' } },
    { id: 'w2', type: 'window', processName: 'explorer', className: 'CabinetWClass', title: 'C:\\Users\\demo\\atri-bar - 文件资源管理器', hasFocus: false, state: { type: 'minimized' } },
    { id: 'w3', type: 'window', processName: 'MyCustomApp', title: 'Custom Tool', hasFocus: false, state: { type: 'tiling' } },
  ];
  const wsList = [
    { name: '1', displayName: '1', hasFocus: false, isDisplayed: false, children: [{ id: 'w0', type: 'window', processName: 'ChatGPT', title: 'ChatGPT' }] },
    { name: '2', displayName: '2', hasFocus: true, isDisplayed: true, children: ws2Wins },
    { name: '3', displayName: '3', hasFocus: false, isDisplayed: false, children: [{ id: 'w4', type: 'window', processName: 'chrome', title: 'GitHub - Google Chrome' }] },
    { name: '4', displayName: '4', hasFocus: false, isDisplayed: false, children: [{ id: 'w5', type: 'window', processName: 'cloudmusic', title: 'Métropole - Anomalie' }] },
  ];

  const dotSvg = color => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" fill="${color}"/></svg>`)}`;

  trayPrefs = { pinned: ['app:clash verge', 'app:wechat'], hidden: [], hideSystemIcons: false };

  return {
    glazewm: {
      currentWorkspaces: wsList,
      displayedWorkspace: wsList[1],
      focusedWorkspace: wsList[1],
      focusedContainer: ws2Wins[0],
      allWindows: wsList.flatMap(w => w.children),
      isPaused: false,
      bindingModes: [],
      tilingDirection: 'horizontal',
      runCommand: () => {},
    },
    systray: {
      icons: [
        { id: 't1', tooltip: 'Clash Verge', iconUrl: dotSvg('#3196ff') },
        { id: 't2', tooltip: 'WeChat', iconUrl: dotSvg('#16b384') },
        { id: 't3', tooltip: 'Wallpaper Engine', iconUrl: dotSvg('#8b7af6') },
        { id: 't4', tooltip: 'Everything', iconUrl: dotSvg('#f59e0b') },
        { id: 't5', tooltip: 'Steam', iconUrl: dotSvg('#60a5fa') },
      ],
    },
    media: {
      currentSession: {
        sessionId: 'cloudmusic.exe',
        title: 'Métropole',
        artist: 'Anomalie',
        isPlaying: true,
      },
      allSessions: [
        {
          sessionId: 'cloudmusic.exe',
          title: 'Métropole',
          artist: 'Anomalie',
          isPlaying: true,
        },
      ],
    },
    audio: {
      defaultPlaybackDevice: {
        name: 'Speakers',
        volume: 64,
        isMuted: false,
      },
    },
    network: {
      defaultInterface: {
        type: 'proprietary_virtual',
        friendlyName: 'Meta Tunnel',
      },
      defaultGateway: null,
      traffic: {
        received: { bytes: 1843200 },
        transmitted: { bytes: 245760 },
      },
    },
    memory: {
      usage: 64,
      usedMemory: 20.5 * 1073741824,
      totalMemory: 32 * 1073741824,
    },
    cpu: { usage: 29 },
    battery: { chargePercent: 100, isCharging: false, state: 'full' },
    weather: { status: 'clear_day', celsiusTemp: 18 },
  };
}

async function init() {
  const params = new URLSearchParams(window.location.search);
  const themeParam = params.get('theme');
  const densityParam = params.get('density');
  const fontParam = params.get('font');
  const trayParam = params.get('tray');

  const localeParam = params.get('locale');
  const autoCompact = window.innerHeight > 0 && window.innerHeight <= 48 ? 'compact' : userConfig.density;
  currentLocale = resolveLocale(localeParam || userConfig.locale);
  setAppLocale(currentLocale);
  applyTheme(themeParam || currentTheme, false, false);
  applyAppearance(densityParam || autoCompact, fontParam || userConfig.font);

  userConfig = await loadUserConfig();
  currentLocale = resolveLocale(localeParam || userConfig.locale);
  setAppLocale(currentLocale);
  const resolvedDensity =
    densityParam || (window.innerHeight > 0 && window.innerHeight <= 48 ? 'compact' : userConfig.density);
  applyAppearance(resolvedDensity, fontParam || userConfig.font);
  trayMode = trayParam === 'inline' || trayParam === 'popover' ? trayParam : loadTrayMode(userConfig.trayMode);
  trayPrefs = loadTrayPrefs();
  if (!loadStorage(MEM_GB_STORAGE_KEY, '')) {
    showMemGb = userConfig.memoryDisplay === 'gb';
  }

  await loadUserAppOverrides(userConfig.apps);
  bindEvents();
  updateClock();
  setInterval(updateClock, 1000);
  requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add('ready')));

  if (params.get('preview') === '1') {
    if (params.get('open') === '1') inlineTrayOpen = true;
    const preview = getPreviewOutput();
    if (params.get('bg') === 'mock') {
      document.documentElement.style.background = 'linear-gradient(120deg, #ddeeff 0%, #f7f9fc 50%, #f9e4ee 100%)';
    }
    lastCpuSampleRef = preview.cpu;
    renderAll(preview);
    gpuHistory = [8, 12, 10, 18, 26, 22, 19, 34, 28, 16, 11, 14];
    renderGpu(
      { usage: 14, memUsed: 3580, memTotal: 12227, temp: 54, name: 'NVIDIA GeForce RTX 5070 Ti Laptop GPU' },
      false,
    );
    return;
  }

  const zebar = await import('./vendor/zebar.mjs');
  zebarRef = zebar;

  configureNativeMetaProbe(zebar, () => {
    if (lastOutput) renderLeft(lastOutput);
  });

  const providers = zebar.createProviderGroup({
    network: { type: 'network', refreshInterval: 2000 },
    glazewm: { type: 'glazewm' },
    systray: { type: 'systray' },
    cpu: { type: 'cpu', refreshInterval: 2000 },
    battery: { type: 'battery', refreshInterval: 15000 },
    memory: { type: 'memory', refreshInterval: 3000 },
    weather: { type: 'weather', refreshInterval: 1800000 },
    audio: { type: 'audio' },
    media: { type: 'media' },
  });

  providers.onOutput(() => renderAll(providers.outputMap));
  renderAll(providers.outputMap);
  startGpuMonitor();

  if (trayMode === 'popover') {
    setTimeout(prewarmTrayPopover, 1200);
  }
}

init();
