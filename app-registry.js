const META_CACHE_KEY = 'atri-bar-exe-meta-v1';
const META_CACHE_TTL_MS = 7 * 24 * 3600 * 1000;

export const APP_ICON_BODIES = {
  ai: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/><circle cx="18.5" cy="18.5" r="1.4" fill="currentColor" stroke="none"/>',
  code: '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>',
  terminal: '<rect x="2.5" y="4" width="19" height="16" rx="3"/><polyline points="6.5 9.5 10 12 6.5 14.5"/><line x1="12" y1="15" x2="16.5" y2="15"/>',
  browser: '<circle cx="12" cy="12" r="9"/><path d="M3.2 9h17.6M3.2 15h17.6"/><path d="M12 3a13.5 13.5 0 0 1 0 18M12 3a13.5 13.5 0 0 0 0 18"/>',
  chat: '<path d="M21 15a2 2 0 0 1-2 2H8l-4 4V5a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2z"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  media: '<circle cx="12" cy="12" r="9"/><polygon points="10 8.5 16 12 10 15.5" fill="currentColor" stroke="none"/>',
  game: '<rect x="2" y="7" width="20" height="10" rx="5"/><line x1="6" y1="12" x2="10" y2="12"/><line x1="8" y1="10" x2="8" y2="14"/><circle cx="15.5" cy="11" r="1.1" fill="currentColor" stroke="none"/><circle cx="17.8" cy="13" r="1.1" fill="currentColor" stroke="none"/>',
  doc: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><polyline points="14 3 14 8 19 8"/><line x1="9" y1="13" x2="15" y2="13"/><line x1="9" y1="17" x2="13" y2="17"/>',
  shield: '<path d="M12 3l7.5 3.3v5.4c0 4.6-3.2 8.2-7.5 9.6-4.3-1.4-7.5-5-7.5-9.6V6.3L12 3z"/>',
  creative: '<path d="M12 19l7-7 3 3-7 7-3-3z"/><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/><circle cx="11" cy="11" r="1.5"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.08a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  default: '<rect x="3" y="4" width="18" height="16" rx="3"/><line x1="3" y1="9" x2="21" y2="9"/>',
};

