import { APPEARANCE_POPOVER_SIZE, createAppearancePanel } from './appearance-panel.js';
import { createAudioPanel } from './audio-panel.js';
import { CALENDAR_POPOVER_SIZE, loadTimerState } from './calendar-core.js';
import { createCalendarPanel } from './calendar-panel.js';
import {
  broadcastMessage,
  computePopoverDimensions,
  createTrayProcessor,
  loadAppearanceOverrides,
  loadTheme,
  loadTrayPrefs,
  loadUserConfig,
  loadUserCustomCss,
  onBroadcastMessage,
  resolveLocale,
  togglePinTrayKey,
} from './tray-core.js';

const VALID_PANELS = new Set(['tray', 'calendar', 'appearance', 'audio']);

let baseConfig = {};
let trayPrefs = loadTrayPrefs();
let locale = resolveLocale();
let lastTrayOutput = null;
let lastAudioOutput = null;
let audioProvider = null;
let zebarRef = null;
let activePanel = 'tray';
let desiredVisible = false;
let isVisible = false;
let opSeq = 0;
let shownAt = 0;
let suppressBlurUntil = 0;
let lastItemCount = 0;
let lastAudioSizeKey = '';
let canWarmHide = true;
let activeBarId = null;
let lastAnchorPayload = null;

const processTray = createTrayProcessor(() => {
  if (lastTrayOutput) renderTray(lastTrayOutput);
});

let calendarPanel = null;
let appearancePanel = null;
let audioPanel = null;

function applyTheme(themeId) {
  document.body.setAttribute('data-theme', themeId || loadTheme());
}

function applyFont(font) {
  document.body.setAttribute('data-font', font === 'sans' ? 'sans' : 'mono');
}

function triggerPopAnim() {
  const card = document.getElementById('popover-card');
  if (!card) return;
  card.classList.remove('animate-in');
  void card.offsetWidth;
  card.classList.add('animate-in');
}

function normalizePanel(panel) {
  return VALID_PANELS.has(panel) ? panel : 'tray';
}

function applyPanelVisibility(panel) {
  activePanel = normalizePanel(panel);
  const views = {
    tray: document.getElementById('panel-tray'),
    calendar: document.getElementById('panel-calendar'),
    appearance: document.getElementById('panel-appearance'),
    audio: document.getElementById('panel-audio'),
  };
  for (const [key, el] of Object.entries(views)) {
    el?.classList.toggle('hidden', key !== activePanel);
  }
  const card = document.getElementById('popover-card');
  if (card) {
    const labels = {
      tray: 'System tray',
      calendar: 'Calendar and Focus Timer',
      appearance: 'Appearance Settings',
      audio: 'Audio and Microphone',
    };
    card.setAttribute('aria-label', labels[activePanel] || 'Popover');
  }
}

function ensureAudioProvider() {
  if (audioProvider || !zebarRef?.createProvider) return;
  audioProvider = zebarRef.createProvider({ type: 'audio' });
  audioProvider.onOutput(output => handleAudioOutput(output));
  if (audioProvider.output) handleAudioOutput(audioProvider.output);
}

function handleAudioOutput(output) {
  lastAudioOutput = output;
  if (activePanel !== 'audio') return;
  audioPanel?.render(output);
  const sz = audioPanel?.getSize(output);
  const key = sz ? `${sz.width}x${sz.height}` : '';
  if (key && key !== lastAudioSizeKey && isVisible) {
    lastAudioSizeKey = key;
    syncDynamicWindowSize('audio');
  }
}

async function getEmpiricalScale(win, fallbackScale) {
  try {
    const size = (await win?.innerSize?.()) ?? (await win?.outerSize?.());
    if (size?.width > 0 && window.innerWidth > 0) {
      return size.width / window.innerWidth;
    }
  } catch {
    // Ignore size query errors.
  }
  return Number.isFinite(fallbackScale) && fallbackScale > 0 ? fallbackScale : (window.devicePixelRatio || 1);
}

