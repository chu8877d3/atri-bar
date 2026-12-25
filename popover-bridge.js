import { broadcastMessage } from './tray-core.js';

const POPOVER_PREWARM_LOCK_KEY = 'atri-bar-popover-prewarm-lock';

export function clampPopoverPhysX(anchorPhysX, physW, barPhysX, barPhysW, margin = 4) {
  const minX = barPhysX + margin;
  const maxX = Math.max(minX, barPhysX + barPhysW - physW - margin);
  return Math.max(minX, Math.min(maxX, Math.round(anchorPhysX - physW / 2)));
}

export function createPopoverBridge(deps) {
  let popoverAlive = false;
  let openPanel = null;
  let prewarmInFlight = false;
  let pendingShow = null;
  let toggleLockUntil = 0;
  const stateListeners = new Set();

  function notifyState() {
    for (const fn of stateListeners) {
      fn(openPanel);
    }
  }

  function onStateChange(fn) {
    stateListeners.add(fn);
    return () => stateListeners.delete(fn);
  }

  async function computeAnchor(anchorEl, size) {
    const width = size?.width ?? 252;
    const height = size?.height ?? 206;
    const rect = anchorEl?.getBoundingClientRect?.();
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
        const [pos, winSize] = await Promise.all([
          win.innerPosition?.() ?? win.outerPosition?.(),
          win.innerSize?.() ?? win.outerSize?.(),
        ]);
        if (pos && Number.isFinite(pos.x) && Number.isFinite(pos.y)) {
          barPhysX = pos.x;
          barPhysY = pos.y;
        }
        if (winSize && winSize.width > 0) {
          barPhysW = winSize.width;
        }
      } catch {
        // Fallback to screenX/screenY + DPR estimate.
      }
    }

    const pxPerCss = window.innerWidth > 0 ? barPhysW / window.innerWidth : fallbackScale;
    const physW = Math.ceil(width * pxPerCss);
    const physH = Math.ceil(height * pxPerCss);
    const anchorPhysX = barPhysX + anchorCenterX * pxPerCss;
    const physX = clampPopoverPhysX(anchorPhysX, physW, barPhysX, barPhysW, 4);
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

  function acquirePrewarmLock() {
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
    if (popoverAlive || prewarmInFlight || !zebarRef?.startWidget) return;
    if (!force && !acquirePrewarmLock()) return;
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
      pendingShow = null;
      try {
        window.localStorage.removeItem('atri-bar-popover-start-hidden');
        window.localStorage.removeItem(POPOVER_PREWARM_LOCK_KEY);
      } catch {
        // Ignore storage errors.
      }
    }
  }

  async function showPending() {
    const req = pendingShow;
    pendingShow = null;
    if (!req) return;
    const size = typeof req.getSize === 'function' ? req.getSize() : req.size;
    const anchorEl = typeof req.getAnchorEl === 'function' ? req.getAnchorEl() : req.anchorEl;
    const pos = await computeAnchor(anchorEl, size);
    broadcastMessage({
      type: 'SHOW_POPOVER',
      panel: req.panel,
      ...pos,
    });
  }

  async function togglePanel(panel, getAnchorEl, getSize) {
    const now = Date.now();
    if (now < toggleLockUntil) return;
    toggleLockUntil = now + 240;

    if (openPanel === panel) {
      pendingShow = null;
      broadcastMessage({ type: 'HIDE_POPOVER', barId: deps.barId });
      openPanel = null;
      notifyState();
      return;
    }

    const req = { panel, getAnchorEl, getSize };
    if (popoverAlive) {
      const size = typeof getSize === 'function' ? getSize() : getSize;
      const anchorEl = typeof getAnchorEl === 'function' ? getAnchorEl() : getAnchorEl;
      const pos = await computeAnchor(anchorEl, size);
      broadcastMessage({
        type: 'SHOW_POPOVER',
        panel,
        ...pos,
      });
      return;
    }

    pendingShow = req;
    if (prewarmInFlight) return;
    await prewarm(true);
  }

  function hideIfOpen(panel = null) {
    if (!openPanel) return;
    if (panel && openPanel !== panel) return;
    pendingShow = null;
    broadcastMessage({ type: 'HIDE_POPOVER', barId: deps.barId });
  }

  async function handleBroadcast(msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'POPOVER_READY' || msg.type === 'TRAY_POPOVER_READY') {
      prewarmInFlight = false;
      popoverAlive = true;
      if (pendingShow) {
        await showPending();
      } else if (!msg.barId || msg.barId === deps.barId) {
        openPanel = msg.open ? (msg.panel || 'tray') : null;
        notifyState();
      }
    } else if (msg.type === 'POPOVER_STATE' || msg.type === 'TRAY_POPOVER_STATE') {
      prewarmInFlight = false;
      popoverAlive = true;
      if (!msg.barId || msg.barId === deps.barId) {
        const nextPanel = msg.open ? (msg.panel || 'tray') : null;
        if (!nextPanel && openPanel) {
          toggleLockUntil = Date.now() + 240;
        }
        openPanel = nextPanel;
        notifyState();
      } else if (msg.open && openPanel) {
        openPanel = null;
        notifyState();
      }
    } else if (msg.type === 'POPOVER_CLOSED' || msg.type === 'TRAY_POPOVER_CLOSED') {
      prewarmInFlight = false;
      popoverAlive = false;
      openPanel = null;
      pendingShow = null;
      toggleLockUntil = Date.now() + 240;
      notifyState();
    }
  }

  function cleanup() {
    broadcastMessage({ type: 'DESTROY_POPOVER', barId: deps.barId });
  }

  return {
    prewarm,
    togglePanel,
    hideIfOpen,
    handleBroadcast,
    onStateChange,
    isPanelOpen: panel => openPanel === panel,
    getOpenPanel: () => openPanel,
    cleanup,
  };
}