// Single Source of Truth (SSOT): process/class identity -> display name, icon, media capability, disambiguation.
const BUILTIN_APPS = [
  // AI Assistants
  { procs: ['chatgpt'], name: 'ChatGPT', icon: 'ai' },
  { procs: ['claude'], name: 'Claude', icon: 'ai' },
  { procs: ['cherrystudio', 'cherry studio'], name: 'Cherry Studio', icon: 'ai' },

  // Code & IDEs
  { procs: ['antigravity'], name: 'Antigravity', icon: 'code', disambiguate: 'title' },
  { procs: ['code'], name: 'VS Code', icon: 'code', disambiguate: 'ide' },
  { procs: ['cursor'], name: 'Cursor', icon: 'code', disambiguate: 'ide' },
  { procs: ['windsurf'], name: 'Windsurf', icon: 'code', disambiguate: 'ide' },
  { procs: ['trae'], name: 'Trae', icon: 'code', disambiguate: 'ide' },
  { procs: ['devenv'], name: 'Visual Studio', icon: 'code', disambiguate: 'ide' },
  { procs: ['idea64'], name: 'IntelliJ IDEA', icon: 'code', disambiguate: 'ide' },
  { procs: ['pycharm64'], name: 'PyCharm', icon: 'code', disambiguate: 'ide' },
  { procs: ['webstorm64'], name: 'WebStorm', icon: 'code', disambiguate: 'ide' },
  { procs: ['goland64'], name: 'GoLand', icon: 'code', disambiguate: 'ide' },
  { procs: ['clion64'], name: 'CLion', icon: 'code', disambiguate: 'ide' },
  { procs: ['rider64'], name: 'Rider', icon: 'code', disambiguate: 'ide' },
  { procs: ['zed'], name: 'Zed', icon: 'code', disambiguate: 'ide' },
  { procs: ['sublime_text'], name: 'Sublime', icon: 'code', disambiguate: 'title' },
  { procs: ['notepad++'], name: 'Notepad++', icon: 'code', disambiguate: 'title' },

  // Terminals
  {
    procs: ['windowsterminal', 'wt'],
    classes: ['cascadia_hosting_window_class'],
    name: 'Terminal',
    nameZh: '终端',
    icon: 'terminal',
    disambiguate: 'terminal',
  },
  { procs: ['powershell', 'pwsh'], name: 'PowerShell', icon: 'terminal', disambiguate: 'terminal' },
  { procs: ['cmd'], classes: ['consolewindowclass'], name: 'CMD', nameZh: '命令提示符', icon: 'terminal', disambiguate: 'terminal' },
  { procs: ['wezterm-gui'], name: 'WezTerm', icon: 'terminal', disambiguate: 'terminal' },
  { procs: ['alacritty'], name: 'Alacritty', icon: 'terminal', disambiguate: 'terminal' },

  // Browsers
  { procs: ['chrome'], name: 'Chrome', icon: 'browser', disambiguate: 'browser' },
  { procs: ['msedge'], name: 'Edge', icon: 'browser', disambiguate: 'browser' },
  { procs: ['firefox'], name: 'Firefox', icon: 'browser', disambiguate: 'browser' },
  { procs: ['brave'], name: 'Brave', icon: 'browser', disambiguate: 'browser' },
  { procs: ['arc'], name: 'Arc', icon: 'browser', disambiguate: 'browser' },
  { procs: ['vivaldi'], name: 'Vivaldi', icon: 'browser', disambiguate: 'browser' },
  { procs: ['opera'], name: 'Opera', icon: 'browser', disambiguate: 'browser' },
  { procs: ['zen'], name: 'Zen', icon: 'browser', disambiguate: 'browser' },

  // File Managers
  { procs: ['explorer'], classes: ['cabinetwclass'], name: 'Files', nameZh: '文件', icon: 'folder', disambiguate: 'explorer' },
  { procs: ['7zfm'], name: '7-Zip', icon: 'folder', disambiguate: 'path' },
  { procs: ['everything'], name: 'Everything', icon: 'folder' },

  // Communication
  { procs: ['weixin', 'wechat'], name: 'WeChat', nameZh: '微信', icon: 'chat' },
  { procs: ['qq'], name: 'QQ', icon: 'chat' },
  { procs: ['discord'], name: 'Discord', icon: 'chat' },
  { procs: ['telegram'], name: 'Telegram', icon: 'chat' },
  { procs: ['slack'], name: 'Slack', icon: 'chat' },
  { procs: ['feishu', 'lark'], name: 'Lark', nameZh: '飞书', icon: 'chat' },
  { procs: ['dingtalk'], name: 'DingTalk', nameZh: '钉钉', icon: 'chat' },

  // Music & Media (isPlayer: true drives window-title fallback when SMTC is unavailable)
  { procs: ['cloudmusic'], classes: ['orpheusbrowserhost'], name: 'NetEase Music', nameZh: '网易云音乐', icon: 'media', isPlayer: true, genericTitles: ['网易云音乐', '桌面歌词', '迷你播放器', 'NetEase Cloud Music'] },
  { procs: ['qqmusic'], name: 'QQ Music', nameZh: 'QQ音乐', icon: 'media', isPlayer: true, genericTitles: ['QQ音乐', 'QQ Music'] },
  { procs: ['kugou'], name: 'Kugou', nameZh: '酷狗音乐', icon: 'media', isPlayer: true, genericTitles: ['酷狗音乐'] },
  { procs: ['kwmusic', 'kuwo'], name: 'Kuwo', nameZh: '酷我音乐', icon: 'media', isPlayer: true, genericTitles: ['酷我音乐'] },
  { procs: ['soda', 'sodamusic'], name: 'Soda Music', nameZh: '汽水音乐', icon: 'media', isPlayer: true, genericTitles: ['汽水音乐'] },
  { procs: ['yesplaymusic'], name: 'YesPlayMusic', icon: 'media', isPlayer: true, genericTitles: ['YesPlayMusic'] },
  { procs: ['lx-music', 'lx-music-desktop'], name: 'LX Music', icon: 'media', isPlayer: true, genericTitles: ['LX Music', '落雪音乐'] },
  { procs: ['spotify'], name: 'Spotify', icon: 'media' },
  { procs: ['bilibili'], name: 'Bilibili', nameZh: '哔哩哔哩', icon: 'media' },
  { procs: ['potplayermini64', 'potplayermini'], name: 'PotPlayer', icon: 'media' },
  { procs: ['vlc'], name: 'VLC', icon: 'media' },
  { procs: ['mpv'], name: 'mpv', icon: 'media' },
  { procs: ['foobar2000'], name: 'foobar2000', icon: 'media', isPlayer: true, genericTitles: ['foobar2000'] },
  { procs: ['musicbee'], name: 'MusicBee', icon: 'media', isPlayer: true, genericTitles: ['MusicBee'] },
  { procs: ['obs64'], name: 'OBS', icon: 'media' },

  // Documents & Notes
  { procs: ['obsidian'], name: 'Obsidian', icon: 'doc', disambiguate: 'title' },
  { procs: ['notion'], name: 'Notion', icon: 'doc', disambiguate: 'title' },
  { procs: ['typora'], name: 'Typora', icon: 'doc', disambiguate: 'title' },
  { procs: ['notepad'], name: 'Notepad', nameZh: '记事本', icon: 'doc', disambiguate: 'title' },
  { procs: ['winword'], name: 'Word', icon: 'doc', disambiguate: 'title' },
  { procs: ['excel'], name: 'Excel', icon: 'doc', disambiguate: 'title' },
  { procs: ['powerpnt'], name: 'PowerPoint', icon: 'doc', disambiguate: 'title' },
  { procs: ['wps'], name: 'WPS', icon: 'doc', disambiguate: 'title' },
  { procs: ['acrobat', 'acrord32'], name: 'Acrobat', icon: 'doc', disambiguate: 'title' },

  // Creative
  { procs: ['photoshop'], name: 'Photoshop', icon: 'creative', disambiguate: 'title' },
  { procs: ['figma'], name: 'Figma', icon: 'creative', disambiguate: 'title' },
  { procs: ['blender'], name: 'Blender', icon: 'creative', disambiguate: 'title' },

  // Network & Proxy
  { procs: ['clash-verge', 'clash verge'], name: 'Clash Verge', icon: 'shield' },
  { procs: ['mihomo', 'mihomo-party'], name: 'Mihomo', icon: 'shield' },
  { procs: ['v2rayn'], name: 'v2rayN', icon: 'shield' },
  { procs: ['sakurafrp'], name: 'SakuraFrp', icon: 'shield' },

  // Games
  { procs: ['steam'], name: 'Steam', icon: 'game' },
  { procs: ['epicgameslauncher'], name: 'Epic Games', icon: 'game' },
  { procs: ['pcl', 'pcl2'], name: 'PCL', icon: 'game' },

  // System Utilities
  { procs: ['systemsettings'], name: 'Settings', nameZh: '设置', icon: 'settings' },
  { procs: ['taskmgr'], name: 'Task Manager', nameZh: '任务管理器', icon: 'settings' },
  { procs: ['mstsc'], name: 'Remote Desktop', nameZh: '远程桌面', icon: 'default' },
  { procs: ['todesk'], name: 'ToDesk', icon: 'default' },
  { procs: ['sunloginclient'], name: 'Sunlogin', nameZh: '向日葵', icon: 'default' },
];