function getTargetDimensions(panel, payload) {
  if (panel === 'calendar') {
    return {
      width: Number.isFinite(payload?.width) && payload.width > 0 ? payload.width : CALENDAR_POPOVER_SIZE.width,
      height: Number.isFinite(payload?.height) && payload.height > 0 ? payload.height : CALENDAR_POPOVER_SIZE.height,
    };
  }
  if (panel === 'appearance') {
    return {
      width: Number.isFinite(payload?.width) && payload.width > 0 ? payload.width : APPEARANCE_POPOVER_SIZE.width,
      height: Number.isFinite(payload?.height) && payload.height > 0 ? payload.height : APPEARANCE_POPOVER_SIZE.height,
    };
  }
  if (panel === 'audio') {
    if (lastAudioOutput && audioPanel) {
      return audioPanel.getSize(lastAudioOutput);
    }
    return {
      width: Number.isFinite(payload?.width) && payload.width > 0 ? payload.width : 304,
      height: Number.isFinite(payload?.height) && payload.height > 0 ? payload.height : 220,
    };
  }
  return computePopoverDimensions(Math.max(1, lastItemCount));
}

function computeClampedPhysRect(panel, scale, payload) {
  const { width, height } = getTargetDimensions(panel, payload);
  const physW = Math.ceil(width * scale);
  const physH = Math.ceil(height * scale);
  let physX = payload?.physX;
  const physY = payload?.physY;
  if (Number.isFinite(payload?.anchorPhysX) && Number.isFinite(payload?.barPhysW)) {
    const minX = (payload.barPhysX ?? 0) + 4;
    const maxX = Math.max(minX, (payload.barPhysX ?? 0) + payload.barPhysW - physW - 4);
    physX = Math.max(minX, Math.min(maxX, Math.round(payload.anchorPhysX - physW / 2)));
  }
  return { width, height, physW, physH, physX, physY };
}

async function applyGeometry(win, rect, seq) {
  try {
    await win.setSize?.({ type: 'Physical', width: rect.physW, height: rect.physH });
  } catch {
    try { await win.setSize?.({ type: 'Logical', width: rect.width, height: rect.height }); } catch {}
  }
  if (seq !== opSeq || !desiredVisible) return false;
  if (Number.isFinite(rect.physX) && Number.isFinite(rect.physY)) {
    try {
      await win.setPosition?.({ type: 'Physical', x: Math.round(rect.physX), y: Math.round(rect.physY) });
    } catch {
      return false;
    }
  }
  return seq === opSeq && desiredVisible;
}

async function syncDynamicWindowSize(expectedPanel) {
  if (!zebarRef || !desiredVisible || !isVisible || activePanel !== expectedPanel) return;
  const seq = opSeq;
  const win = zebarRef.currentWidget?.()?.tauriWindow;
  if (!win?.setSize) return;
  const scale = await getEmpiricalScale(win, lastAnchorPayload?.pxPerCss);
  if (seq !== opSeq || !desiredVisible || activePanel !== expectedPanel) return;
  const rect = computeClampedPhysRect(expectedPanel, scale, lastAnchorPayload);
  await applyGeometry(win, rect, seq);
}

async function hidePopover() {
  const seq = ++opSeq;
  const wasVisible = isVisible || desiredVisible;
  desiredVisible = false;
  isVisible = false;
  calendarPanel?.onHide();
  appearancePanel?.onHide();
  if (!wasVisible) return;

  broadcastMessage({ type: 'POPOVER_STATE', open: false, panel: activePanel, barId: activeBarId });

  const widget = zebarRef?.currentWidget?.();
  const win = widget?.tauriWindow;
  if (canWarmHide && win?.hide) {
    try {
      await win.hide();
      return;
    } catch {
      canWarmHide = false;
    }
  }

  if (seq !== opSeq) return;
  broadcastMessage({ type: 'POPOVER_CLOSED', barId: activeBarId });
  try {
    await widget?.close?.();
  } catch {
    try { window.close(); } catch {}
  }
}

