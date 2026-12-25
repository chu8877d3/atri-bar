import { configureNativeMetaProbe, loadUserAppOverrides, setAppLocale } from './app-registry.js';
import { WEEKDAYS, createStrings } from './i18n.js';
import { createMediaPanel } from './media-panel.js';
import { createTelemetryPanel } from './telemetry-panel.js';
import {
  THEMES,
  buildWeatherProviderConfig,
  getUserConfig,
  loadTheme,
  loadTrayMode,
  loadTrayPrefs,
  loadUserConfig,
  onBroadcastMessage,
  resolveLocale,
  saveTheme,
} from './tray-core.js';
import { createTrayController } from './tray-controller.js';
import { ICONS } from './ui-icons.js';
import { createWmPanel } from './wm-panel.js';

const CLOCK_SEC_STORAGE_KEY = 'minimal-tonal-bar-clock-seconds';
const BAR_ID = `bar-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

let userConfig = getUserConfig();
let currentLocale = resolveLocale(userConfig.locale);
let strings = createStrings(currentLocale);
let currentTheme = loadTheme();
let currentDensity = userConfig.density;
let currentFont = userConfig.font;
let showSeconds = loadStorage(CLOCK_SEC_STORAGE_KEY, '0') === '1';

let toastTimer = null;
let lastOutput = null;
let zebarRef = null;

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

const sharedDeps = {
  barId: BAR_ID,
  getLastOutput: () => lastOutput,
  getUserConfig: () => userConfig,
  getStrings: () => strings,
  getDensity: () => currentDensity,
  getTheme: () => currentTheme,
  getZebarRef: () => zebarRef,
  loadStorage,
  saveStorage,
  showToast,
};

const trayController = createTrayController(sharedDeps);
const wmPanel = createWmPanel({
  ...sharedDeps,
  onWindowFocusChanged: () => trayController.hideIfOpen(),
});
const mediaPanel = createMediaPanel(sharedDeps);
const telemetryPanel = createTelemetryPanel(sharedDeps);

function applyLocale(locale) {
  currentLocale = locale === 'zh' ? 'zh' : 'en';
  strings = createStrings(currentLocale);
  setAppLocale(currentLocale);
  document.documentElement.lang = strings.htmlLang;

  const themeBtn = document.getElementById('btn-theme');
  if (themeBtn) {
    themeBtn.title = strings.themeButtonTitle;
    themeBtn.setAttribute('aria-label', strings.themeButtonAria);
  }
  const clockBtn = document.getElementById('btn-clock');
  if (clockBtn) {
    clockBtn.title = strings.clockTitle;
  }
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
  if (lastOutput) telemetryPanel.renderBattery(lastOutput);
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
  const wd = (currentLocale === 'zh' ? WEEKDAYS.zh : WEEKDAYS.en)[now.getDay()];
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

function renderAll(output) {
  lastOutput = output;
  wmPanel.render(output);
  mediaPanel.render(output);
  trayController.render(output);
  telemetryPanel.render(output);
}

function bindEvents() {
  const themeBtn = document.getElementById('btn-theme');
  themeBtn.innerHTML = ICONS.windows;
  themeBtn.addEventListener('click', cycleTheme);

  document.getElementById('btn-clock').addEventListener('click', () => {
    showSeconds = !showSeconds;
    saveStorage(CLOCK_SEC_STORAGE_KEY, showSeconds ? '1' : '0');
    updateClock();
  });

  wmPanel.bindEvents();
  mediaPanel.bindEvents();
  trayController.bindEvents();
  telemetryPanel.bindEvents();

  onBroadcastMessage(async msg => {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'THEME_CHANGED' && msg.theme && msg.theme !== currentTheme) {
      applyTheme(msg.theme, false, false);
    } else {
      telemetryPanel.handleBroadcast(msg);
      await trayController.handleBroadcast(msg);
    }
  });

  window.addEventListener('beforeunload', () => {
    telemetryPanel.cleanup();
    trayController.cleanup();
  });
}

function getPreviewOutput() {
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

  trayController.configure({
    prefs: { pinned: ['app:clash verge', 'app:wechat'], hidden: [], hideSystemIcons: false },
  });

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
  applyLocale(resolveLocale(localeParam || userConfig.locale));
  applyTheme(themeParam || currentTheme, false, false);
  applyAppearance(densityParam || autoCompact, fontParam || userConfig.font);

  userConfig = await loadUserConfig();
  applyLocale(resolveLocale(localeParam || userConfig.locale));
  const resolvedDensity =
    densityParam || (window.innerHeight > 0 && window.innerHeight <= 48 ? 'compact' : userConfig.density);
  applyAppearance(resolvedDensity, fontParam || userConfig.font);
  trayController.configure({
    mode: trayParam === 'inline' || trayParam === 'popover' ? trayParam : loadTrayMode(userConfig.trayMode),
    prefs: loadTrayPrefs(),
  });
  telemetryPanel.syncMemoryDefault(userConfig);

  await loadUserAppOverrides(userConfig.apps);
  bindEvents();
  updateClock();
  setInterval(updateClock, 1000);
  requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add('ready')));

  if (params.get('preview') === '1') {
    if (params.get('open') === '1') trayController.configure({ inlineOpen: true });
    const preview = getPreviewOutput();
    if (params.get('bg') === 'mock') {
      document.documentElement.style.background = 'linear-gradient(120deg, #ddeeff 0%, #f7f9fc 50%, #f9e4ee 100%)';
    }
    lastOutput = preview;
    wmPanel.render(preview);
    mediaPanel.render(preview);
    trayController.render(preview);
    telemetryPanel.renderPreview(preview);
    return;
  }

  const zebar = await import('./vendor/zebar.mjs');
  zebarRef = zebar;

  configureNativeMetaProbe(zebar, () => {
    if (lastOutput) wmPanel.render(lastOutput);
  });

  const providerConfigs = {
    network: { type: 'network', refreshInterval: 2000 },
    glazewm: { type: 'glazewm' },
    systray: { type: 'systray' },
    cpu: { type: 'cpu', refreshInterval: 2000 },
    battery: { type: 'battery', refreshInterval: 15000 },
    memory: { type: 'memory', refreshInterval: 3000 },
    audio: { type: 'audio' },
    media: { type: 'media' },
  };
  const weatherCfg = buildWeatherProviderConfig(userConfig.weather);
  if (weatherCfg) {
    providerConfigs.weather = weatherCfg;
  }

  const providers = zebar.createProviderGroup(providerConfigs);

  providers.onOutput(() => renderAll(providers.outputMap));
  renderAll(providers.outputMap);
  telemetryPanel.startGpuMonitor();

  if (trayController.getMode() === 'popover') {
    setTimeout(() => trayController.prewarm(false), 1200);
  }
}

init();