const UWP_HOST_PROCS = new Set(['applicationframehost', 'wwahost']);

const procIndex = new Map();
const classIndex = new Map();

function registerEntry(entry) {
  for (const p of entry.procs ?? []) {
    procIndex.set(String(p).toLowerCase(), entry);
  }
  for (const c of entry.classes ?? []) {
    classIndex.set(String(c).toLowerCase(), entry);
  }
}

for (const item of BUILTIN_APPS) {
  registerEntry(item);
}

let activeLocale = (typeof navigator !== 'undefined' && /^zh/i.test(navigator.language || '')) ? 'zh' : 'en';

export function setAppLocale(locale) {
  activeLocale = locale === 'zh' ? 'zh' : 'en';
}

const userOverrides = new Map();
const exeMetaCache = loadExeMetaCache();
const pendingProbes = new Set();
const failedProbes = new Set();
let probeBatch = new Set();
let probeTimer = null;
let probeZebarRef = null;
let onMetaUpdatedCb = null;

function loadExeMetaCache() {
  const map = new Map();
  try {
    const raw = window.localStorage.getItem(META_CACHE_KEY);
    if (!raw) return map;
    const parsed = JSON.parse(raw);
    const now = Date.now();
    for (const [k, v] of Object.entries(parsed)) {
      if (v && typeof v.name === 'string' && now - (v.ts ?? 0) < META_CACHE_TTL_MS) {
        map.set(k, v);
      }
    }
  } catch {
    // Ignore corrupt cache.
  }
  return map;
}

