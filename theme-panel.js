import { THEMES, loadTheme, saveTheme } from './tray-core.js';
import { escapeHtml } from './ui-icons.js';

export const THEME_POPOVER_SIZE = { width: 288, height: 196 };

const THEME_SWATCHES = {
  cloud: { bg: '#ffffff', accent: '#3196ff', ring: 'rgba(15,23,42,0.12)' },
  sakura: { bg: '#fff5f8', accent: '#f06796', ring: 'rgba(120,48,78,0.14)' },
  matcha: { bg: '#f2fcf9', accent: '#14b595', ring: 'rgba(16,78,68,0.14)' },
  midnight: { bg: '#1c1e26', accent: '#5ab2ff', ring: 'rgba(255,255,255,0.14)' },
  twilight: { bg: '#1f1a2a', accent: '#b392ff', ring: 'rgba(240,224,255,0.16)' },
  obsidian: { bg: '#16171a', accent: '#eceff4', ring: 'rgba(255,255,255,0.16)' },
};

export function createThemePanel(containerEl, deps) {
  function getLocale() {
    return deps.getLocale?.() === 'zh' ? 'zh' : 'en';
  }

  function render() {
    if (!containerEl) return;
    const isZh = getLocale() === 'zh';
    const activeTheme = deps.getCurrentTheme?.() || loadTheme();
    const title = isZh ? '主题配色' : 'Theme';

    containerEl.innerHTML = `
      <div class="theme-panel-wrap">
        <div class="panel-header">
          <span class="panel-title">${escapeHtml(title)}</span>
        </div>
        <div class="theme-grid">
          ${THEMES.map(t => {
            const sw = THEME_SWATCHES[t.id] ?? THEME_SWATCHES.cloud;
            const active = activeTheme === t.id ? 'active' : '';
            return `<button type="button" class="theme-card ${active}" data-theme-id="${t.id}">
              <span class="theme-dot" style="background:${sw.bg};box-shadow:inset 0 0 0 1px ${sw.ring}">
                <span class="theme-dot-accent" style="background:${sw.accent}"></span>
              </span>
              <span class="theme-name">${escapeHtml(t.label)}</span>
            </button>`;
          }).join('')}
        </div>
      </div>
    `;
  }

  function bindEvents() {
    if (!containerEl) return;
    containerEl.addEventListener('click', e => {
      const btn = e.target.closest('[data-theme-id]');
      if (!btn) return;
      const themeId = btn.dataset.themeId;
      saveTheme(themeId);
      deps.onThemeApplied?.(themeId);
      render();
    });
  }

  function onShow() {
    render();
  }

  return { bindEvents, render, onShow };
}
