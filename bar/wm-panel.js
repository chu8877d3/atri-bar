import { formatWindowLabel, renderAppIconSvg, resolveApp } from '../shared/app-registry.js';
import { ICONS, escapeHtml } from '../shared/ui-icons.js';
import { collectWindows, computeIslandPush, createWindowScroller } from './window-list.js';

export function buildDisplayWorkspaces(wm, showAdjacent) {
  const workspaces = wm?.currentWorkspaces ?? [];
  const activeWs =
    wm?.displayedWorkspace ?? wm?.focusedWorkspace ?? workspaces.find(w => w.isDisplayed || w.hasFocus) ?? null;

  if (!showAdjacent || !activeWs || !/^[1-9]\d*$/.test(String(activeWs.name))) {
    return { activeWs, displayWorkspaces: workspaces };
  }

  const curNum = Number(activeWs.name);
  const allKnownNames = new Set(
    [...workspaces, ...(wm?.allWorkspaces ?? [])].map(w => String(w.name)),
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

  if (extras.length === 0) {
    return { activeWs, displayWorkspaces: workspaces };
  }

  const combined = [...workspaces, ...extras];
  if (combined.every(w => /^[1-9]\d*$/.test(String(w.name)))) {
    combined.sort((a, b) => Number(a.name) - Number(b.name));
    return { activeWs, displayWorkspaces: combined };
  }

  const out = [];
  const prevExtra = extras.find(e => Number(e.name) === curNum - 1);
  const nextExtra = extras.find(e => Number(e.name) === curNum + 1);
  for (const ws of workspaces) {
    if (ws.name === activeWs.name && prevExtra) out.push(prevExtra);
    out.push(ws);
    if (ws.name === activeWs.name && nextExtra) out.push(nextExtra);
  }
  return { activeWs, displayWorkspaces: out };
}

export function summarizeWorkspaceApps(windows) {
  const names = new Map();
  const icons = new Map();
  for (const win of windows) {
    const app = resolveApp(win);
    if (names.has(app.id)) continue;
    names.set(app.id, app.name);
    const iconSig = app.iconKind === 'vector' ? `v:${app.iconType}` : `m:${app.monogram}`;
    if (icons.size < 2 && !icons.has(iconSig)) icons.set(iconSig, { app, iconSig });
  }
  return {
    appNames: [...names.values()],
    visibleApps: [...icons.values()],
    extraCount: names.size - icons.size,
  };
}

export function createWmPanel(deps) {
  let windowById = new Map();
  let lastGlazeWmRef = null;
  let lastFocusedWinId = null;
  let lastActiveWsName = null;
  let winExpanded = false;
  let widthAnimation = null;
  let layoutFrame = null;
  let revealPending = false;
  const closedWindowIds = new Set();
  const left = document.getElementById('island-left');
  const center = document.getElementById('island-center');
  const right = document.getElementById('island-right');
  const listEl = document.getElementById('window-list');
  const expandBtn = document.getElementById('btn-win-expand');
  const scroller = createWindowScroller(listEl);

  function updateFades() {
    const max = listEl.scrollWidth - listEl.clientWidth;
    listEl.classList.toggle('fade-left', listEl.scrollLeft > 2);
    listEl.classList.toggle('fade-right', listEl.scrollLeft < max - 2);
  }

  function updateExpandButton() {
    const strings = deps.getStrings();
    const label = winExpanded ? strings.winCollapse : strings.winExpand;
    expandBtn.title = label;
    expandBtn.setAttribute('aria-label', label);
    expandBtn.setAttribute('aria-expanded', String(winExpanded));
    // Measure without the button so its own width cannot sustain an overflow.
    if (!winExpanded) {
      expandBtn.style.position = 'absolute';
      const overflow = listEl.scrollWidth > listEl.clientWidth + 1;
      expandBtn.style.position = '';
      expandBtn.classList.toggle('hidden', !overflow);
    }
  }

  function positionIslands() {
    if (!left.classList.contains('win-push')) {
      center.style.transform = '';
      right.style.transform = '';
      return;
    }
    const gap = parseFloat(getComputedStyle(left.parentElement).columnGap) || 0;
    const push = computeIslandPush(
      left.offsetLeft + left.offsetWidth, gap, center.offsetLeft, center.offsetWidth, right.offsetLeft,
    );
    center.style.transform = push.center ? `translateX(${push.center}px)` : '';
    right.style.transform = push.right ? `translateX(${push.right}px)` : '';
  }

  function scheduleLayout(reveal = false) {
    if (listEl.classList.contains('hidden')) return;
    revealPending ||= reveal;
    if (layoutFrame !== null || widthAnimation) return;
    layoutFrame = requestAnimationFrame(() => {
      layoutFrame = null;
      if (widthAnimation) return;
      updateExpandButton();
      positionIslands();
      updateFades();
      if (revealPending) revealFocusedWindowWithNeighbors();
      revealPending = false;
    });
  }

  function setWinExpanded(next) {
    if (winExpanded === next) return;
    deps.hidePopover();
    scroller.stop();
    const from = left.getBoundingClientRect().width;
    widthAnimation?.cancel();
    widthAnimation = null;
    winExpanded = next;
    left.classList.toggle('win-expanded', next);
    left.classList.toggle('win-push', next && deps.getUserConfig().windowListPush !== false);
    for (const button of listEl.children) {
      const title = button.querySelector('.win-title');
      const win = windowById.get(button.dataset.winId);
      title.textContent = next && win?.title?.trim() ? win.title : title.dataset.label;
    }
    updateExpandButton();
    positionIslands();

    // Measure the real CSS grid slot at both ends, including narrow screens.
    const to = left.getBoundingClientRect().width;
    if (Math.abs(to - from) > 1 && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      widthAnimation = left.animate(
        [{ width: `${from}px`, maxWidth: '100cqw' }, { width: `${to}px`, maxWidth: '100cqw' }],
        { duration: 260, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
      );
      widthAnimation.onfinish = () => {
        widthAnimation = null;
        scheduleLayout(true);
      };
    }
    scheduleLayout(true);
  }

  function resetWindowList() {
    deps.hidePopover();
    scroller.stop();
    if (layoutFrame !== null) cancelAnimationFrame(layoutFrame);
    layoutFrame = null;
    revealPending = false;
    widthAnimation?.cancel();
    widthAnimation = null;
    winExpanded = false;
    left.classList.remove('win-expanded', 'win-push');
    positionIslands();
    expandBtn.classList.add('hidden');
    expandBtn.setAttribute('aria-expanded', 'false');
    listEl.classList.remove('fade-left', 'fade-right');
    listEl.scrollLeft = 0;
    listEl.dataset.sig = '';
    listEl.replaceChildren();
    lastActiveWsName = null;
    lastFocusedWinId = null;
  }

  function revealFocusedWindowWithNeighbors() {
    if (!listEl || listEl.scrollWidth <= listEl.clientWidth + 1) return;
    const btn = listEl.querySelector('.win-item.focused');
    if (!btn) return;
    const prevBtn = btn.previousElementSibling;
    const nextBtn = btn.nextElementSibling;
    const pad = 8;
    const viewLeft = listEl.scrollLeft;
    const viewRight = viewLeft + listEl.clientWidth;

    const btnLeft = btn.offsetLeft;
    const btnRight = btnLeft + btn.offsetWidth;
    const desiredLeft = (prevBtn ? prevBtn.offsetLeft : btnLeft) - pad;
    const desiredRight = (nextBtn ? nextBtn.offsetLeft + nextBtn.offsetWidth : btnRight) + pad;

    if (desiredRight > viewRight) {
      const target = Math.min(btnLeft - pad, desiredRight - listEl.clientWidth);
      scroller.scrollTo(target);
    } else if (desiredLeft < viewLeft) {
      const target = Math.max(btnRight + pad - listEl.clientWidth, desiredLeft);
      scroller.scrollTo(target);
    }
  }

  function render(output) {
    const wm = output?.glazewm;
    const wsEl = document.getElementById('workspaces');
    const controlsEl = document.getElementById('wm-controls');
    const divWin = document.getElementById('divider-window');
    const strings = deps.getStrings();

    if (!wm) {
      wsEl.innerHTML = '';
      wsEl.dataset.sig = '';
      controlsEl.innerHTML = '';
      controlsEl.dataset.sig = '';
      if (lastGlazeWmRef) resetWindowList();
      lastGlazeWmRef = null;
      closedWindowIds.clear();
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
    const cfg = deps.getUserConfig();
    const modules = cfg.modules ?? {};
    const { activeWs, displayWorkspaces } = buildDisplayWorkspaces(wm, cfg.showAdjacentWorkspaces);

    if (modules.workspaces === false) {
      wsEl.innerHTML = '';
      wsEl.dataset.sig = '';
      wsEl.classList.add('hidden');
    } else {
      wsEl.classList.remove('hidden');
      const wsMeta = displayWorkspaces.map(ws => ({
        ws,
        ...summarizeWorkspaceApps(
          ws.isVirtualEmpty ? [] : collectWindows(ws).filter(w => !closedWindowIds.has(w.id)),
        ),
      }));

      const wsSig = `${strings.locale}|${wsMeta
        .map(
          ({ ws, visibleApps, extraCount, appNames }) =>
            `${ws.name}:${ws.displayName ?? ''}:${ws.hasFocus ? 1 : 0}:${ws.isDisplayed ? 1 : 0}:${ws.isVirtualEmpty ? 1 : 0}:${extraCount}:${visibleApps.map(u => u.iconSig).join(',')}:${appNames.join(',')}`,
        )
        .join('|')}`;

      if (wsEl.dataset.sig !== wsSig) {
        wsEl.dataset.sig = wsSig;
        wsEl.innerHTML = wsMeta
          .map(({ ws, visibleApps, extraCount, appNames }) => {
            const classes = ['workspace'];
            if (ws.hasFocus) classes.push('focused');
            if (ws.isDisplayed) classes.push('displayed');
            if (ws.isVirtualEmpty) classes.push('empty');
            const label = escapeHtml(ws.displayName ?? ws.name);
            const nameAttr = escapeHtml(ws.name);
            const iconsHtml =
              visibleApps.length > 0
                ? `<span class="ws-icons">${visibleApps.map(u => renderAppIconSvg(u.app, 10)).join('')}${extraCount > 0 ? `<span class="ws-more">+${extraCount}</span>` : ''}</span>`
                : '';
            const namesTip = appNames.filter(Boolean).join(', ');
            const tip = ws.isVirtualEmpty ? strings.wsEmpty(ws.name) : strings.wsOccupied(ws.name, namesTip);
            return `<button type="button" class="${classes.join(' ')}" data-ws="${nameAttr}" title="${escapeHtml(tip)}"><span>${label}</span>${iconsHtml}</button>`;
          })
          .join('');
        requestAnimationFrame(() => {
          const focusedBtn = wsEl.querySelector('.workspace.focused');
          focusedBtn?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
          const maxScroll = wsEl.scrollWidth - wsEl.clientWidth;
          wsEl.classList.toggle('fade-left', wsEl.scrollLeft > 2);
          wsEl.classList.toggle('fade-right', maxScroll > 2 && wsEl.scrollLeft < maxScroll - 2);
        });
      }
    }

    const modeSig = (wm.bindingModes ?? []).map(m => `${m.name}:${m.displayName ?? ''}`).join('|');
    const ctrlSig = `${strings.locale}|${wm.isPaused ? 1 : 0}|${modeSig}|${wm.tilingDirection ?? ''}`;
    if (controlsEl.dataset.sig !== ctrlSig) {
      controlsEl.dataset.sig = ctrlSig;
      const ctrlParts = [];
      if (wm.isPaused) {
        ctrlParts.push(
          `<button type="button" class="wm-badge paused" data-wm-cmd="wm-toggle-pause" title="${escapeHtml(strings.wmResume)}">PAUSED</button>`,
        );
      }
      for (const mode of wm.bindingModes ?? []) {
        const modeName = escapeHtml(mode.name);
        const modeLabel = escapeHtml(mode.displayName ?? mode.name);
        ctrlParts.push(
          `<button type="button" class="wm-badge mode" data-wm-cmd="wm-disable-binding-mode --name ${modeName}" title="${escapeHtml(strings.wmExitMode(modeLabel))}">${modeLabel}</button>`,
        );
      }
      const splitIcon = wm.tilingDirection === 'horizontal' ? ICONS.splitH : ICONS.splitV;
      const splitTitle = wm.tilingDirection === 'horizontal' ? strings.wmTilingH : strings.wmTilingV;
      ctrlParts.push(
        `<button type="button" class="icon-btn" data-wm-cmd="toggle-tiling-direction" title="${escapeHtml(splitTitle)}">${splitIcon}</button>`,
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

    if (modules.windowList === false || activeWindows.length === 0) {
      if (!listEl.classList.contains('hidden')) resetWindowList();
      divWin.classList.add('hidden');
      listEl.classList.add('hidden');
      return;
    }

    const activeWsName = activeWs?.name ?? null;
    if (lastActiveWsName !== null && activeWsName !== lastActiveWsName) {
      resetWindowList();
    }
    lastActiveWsName = activeWsName;

    const resolvedList = activeWindows.map(w => ({ win: w, app: resolveApp(w) }));
    const appCounts = new Map();
    for (const { app } of resolvedList) {
      appCounts.set(app.id, (appCounts.get(app.id) ?? 0) + 1);
    }

    const focusedId = wm.focusedContainer?.id;
    const focusChanged = focusedId && focusedId !== lastFocusedWinId;
    if (focusChanged) {
      const hadPrev = lastFocusedWinId !== null;
      lastFocusedWinId = focusedId;
      if (hadPrev) {
        deps.hidePopover();
      }
    }

    const renderedMeta = resolvedList.map(({ win, app }) => {
      const dupCount = appCounts.get(app.id) ?? 1;
      const label = formatWindowLabel(win, app, dupCount);
      const isFocused = Boolean(win.hasFocus || (focusedId && win.id === focusedId));
      const stateType = win.state?.type ?? 'tiling';
      return { win, app, label, isFocused, stateType };
    });

    const winSig = `${strings.locale}|${deps.getDensity()}|${renderedMeta
      .map(
        m =>
          `${m.win.id}:${m.isFocused ? 1 : 0}:${m.stateType}:${m.label}:${m.win.title ?? ''}:${m.app.iconKind}:${m.app.iconType}:${m.app.monogram}`,
      )
      .join('|')}`;

    const widths = deps.getDensity() === 'compact' ? [148, 108, 84, 70] : [185, 136, 104, 84];
    if (listEl.dataset.sig !== winSig) {
      listEl.dataset.sig = winSig;
      listEl.innerHTML = renderedMeta
        .map(({ win, app, label, isFocused, stateType }) => {
          const classes = ['win-item'];
          if (isFocused) classes.push('focused');
          if (stateType === 'minimized') classes.push('minimized');

          const tip = [
            win.title || app.name,
            `${app.name} · ${strings.winState(stateType)}`,
            strings.winHints,
          ].join('\n');

          const text = winExpanded && win.title?.trim() ? win.title : label;
          // Only shorten per-window titles when the same app has several windows.
          const maxW = widths[Math.min(widths.length, appCounts.get(app.id)) - 1];
          return `<button type="button" class="${classes.join(' ')}" style="--win-max-w:${maxW}px" data-win-id="${escapeHtml(win.id)}" title="${escapeHtml(tip)}">${renderAppIconSvg(app, 13)}<span class="win-title" data-label="${escapeHtml(label)}">${escapeHtml(text)}</span></button>`;
        })
        .join('');
      divWin.classList.remove('hidden');
      listEl.classList.remove('hidden');
      scheduleLayout(Boolean(focusChanged));
    }
  }

  function bindEvents() {
    expandBtn.innerHTML = ICONS.chevronLeft;
    expandBtn.addEventListener('click', e => {
      e.stopPropagation();
      setWinExpanded(!winExpanded);
    });

    const observer = new ResizeObserver(() => scheduleLayout());
    for (const el of [left.parentElement, left, center, right, listEl]) observer.observe(el);
    document.fonts.ready.then(() => scheduleLayout());

    left.addEventListener('click', async e => {
      const lastOutput = deps.getLastOutput();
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

    left.addEventListener('mousedown', e => {
      if (e.button === 1 && e.target.closest('[data-win-id]')) {
        e.preventDefault();
      }
    });

    left.addEventListener('auxclick', async e => {
      if (e.button !== 1) return;
      const lastOutput = deps.getLastOutput();
      const winBtn = e.target.closest('[data-win-id]');
      if (winBtn && lastOutput?.glazewm) {
        e.preventDefault();
        const id = winBtn.dataset.winId;
        // GlazeWM does not emit a focus_changed update to Zebar when an unfocused window closes,
        // so hide it optimistically and reconcile (or restore on focus) on the next GlazeWM snapshot.
        closedWindowIds.add(id);
        render(lastOutput);
        try {
          await lastOutput.glazewm.runCommand('close', id);
        } catch {
          closedWindowIds.delete(id);
          const fresh = deps.getLastOutput();
          if (fresh) render(fresh);
        }
      }
    });

    left.addEventListener('contextmenu', e => {
      const lastOutput = deps.getLastOutput();
      const winBtn = e.target.closest('[data-win-id]');
      if (winBtn && lastOutput?.glazewm) {
        e.preventDefault();
        lastOutput.glazewm.runCommand('toggle-floating --centered', winBtn.dataset.winId);
      }
    });

    listEl.addEventListener(
      'wheel',
      e => {
        if (listEl.scrollWidth <= listEl.clientWidth + 1) return;
        e.preventDefault();
        const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
        scroller.wheel(delta);
      },
      { passive: false },
    );
    listEl.addEventListener('scroll', updateFades);

    document.getElementById('workspaces').addEventListener(
      'wheel',
      e => {
        const lastOutput = deps.getLastOutput();
        if (!lastOutput?.glazewm) return;
        e.preventDefault();
        const cmd = e.deltaY < 0 ? 'focus --prev-active-workspace' : 'focus --next-active-workspace';
        lastOutput.glazewm.runCommand(cmd);
      },
      { passive: false },
    );
  }

  return { render, bindEvents };
}
