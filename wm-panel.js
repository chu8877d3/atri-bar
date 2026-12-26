import { formatWindowLabel, renderAppIconSvg, resolveApp } from './app-registry.js';
import { ICONS, escapeHtml } from './ui-icons.js';

export function collectWindows(node, list = []) {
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

export function createWmPanel(deps) {
  let windowById = new Map();
  let lastGlazeWmRef = null;
  let lastFocusedWinId = null;
  let lastRevealedWinId = null;
  let lastActiveWsName = null;
  let winExpanded = false;
  let expandFadeTimer = null;
  let scrollTarget = null;
  let scrollRafId = 0;
  let scrollLastTime = 0;
  const closedWindowIds = new Set();

  function getCollapsedMaxWidth() {
    return deps.getDensity() === 'compact' ? 300 : 390;
  }

  function applyIslandPush(centerPush, rightPush) {
    const centerIsland = document.getElementById('island-center');
    const rightIsland = document.getElementById('island-right');
    if (centerIsland) {
      centerIsland.style.transform = centerPush > 0 ? `translateX(${centerPush}px)` : '';
    }
    if (rightIsland) {
      rightIsland.style.transform = rightPush > 0 ? `translateX(${rightPush}px)` : '';
    }
  }

  function updateExpandButtonVisibility(listEl) {
    const expandBtn = document.getElementById('btn-win-expand');
    if (!expandBtn || !listEl) return;
    if (!expandBtn.dataset.iconReady) {
      expandBtn.dataset.iconReady = '1';
      expandBtn.innerHTML = ICONS.chevronLeft;
    }
    const isOverflowing = listEl.scrollWidth > listEl.clientWidth + 1;
    const shouldShow = winExpanded || isOverflowing;
    expandBtn.classList.toggle('hidden', !shouldShow);
    const isZh = deps.getStrings().locale === 'zh';
    expandBtn.title = winExpanded
      ? isZh ? '收起窗口列表' : 'Collapse window list'
      : isZh ? '展开全部窗口标题' : 'Expand all window titles';
  }

  function updateWindowListFades(listEl) {
    if (!listEl) return;
    const maxScroll = listEl.scrollWidth - listEl.clientWidth;
    listEl.classList.toggle('fade-left', listEl.scrollLeft > 2);
    listEl.classList.toggle('fade-right', maxScroll > 2 && listEl.scrollLeft < maxScroll - 2);
    updateExpandButtonVisibility(listEl);
  }

  function layoutExpandedWindowList(animateFromCurrent = false) {
    const appEl = document.querySelector('.app');
    const leftIsland = document.getElementById('island-left');
    const centerIsland = document.getElementById('island-center');
    const rightIsland = document.getElementById('island-right');
    const listEl = document.getElementById('window-list');
    const expandBtn = document.getElementById('btn-win-expand');
    if (!appEl || !leftIsland || !listEl || !expandBtn) return;

    if (!winExpanded) {
      leftIsland.classList.remove('win-expanded');
      leftIsland.classList.add('win-collapsing');
      listEl.style.maxWidth = '';
      applyIslandPush(0, 0);
      clearTimeout(expandFadeTimer);
      expandFadeTimer = setTimeout(() => {
        leftIsland.classList.remove('win-collapsing');
        updateWindowListFades(listEl);
      }, 280);
      return;
    }

    const startWidth = Math.ceil(listEl.getBoundingClientRect().width);
    if (animateFromCurrent) {
      listEl.style.transition = 'none';
      listEl.style.maxWidth = `${startWidth}px`;
    }

    leftIsland.classList.remove('win-collapsing');
    leftIsland.classList.add('win-expanded');
    expandBtn.classList.remove('hidden');

    const appStyle = getComputedStyle(appEl);
    const padRight = parseFloat(appStyle.paddingRight) || 15;
    const appGap = parseFloat(appStyle.columnGap) || 8;
    const islandStyle = getComputedStyle(leftIsland);
    const islandGap = parseFloat(islandStyle.columnGap) || 4;
    const islandPadRight = parseFloat(islandStyle.paddingRight) || 6;

    const listLeft = leftIsland.offsetLeft + listEl.offsetLeft;
    const expandBtnW = expandBtn.offsetWidth || 24;

    const maxAllowedListW = Math.max(
      getCollapsedMaxWidth(),
      Math.floor(appEl.clientWidth - padRight - listLeft - islandGap - expandBtnW - islandPadRight),
    );
    const neededListW = Math.ceil(listEl.scrollWidth);
    const targetListW = Math.min(maxAllowedListW, Math.max(getCollapsedMaxWidth(), neededListW));

    const newLeftRightEdge =
      listLeft + targetListW + islandGap + expandBtnW + islandPadRight;

    let centerPush = 0;
    let rightPush = 0;
    if (centerIsland) {
      const baseCenterLeft = centerIsland.offsetLeft;
      const baseCenterRight = baseCenterLeft + centerIsland.offsetWidth;
      centerPush = Math.max(0, Math.ceil(newLeftRightEdge + appGap - baseCenterLeft));
      if (rightIsland) {
        const baseRightLeft = rightIsland.offsetLeft;
        rightPush = Math.max(0, Math.ceil(baseCenterRight + centerPush + appGap - baseRightLeft));
      }
    } else if (rightIsland) {
      const baseRightLeft = rightIsland.offsetLeft;
      rightPush = Math.max(0, Math.ceil(newLeftRightEdge + appGap - baseRightLeft));
    }

    if (animateFromCurrent) {
      void listEl.offsetWidth;
      listEl.style.transition = '';
    }
    listEl.style.maxWidth = `${targetListW}px`;
    applyIslandPush(centerPush, rightPush);

    clearTimeout(expandFadeTimer);
    expandFadeTimer = setTimeout(() => updateWindowListFades(listEl), 280);
  }

  function setWinExpanded(next) {
    const desired = Boolean(next);
    if (winExpanded === desired) return;
    winExpanded = desired;
    layoutExpandedWindowList(true);
  }

  function animateWindowListTo(listEl, target) {
    const maxScroll = Math.max(0, listEl.scrollWidth - listEl.clientWidth);
    if (maxScroll <= 1) return;
    scrollTarget = Math.max(0, Math.min(maxScroll, target));
    if (Math.abs(scrollTarget - listEl.scrollLeft) < 1.2) {
      listEl.scrollLeft = scrollTarget;
      scrollTarget = null;
      updateWindowListFades(listEl);
      return;
    }
    if (scrollRafId) return;
    scrollLastTime = performance.now();
    const step = now => {
      const dt = Math.min(48, Math.max(1, now - scrollLastTime));
      scrollLastTime = now;
      const diff = scrollTarget - listEl.scrollLeft;
      if (Math.abs(diff) < 1.2) {
        listEl.scrollLeft = scrollTarget;
        scrollTarget = null;
        scrollRafId = 0;
        updateWindowListFades(listEl);
        return;
      }
      const ease = 1 - Math.exp(-dt * 0.0115);
      const maxStep = dt * 0.42;
      const minStep = dt * 0.06;
      const mag = Math.min(Math.abs(diff), Math.min(maxStep, Math.max(minStep, Math.abs(diff) * ease)));
      listEl.scrollLeft += Math.sign(diff) * mag;
      updateWindowListFades(listEl);
      scrollRafId = requestAnimationFrame(step);
    };
    scrollRafId = requestAnimationFrame(step);
  }

  function smoothScrollWindowList(listEl, rawDelta) {
    const maxScroll = Math.max(0, listEl.scrollWidth - listEl.clientWidth);
    if (maxScroll <= 1) return;
    const scaledDelta = rawDelta * 0.55;
    const base = scrollTarget === null ? listEl.scrollLeft : scrollTarget;
    const maxLead = 160;
    const nextTarget = base + scaledDelta;
    const clampedLead = Math.max(listEl.scrollLeft - maxLead, Math.min(listEl.scrollLeft + maxLead, nextTarget));
    animateWindowListTo(listEl, clampedLead);
  }

  function revealFocusedWindowWithNeighbors(listEl) {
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
      animateWindowListTo(listEl, target);
    } else if (desiredLeft < viewLeft) {
      const target = Math.max(btnRight + pad - listEl.clientWidth, desiredLeft);
      animateWindowListTo(listEl, target);
    }
  }

  function render(output) {
    const wm = output?.glazewm;
    const wsEl = document.getElementById('workspaces');
    const controlsEl = document.getElementById('wm-controls');
    const divWin = document.getElementById('divider-window');
    const listEl = document.getElementById('window-list');
    const strings = deps.getStrings();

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

    const cfg = deps.getUserConfig();
    const modules = cfg.modules ?? {};
    const { activeWs, displayWorkspaces } = buildDisplayWorkspaces(wm, cfg.showAdjacentWorkspaces);

    if (modules.workspaces === false) {
      wsEl.innerHTML = '';
      wsEl.dataset.sig = '';
      wsEl.classList.add('hidden');
    } else {
      wsEl.classList.remove('hidden');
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

      const wsSig = `${strings.locale}|${wsMeta
        .map(
          ({ ws, wins, uniqueApps, appNames }) =>
            `${ws.name}:${ws.displayName ?? ''}:${ws.hasFocus ? 1 : 0}:${ws.isDisplayed ? 1 : 0}:${ws.isVirtualEmpty ? 1 : 0}:${wins.length}:${uniqueApps.map(u => u.iconSig).join(',')}:${appNames.join(',')}`,
        )
        .join('|')}`;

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
            const tip = ws.isVirtualEmpty ? strings.wsEmpty(ws.name) : strings.wsOccupied(ws.name, namesTip);
            return `<button type="button" class="${classes.join(' ')}" data-ws="${nameAttr}" title="${escapeHtml(tip)}"><span>${label}</span>${iconsHtml}</button>`;
          })
          .join('');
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
      listEl.dataset.sig = '';
      listEl.innerHTML = '';
      if (scrollRafId) {
        cancelAnimationFrame(scrollRafId);
        scrollRafId = 0;
      }
      scrollTarget = null;
      listEl.scrollLeft = 0;
      listEl.classList.remove('fade-left', 'fade-right');
      divWin.classList.add('hidden');
      listEl.classList.add('hidden');
      if (winExpanded) setWinExpanded(false);
      document.getElementById('btn-win-expand')?.classList.add('hidden');
      return;
    }

    const activeWsName = activeWs?.name ?? null;
    if (activeWsName !== lastActiveWsName) {
      const hadPrevWs = lastActiveWsName !== null;
      lastActiveWsName = activeWsName;
      if (hadPrevWs && winExpanded) {
        setWinExpanded(false);
      }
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
      if (hadPrev) {
        deps.onWindowFocusChanged?.();
      }
    }

    const renderedMeta = resolvedList.map(({ win, app }) => {
      const dupCount = appCounts.get(app.id) ?? 1;
      const label = formatWindowLabel(win, app, dupCount);
      const isFocused = Boolean(win.hasFocus || (focusedId && win.id === focusedId));
      const stateType = win.state?.type ?? 'tiling';
      return { win, app, label, isFocused, stateType };
    });

    const winSig = `${strings.locale}|${renderedMeta
      .map(
        m =>
          `${m.win.id}:${m.isFocused ? 1 : 0}:${m.stateType}:${m.label}:${m.win.title ?? ''}:${m.app.iconKind}:${m.app.iconType}:${m.app.monogram}`,
      )
      .join('|')}`;

    const widths = deps.getDensity() === 'compact' ? [148, 108, 84, 70] : [185, 136, 104, 84];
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
            `${app.name} · ${strings.winState(stateType)}`,
            strings.winHints,
          ].join('\n');

          return `<button type="button" class="${classes.join(' ')}" data-win-id="${escapeHtml(win.id)}" title="${escapeHtml(tip)}">${renderAppIconSvg(app, 13)}<span class="win-title">${escapeHtml(label)}</span></button>`;
        })
        .join('');
    }

    divWin.classList.remove('hidden');
    listEl.classList.remove('hidden');
    const shouldReveal = Boolean(focusedId && focusedId !== lastRevealedWinId);
    if (shouldReveal) lastRevealedWinId = focusedId;
    requestAnimationFrame(() => {
      if (winExpanded) {
        layoutExpandedWindowList(false);
      }
      updateWindowListFades(listEl);
      if (shouldReveal) revealFocusedWindowWithNeighbors(listEl);
    });
  }

  function bindEvents() {
    const expandBtn = document.getElementById('btn-win-expand');
    if (expandBtn) {
      expandBtn.addEventListener('click', e => {
        e.stopPropagation();
        setWinExpanded(!winExpanded);
      });
    }

    const leftIsland = document.getElementById('island-left');
    leftIsland.addEventListener('click', async e => {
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

    leftIsland.addEventListener('mousedown', e => {
      if (e.button === 1 && e.target.closest('[data-win-id]')) {
        e.preventDefault();
      }
    });

    leftIsland.addEventListener('auxclick', async e => {
      if (e.button !== 1) return;
      const lastOutput = deps.getLastOutput();
      const winBtn = e.target.closest('[data-win-id]');
      if (winBtn && lastOutput?.glazewm) {
        e.preventDefault();
        const id = winBtn.dataset.winId;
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

    leftIsland.addEventListener('contextmenu', e => {
      const lastOutput = deps.getLastOutput();
      const winBtn = e.target.closest('[data-win-id]');
      if (winBtn && lastOutput?.glazewm) {
        e.preventDefault();
        lastOutput.glazewm.runCommand('toggle-floating --centered', winBtn.dataset.winId);
      }
    });

    const windowListEl = document.getElementById('window-list');
    windowListEl.addEventListener(
      'wheel',
      e => {
        if (windowListEl.scrollWidth <= windowListEl.clientWidth + 1) return;
        e.preventDefault();
        const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
        smoothScrollWindowList(windowListEl, delta);
      },
      { passive: false },
    );
    windowListEl.addEventListener('scroll', () => updateWindowListFades(windowListEl));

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