function saveExeMetaCache() {
  try {
    const obj = Object.fromEntries(exeMetaCache.entries());
    window.localStorage.setItem(META_CACHE_KEY, JSON.stringify(obj));
  } catch {
    // Ignore storage failures.
  }
}

function mergeOverrideMap(appsObj) {
  if (!appsObj || typeof appsObj !== 'object') return;
  for (const [procKey, cfg] of Object.entries(appsObj)) {
    if (!cfg || typeof cfg !== 'object') continue;
    const key = String(procKey).replace(/\.exe$/i, '').trim().toLowerCase();
    if (!key) continue;
    userOverrides.set(key, {
      procs: [key],
      name: typeof cfg.name === 'string' && cfg.name.trim() ? cfg.name.trim() : undefined,
      icon: typeof cfg.icon === 'string' && APP_ICON_BODIES[cfg.icon] ? cfg.icon : undefined,
      isPlayer: typeof cfg.isPlayer === 'boolean' ? cfg.isPlayer : undefined,
      disambiguate: typeof cfg.disambiguate === 'string' ? cfg.disambiguate : undefined,
      genericTitles: Array.isArray(cfg.genericTitles)
        ? cfg.genericTitles.filter(t => typeof t === 'string' && t.trim())
        : undefined,
    });
  }
}

export async function loadUserAppOverrides(configApps = null) {
  userOverrides.clear();
  try {
    const res = await fetch('./user-apps.json', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      mergeOverrideMap(data?.apps);
    }
  } catch {
    // Optional legacy file; ignore if missing.
  }
  if (configApps) {
    mergeOverrideMap(configApps);
  }
}

export function configureNativeMetaProbe(zebarModule, onUpdated) {
  probeZebarRef = zebarModule;
  onMetaUpdatedCb = onUpdated;
}

function normalizeProcessName(raw) {
  return String(raw ?? '').replace(/\.exe$/i, '').trim();
}

function cleanExeDisplayName(desc, prod, fallbackProc) {
  const pick = (desc || prod || '').trim();
  if (!pick) return '';
  if (/^microsoft.*operating system$/i.test(pick)) return '';
  let cleaned = pick
    .replace(/\s*\(?(64-bit|32-bit|x64|x86)\)?$/i, '')
    .replace(/\s+Host$/i, '')
    .replace(/\s+Application$/i, '')
    .replace(/^Adobe\s+/i, '')
    .replace(/\s+20\d{2}$/, '')
    .trim();
  if (!cleaned || cleaned.length > 28) {
    cleaned = pick.length <= 28 ? pick : fallbackProc;
  }
  return cleaned;
}

function prettifyProcessName(rawProc) {
  if (!rawProc) return 'Window';
  const spaced = rawProc.replace(/[-_]+/g, ' ').trim();
  if (spaced === spaced.toLowerCase()) {
    return spaced.replace(/\b[a-z]/g, ch => ch.toUpperCase());
  }
  return spaced;
}

function scheduleProbe(rawProc, procKey) {
  if (!probeZebarRef?.shellExec) return;
  if (!/^[A-Za-z0-9._-]{1,64}$/.test(rawProc)) return;
  if (exeMetaCache.has(procKey) || pendingProbes.has(procKey) || failedProbes.has(procKey)) return;

  pendingProbes.add(procKey);
  probeBatch.add(rawProc);
  clearTimeout(probeTimer);
  probeTimer = setTimeout(flushProbeBatch, 250);
}

