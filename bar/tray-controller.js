import {
  computePopoverDimensions,
  createTrayProcessor,
  loadTrayMode,
  loadTrayPrefs,
  saveTrayMode,
  togglePinTrayKey,
} from '../shared/tray-core.js';
import { ICONS } from '../shared/ui-icons.js';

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
  let inlineTrayOpen = false;
  let lastTrayCount = 0;
  let trayItemById = new Map();

  const processTray = createTrayProcessor(() => {
    const lastOutput = deps.getLastOutput();
    if (lastOutput) render(lastOutput);
  });

  function isTrayPopoverOpen() {
    return Boolean(deps.popoverBridge?.isPanelOpen('tray'));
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

    const popoverOpen = isTrayPopoverOpen();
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

  async function toggleTray() {
    if (trayMode === 'inline') {
      inlineTrayOpen = !inlineTrayOpen;
      const lastOutput = deps.getLastOutput();
      if (lastOutput) render(lastOutput);
      return;
    }

    await deps.popoverBridge?.togglePanel(
      'tray',
      () => document.getElementById('btn-tray-toggle') ?? document.getElementById('mod-systray'),
      () => computePopoverDimensions(Math.max(1, lastTrayCount)),
    );
  }

  function switchTrayMode() {
    const next = trayMode === 'popover' ? 'inline' : 'popover';
    trayMode = saveTrayMode(next);
    inlineTrayOpen = false;
    if (trayMode === 'inline') {
      deps.popoverBridge?.hideIfOpen('tray');
    } else {
      setTimeout(() => deps.popoverBridge?.prewarm(), 150);
    }
    const lastOutput = deps.getLastOutput();
    if (lastOutput) render(lastOutput);
    const strings = deps.getStrings();
    deps.showToast(trayMode === 'popover' ? strings.trayToastPopover : strings.trayToastInline);
  }

  function handleBroadcast(msg) {
    if (msg.type === 'TRAY_PREFS_CHANGED') {
      trayPrefs = msg.prefs ?? loadTrayPrefs();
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

    deps.popoverBridge?.onStateChange(() => {
      const lastOutput = deps.getLastOutput();
      if (lastOutput) render(lastOutput);
    });
  }

  function configure({ mode, prefs, inlineOpen }) {
    if (mode === 'inline' || mode === 'popover') trayMode = mode;
    if (prefs) trayPrefs = prefs;
    if (typeof inlineOpen === 'boolean') inlineTrayOpen = inlineOpen;
  }

  return {
    render,
    bindEvents,
    handleBroadcast,
    configure,
    getMode: () => trayMode,
  };
}
