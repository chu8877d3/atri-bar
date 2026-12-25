import {
  THEMES,
  broadcastMessage,
  loadAppearanceOverrides,
  loadTheme,
  resetAppearanceOverrides,
  saveAppearanceOverrides,
  saveTheme,
} from './tray-core.js';
import { BRAND_ICONS, escapeHtml, renderBrandIcon } from './ui-icons.js';

export const APPEARANCE_POPOVER_SIZE = { width: 308, height: 360 };

const THEME_SWATCHES = {
  cloud: { bg: '#ffffff', accent: '#3196ff', ring: 'rgba(15,23,42,0.12)' },
  sakura: { bg: '#fff5f8', accent: '#f06796', ring: 'rgba(120,48,78,0.14)' },
  matcha: { bg: '#f2fcf9', accent: '#14b595', ring: 'rgba(16,78,68,0.14)' },
  midnight: { bg: '#1c1e26', accent: '#5ab2ff', ring: 'rgba(255,255,255,0.14)' },
  twilight: { bg: '#1f1a2a', accent: '#b392ff', ring: 'rgba(240,224,255,0.16)' },
  obsidian: { bg: '#16171a', accent: '#eceff4', ring: 'rgba(255,255,255,0.16)' },
};

const BRAND_KEYS = Object.keys(BRAND_ICONS);

export function buildAppearanceConfigSnippet(state) {
  const snippet = {
    density: state?.density === 'compact' ? 'compact' : 'regular',
    font: state?.font === 'sans' ? 'sans' : 'mono',
    brandIcon: typeof state?.brandIcon === 'string' && state.brandIcon.trim() ? state.brandIcon.trim() : 'windows',
  };
  return JSON.stringify(snippet, null, 2);
}