async function showPopoverAt(payload) {
  const widget = zebarRef?.currentWidget?.();
  const win = widget?.tauriWindow;
  if (!win) return;

  const seq = ++opSeq;
  const prevBarId = activeBarId;
  const nextBarId = payload?.barId || activeBarId;
  const nextPanel = normalizePanel(payload?.panel);
  const wasVisible = isVisible || desiredVisible;

  if (prevBarId && nextBarId && prevBarId !== nextBarId && wasVisible) {
    broadcastMessage({ type: 'POPOVER_STATE', open: false, panel: activePanel, barId: prevBarId });
  }

  desiredVisible = true;
  if (nextBarId) activeBarId = nextBarId;
  if (payload) lastAnchorPayload = payload;
  if (wasVisible) {
    suppressBlurUntil = Date.now() + 280;
  }

  applyPanelVisibility(nextPanel);
  if (nextPanel === 'calendar') {
    appearancePanel?.onHide();
    calendarPanel?.onShow(true);
  } else if (nextPanel === 'appearance') {
    calendarPanel?.onHide();
    appearancePanel?.onShow();
  } else if (nextPanel === 'audio') {
    calendarPanel?.onHide();
    appearancePanel?.onHide();
    ensureAudioProvider();
    audioPanel?.render(lastAudioOutput);
    const sz = audioPanel?.getSize(lastAudioOutput);
    lastAudioSizeKey = sz ? `${sz.width}x${sz.height}` : '';
  } else {
    calendarPanel?.onHide();
    appearancePanel?.onHide();
    if (lastTrayOutput) renderTray(lastTrayOutput);
  }

  const scale =
    Number.isFinite(payload?.pxPerCss) && payload.pxPerCss > 0
      ? payload.pxPerCss
      : await getEmpiricalScale(win);
  if (seq !== opSeq || !desiredVisible) return;

  const rect = computeClampedPhysRect(nextPanel, scale, lastAnchorPayload);
  const ok = await applyGeometry(win, rect, seq);
  if (!ok) {
    if (seq === opSeq) {
      desiredVisible = false;
      isVisible = false;
      calendarPanel?.onHide();
      appearancePanel?.onHide();
      broadcastMessage({ type: 'POPOVER_STATE', open: false, panel: activePanel, barId: activeBarId });
    }
    return;
  }

  triggerPopAnim();
  try {
    await win.show?.();
  } catch {
    if (seq === opSeq) {
      desiredVisible = false;
      isVisible = false;
      calendarPanel?.onHide();
      appearancePanel?.onHide();
      broadcastMessage({ type: 'POPOVER_STATE', open: false, panel: activePanel, barId: activeBarId });
    }
    return;
  }

  if (seq !== opSeq || !desiredVisible) {
    try { await win.hide?.(); } catch {}
    return;
  }

  shownAt = Date.now();
  isVisible = true;
  broadcastMessage({ type: 'POPOVER_STATE', open: true, panel: activePanel, barId: activeBarId });

  try {
    await widget?.setZOrder?.('top_most');
  } catch {
    // Ignore z-order failure.
  }
  if (seq !== opSeq || !desiredVisible) return;

  try {
    await win.setFocus?.();
  } catch {
    // Ignore focus failure.
  }

  const verifyScale = async () => {
    if (seq !== opSeq || !desiredVisible || !isVisible) return;
    const actualScale = await getEmpiricalScale(win, scale);
    if (seq !== opSeq || !desiredVisible) return;
    if (Math.abs(actualScale - scale) > 0.02) {
      const fixedRect = computeClampedPhysRect(activePanel, actualScale, lastAnchorPayload);
      await applyGeometry(win, fixedRect, seq);
    }
  };
  requestAnimationFrame(verifyScale);
  setTimeout(verifyScale, 120);
}

