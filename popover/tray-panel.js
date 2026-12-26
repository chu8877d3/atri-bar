import {
  computePopoverDimensions,
  createTrayProcessor,
  loadTrayPrefs,
  togglePinTrayKey,
} from '../shared/tray-core.js';

export function createTrayPanel(containerEl, deps) {
  const gridEl = containerEl.querySelector('#tray-grid');
  const emptyEl = containerEl.querySelector('#empty-state');
  let trayPrefs = loadTrayPrefs();
  let lastTrayOutput = null;
  let lastItemCount = 0;
  const processTray = createTrayProcessor(() => render());

  function render(systrayOutput = lastTrayOutput) {
    if (!systrayOutput) return;
    lastTrayOutput = systrayOutput;

    emptyEl.textContent = deps.getLocale() === 'zh' ? '暂无托盘图标' : 'No tray icons';

    const { pinned, overflow } = processTray(systrayOutput?.icons ?? [], trayPrefs);
    const items = [...pinned, ...overflow];
    const pinnedSet = new Set(pinned.map(i => i.stableKey));

    const prevCount = lastItemCount;
    lastItemCount = items.length;

    const { cols } = computePopoverDimensions(items.length);
    gridEl.style.setProperty('--cols', String(cols));

    if (prevCount !== items.length) deps.onResize();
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
  }

  function bindEvents() {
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
      lastTrayOutput?.onLeftClick?.(tile.dataset.trayId);
      deps.afterClick();
    });

    gridEl.addEventListener('contextmenu', e => {
      const tile = e.target.closest('.tile');
      if (!tile) return;
      e.preventDefault();
      deps.onContextMenu();
      lastTrayOutput?.onRightClick?.(tile.dataset.trayId);
    });

    gridEl.addEventListener('auxclick', e => {
      if (e.button !== 1) return;
      const tile = e.target.closest('.tile');
      if (!tile) return;
      e.preventDefault();
      trayPrefs = togglePinTrayKey(tile.dataset.stableKey);
      render();
    });
  }

  function syncPrefs(prefs) {
    trayPrefs = prefs ?? loadTrayPrefs();
    render();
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

  return {
    render,
    bindEvents,
    syncPrefs,
    getSize: () => computePopoverDimensions(lastItemCount),
    showPreview: () => render(getPreviewTray()),
  };
}
