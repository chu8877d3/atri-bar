import { createAudioPanel } from './popover/audio-panel.js';
import { createCalendarPanel } from './popover/calendar-panel.js';
import { createThemePanel } from './popover/theme-panel.js';
import { createTrayPanel } from './popover/tray-panel.js';
import { CALENDAR_POPOVER_SIZE, loadTimerState } from './shared/calendar-core.js';
import { applyCustomFonts, loadUserConfig, loadUserCustomCss, resolveLocale } from './shared/config.js';
import { broadcastMessage, onBroadcastMessage } from './shared/sync.js';
import { THEME_POPOVER_SIZE, loadTheme } from './shared/theme.js';

const VALID_PANELS = new Set(['tray', 'calendar', 'theme', 'audio']);

let locale = resolveLocale();
let lastAudioOutput = null;
let audioProvider = null;
let zebarRef = null;
let activePanel = 'tray';
let desiredVisible = false;
let isVisible = false;
let opSeq = 0;
let shownAt = 0;
let suppressBlurUntil = 0;
let lastAudioSizeKey = '';
let canWarmHide = true;
let activeBarId = null;
let lastAnchorPayload = null;

let trayPanel = null;
let calendarPanel = null;
let themePanel = null;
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
  if (panel === 'appearance') return 'theme';
  return VALID_PANELS.has(panel) ? panel : 'tray';
}

function applyPanelVisibility(panel) {
  activePanel = normalizePanel(panel);
  const views = {
    tray: document.getElementById('panel-tray'),
    calendar: document.getElementById('panel-calendar'),
    theme: document.getElementById('panel-theme'),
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
      theme: 'Theme Picker',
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
  if (panel === 'theme') {
    return {
      width: Number.isFinite(payload?.width) && payload.width > 0 ? payload.width : THEME_POPOVER_SIZE.width,
      height: Number.isFinite(payload?.height) && payload.height > 0 ? payload.height : THEME_POPOVER_SIZE.height,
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
  return trayPanel.getSize();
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
    calendarPanel?.onShow(true);
  } else if (nextPanel === 'theme') {
    calendarPanel?.onHide();
    themePanel?.onShow();
  } else if (nextPanel === 'audio') {
    calendarPanel?.onHide();
    ensureAudioProvider();
    audioPanel?.render(lastAudioOutput);
    const sz = audioPanel?.getSize(lastAudioOutput);
    lastAudioSizeKey = sz ? `${sz.width}x${sz.height}` : '';
  } else {
    calendarPanel?.onHide();
    trayPanel.render();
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
  broadcastMessage({ type: 'POPOVER_CLOSED', barId: activeBarId });
  try {
    await zebarRef?.currentWidget?.()?.close?.();
  } catch {
    try { window.close(); } catch {}
  }
}

function reportReady() {
  broadcastMessage({ type: 'POPOVER_READY', open: isVisible, panel: activePanel, barId: activeBarId });
}

function bindEvents() {
  document.getElementById('backdrop').addEventListener('mousedown', e => {
    if (e.target === e.currentTarget) {
      hidePopover();
    }
  });

  trayPanel.bindEvents();
  calendarPanel?.bindEvents();
  themePanel?.bindEvents();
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
      if (activePanel === 'theme') themePanel?.render();
    } else if (msg.type === 'TRAY_PREFS_CHANGED') {
      trayPanel.syncPrefs(msg.prefs);
    } else if (msg.type === 'TIMER_STATE_CHANGED') {
      calendarPanel?.syncTimerState(msg.timer ?? loadTimerState());
    } else if (msg.type === 'POPOVER_QUERY' && zebarRef) {
      reportReady();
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
    broadcastMessage({ type: 'POPOVER_CLOSED', barId: activeBarId });
  });
}

async function init() {
  const params = new URLSearchParams(window.location.search);
  const themeParam = params.get('theme');
  const localeParam = params.get('locale');
  const fontParam = params.get('font');
  const panelParam = params.get('panel');

  applyTheme(themeParam || loadTheme());
  const cfg = await loadUserConfig();
  loadUserCustomCss();
  locale = resolveLocale(localeParam || cfg.locale);
  applyFont(fontParam || cfg.font);
  applyCustomFonts(cfg);
  document.documentElement.lang = locale === 'zh' ? 'zh-CN' : 'en';

  trayPanel = createTrayPanel(document.getElementById('panel-tray'), {
    getLocale: () => locale,
    onResize: () => syncDynamicWindowSize('tray'),
    afterClick() {
      const seq = opSeq;
      setTimeout(() => {
        if (opSeq === seq && desiredVisible) hidePopover();
      }, 140);
    },
    onContextMenu() {
      suppressBlurUntil = Date.now() + 900;
    },
  });
  calendarPanel = createCalendarPanel(document.getElementById('panel-calendar'), {
    getLocale: () => locale,
  });
  themePanel = createThemePanel(document.getElementById('panel-theme'), {
    getLocale: () => locale,
    getCurrentTheme: () => document.body.getAttribute('data-theme') || loadTheme(),
    onThemeApplied: themeId => applyTheme(themeId),
  });
  audioPanel = createAudioPanel(document.getElementById('panel-audio'), {
    getLocale: () => locale,
  });
  if (params.get('preview') === '1') {
    bindEvents();
    desiredVisible = true;
    isVisible = true;
    const p = normalizePanel(panelParam);
    applyPanelVisibility(p);
    if (p === 'calendar') {
      calendarPanel.setPreviewState();
    } else if (p === 'theme') {
      themePanel.onShow();
    } else if (p === 'audio') {
      audioPanel.render(audioPanel.getPreviewAudio());
    } else {
      trayPanel.showPreview();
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

  if (cfg.modules.systray !== false) {
    const trayProvider = zebar.createProvider({ type: 'systray' });
    trayProvider.onOutput(trayPanel.render);
    if (trayProvider.output) trayPanel.render(trayProvider.output);
  }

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
  }
  bindEvents();
  reportReady();
  if (isVisible) {
    try { await widget?.setZOrder?.('top_most'); } catch {}
    try { await win?.setFocus?.(); } catch {}
  }
}

init();
