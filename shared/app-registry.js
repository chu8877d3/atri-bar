const META_CACHE_KEY = 'atri-bar-exe-meta-v2';
const META_CACHE_TTL_MS = 7 * 24 * 3600 * 1000;
const PROBE_RETRY_MS = 5 * 60_000;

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

// The first process name is the stable ID. Other names are aliases of the same app.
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
  { procs: ['studio64'], name: 'Android Studio', icon: 'code', disambiguate: 'ide' },
  { procs: ['devecostudio64'], name: 'DevEco Studio', icon: 'code', disambiguate: 'ide' },
  { procs: ['devcpp'], name: 'Dev-C++', icon: 'code', disambiguate: 'title' },
  { procs: ['git-gui'], name: 'Git GUI', icon: 'code', disambiguate: 'title' },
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
  { procs: ['cmd'], name: 'CMD', nameZh: '命令提示符', icon: 'terminal', disambiguate: 'terminal' },
  { procs: ['git-bash'], name: 'Git Bash', icon: 'terminal', disambiguate: 'terminal' },
  { procs: ['git-cmd'], name: 'Git CMD', icon: 'terminal', disambiguate: 'terminal' },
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
  { procs: ['winrar'], name: 'WinRAR', icon: 'folder', disambiguate: 'path' },
  { procs: ['baidunetdisk'], name: 'Baidu Netdisk', nameZh: '百度网盘', icon: 'folder' },
  { procs: ['qbittorrent'], name: 'qBittorrent', icon: 'folder' },
  { procs: ['everything'], name: 'Everything', icon: 'folder' },

  // Communication
  { procs: ['weixin', 'wechat'], name: 'WeChat', nameZh: '微信', icon: 'chat' },
  { procs: ['qq'], name: 'QQ', icon: 'chat' },
  { procs: ['discord'], name: 'Discord', icon: 'chat' },
  { procs: ['telegram'], name: 'Telegram', icon: 'chat' },
  { procs: ['slack'], name: 'Slack', icon: 'chat' },
  { procs: ['ms-teams', 'teams'], name: 'Teams', icon: 'chat' },
  { procs: ['outlook', 'olk'], name: 'Outlook', icon: 'chat' },
  { procs: ['feishu', 'lark'], name: 'Lark', nameZh: '飞书', icon: 'chat' },
  { procs: ['dingtalk'], name: 'DingTalk', nameZh: '钉钉', icon: 'chat' },

  // Music & Media
  { procs: ['cloudmusic'], classes: ['orpheusbrowserhost'], name: 'NetEase Music', nameZh: '网易云音乐', icon: 'media' },
  { procs: ['qqmusic'], name: 'QQ Music', nameZh: 'QQ音乐', icon: 'media' },
  { procs: ['kugou'], name: 'Kugou', nameZh: '酷狗音乐', icon: 'media' },
  { procs: ['kwmusic', 'kuwo'], name: 'Kuwo', nameZh: '酷我音乐', icon: 'media' },
  { procs: ['soda', 'sodamusic'], name: 'Soda Music', nameZh: '汽水音乐', icon: 'media' },
  { procs: ['yesplaymusic'], name: 'YesPlayMusic', icon: 'media' },
  { procs: ['lx-music', 'lx-music-desktop'], name: 'LX Music', icon: 'media' },
  { procs: ['spotify'], name: 'Spotify', icon: 'media' },
  { procs: ['bilibili'], name: 'Bilibili', nameZh: '哔哩哔哩', icon: 'media' },
  { procs: ['potplayermini64', 'potplayermini'], name: 'PotPlayer', icon: 'media' },
  { procs: ['vlc'], name: 'VLC', icon: 'media' },
  { procs: ['mpv'], name: 'mpv', icon: 'media' },
  { procs: ['foobar2000'], name: 'foobar2000', icon: 'media' },
  { procs: ['musicbee'], name: 'MusicBee', icon: 'media' },
  { procs: ['obs64'], name: 'OBS', icon: 'media' },

  // Documents & Notes
  { procs: ['obsidian'], name: 'Obsidian', icon: 'doc', disambiguate: 'title' },
  { procs: ['notion'], name: 'Notion', icon: 'doc', disambiguate: 'title' },
  { procs: ['typora'], name: 'Typora', icon: 'doc', disambiguate: 'title' },
  { procs: ['texstudio'], name: 'TeXstudio', icon: 'doc', disambiguate: 'title' },
  { procs: ['onenote'], name: 'OneNote', icon: 'doc', disambiguate: 'title' },
  { procs: ['notepad'], name: 'Notepad', nameZh: '记事本', icon: 'doc', disambiguate: 'title' },
  { procs: ['winword'], name: 'Word', icon: 'doc', disambiguate: 'title' },
  { procs: ['excel'], name: 'Excel', icon: 'doc', disambiguate: 'title' },
  { procs: ['powerpnt'], name: 'PowerPoint', icon: 'doc', disambiguate: 'title' },
  { procs: ['wps'], name: 'WPS', icon: 'doc', disambiguate: 'title' },
  { procs: ['et'], name: 'WPS Sheets', nameZh: 'WPS 表格', icon: 'doc', disambiguate: 'title' },
  { procs: ['wpp'], name: 'WPS Slides', nameZh: 'WPS 演示', icon: 'doc', disambiguate: 'title' },
  { procs: ['acrobat', 'acrord32'], name: 'Acrobat', icon: 'doc', disambiguate: 'title' },

  // Creative
  { procs: ['photoshop'], name: 'Photoshop', icon: 'creative', disambiguate: 'title' },
  { procs: ['illustrator'], name: 'Illustrator', icon: 'creative', disambiguate: 'title' },
  { procs: ['adobe premiere pro'], name: 'Premiere Pro', icon: 'creative', disambiguate: 'title' },
  { procs: ['afterfx'], name: 'After Effects', icon: 'creative', disambiguate: 'title' },
  { procs: ['godot'], name: 'Godot', icon: 'creative', disambiguate: 'title' },
  { procs: ['unrealeditor', 'ue4editor'], name: 'Unreal Editor', icon: 'creative', disambiguate: 'title' },
  { procs: ['snipaste'], name: 'Snipaste', icon: 'creative' },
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
  { procs: ['powertoys', 'powertoys.settings'], name: 'PowerToys', icon: 'settings' },
  { procs: ['vmware'], name: 'VMware', icon: 'default' },
  { procs: ['virtualbox'], name: 'VirtualBox', icon: 'default' },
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
const retryAfter = new Map();
const probeBatch = new Set();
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
    const key = normalizeProcessName(procKey).toLowerCase();
    if (!key) continue;
    const entry = userOverrides.get(key) ?? {};
    if (typeof cfg.name === 'string' && cfg.name.trim()) entry.name = cfg.name.trim();
    if (typeof cfg.icon === 'string' && Object.hasOwn(APP_ICON_BODIES, cfg.icon)) entry.icon = cfg.icon;
    if (typeof cfg.disambiguate === 'string' && cfg.disambiguate) entry.disambiguate = cfg.disambiguate;
    userOverrides.set(key, entry);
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
  return String(raw ?? '').trim().replace(/\.exe$/i, '').trim();
}