async function flushProbeBatch() {
  if (!probeZebarRef?.shellExec || probeBatch.size === 0) return;

  // Dequeue a bounded chunk (<= 16 items and <= 256 encoded chars) without dropping queued items.
  const names = [];
  let charLen = 0;
  for (const item of Array.from(probeBatch)) {
    const nextLen = charLen + (names.length > 0 ? 1 : 0) + item.length;
    if (names.length >= 16 || nextLen > 256) break;
    names.push(item);
    probeBatch.delete(item);
    charLen = nextLen;
  }

  if (names.length === 0) return;
  const argNames = names.join(',');

  let scriptPath = '';
  try {
    const widget = probeZebarRef.currentWidget?.();
    const candidates = [widget?.htmlPath, widget?.configPath].filter(Boolean);
    const absPath = candidates.find(p => /^[A-Za-z]:[\\/]/.test(String(p))) ?? '';
    if (absPath) {
      scriptPath = String(absPath).replace(/[\\/][^\\/]+$/, '\\probe-apps.ps1');
    }
  } catch {
    scriptPath = '';
  }

  if (!scriptPath) {
    for (const n of names) {
      pendingProbes.delete(n.toLowerCase());
      failedProbes.add(n.toLowerCase());
    }
    return;
  }

  try {
    const res = await probeZebarRef.shellExec('powershell', [
      '-NoProfile',
      '-NonInteractive',
      '-ExecutionPolicy',
      'Bypass',
      '-File',
      scriptPath,
      argNames,
    ]);
    const rawOut = String(res?.stdout ?? '').trim();
    const parsed = rawOut ? JSON.parse(rawOut) : {};
    let changed = false;
    const now = Date.now();
    for (const n of names) {
      const key = n.toLowerCase();
      pendingProbes.delete(key);
      const info = parsed[key];
      if (info && (info.desc || info.prod)) {
        const pretty = cleanExeDisplayName(info.desc, info.prod, prettifyProcessName(n));
        if (pretty) {
          exeMetaCache.set(key, { name: pretty, ts: now });
          changed = true;
          continue;
        }
      }
      failedProbes.add(key);
    }
    if (changed) {
      saveExeMetaCache();
      onMetaUpdatedCb?.();
    }
  } catch {
    for (const n of names) {
      pendingProbes.delete(n.toLowerCase());
      failedProbes.add(n.toLowerCase());
    }
  }

  if (probeBatch.size > 0) {
    clearTimeout(probeTimer);
    probeTimer = setTimeout(flushProbeBatch, 180);
  }
}

export function extractLeafFromPath(text) {
  const cleaned = String(text ?? '').trim().replace(/[\\/]+$/, '');
  if (!cleaned) return '';
  if (/^[a-zA-Z]:$/.test(cleaned)) return `${cleaned}\\`;
  if (/^[a-zA-Z]:[\\/]/.test(cleaned) || cleaned.startsWith('\\\\')) {
    const segs = cleaned.split(/[\\/]+/).filter(Boolean);
    return segs.length > 0 ? segs[segs.length - 1] : cleaned;
  }
  return cleaned;
}

function extractMonogramGlyph(name) {
  const trimmed = String(name ?? '').trim();
  if (!trimmed) return '?';
  const first = Array.from(trimmed)[0];
  return /[a-z]/i.test(first) ? first.toUpperCase() : first;
}