async function destroyPopover() {
  ++opSeq;
  desiredVisible = false;
  isVisible = false;
  calendarPanel?.onHide();
  appearancePanel?.onHide();
  broadcastMessage({ type: 'POPOVER_CLOSED', barId: activeBarId });
  try {
    await zebarRef?.currentWidget?.()?.close?.();
  } catch {
    try { window.close(); } catch {}
  }
}

function renderTray(systrayOutput) {
  lastTrayOutput = systrayOutput;
  const gridEl = document.getElementById('tray-grid');
  const emptyEl = document.getElementById('empty-state');
  emptyEl.textContent = locale === 'zh' ? '暂无托盘图标' : 'No tray icons';

  const { pinned, overflow } = processTray(systrayOutput?.icons ?? [], trayPrefs);
  const items = [...pinned, ...overflow];
  const pinnedSet = new Set(pinned.map(i => i.stableKey));

  const prevCount = lastItemCount;
  lastItemCount = items.length;

  const { cols } = computePopoverDimensions(items.length);
  gridEl.style.setProperty('--cols', String(cols));

  if (items.length === 0) {
    gridEl.innerHTML = '';
    gridEl.dataset.sig = '';
    emptyEl.classList.remove('hidden');
    return;
  }

  emptyEl.classList.add('hidden');

  const sig = items.map(i => `${i.id}:${i.hash}:${i.url}:${pinnedSet.has(i.stableKey) ? 1 : 0}:${i.tooltip}`).join('|');
  if (gridEl.dataset.sig !== sig) {
    gridEl.dataset.sig = sig;
    const existing = new Map();
    for (const child of Array.from(gridEl.children)) {
      existing.set(child.dataset.trayId, child);
    }

    const nodes = [];
    for (const item of items) {
      const isPinned = pinnedSet.has(item.stableKey);
      let btn = existing.get(item.id);
      if (!btn) {
        btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tile';
        btn.dataset.trayId = item.id;
        const img = document.createElement('img');
        img.className = 'tile-icon';
        img.alt = '';
        btn.appendChild(img);
      }
      btn.dataset.stableKey = item.stableKey;
      btn.classList.toggle('pinned', isPinned);
      btn.title = item.tooltip || item.label || '';
      const img = btn.firstElementChild;
      if (img && (img.dataset.hash !== item.hash || img.src !== item.url)) {
        img.dataset.hash = item.hash;
        img.src = item.url;
      }
      nodes.push(btn);
    }
    gridEl.replaceChildren(...nodes);
  }

  if (prevCount !== items.length && isVisible && activePanel === 'tray') {
    syncDynamicWindowSize('tray');
  }
}

