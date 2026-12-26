import test from 'node:test';
import assert from 'node:assert/strict';
import { createStrings } from '../shared/i18n.js';
import {
  APP_ICON_BODIES, renderAppIconSvg, renderBrandIcon, parseLocalBrandAsset,
  formatRate, formatDurationMs, buildSparkPaths, escapeHtml,
} from '../shared/ui-icons.js';
import { THEMES, isDarkTheme, getThemeCycle } from '../shared/theme.js';
import {
  DEFAULT_CONFIG, sanitizeConfig, buildWeatherProviderConfig, loadUserConfig,
  loadUserCustomCss, sanitizeFontFamily, buildFontStack,
} from '../shared/config.js';
import {
  loadTrayMode, saveTrayMode, loadTrayPrefs, saveTrayPrefs,
  deriveStableKey, computePopoverDimensions,
} from '../shared/tray-core.js';

// Minimal localStorage stub so config/preference tests run in pure Node.
function createMemoryStorage() {
  const map = new Map();
  return {
    getItem(k) {
      return map.has(k) ? map.get(k) : null;
    },
    setItem(k, v) {
      map.set(k, String(v));
    },
    removeItem(k) {
      map.delete(k);
    },
    clear() {
      map.clear();
    },
  };
}

const memStorage = createMemoryStorage();
globalThis.window = {
  localStorage: memStorage,
  addEventListener() {},
};

test('sanitizeConfig clamps invalid fields to safe defaults', () => {
  const clean = sanitizeConfig({
    locale: 'fr',
    density: 'huge',
    font: 'comic',
    trayMode: 'weird',
    gpuBatteryPollSec: 1,
  });
  assert.deepEqual(clean, { ...DEFAULT_CONFIG });

  const high = sanitizeConfig({ gpuBatteryPollSec: 999, density: 'compact', font: 'sans', memoryDisplay: 'gb' });
  assert.equal(high.gpuBatteryPollSec, 120);
  assert.equal(high.density, 'compact');
  assert.equal(high.font, 'sans');
  assert.equal(high.memoryDisplay, 'gb');
});

test('loadUserConfig resets cached config when user-config.json returns 404', async () => {
  memStorage.clear();
  globalThis.fetch = async () => ({
    ok: true,
    status: 200,
    async json() {
      return { density: 'compact', font: 'sans', trayMode: 'inline' };
    },
  });
  const loaded = await loadUserConfig();
  assert.equal(loaded.density, 'compact');
  assert.equal(loaded.trayMode, 'inline');

  globalThis.fetch = async () => ({ ok: false, status: 404 });
  const reset = await loadUserConfig();
  assert.equal(reset.density, 'regular');
  assert.equal(reset.trayMode, 'popover');
  assert.equal(memStorage.getItem('atri-bar-ui-cache-v1'), null);
});

test('loadTrayMode honors user-config.json default changes over stale right-click override', async () => {
  memStorage.clear();
  globalThis.fetch = async () => ({
    ok: true,
    status: 200,
    async json() {
      return { trayMode: 'popover' };
    },
  });
  await loadUserConfig();
  assert.equal(loadTrayMode('popover'), 'popover');

  // User right-clicks to inline.
  saveTrayMode('inline');
  assert.equal(loadTrayMode('popover'), 'inline');

  // User later edits user-config.json to inline, then back to popover.
  assert.equal(loadTrayMode('inline'), 'inline');
  assert.equal(loadTrayMode('popover'), 'popover');
});

test('loadTrayPrefs updates hideSystemIcons when user-config.json changes', async () => {
  memStorage.clear();
  globalThis.fetch = async () => ({
    ok: true,
    status: 200,
    async json() {
      return { trayHideSystemIcons: false };
    },
  });
  await loadUserConfig();
  saveTrayPrefs({ pinned: ['app:wechat'], hidden: [], hideSystemIcons: false });
  assert.equal(loadTrayPrefs().hideSystemIcons, false);

  globalThis.fetch = async () => ({
    ok: true,
    status: 200,
    async json() {
      return { trayHideSystemIcons: true };
    },
  });
  await loadUserConfig();
  const updated = loadTrayPrefs();
  assert.equal(updated.hideSystemIcons, true);
  assert.deepEqual(updated.pinned, ['app:wechat']);
});