async function copyText(text) {
  try {
    if (navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall back to execCommand below.
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return Boolean(ok);
  } catch {
    return false;
  }
}

export function createAppearancePanel(containerEl, deps) {
  let copiedTimer = null;
  let copiedState = false;

  function getLocale() {
    return deps.getLocale?.() === 'zh' ? 'zh' : 'en';
  }

  function getEffectiveState() {
    const cfg = deps.getBaseConfig?.() ?? {};
    const overrides = loadAppearanceOverrides(cfg);
    return {
      theme: deps.getCurrentTheme?.() || loadTheme(),
      density: overrides.density ?? (cfg.density === 'compact' ? 'compact' : 'regular'),
      font: overrides.font ?? (cfg.font === 'sans' ? 'sans' : 'mono'),
      brandIcon: overrides.brandIcon ?? (cfg.brandIcon || 'windows'),
      hasOverride: Boolean(overrides.density || overrides.font || overrides.brandIcon),
    };
  }

  function applyLiveOverride(patch) {
    const cfg = deps.getBaseConfig?.() ?? {};
    const next = saveAppearanceOverrides(patch, cfg);
    deps.onAppearanceApplied?.(next);
    broadcastMessage({ type: 'APPEARANCE_CHANGED', overrides: next });
    render();
  }

  function render() {
    if (!containerEl) return;
    const isZh = getLocale() === 'zh';
    const st = getEffectiveState();

    const title = isZh ? '外观快切' : 'Appearance';
    const resetLabel = isZh ? '还原' : 'Reset';
    const themeLabel = isZh ? '主题配色' : 'Theme';
    const iconLabel = isZh ? '左侧图标' : 'Brand Icon';
    const densityLabel = isZh ? '密度' : 'Density';
    const fontLabel = isZh ? '字体' : 'Font';
    const copyLabel = copiedState
      ? isZh ? '已复制 user-config 片段' : 'Copied JSON snippet'
      : isZh ? '复制 user-config 片段' : 'Copy JSON snippet';

    containerEl.innerHTML = `
      <div class="app-panel-wrap">
        <div class="panel-header">
          <span class="panel-title">${escapeHtml(title)}</span>
          <button type="button" class="panel-chip-btn ${st.hasOverride ? '' : 'is-dim'}" data-app-act="reset">${escapeHtml(resetLabel)}</button>
        </div>

        <div class="app-section">
          <div class="app-section-label">${escapeHtml(themeLabel)}</div>
          <div class="theme-grid">
            ${THEMES.map(t => {
              const sw = THEME_SWATCHES[t.id] ?? THEME_SWATCHES.cloud;
              const active = st.theme === t.id ? 'active' : '';
              return `<button type="button" class="theme-card ${active}" data-app-theme="${t.id}">
                <span class="theme-dot" style="background:${sw.bg};box-shadow:inset 0 0 0 1px ${sw.ring}">
                  <span class="theme-dot-accent" style="background:${sw.accent}"></span>
                </span>
                <span class="theme-name">${escapeHtml(t.label)}</span>
              </button>`;
            }).join('')}
          </div>
        </div>

        <div class="app-section">
          <div class="app-section-label">${escapeHtml(iconLabel)}</div>
          <div class="brand-row">
            ${BRAND_KEYS.map(key => {
              const active = st.brandIcon.toLowerCase() === key ? 'active' : '';
              return `<button type="button" class="brand-opt ${active}" data-app-brand="${key}" title="${escapeHtml(key)}">${renderBrandIcon(key)}</button>`;
            }).join('')}
          </div>
        </div>

        <div class="app-toggles">
          <div class="app-toggle-col">
            <div class="app-section-label">${escapeHtml(densityLabel)}</div>
            <div class="seg-ctrl">
              <button type="button" class="seg-opt ${st.density === 'regular' ? 'active' : ''}" data-app-density="regular">${isZh ? '标准' : 'Reg'}</button>
              <button type="button" class="seg-opt ${st.density === 'compact' ? 'active' : ''}" data-app-density="compact">${isZh ? '紧凑' : 'Cmp'}</button>
            </div>
          </div>
          <div class="app-toggle-col">
            <div class="app-section-label">${escapeHtml(fontLabel)}</div>
            <div class="seg-ctrl">
              <button type="button" class="seg-opt ${st.font === 'mono' ? 'active' : ''}" data-app-font="mono">${isZh ? '等宽' : 'Mono'}</button>
              <button type="button" class="seg-opt ${st.font === 'sans' ? 'active' : ''}" data-app-font="sans">${isZh ? '无衬线' : 'Sans'}</button>
            </div>
          </div>
        </div>

        <button type="button" class="copy-cfg-btn ${copiedState ? 'copied' : ''}" data-app-act="copy">${escapeHtml(copyLabel)}</button>
      </div>
    `;
  }

  function bindEvents() {
    if (!containerEl) return;
    containerEl.addEventListener('click', async e => {
      const themeBtn = e.target.closest('[data-app-theme]');
      if (themeBtn) {
        const themeId = themeBtn.dataset.appTheme;
        saveTheme(themeId);
        deps.onThemeApplied?.(themeId);
        render();
        return;
      }

      const brandBtn = e.target.closest('[data-app-brand]');
      if (brandBtn) {
        applyLiveOverride({ brandIcon: brandBtn.dataset.appBrand });
        return;
      }

      const densityBtn = e.target.closest('[data-app-density]');
      if (densityBtn) {
        applyLiveOverride({ density: densityBtn.dataset.appDensity });
        return;
      }

      const fontBtn = e.target.closest('[data-app-font]');
      if (fontBtn) {
        applyLiveOverride({ font: fontBtn.dataset.appFont });
        return;
      }

      const actBtn = e.target.closest('[data-app-act]');
      if (!actBtn) return;
      const act = actBtn.dataset.appAct;
      if (act === 'reset') {
        resetAppearanceOverrides();
        deps.onAppearanceApplied?.({});
        broadcastMessage({ type: 'APPEARANCE_CHANGED', overrides: {} });
        render();
      } else if (act === 'copy') {
        const text = buildAppearanceConfigSnippet(getEffectiveState());
        const ok = await copyText(text);
        if (ok) {
          copiedState = true;
          render();
          clearTimeout(copiedTimer);
          copiedTimer = setTimeout(() => {
            copiedState = false;
            render();
          }, 1500);
        }
      }
    });
  }

  function onShow() {
    copiedState = false;
    clearTimeout(copiedTimer);
    render();
  }

  function onHide() {
    clearTimeout(copiedTimer);
  }

  return { bindEvents, render, onShow, onHide };
}