function bindEvents() {
  document.getElementById('backdrop').addEventListener('mousedown', e => {
    if (e.target === e.currentTarget) {
      hidePopover();
    }
  });

  const gridEl = document.getElementById('tray-grid');
  gridEl.addEventListener('mouseover', e => {
    const tile = e.target.closest('.tile');
    if (!tile || tile.contains(e.relatedTarget)) return;
    lastTrayOutput?.onHoverEnter?.(tile.dataset.trayId);
  });

  gridEl.addEventListener('mouseout', e => {
    const tile = e.target.closest('.tile');
    if (!tile || tile.contains(e.relatedTarget)) return;
    lastTrayOutput?.onHoverLeave?.(tile.dataset.trayId);
  });

  gridEl.addEventListener('click', e => {
    const tile = e.target.closest('.tile');
    if (!tile) return;
    const clickSeq = opSeq;
    lastTrayOutput?.onLeftClick?.(tile.dataset.trayId);
    setTimeout(() => {
      if (opSeq === clickSeq && desiredVisible) hidePopover();
    }, 140);
  });

  gridEl.addEventListener('contextmenu', e => {
    const tile = e.target.closest('.tile');
    if (!tile) return;
    e.preventDefault();
    suppressBlurUntil = Date.now() + 900;
    lastTrayOutput?.onRightClick?.(tile.dataset.trayId);
  });

  gridEl.addEventListener('auxclick', e => {
    if (e.button !== 1) return;
    const tile = e.target.closest('.tile');
    if (!tile) return;
    e.preventDefault();
    trayPrefs = togglePinTrayKey(tile.dataset.stableKey);
    if (lastTrayOutput) renderTray(lastTrayOutput);
  });

  calendarPanel?.bindEvents();
  appearancePanel?.bindEvents();
  audioPanel?.bindEvents();

  window.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      hidePopover();
    }
  });

  onBroadcastMessage(msg => {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'THEME_CHANGED') {
      applyTheme(msg.theme);
      if (activePanel === 'appearance') appearancePanel?.render();
    } else if (msg.type === 'APPEARANCE_CHANGED') {
      const ov = msg.overrides ?? loadAppearanceOverrides(baseConfig);
      applyFont(ov.font ?? baseConfig.font);
      if (activePanel === 'appearance') appearancePanel?.render();
    } else if (msg.type === 'TRAY_PREFS_CHANGED') {
      trayPrefs = msg.prefs ?? loadTrayPrefs();
      if (lastTrayOutput) renderTray(lastTrayOutput);
    } else if (msg.type === 'TIMER_STATE_CHANGED') {
      calendarPanel?.syncTimerState(msg.timer ?? loadTimerState());
    } else if (msg.type === 'SHOW_POPOVER' || msg.type === 'SHOW_TRAY_POPOVER') {
      showPopoverAt(msg);
    } else if (
      msg.type === 'HIDE_POPOVER' ||
      msg.type === 'HIDE_TRAY_POPOVER' ||
      msg.type === 'CLOSE_TRAY_POPOVER'
    ) {
      if (!msg.barId || !activeBarId || msg.barId === activeBarId) {
        hidePopover();
      }
    } else if (msg.type === 'DESTROY_POPOVER' || msg.type === 'DESTROY_TRAY_POPOVER') {
      if (!msg.barId || !activeBarId || msg.barId === activeBarId) {
        destroyPopover();
      }
    }
  });

  window.addEventListener('beforeunload', () => {
    calendarPanel?.onHide();
    appearancePanel?.onHide();
    broadcastMessage({ type: 'POPOVER_CLOSED', barId: activeBarId });
  });
}