test('deriveStableKey keeps first line stable across multi-line dynamic status tooltips', () => {
  const k1 = deriveStableKey('Clash Verge\nProxy: Rule\nDown: 1.2 MB/s', 'h1', '1');
  const k2 = deriveStableKey('Clash Verge\nProxy: Global\nDown: 9.8 MB/s', 'h2', '1');
  assert.equal(k1, 'app:clash verge');
  assert.equal(k2, 'app:clash verge');
});

test('computePopoverDimensions respects grid bounds', () => {
  const one = computePopoverDimensions(1);
  assert.equal(one.cols, 1);
  assert.equal(one.rows, 1);
  const twelve = computePopoverDimensions(12);
  assert.equal(twelve.cols, 5);
  assert.equal(twelve.rows, 3);
});

test('i18n returns localized Chinese and English strings', () => {
  const zh = createStrings('zh');
  const en = createStrings('en');
  assert.equal(zh.htmlLang, 'zh-CN');
  assert.equal(en.htmlLang, 'en');
  assert.equal(zh.wsEmpty('3'), '工作区 3（空）');
  assert.equal(en.wsEmpty('3'), 'Workspace 3 (Empty)');
  assert.match(zh.weatherTip('clear_day', 20), /晴/);
  assert.match(en.weatherTip('clear_day', 20), /Clear/);
});

test('ui-icons formatting and sparkline helpers behave cleanly', () => {
  assert.equal(formatRate(512), '');
  assert.equal(formatRate(2048), '2.0K');
  assert.equal(formatRate(1843200), '1.8M');
  assert.equal(formatDurationMs(95 * 60 * 1000), '1h 35m');
  assert.equal(escapeHtml('<"a&b">'), '&lt;&quot;a&amp;b&quot;&gt;');
  const { line, area } = buildSparkPaths([10, 50, 90], 24, 12);
  assert.ok(line.startsWith('M0.0,'));
  assert.ok(area.endsWith('Z'));
});

test('weather config passthrough validates coordinates and respects enabled flag', () => {
  assert.equal(buildWeatherProviderConfig({ enabled: false, latitude: 31.2, longitude: 121.5 }), null);

  const auto = buildWeatherProviderConfig({ enabled: true, latitude: null, longitude: null });
  assert.deepEqual(auto, { type: 'weather', refreshInterval: 1800000 });

  const fixed = buildWeatherProviderConfig({ enabled: true, latitude: 31.23, longitude: 121.47 });
  assert.deepEqual(fixed, { type: 'weather', refreshInterval: 1800000, latitude: 31.23, longitude: 121.47 });

  // Partial or out-of-range coordinates fall back to auto geolocation cleanly.
  const partial = sanitizeConfig({ weather: { latitude: 31.23 } });
  assert.deepEqual(partial.weather, { enabled: true, latitude: null, longitude: null });
  const oob = sanitizeConfig({ weather: { latitude: 95, longitude: 120 } });
  assert.deepEqual(oob.weather, { enabled: true, latitude: null, longitude: null });
});

test('app icons fit both slots and unknown types keep the escaped monogram', () => {
  for (const iconType of Object.keys(APP_ICON_BODIES)) {
    for (const size of [10, 13]) {
      const svg = renderAppIconSvg({ iconKind: 'vector', iconType }, size);
      assert.ok(svg.includes(`width="${size}" height="${size}"`));
      assert.ok(svg.includes('currentColor'));
      assert.doesNotMatch(svg, /<text|undefined|NaN/);
    }
  }
  const fallback = renderAppIconSvg({ iconKind: 'vector', iconType: 'constructor', monogram: '<' });
  assert.match(fallback, /&lt;<\/text>/);
  assert.match(renderAppIconSvg({ monogram: '图' }, 10), /图<\/text>/);
});