// Strict Invariant: App identity is determined by (processName, className) only.
// Window title is NEVER scanned for icons, except for UWP host processes.
export function resolveApp(win) {
  const rawProc = normalizeProcessName(win?.processName);
  const procKey = rawProc.toLowerCase();
  const classKey = String(win?.className ?? '').trim().toLowerCase();
  const rawTitle = String(win?.title ?? '').trim();

  if (UWP_HOST_PROCS.has(procKey)) {
    const parts = rawTitle.split(/\s+[-—–|]\s+/).map(s => s.trim()).filter(Boolean);
    const uwpName = parts[parts.length - 1] || rawTitle || 'App';
    const isSettings = /^(设置|settings)$/i.test(uwpName);
    return {
      id: `uwp:${uwpName.toLowerCase()}`,
      name: uwpName,
      iconKind: isSettings ? 'vector' : 'monogram',
      iconType: isSettings ? 'settings' : 'default',
      monogram: extractMonogramGlyph(uwpName),
      isPlayer: false,
      disambiguate: 'title',
      genericTitles: [],
    };
  }

  const override = userOverrides.get(procKey);
  const builtin = procIndex.get(procKey) ?? classIndex.get(classKey) ?? null;

  if (override || builtin) {
    const builtinName = activeLocale === 'zh' ? (builtin?.nameZh ?? builtin?.name) : builtin?.name;
    const name = override?.name ?? builtinName ?? prettifyProcessName(rawProc);
    const iconType = override?.icon ?? builtin?.icon ?? null;
    const genericTitles = (override?.genericTitles ?? builtin?.genericTitles ?? []).filter(
      g => typeof g === 'string' && g.trim(),
    );
    return {
      id: procKey || classKey || 'unknown',
      name,
      iconKind: iconType ? 'vector' : 'monogram',
      iconType: iconType ?? 'default',
      monogram: extractMonogramGlyph(name),
      isPlayer: override?.isPlayer ?? builtin?.isPlayer ?? false,
      disambiguate: override?.disambiguate ?? builtin?.disambiguate ?? 'title',
      genericTitles,
    };
  }

  // Unknown app: Tier 3 native Windows exe FileVersionInfo fallback -> Tier 4 cleaned processName.
  const cached = exeMetaCache.get(procKey);
  if (!cached && rawProc) {
    scheduleProbe(rawProc, procKey);
  }
  const fallbackName = cached?.name || prettifyProcessName(rawProc);
  return {
    id: procKey || 'unknown',
    name: fallbackName,
    iconKind: 'monogram',
    iconType: 'default',
    monogram: extractMonogramGlyph(fallbackName),
    isPlayer: false,
    disambiguate: 'title',
    genericTitles: [],
  };
}

export function renderAppIconSvg(appSpec, size = 13) {
  if (appSpec.iconKind === 'vector' && APP_ICON_BODIES[appSpec.iconType]) {
    const body = APP_ICON_BODIES[appSpec.iconType];
    return `<svg class="svg-icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  }

  const glyph = String(appSpec.monogram ?? '?')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
  const fontSize = glyph.charCodeAt(0) > 127 ? 11.5 : 13;
  return `<svg class="svg-icon monogram-icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="2.5" y="2.5" width="19" height="19" rx="5.5" stroke="currentColor" stroke-width="1.8"/><text x="12" y="16.2" text-anchor="middle" fill="currentColor" font-size="${fontSize}" font-weight="700" font-family="Segoe UI Variable Text, Microsoft YaHei UI, sans-serif">${glyph}</text></svg>`;
}

export function formatWindowLabel(win, appSpec, duplicateCount) {
  if (duplicateCount <= 1) {
    return appSpec.name;
  }

  const rawTitle = String(win?.title ?? '').trim();
  if (!rawTitle) return appSpec.name;

  if (appSpec.disambiguate === 'explorer') {
    const stripped = rawTitle.replace(/\s+[-—–]\s+(文件资源管理器|File Explorer)$/i, '').trim();
    return extractLeafFromPath(stripped) || appSpec.name;
  }

  if (appSpec.disambiguate === 'terminal') {
    const pathMatch = rawTitle.match(/[a-zA-Z]:\\[^\r\n"]+/);
    if (pathMatch) {
      return extractLeafFromPath(pathMatch[0]) || appSpec.name;
    }
  }

  const parts = rawTitle
    .split(/\s+[-—–|]\s+/)
    .map(s => s.trim())
    .filter(Boolean);

  if (appSpec.disambiguate === 'ide' && parts.length >= 3) {
    return parts[parts.length - 2];
  }

  if (parts.length > 0) {
    return extractLeafFromPath(parts[0]) || appSpec.name;
  }

  return rawTitle || appSpec.name;
}

export function findFallbackMusicPlayer(windows) {
  for (const win of windows ?? []) {
    const app = resolveApp(win);
    if (!app.isPlayer) continue;
    const raw = String(win.title ?? '').trim();
    if (!raw) continue;
    const isGeneric = app.genericTitles.some(g => g.toLowerCase() === raw.toLowerCase());
    if (isGeneric) continue;
    const parts = raw.split(/\s+-\s+/).map(s => s.trim()).filter(Boolean);
    const label = parts.length >= 2 ? `${parts[0]} · ${parts.slice(1).join(' - ')}` : raw;
    return {
      id: win.id,
      appName: app.name,
      label,
      rawTitle: raw,
      stateType: win.state?.type ?? 'tiling',
    };
  }
  return null;
}