function getPreviewTray() {
  const dot = (bg, glyph) =>
    `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="24" height="24" rx="6" fill="${bg}"/><text x="12" y="16" text-anchor="middle" fill="#fff" font-size="12" font-weight="700" font-family="Segoe UI,sans-serif">${glyph}</text></svg>`)}`;
  trayPrefs = {
    pinned: ['app:clash verge', 'app:微信'],
    hidden: [],
    hideSystemIcons: false,
  };
  return {
    icons: [
      { id: '1', tooltip: 'Clash Verge', iconUrl: dot('#16b384', 'C') },
      { id: '2', tooltip: 'WeChat', iconUrl: dot('#22c55e', 'W') },
      { id: '3', tooltip: 'PowerToys', iconUrl: dot('#0ea5e9', 'P') },
      { id: '4', tooltip: 'ChatGPT', iconUrl: dot('#10a37f', 'G') },
      { id: '5', tooltip: 'TranslucentTB', iconUrl: dot('#64748b', 'T') },
      { id: '6', tooltip: 'GlazeWM', iconUrl: dot('#3b82f6', 'Z') },
      { id: '7', tooltip: 'Everything', iconUrl: dot('#f59e0b', 'E') },
      { id: '8', tooltip: 'OneDrive', iconUrl: dot('#38bdf8', 'O') },
      { id: '9', tooltip: 'Tailscale', iconUrl: dot('#94a3b8', 'S') },
      { id: '10', tooltip: 'Wallpaper Engine', iconUrl: dot('#8b7af6', 'W') },
    ],
  };
}

async function init() {
  const params = new URLSearchParams(window.location.search);
  const themeParam = params.get('theme');
  const localeParam = params.get('locale');
  const fontParam = params.get('font');
  const panelParam = params.get('panel');

  applyTheme(themeParam || loadTheme());
  baseConfig = await loadUserConfig();
  loadUserCustomCss();
  const overrides = loadAppearanceOverrides(baseConfig);
  locale = resolveLocale(localeParam || baseConfig.locale);
  applyFont(fontParam || overrides.font || baseConfig.font);
  document.documentElement.lang = locale === 'zh' ? 'zh-CN' : 'en';
  trayPrefs = loadTrayPrefs();

  calendarPanel = createCalendarPanel(document.getElementById('panel-calendar'), {
    getLocale: () => locale,
    onOpenAppearance: () => {
      if (lastAnchorPayload) {
        showPopoverAt({ ...lastAnchorPayload, panel: 'appearance', ...APPEARANCE_POPOVER_SIZE });
      } else {
        applyPanelVisibility('appearance');
        appearancePanel?.onShow();
      }
    },
  });
  appearancePanel = createAppearancePanel(document.getElementById('panel-appearance'), {
    getLocale: () => locale,
    getBaseConfig: () => baseConfig,
    getCurrentTheme: () => document.body.getAttribute('data-theme') || loadTheme(),
    onThemeApplied: themeId => applyTheme(themeId),
    onAppearanceApplied: ov => applyFont(ov?.font ?? baseConfig.font),
  });
  audioPanel = createAudioPanel(document.getElementById('panel-audio'), {
    getLocale: () => locale,
  });
  bindEvents();

  if (params.get('preview') === '1') {
    desiredVisible = true;
    isVisible = true;
    const p = normalizePanel(panelParam);
    applyPanelVisibility(p);
    if (p === 'calendar') {
      calendarPanel.setPreviewState();
    } else if (p === 'appearance') {
      appearancePanel.onShow();
    } else if (p === 'audio') {
      audioPanel.render(audioPanel.getPreviewAudio());
    } else {
      renderTray(getPreviewTray());
    }
    return;
  }

  const zebar = await import('./vendor/zebar.mjs');
  zebarRef = zebar;

  const widget = zebar.currentWidget?.();
  const win = widget?.tauriWindow;

  let startHidden = false;
  try {
    if (window.localStorage.getItem('atri-bar-popover-start-hidden') === '1') {
      startHidden = true;
      window.localStorage.removeItem('atri-bar-popover-start-hidden');
    }
  } catch {
    startHidden = false;
  }

  const trayProvider = zebar.createProvider({ type: 'systray' });
  trayProvider.onOutput(output => renderTray(output));
  if (trayProvider.output) renderTray(trayProvider.output);

  const onBlur = () => {
    const now = Date.now();
    if (desiredVisible && isVisible && now - shownAt > 220 && now > suppressBlurUntil) {
      hidePopover();
    }
  };

  let blurHooked = false;
  if (win?.listen) {
    try {
      await win.listen('tauri://blur', onBlur);
      blurHooked = true;
    } catch {
      blurHooked = false;
    }
  }
  if (!blurHooked) {
    window.addEventListener('blur', onBlur);
  }

  if (startHidden && win?.hide) {
    try {
      await win.hide();
      desiredVisible = false;
      isVisible = false;
      broadcastMessage({ type: 'POPOVER_READY', open: false, panel: activePanel });
    } catch {
      canWarmHide = false;
      await destroyPopover();
      return;
    }
  } else {
    desiredVisible = true;
    isVisible = true;
    shownAt = Date.now();
    applyPanelVisibility('tray');
    triggerPopAnim();
    broadcastMessage({ type: 'POPOVER_READY', open: true, panel: 'tray' });
    try { await widget?.setZOrder?.('top_most'); } catch {}
    try { await win?.setFocus?.(); } catch {}
  }
}

init();
