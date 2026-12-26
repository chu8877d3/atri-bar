import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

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

const {
  extractSessionProcHints,
  findMediaSourceWindow,
  getValidMediaSessions,
} = await import('../media-utils.js');

const { createStrings } = await import('../i18n.js');
const { formatRate, formatDurationMs, buildSparkPaths, escapeHtml, renderBrandIcon, parseLocalBrandAsset } = await import('../ui-icons.js');
const { collectWindows, buildDisplayWorkspaces } = await import('../wm-panel.js');
const { parseNvidiaLine, formatKeyboardLayout, extractPrimaryIpv4, nextNetworkView } = await import('../telemetry-panel.js');
const { collectAudioDevices, computeAudioPopoverSize } = await import('../audio-panel.js');
const { clampPopoverPhysX } = await import('../popover-bridge.js');
const {
  buildCalendarGrid,
  shiftMonth,
  formatCalendarHeading,
  getCalendarWeekdays,
  startTimer,
  pauseTimer,
  resetTimer,
  completeTimer,
  getTimerRemainingMs,
  isTimerFinished,
  formatTimerClock,
  saveTimerState,
  loadTimerState,
} = await import('../calendar-core.js');

const {
  resolveApp,
  resolveKnownAppName,
  setAppLocale,
  formatWindowLabel,
} = await import('../app-registry.js');

const {
  THEMES,
  DEFAULT_CONFIG,
  sanitizeConfig,
  buildWeatherProviderConfig,
  isDarkTheme,
  getThemeCycle,
  loadUserConfig,
  loadUserCustomCss,
  sanitizeFontFamily,
  buildFontStack,
  loadTrayMode,
  saveTrayMode,
  loadTrayPrefs,
  saveTrayPrefs,
  deriveStableKey,
  computePopoverDimensions,
} = await import('../tray-core.js');

test('resolveKnownAppName matches later AUMID hints without probing', () => {
  setAppLocale('en');
  assert.equal(resolveKnownAppName(['spotifyab.spotifymusic', 'spotifymusic', 'spotify']), 'Spotify');
  assert.equal(resolveKnownAppName(['msedge.userdata.profile1', 'profile1', 'msedge']), 'Edge');
  assert.equal(resolveKnownAppName(['cloudmusic']), 'NetEase Music');

  setAppLocale('zh');
  assert.equal(resolveKnownAppName(['cloudmusic']), '网易云音乐');
  assert.equal(resolveKnownAppName(['unknown_player_xyz']), 'Unknown Player Xyz');
});

test('resolveApp respects UWP host title parsing and built-in processes', () => {
  setAppLocale('en');
  const codeApp = resolveApp({ processName: 'Code.exe', title: 'app.js - Visual Studio Code' });
  assert.equal(codeApp.name, 'VS Code');
  assert.equal(codeApp.iconType, 'code');

  const settingsApp = resolveApp({ processName: 'ApplicationFrameHost', title: 'Settings' });
  assert.equal(settingsApp.name, 'Settings');
  assert.equal(settingsApp.iconType, 'settings');
});

test('formatWindowLabel disambiguates duplicate windows cleanly', () => {
  setAppLocale('en');
  const spec = resolveApp({ processName: 'chrome', title: 'GitHub - Google Chrome' });
  assert.equal(formatWindowLabel({ title: 'GitHub - Google Chrome' }, spec, 1), 'Chrome');
  assert.equal(formatWindowLabel({ title: 'GitHub - Google Chrome' }, spec, 2), 'GitHub');
});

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

