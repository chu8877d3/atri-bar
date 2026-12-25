import {
  broadcastMessage,
  computePopoverDimensions,
  createTrayProcessor,
  loadTheme,
  loadTrayPrefs,
  loadUserConfig,
  loadUserCustomCss,
  onBroadcastMessage,
  resolveLocale,
  togglePinTrayKey,
} from './tray-core.js';

let trayPrefs = loadTrayPrefs();
let locale = resolveLocale();
let lastTrayOutput = null;
let zebarRef = null;
let desiredVisible = false;
let isVisible = false;
let opSeq = 0;
let shownAt = 0;
let suppressBlurUntil = 0;
let lastItemCount = 0;
let canWarmHide = true;
let activeBarId = null;
let lastAnchorPayload = null;

const processTray = createTrayProcessor(() => {
  if (lastTrayOutput) render(lastTrayOutput);
});

function applyTheme(themeId) {
  document.body.setAttribute('data-theme', themeId || loadTheme());
}

function triggerPopAnim() {
  const card = document.getElementById('popover-card');
  if (!card) return;
  card.classList.remove('animate-in');
  void card.offsetWidth;
  card.classList.add('animate-in');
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

function computeClampedPhysRect(itemCount, scale, payload) {
  const { width, height } = computePopoverDimensions(Math.max(1, itemCount));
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

async function syncWindowSize(itemCount) {
  if (!zebarRef || !desiredVisible || !isVisible) return;
  const seq = opSeq;
  const win = zebarRef.currentWidget?.()?.tauriWindow;
  if (!win?.setSize) return;
  const scale = await getEmpiricalScale(win, lastAnchorPayload?.pxPerCss);
  if (seq !== opSeq || !desiredVisible) return;
  const rect = computeClampedPhysRect(itemCount, scale, lastAnchorPayload);
  await applyGeometry(win, rect, seq);
}

async function hidePopover() {
  const seq = ++opSeq;
  const wasVisible = isVisible || desiredVisible;
  desiredVisible = false;
  isVisible = false;
  if (!wasVisible) return;

  broadcastMessage({ type: 'TRAY_POPOVER_STATE', open: false, barId: activeBarId });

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
  broadcastMessage({ type: 'TRAY_POPOVER_CLOSED', barId: activeBarId });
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
  if (prevBarId && nextBarId && prevBarId !== nextBarId && (isVisible || desiredVisible)) {
    // Notify the previous monitor's bar before handing ownership to another monitor.
    broadcastMessage({ type: 'TRAY_POPOVER_STATE', open: false, barId: prevBarId });
  }
  desiredVisible = true;
  if (nextBarId) activeBarId = nextBarId;
  if (payload) lastAnchorPayload = payload;

  const scale =
    Number.isFinite(payload?.pxPerCss) && payload.pxPerCss > 0
      ? payload.pxPerCss
      : await getEmpiricalScale(win);
  if (seq !== opSeq || !desiredVisible) return;

  const rect = computeClampedPhysRect(Math.max(1, lastItemCount), scale, lastAnchorPayload);
  const ok = await applyGeometry(win, rect, seq);
  if (!ok) {
    if (seq === opSeq) {
      desiredVisible = false;
      isVisible = false;
      broadcastMessage({ type: 'TRAY_POPOVER_STATE', open: false, barId: activeBarId });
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
      broadcastMessage({ type: 'TRAY_POPOVER_STATE', open: false, barId: activeBarId });
    }
    return;
  }

  if (seq !== opSeq || !desiredVisible) {
    try { await win.hide?.(); } catch {}
    return;
  }

  shownAt = Date.now();
  isVisible = true;
  broadcastMessage({ type: 'TRAY_POPOVER_STATE', open: true, barId: activeBarId });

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

  // Self-heal geometry if target monitor WebView2 scale differs from pre-show scale.
  const verifyScale = async () => {
    if (seq !== opSeq || !desiredVisible || !isVisible) return;
    const actualScale = await getEmpiricalScale(win, scale);
    if (seq !== opSeq || !desiredVisible) return;
    if (Math.abs(actualScale - scale) > 0.02) {
      const fixedRect = computeClampedPhysRect(Math.max(1, lastItemCount), actualScale, lastAnchorPayload);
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
  broadcastMessage({ type: 'TRAY_POPOVER_CLOSED', barId: activeBarId });
  try {
    await zebarRef?.currentWidget?.()?.close?.();
  } catch {
    try { window.close(); } catch {}
  }
}

function render(systrayOutput) {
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

  if (prevCount !== items.length && isVisible) {
    syncWindowSize(items.length);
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
    if (lastTrayOutput) render(lastTrayOutput);
  });

  window.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      hidePopover();
    }
  });

  onBroadcastMessage(msg => {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'THEME_CHANGED') {
      applyTheme(msg.theme);
    } else if (msg.type === 'TRAY_PREFS_CHANGED') {
      trayPrefs = msg.prefs ?? loadTrayPrefs();
      if (lastTrayOutput) render(lastTrayOutput);
    } else if (msg.type === 'SHOW_TRAY_POPOVER') {
      showPopoverAt(msg);
    } else if (msg.type === 'HIDE_TRAY_POPOVER' || msg.type === 'CLOSE_TRAY_POPOVER') {
      if (!msg.barId || !activeBarId || msg.barId === activeBarId) {
        hidePopover();
      }
    } else if (msg.type === 'DESTROY_TRAY_POPOVER') {
      if (!msg.barId || !activeBarId || msg.barId === activeBarId) {
        destroyPopover();
      }
    }
  });

  window.addEventListener('beforeunload', () => {
    broadcastMessage({ type: 'TRAY_POPOVER_CLOSED', barId: activeBarId });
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
  applyTheme(themeParam || loadTheme());
  const cfg = await loadUserConfig();
  loadUserCustomCss();
  locale = resolveLocale(cfg.locale);
  document.documentElement.lang = locale === 'zh' ? 'zh-CN' : 'en';
  trayPrefs = loadTrayPrefs();
  bindEvents();

  if (params.get('preview') === '1') {
    desiredVisible = true;
    isVisible = true;
    render(getPreviewTray());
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
  trayProvider.onOutput(output => render(output));
  if (trayProvider.output) render(trayProvider.output);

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
      broadcastMessage({ type: 'TRAY_POPOVER_READY', open: false });
    } catch {
      canWarmHide = false;
      await destroyPopover();
      return;
    }
  } else {
    desiredVisible = true;
    isVisible = true;
    shownAt = Date.now();
    triggerPopAnim();
    broadcastMessage({ type: 'TRAY_POPOVER_READY', open: true });
    try { await widget?.setZOrder?.('top_most'); } catch {}
    try { await win?.setFocus?.(); } catch {}
  }
}

init();
