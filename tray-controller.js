import {
  broadcastMessage,
  computePopoverDimensions,
  createTrayProcessor,
  loadTrayMode,
  loadTrayPrefs,
  saveTrayMode,
  togglePinTrayKey,
} from './tray-core.js';
import { ICONS } from './ui-icons.js';

const POPOVER_PREWARM_LOCK_KEY = 'atri-bar-popover-prewarm-lock';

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

export function createTrayController(deps) {
  let trayMode = loadTrayMode(deps.getUserConfig().trayMode);
  let trayPrefs = loadTrayPrefs();
  let popoverAlive = false;
  let popoverOpen = false;
  let prewarmInFlight = false;
  let pendingShowAfterReady = false;
  let popoverToggleLock = 0;
  let inlineTrayOpen = false;
  let lastTrayCount = 0;
  let trayItemById = new Map();

  const processTray = createTrayProcessor(() => {
    const lastOutput = deps.getLastOutput();
    if (lastOutput) render(lastOutput);
  });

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

  function render(output) {
    const wrap = document.getElementById('mod-systray');
    const pinnedEl = document.getElementById('tray-pinned');
    const inlineEl = document.getElementById('tray-inline');
    const toggleBtn = document.getElementById('btn-tray-toggle');
    if (deps.getUserConfig().modules?.systray === false) {
      wrap.classList.add('hidden');
      trayItemById.clear();
      lastTrayCount = 0;
      return;
    }
    const rawIcons = output?.systray?.icons ?? [];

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

    const strings = deps.getStrings();
    if (trayMode === 'popover') {
      reconcileTrayButtons(pinnedEl, pinned, strings.trayUnpinHint);
      reconcileTrayButtons(inlineEl, []);
    } else {
      reconcileTrayButtons(pinnedEl, pinned, strings.trayUnpinHint);
      reconcileTrayButtons(inlineEl, overflow);
      requestAnimationFrame(updateInlineTrayFades);
    }

    const showCount = deps.getUserConfig().trayShowCount && overflow.length > 0 && !(trayMode === 'inline' && inlineTrayOpen);
    const chevron = trayMode === 'inline' ? ICONS.chevronLeft : ICONS.chevronDown;
    const countText = showCount ? String(overflow.length) : '';
    const isOpen = trayMode === 'popover' ? popoverOpen : inlineTrayOpen;

    if (isOpen && trayMode === 'popover') {
      toggleBtn.removeAttribute('title');
    } else {
      toggleBtn.title = strings.trayToggleTip(trayMode);
    }

    const toggleSig = `${trayMode}|${countText}|${isOpen ? 1 : 0}`;
    if (toggleBtn.dataset.sig !== toggleSig) {
      toggleBtn.dataset.sig = toggleSig;
      toggleBtn.innerHTML = countText ? `${chevron}<span class="tray-count">${countText}</span>` : chevron;
    }
  }

  async function computePopoverAnchor() {
    const { width, height } = computePopoverDimensions(Math.max(1, lastTrayCount));
    const toggleEl = document.getElementById('btn-tray-toggle');
    const trayEl = document.getElementById('mod-systray');
    const rect = toggleEl?.getBoundingClientRect() ?? trayEl?.getBoundingClientRect();
    const anchorCenterX =
      rect && rect.width > 0 ? rect.left + rect.width / 2 : window.innerWidth - width / 2 - 12;
    const x = Math.max(4, Math.min(Math.round(window.innerWidth - width - 4), Math.round(anchorCenterX - width / 2)));
    const y = deps.getDensity() === 'compact' ? 37 : 43;

    const fallbackScale = window.devicePixelRatio || 1;
    let barPhysX = Number.isFinite(window.screenX) ? Math.round(window.screenX * fallbackScale) : 0;
    let barPhysY = Number.isFinite(window.screenY) ? Math.round(window.screenY * fallbackScale) : 0;
    let barPhysW = Math.round(window.innerWidth * fallbackScale);
    const win = deps.getZebarRef()?.currentWidget?.()?.tauriWindow;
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
      barId: deps.barId,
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
        if (parsed?.barId && parsed.barId !== deps.barId && Number(parsed.expiresAt) > now) {
          return false;
        }
      }
      window.localStorage.setItem(
        POPOVER_PREWARM_LOCK_KEY,
        JSON.stringify({ barId: deps.barId, expiresAt: now + 8000 }),
      );
      return true;
    } catch {
      return true;
    }
  }

  async function prewarm(force = false) {
    const zebarRef = deps.getZebarRef();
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
      const lastOutput = deps.getLastOutput();
      if (lastOutput) render(lastOutput);
      return;
    }

    const now = Date.now();
    if (now - popoverToggleLock < 280) return;
    popoverToggleLock = now;

    if (popoverOpen) {
      pendingShowAfterReady = false;
      broadcastMessage({ type: 'HIDE_TRAY_POPOVER', barId: deps.barId });
      popoverOpen = false;
      const lastOutput = deps.getLastOutput();
      if (lastOutput) render(lastOutput);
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

    pendingShowAfterReady = true;
    await prewarm(true);
  }

  function switchTrayMode() {
    const next = trayMode === 'popover' ? 'inline' : 'popover';
    trayMode = saveTrayMode(next);
    inlineTrayOpen = false;
    pendingShowAfterReady = false;
    if (trayMode === 'inline') {
      if (popoverOpen) {
        broadcastMessage({ type: 'HIDE_TRAY_POPOVER', barId: deps.barId });
        popoverOpen = false;
      }
    } else {
      setTimeout(() => prewarm(false), 150);
    }
    const lastOutput = deps.getLastOutput();
    if (lastOutput) render(lastOutput);
    const strings = deps.getStrings();
    deps.showToast(trayMode === 'popover' ? strings.trayToastPopover : strings.trayToastInline);
  }

  function hideIfOpen() {
    if (popoverOpen) {
      broadcastMessage({ type: 'HIDE_TRAY_POPOVER', barId: deps.barId });
    }
  }

  async function handleBroadcast(msg) {
    if (msg.type === 'TRAY_PREFS_CHANGED') {
      trayPrefs = msg.prefs ?? loadTrayPrefs();
      const lastOutput = deps.getLastOutput();
      if (lastOutput) render(lastOutput);
    } else if (msg.type === 'TRAY_POPOVER_READY') {
      prewarmInFlight = false;
      popoverAlive = true;
      if (pendingShowAfterReady) {
        pendingShowAfterReady = false;
        const pos = await computePopoverAnchor();
        broadcastMessage({ type: 'SHOW_TRAY_POPOVER', ...pos });
      } else if (!msg.barId || msg.barId === deps.barId) {
        popoverOpen = Boolean(msg.open);
      }
      const lastOutput = deps.getLastOutput();
      if (lastOutput) render(lastOutput);
    } else if (msg.type === 'TRAY_POPOVER_STATE') {
      prewarmInFlight = false;
      popoverAlive = true;
      if (!msg.barId || msg.barId === deps.barId) {
        popoverOpen = Boolean(msg.open);
        if (!popoverOpen) popoverToggleLock = Date.now();
        const lastOutput = deps.getLastOutput();
        if (lastOutput) render(lastOutput);
      } else if (msg.open && popoverOpen) {
        popoverOpen = false;
        const lastOutput = deps.getLastOutput();
        if (lastOutput) render(lastOutput);
      }
    } else if (msg.type === 'TRAY_POPOVER_CLOSED') {
      prewarmInFlight = false;
      popoverAlive = false;
      popoverOpen = false;
      pendingShowAfterReady = false;
      popoverToggleLock = Date.now();
      const lastOutput = deps.getLastOutput();
      if (lastOutput) render(lastOutput);
    }
  }

  function bindTrayContainerEvents(el) {
    el.addEventListener('mouseover', e => {
      const btn = e.target.closest('[data-tray-id]');
      const lastOutput = deps.getLastOutput();
      if (!btn || btn.contains(e.relatedTarget) || !lastOutput?.systray) return;
      lastOutput.systray.onHoverEnter?.(btn.dataset.trayId);
    });

    el.addEventListener('mouseout', e => {
      const btn = e.target.closest('[data-tray-id]');
      const lastOutput = deps.getLastOutput();
      if (!btn || btn.contains(e.relatedTarget) || !lastOutput?.systray) return;
      lastOutput.systray.onHoverLeave?.(btn.dataset.trayId);
    });

    el.addEventListener('click', e => {
      const btn = e.target.closest('[data-tray-id]');
      const lastOutput = deps.getLastOutput();
      if (btn && lastOutput?.systray) {
        lastOutput.systray.onLeftClick?.(btn.dataset.trayId);
      }
    });

    el.addEventListener('contextmenu', e => {
      const btn = e.target.closest('[data-tray-id]');
      const lastOutput = deps.getLastOutput();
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
        const lastOutput = deps.getLastOutput();
        if (lastOutput) render(lastOutput);
      }
    });
  }

  function bindEvents() {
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
  }

  function configure({ mode, prefs, inlineOpen }) {
    if (mode === 'inline' || mode === 'popover') trayMode = mode;
    if (prefs) trayPrefs = prefs;
    if (typeof inlineOpen === 'boolean') inlineTrayOpen = inlineOpen;
  }

  function cleanup() {
    broadcastMessage({ type: 'DESTROY_TRAY_POPOVER', barId: deps.barId });
  }

  return {
    render,
    bindEvents,
    prewarm,
    hideIfOpen,
    handleBroadcast,
    configure,
    getMode: () => trayMode,
    cleanup,
  };
}