function cleanMetadata(value) {
  const name = String(value ?? '').trim()
    .replace(/\s*\(?(64-bit|32-bit|x64|x86)\)?$/i, '')
    .replace(/\s+(Host|Application|\(GUI launcher\))$/i, '')
    .replace(/^Adobe\s+/i, '')
    .replace(/\s+20\d{2}$/, '')
    .trim();
  if (name.length > 28 || /^(microsoft.*operating system|application|host|launcher)$/i.test(name)) return '';
  return name;
}

function cleanExeDisplayName(desc, prod) {
  const description = cleanMetadata(desc);
  const product = cleanMetadata(prod);
  // A product is more useful than a helper binary or a generic description.
  if (product && /(\.runner|\s+editor|\s+launcher)$/i.test(description)) return product;
  return description || product;
}

function prettifyProcessName(rawProc) {
  if (!/[\p{L}\p{N}]/u.test(rawProc)) return '';
  const spaced = rawProc.replace(/[-_]+/g, ' ').trim();
  if (spaced === spaced.toLowerCase()) {
    return spaced.replace(/\b[a-z]/g, ch => ch.toUpperCase());
  }
  return spaced;
}

function scheduleProbe(rawProc, procKey) {
  if (!probeZebarRef?.shellExec) return;
  if (!/^[A-Za-z0-9._-]{1,64}$/.test(rawProc)) return;
  if (pendingProbes.has(procKey) || retryAfter.get(procKey) > Date.now()) return;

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

  let parsed;
  try {
    if (!scriptPath) throw new Error('Widget path unavailable');
    const res = await probeZebarRef.shellExec('powershell', [
      '-NoProfile',
      '-NonInteractive',
      '-ExecutionPolicy',
      'Bypass',
      '-File',
      scriptPath,
      argNames,
    ]);
    parsed = JSON.parse(String(res?.stdout ?? '').trim());
  } catch {
    // A missing process or temporary shell failure can be retried on a later render.
  }

  const now = Date.now();
  let changed = false;
  for (const raw of names) {
    const key = raw.toLowerCase();
    pendingProbes.delete(key);
    const info = parsed?.[key];
    const name = cleanExeDisplayName(info?.desc, info?.prod);
    if (!name) {
      retryAfter.set(key, now + PROBE_RETRY_MS);
      continue;
    }
    retryAfter.delete(key);
    exeMetaCache.set(key, { name, ts: now });
    changed = true;
  }
  if (probeBatch.size > 0) {
    clearTimeout(probeTimer);
    probeTimer = setTimeout(flushProbeBatch, 180);
  }
  if (changed) {
    saveExeMetaCache();
    onMetaUpdatedCb?.();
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
  const first = name.match(/[\p{L}\p{N}]/u)?.[0] ?? '?';
  return /[a-z]/i.test(first) ? first.toUpperCase() : first;
}

function lookupProcess(key) {
  // Official Windows editor downloads include the release and architecture in the filename.
  if (/^godot_v\d+(?:\.\d+)+-stable(?:_mono)?_win(?:32|64)$/.test(key)) key = 'godot';
  return procIndex.get(key);
}

export function getBuiltinAppId(key) {
  return lookupProcess(key)?.procs[0];
}

function knownName(key, builtin) {
  const localized = activeLocale === 'zh' ? builtin?.nameZh : null;
  return userOverrides.get(key)?.name ?? localized ?? builtin?.name ?? exeMetaCache.get(key)?.name;
}

function titleLabel(title) {
  const chars = Array.from(title);
  return chars.length > 28 ? chars.slice(0, 27).join('') + '…' : title || (activeLocale === 'zh' ? '窗口' : 'Window');
}

export function resolveApp(win) {
  const rawProc = normalizeProcessName(win?.processName);
  const procKey = rawProc.toLowerCase();
  const classKey = String(win?.className ?? '').trim().toLowerCase();
  const rawTitle = String(win?.title ?? '').trim();

  const override = userOverrides.get(procKey);
  let builtin = lookupProcess(procKey) ?? classIndex.get(classKey);
  const consoleWindow = classKey === 'consolewindowclass';
  let id = builtin?.procs[0] ?? (procKey || `unknown:${win?.id ?? classKey}`);
  let name;
  // UWP hosts share one process. Elsewhere a title is only a last-resort label.
  if (UWP_HOST_PROCS.has(procKey)) {
    const parts = rawTitle.split(/\s+[-—–|]\s+/).map(s => s.trim()).filter(Boolean);
    const uwpName = parts.at(-1) || rawTitle;
    builtin = /^(设置|settings)$/i.test(uwpName) ? procIndex.get('systemsettings') : null;
    id = builtin?.procs[0] ?? `uwp:${uwpName.toLowerCase()}`;
    name = override?.name ?? titleLabel(uwpName);
  } else {
    name = knownName(procKey, builtin);
    if (!name) {
      const fallback = prettifyProcessName(rawProc);
      if (fallback) scheduleProbe(rawProc, procKey);
      name = fallback || titleLabel(rawTitle);
    }
  }
  const icon = override?.icon ?? builtin?.icon ?? (consoleWindow ? 'terminal' : null);
  return {
    id, name,
    iconKind: icon ? 'vector' : 'monogram',
    iconType: icon ?? 'default',
    monogram: extractMonogramGlyph(name),
    disambiguate: override?.disambiguate ?? builtin?.disambiguate ?? (consoleWindow ? 'terminal' : 'title'),
  };
}

// Read-only lookup for SMTC AUMID/process hints without triggering exe metadata probes.
export function resolveKnownAppName(candidates) {
  const list = Array.isArray(candidates) ? candidates : [candidates];
  for (const raw of list) {
    const norm = normalizeProcessName(raw);
    const key = norm.toLowerCase();
    if (!key) continue;
    const name = knownName(key, lookupProcess(key));
    if (name) return name;
  }
  for (const raw of list) {
    const norm = normalizeProcessName(raw);
    if (norm) return prettifyProcessName(norm);
  }
  return '';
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
  const fontSize = glyph.charCodeAt(0) > 127 ? 14 : 16;
  return `<svg class="svg-icon monogram-icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="2.5" y="2.5" width="19" height="19" rx="5.5" stroke="currentColor" stroke-width="1.8"/><text x="12" y="17.3" text-anchor="middle" fill="currentColor" font-size="${fontSize}" font-weight="700" font-family="Segoe UI Variable Text, Microsoft YaHei UI, sans-serif">${glyph}</text></svg>`;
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