test('zpack.json includeFiles avoids *.json wildcard and argsRegex rejects traversal', () => {
  const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const zpack = JSON.parse(fs.readFileSync(path.join(rootDir, 'zpack.json'), 'utf8'));

  for (const w of zpack.widgets) {
    assert.ok(!(w.includeFiles || []).includes('*.json'), `widget ${w.name} must not include *.json`);
    assert.ok(
      (w.includeFiles || []).includes('user-*.json'),
      `widget ${w.name} must allowlist user-*.json so Zebar asset server serves local user-config.json`,
    );
  }

  const mainBar = zpack.widgets.find(w => w.name === 'main-bar');
  const psCmd = mainBar.privileges.shellCommands.find(c => c.program === 'powershell');
  assert.ok(psCmd, 'powershell privilege must exist');
  assert.equal(/\(\?[<!=]/.test(psCmd.argsRegex), false, 'regex must remain Rust-compatible');

  const re = new RegExp(psCmd.argsRegex);
  assert.equal(
    re.test('-NoProfile -NonInteractive -ExecutionPolicy Bypass -File C:\\Users\\alice\\.glzr\\zebar\\atri-bar\\probe-apps.ps1 code,chrome'),
    true,
  );
  assert.equal(
    re.test('-NoProfile -NonInteractive -ExecutionPolicy Bypass -File C:\\Users\\小明\\.glzr\\zebar\\atri-bar\\probe-apps.ps1 wechat'),
    true,
  );
  assert.equal(
    re.test('-NoProfile -NonInteractive -ExecutionPolicy Bypass -File C:\\Users\\..\\.glzr\\zebar\\atri-bar\\probe-apps.ps1 code'),
    false,
  );
  assert.equal(
    re.test('-NoProfile -NonInteractive -ExecutionPolicy Bypass -File C:\\Users\\.\\.glzr\\zebar\\atri-bar\\probe-apps.ps1 code'),
    false,
  );
  assert.equal(
    re.test('-NoProfile -NonInteractive -ExecutionPolicy Bypass -File C:\\Users\\alice\\.glzr\\zebar\\atri-bar\\probe-apps.ps1 code;calc'),
    false,
  );
});

test('media-utils rejects generic AUMID false matches and ambiguous browser windows', () => {
  const hints = extractSessionProcHints('com.example.player!App');
  assert.equal(hints.includes('app'), false);

  const unrelatedWin = { id: 'w1', processName: 'MyApplication', title: 'Editor' };
  const falseMatch = findMediaSourceWindow(
    { sessionId: 'com.example.player!App', title: 'Track', artist: 'Artist' },
    [unrelatedWin],
  );
  assert.equal(falseMatch, null);

  const chrome1 = { id: 'c1', processName: 'chrome', title: 'GitHub - Google Chrome' };
  const chrome2 = { id: 'c2', processName: 'chrome', title: 'Docs - Google Chrome' };
  const ambiguous = findMediaSourceWindow(
    { sessionId: 'Chrome.ABC', title: 'Unrelated Song', artist: 'Singer' },
    [chrome1, chrome2],
  );
  assert.equal(ambiguous, null);

  const chrome3 = { id: 'c3', processName: 'chrome', title: 'Métropole - YouTube - Google Chrome' };
  const matched = findMediaSourceWindow(
    { sessionId: 'Chrome.ABC', title: 'Métropole', artist: 'Anomalie' },
    [chrome1, chrome3],
  );
  assert.equal(matched?.id, 'c3');

  const spotifyWin = { id: 's1', processName: 'Spotify', title: 'Spotify Premium' };
  const spotifyMatch = findMediaSourceWindow(
    { sessionId: 'SpotifyAB.SpotifyMusic_zpdnekdrzrea0!Spotify', title: 'Song', artist: 'Artist' },
    [chrome1, spotifyWin],
  );
  assert.equal(spotifyMatch?.id, 's1');

  const valid = getValidMediaSessions({
    currentSession: { sessionId: 'a', title: 'A', artist: '' },
    allSessions: [
      { sessionId: 'a', title: 'A', artist: '' },
      { sessionId: 'b', title: '', artist: '' },
      { sessionId: 'c', title: 'C', artist: 'X' },
    ],
  });
  assert.equal(valid.length, 2);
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

test('wm-panel buildDisplayWorkspaces inserts virtual neighbors while skipping other monitors', () => {
  const wm = {
    currentWorkspaces: [
      { name: '2', hasFocus: true, isDisplayed: true, children: [] },
    ],
    allWorkspaces: [
      { name: '2', hasFocus: true, isDisplayed: true, children: [] },
      { name: '3', hasFocus: false, isDisplayed: true, children: [] },
    ],
    displayedWorkspace: { name: '2', hasFocus: true, isDisplayed: true, children: [] },
  };
  const { displayWorkspaces } = buildDisplayWorkspaces(wm, true);
  assert.deepEqual(
    displayWorkspaces.map(w => ({ name: w.name, empty: Boolean(w.isVirtualEmpty) })),
    [
      { name: '1', empty: true },
      { name: '2', empty: false },
    ],
  );

  const disabled = buildDisplayWorkspaces(wm, false);
  assert.deepEqual(disabled.displayWorkspaces.map(w => w.name), ['2']);

  const nested = {
    type: 'split',
    children: [
      { type: 'window', id: 'a' },
      { type: 'split', children: [{ type: 'window', id: 'b' }] },
    ],
  };
  assert.deepEqual(collectWindows(nested).map(w => w.id), ['a', 'b']);
});

test('telemetry-panel parseNvidiaLine parses valid CSV and rejects junk', () => {
  const ok = parseNvidiaLine('24, 3580, 12227, 54, NVIDIA GeForce RTX 5070 Ti');
  assert.deepEqual(ok, {
    usage: 24,
    memUsed: 3580,
    memTotal: 12227,
    temp: 54,
    name: 'NVIDIA GeForce RTX 5070 Ti',
  });
  assert.equal(parseNvidiaLine(''), null);
  assert.equal(parseNvidiaLine('bad,data'), null);
  assert.equal(parseNvidiaLine('NaN, 1, 2, 3, GPU'), null);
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

test('themes, brandIcon, autoTheme, modules, and keyboard layout behave cleanly', () => {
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

  assert.deepEqual(formatKeyboardLayout('en-US\u0000\u0000'), { full: 'en-US', badge: 'EN' });
  assert.deepEqual(formatKeyboardLayout('zh-CN'), { full: 'zh-CN', badge: 'ZH' });
  assert.deepEqual(formatKeyboardLayout(''), { full: '', badge: '' });
});

test('Phase 1: mediaShowControls, network views/IP extraction, and user-custom.css guards', async () => {
  assert.equal(DEFAULT_CONFIG.mediaShowControls, true);
  assert.equal(DEFAULT_CONFIG.windowListPush, true);
  assert.equal(sanitizeConfig({ windowListPush: false }).windowListPush, false);
  assert.equal(sanitizeConfig({ mediaShowControls: false }).mediaShowControls, false);
  assert.equal(sanitizeConfig({ mediaShowControls: 'yes' }).mediaShowControls, true);

  assert.equal(
    extractPrimaryIpv4({
      defaultInterface: { ipv4Addresses: ['127.0.0.1', '169.254.10.2', '192.168.1.42/24'] },
    }),
    '192.168.1.42',
  );
  assert.equal(
    extractPrimaryIpv4({
      defaultInterface: { ipv4Addresses: [] },
      interfaces: [
        { type: 'loopback', ipv4Addresses: ['127.0.0.1'] },
        { type: 'wifi', ipv4Addresses: [{ address: '10.0.0.8' }] },
      ],
    }),
    '10.0.0.8',
  );
  assert.equal(extractPrimaryIpv4({ defaultInterface: { ipv4Addresses: ['999.1.1.1'] } }), '');

  assert.equal(nextNetworkView('down', true), 'both');
  assert.equal(nextNetworkView('both', true), 'ip');
  assert.equal(nextNetworkView('ip', true), 'down');
  assert.equal(nextNetworkView('both', false), 'down');

  const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const gitignore = fs.readFileSync(path.join(rootDir, '.gitignore'), 'utf8');
  assert.match(gitignore, /^user-custom\.css$/m);
  const publishYml = fs.readFileSync(path.join(rootDir, '.github', 'workflows', 'publish.yml'), 'utf8');
  assert.match(publishYml, /user-custom\.css/);
  const zpack = JSON.parse(fs.readFileSync(path.join(rootDir, 'zpack.json'), 'utf8'));
  for (const w of zpack.widgets) {
    assert.ok((w.includeFiles || []).includes('*.css'), `widget ${w.name} must allowlist *.css for user-custom.css`);
  }

  // loadUserCustomCss returns false cleanly in non-DOM Node environment.
  assert.equal(await loadUserCustomCss(), false);
});

test('Phase 2: calendar grid math handles leap years, year rollovers, and weekday start', () => {
  assert.deepEqual(shiftMonth(2026, 11, 1), { year: 2027, month: 0 });
  assert.deepEqual(shiftMonth(2026, 0, -1), { year: 2025, month: 11 });
  assert.equal(formatCalendarHeading(2026, 11, 'zh'), '2026年 12月');
  assert.equal(formatCalendarHeading(2026, 11, 'en'), 'December 2026');
  assert.deepEqual(getCalendarWeekdays('zh', 1), ['一', '二', '三', '四', '五', '六', '日']);
  assert.deepEqual(getCalendarWeekdays('en', 0), ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']);

  // Leap year Feb 2024 has 29 days; non-leap Feb 2025 has 28 days.
  const leapFeb = buildCalendarGrid(2024, 1, 1, new Date(2024, 1, 29));
  assert.equal(leapFeb.length, 42);
  const leapInMonth = leapFeb.filter(c => c.inMonth);
  assert.equal(leapInMonth.length, 29);
  assert.equal(leapFeb.filter(c => c.isToday).length, 1);
  assert.equal(leapFeb.find(c => c.isToday).day, 29);

  const nonLeapFeb = buildCalendarGrid(2025, 1, 0, new Date(2025, 1, 15));
  assert.equal(nonLeapFeb.length, 42);
  assert.equal(nonLeapFeb.filter(c => c.inMonth).length, 28);
});

test('Phase 2: focus timer state machine and popover anchor clamping', () => {
  memStorage.clear();
  const t0 = 1_700_000_000_000;
  let st = resetTimer(null, 25);
  assert.equal(st.status, 'idle');
  assert.equal(formatTimerClock(getTimerRemainingMs(st, t0)), '25:00');

  st = startTimer(st, t0);
  assert.equal(st.status, 'running');
  assert.equal(getTimerRemainingMs(st, t0 + 61_000), 25 * 60_000 - 61_000);
  assert.equal(formatTimerClock(getTimerRemainingMs(st, t0 + 61_000)), '23:59');
  assert.equal(isTimerFinished(st, t0 + 25 * 60_000 - 1), false);
  assert.equal(isTimerFinished(st, t0 + 25 * 60_000), true);

  st = pauseTimer(st, t0 + 60_000);
  assert.equal(st.status, 'paused');
  assert.equal(st.remainingMs, 24 * 60_000);

  saveTimerState(st, false);
  assert.deepEqual(loadTimerState(), st);

  const done = completeTimer(st);
  assert.equal(done.status, 'done');
  assert.equal(getTimerRemainingMs(done, t0), 0);
  const restarted = startTimer(done, t0);
  assert.equal(restarted.status, 'running');
  assert.equal(restarted.remainingMs, 25 * 60_000);

  // Anchor clamping keeps popover strictly within current monitor physical bounds.
  assert.equal(clampPopoverPhysX(20, 300, 0, 2560, 4), 4);
  assert.equal(clampPopoverPhysX(2550, 300, 0, 2560, 4), 2256);
  assert.equal(clampPopoverPhysX(1280, 300, 0, 2560, 4), 1130);
  assert.equal(clampPopoverPhysX(2600, 300, 2560, 1920, 4), 2564);
});

test('Phase 3 & v3.8: custom local brand icons, font stacks, and audio device normalization', () => {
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

  const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const gitignore = fs.readFileSync(path.join(rootDir, '.gitignore'), 'utf8');
  assert.match(gitignore, /^user-\*\.svg$/m);
  assert.match(gitignore, /^user-\*\.png$/m);
  const publishYml = fs.readFileSync(path.join(rootDir, '.github', 'workflows', 'publish.yml'), 'utf8');
  assert.match(publishYml, /user-\*\.svg/);
  assert.match(publishYml, /user-\*\.png/);
  const zpack = JSON.parse(fs.readFileSync(path.join(rootDir, 'zpack.json'), 'utf8'));
  for (const imgPath of zpack.previewImages || []) {
    assert.ok(fs.existsSync(path.join(rootDir, imgPath)), `previewImage ${imgPath} must exist`);
  }
  const mainBar = zpack.widgets.find(w => w.name === 'main-bar');
  assert.ok((mainBar.includeFiles || []).includes('user-*.svg'));
  assert.ok((mainBar.includeFiles || []).includes('user-*.png'));

  // Audio device deduplication & bounds.
  const collected = collectAudioDevices({
    defaultPlaybackDevice: { deviceId: 'spk1', name: 'Speakers', volume: 64.4, isMuted: false },
    playbackDevices: [
      { deviceId: 'spk1', name: 'Speakers', volume: 64.4, isMuted: false },
      { id: 'hp1', name: 'Headphones', volume: 120, isMuted: true },
    ],
    defaultRecordingDevice: { deviceId: 'mic1', name: 'Mic Array', volume: 80, isMuted: true },
    recordingDevices: [
      { deviceId: 'mic1', name: 'Mic Array', volume: 80, isMuted: true },
    ],
  });
  assert.equal(collected.playback.length, 2);
  assert.equal(collected.playback[0].isDefault, true);
  assert.equal(collected.playback[0].volume, 64);
  assert.equal(collected.playback[1].id, 'hp1');
  assert.equal(collected.playback[1].volume, 100);
  assert.equal(collected.playback[1].isMuted, true);
  assert.equal(collected.recording.length, 1);
  assert.equal(collected.recording[0].isMuted, true);

  assert.deepEqual(computeAudioPopoverSize(0, 0), { width: 304, height: 120 });
  const sized = computeAudioPopoverSize(2, 1);
  assert.equal(sized.width, 304);
  assert.ok(sized.height >= 240 && sized.height <= 368);
});