test('themes, brand icons, auto theme and module settings', () => {
  assert.equal(THEMES.length, 6);
  assert.equal(isDarkTheme('cloud'), false);
  assert.equal(isDarkTheme('twilight'), true);
  assert.equal(isDarkTheme('obsidian'), true);

  assert.deepEqual(getThemeCycle(['sakura', 'twilight', 'invalid', 'sakura']), ['sakura', 'twilight']);
  assert.equal(getThemeCycle([]).length, 6);

  assert.ok(renderBrandIcon('cat').includes('<svg'));
  assert.ok(renderBrandIcon('sparkle').includes('<svg'));
  assert.equal(renderBrandIcon('<script>'), '<span class="brand-glyph" aria-hidden="true">&lt;s</span>');
  assert.equal(renderBrandIcon('猫'), '<span class="brand-glyph" aria-hidden="true">猫</span>');

  const cfg = sanitizeConfig({
    brandIcon: 'prism',
    themeCycle: ['cloud', 'obsidian'],
    autoTheme: { enabled: true, light: 'sakura', dark: 'twilight' },
    modules: { weather: false, keyboard: true },
  });
  assert.equal(cfg.brandIcon, 'prism');
  assert.deepEqual(cfg.themeCycle, ['cloud', 'obsidian']);
  assert.deepEqual(cfg.autoTheme, { enabled: true, light: 'sakura', dark: 'twilight' });
  assert.equal(cfg.modules.weather, false);
  assert.equal(cfg.modules.keyboard, true);
  assert.equal(cfg.modules.cpu, true);
});

test('media controls, window expansion and custom CSS defaults', async () => {
  assert.equal(DEFAULT_CONFIG.mediaShowControls, true);
  assert.equal(DEFAULT_CONFIG.windowListPush, true);
  assert.equal(sanitizeConfig({ windowListPush: false }).windowListPush, false);
  assert.equal(sanitizeConfig({ mediaShowControls: false }).mediaShowControls, false);
  assert.equal(sanitizeConfig({ mediaShowControls: 'yes' }).mediaShowControls, true);
  // loadUserCustomCss returns false cleanly in non-DOM Node environment.
  assert.equal(await loadUserCustomCss(), false);
});

test('custom local brand icons and font stacks', () => {
  // Local SVG/PNG brand icon validation & XSS/traversal rejection.
  assert.equal(parseLocalBrandAsset('./user-brand.svg'), './user-brand.svg');
  assert.equal(parseLocalBrandAsset('user-logo.png'), './user-logo.png');
  assert.equal(parseLocalBrandAsset('../user-brand.svg'), null);
  assert.equal(parseLocalBrandAsset('https://evil.test/user-a.svg'), null);
  assert.equal(parseLocalBrandAsset('other.svg'), null);
  assert.equal(renderBrandIcon('./user-brand.svg'), '<img class="brand-img" src="./user-brand.svg" alt="" />');

  // Custom system font stack sanitization & quoting.
  assert.equal(sanitizeFontFamily('Maple Mono; color:red{}'), 'Maple Mono color:red');
  assert.equal(
    buildFontStack('Inter, MiSans, sans-serif', "'Segoe UI', sans-serif"),
    "'Inter', 'MiSans', sans-serif, 'Segoe UI', sans-serif",
  );
  assert.equal(buildFontStack('', "'Segoe UI', sans-serif"), '');

  const cfg = sanitizeConfig({ fontFamily: 'MiSans', monoFontFamily: 'Maple Mono' });
  assert.equal(cfg.fontFamily, 'MiSans');
  assert.equal(cfg.monoFontFamily, 'Maple Mono');
});
