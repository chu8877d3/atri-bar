export function svg(body, size = 14, extraClass = '') {
  return `<svg class="svg-icon ${extraClass}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

export const BRAND_ICONS = {
  windows: `<svg class="svg-icon" width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <rect x="2.5" y="2.5" width="8.6" height="8.6" rx="1.6"/>
    <rect x="12.9" y="2.5" width="8.6" height="8.6" rx="1.6"/>
    <rect x="2.5" y="12.9" width="8.6" height="8.6" rx="1.6"/>
    <rect x="12.9" y="12.9" width="8.6" height="8.6" rx="1.6"/>
  </svg>`,
  sparkle: svg(
    '<path d="M12 2.5l2.2 6.3L20.5 11l-6.3 2.2L12 19.5l-2.2-6.3L3.5 11l6.3-2.2L12 2.5z" fill="currentColor" stroke="none"/><circle cx="18.5" cy="18.5" r="1.6" fill="currentColor" stroke="none"/>',
    13,
  ),
  cat: svg(
    '<path d="M4.5 11.5V5.5l4.2 3.1a7.4 7.4 0 0 1 6.6 0l4.2-3.1v6c0 4.6-3.3 7.8-7.5 7.8s-7.5-3.2-7.5-7.8z"/><circle cx="9.2" cy="13.2" r="1.1" fill="currentColor" stroke="none"/><circle cx="14.8" cy="13.2" r="1.1" fill="currentColor" stroke="none"/><path d="M10.8 15.6l1.2 1 1.2-1"/>',
    14,
  ),
  cherry: svg(
    '<circle cx="12" cy="12" r="2" fill="currentColor" stroke="none"/><path d="M12 3.2c1.8 1.6 2.3 3.9 1.2 5.9-1.2-1.1-2.4-1.1-2.4 0-1.1-2-.6-4.3 1.2-5.9z"/><path d="M20.4 9.3c-.9 2.2-3 3.4-5.2 3 .7-1.5.3-2.6-.7-2.3 1.5-1.7 3.9-2 5.9-.7z"/><path d="M17.2 19.1c-2.4.1-4.3-1.4-4.7-3.6 1.6.2 2.5-.6 1.8-1.5 2.1.8 3.3 2.9 2.9 5.1z"/><path d="M6.8 19.1c-.4-2.2.8-4.3 2.9-5.1-.7.9.2 1.7 1.8 1.5-.4 2.2-2.3 3.7-4.7 3.6z"/><path d="M3.6 9.3c2-1.3 4.4-1 5.9.7-1-.3-1.4.8-.7 2.3-2.2.4-4.3-.8-5.2-3z"/>',
    14,
  ),
  terminal: svg(
    '<rect x="2.5" y="4" width="19" height="16" rx="3.2"/><polyline points="6.5 9.5 10 12 6.5 14.5"/><line x1="12.2" y1="15" x2="17" y2="15"/>',
    13,
  ),
  prism: svg(
    '<polygon points="12 2.8 20.5 12 12 21.2 3.5 12 12 2.8"/><circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none"/>',
    13,
  ),
};

export function parseLocalBrandAsset(brandIcon) {
  const raw = String(brandIcon ?? '').trim().replace(/\\/g, '/');
  const m = raw.match(/^(?:\.\/)?(user-[A-Za-z0-9._-]+\.(?:svg|png))$/i);
  if (!m || m[1].includes('..')) return null;
  return `./${m[1]}`;
}

export function renderBrandIcon(brandIcon = 'windows') {
  const raw = String(brandIcon ?? '').trim();
  const key = raw.toLowerCase();
  if (BRAND_ICONS[key]) return BRAND_ICONS[key];
  const localAsset = parseLocalBrandAsset(raw);
  if (localAsset) {
    return `<img class="brand-img" src="${escapeHtml(localAsset)}" alt="" />`;
  }
  if (raw) {
    const glyph = Array.from(raw).slice(0, 2).join('');
    return `<span class="brand-glyph" aria-hidden="true">${escapeHtml(glyph)}</span>`;
  }
  return BRAND_ICONS.windows;
}

export const ICONS = {
  windows: BRAND_ICONS.windows,
  chevronDown: svg('<polyline points="6 9 12 15 18 9"/>', 12, 'tray-chevron'),
  chevronLeft: svg('<polyline points="15 6 9 12 15 18"/>', 12, 'tray-chevron'),
  splitH: svg(
    '<rect x="3" y="4" width="18" height="16" rx="3"/><line x1="12" y1="4" x2="12" y2="20"/>',
    13,
  ),
  splitV: svg(
    '<rect x="3" y="4" width="18" height="16" rx="3"/><line x1="3" y1="12" x2="21" y2="12"/>',
    13,
  ),
  prev: svg(
    '<polygon points="19 20 9 12 19 4" fill="currentColor" stroke="none"/><line x1="5" y1="5" x2="5" y2="19" stroke-width="2.2"/>',
    10,
  ),
  next: svg(
    '<polygon points="5 4 15 12 5 20" fill="currentColor" stroke="none"/><line x1="19" y1="5" x2="19" y2="19" stroke-width="2.2"/>',
    10,
  ),
  play: svg('<polygon points="7 4 20 12 7 20" fill="currentColor" stroke="none"/>', 10),
  pause: svg(
    '<rect x="6" y="4" width="4" height="16" rx="1.2" fill="currentColor" stroke="none"/><rect x="14" y="4" width="4" height="16" rx="1.2" fill="currentColor" stroke="none"/>',
    10,
  ),
  volMute: svg(
    '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/>',
    13,
  ),
  volLow: svg('<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>', 13),
  volMid: svg(
    '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>',
    13,
  ),
  volHigh: svg(
    '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>',
    13,
  ),
  mic: svg(
    '<rect x="9" y="2.8" width="6" height="11" rx="3"/><path d="M5.5 10.8a6.5 6.5 0 0 0 13 0"/><line x1="12" y1="17.3" x2="12" y2="21"/><line x1="8.8" y1="21" x2="15.2" y2="21"/>',
    13,
  ),
  micOff: svg(
    '<line x1="2.5" y1="2.5" x2="21.5" y2="21.5"/><path d="M9 9v1.8a3 3 0 0 0 5.1 2.1"/><path d="M15 9.3V5.8a3 3 0 0 0-5.4-1.8"/><path d="M5.5 10.8a6.5 6.5 0 0 0 10.6 5"/><line x1="12" y1="17.3" x2="12" y2="21"/><line x1="8.8" y1="21" x2="15.2" y2="21"/>',
    13,
  ),
  ethernet: svg(
    '<rect x="3" y="4" width="18" height="12" rx="2.5"/><path d="M8 20h8M12 16v4"/><line x1="7" y1="8" x2="7" y2="11"/><line x1="10.3" y1="8" x2="10.3" y2="11"/><line x1="13.7" y1="8" x2="13.7" y2="11"/><line x1="17" y1="8" x2="17" y2="11"/>',
    13,
  ),
  vpn: svg(
    '<path d="M12 3l7.5 3.3v5.4c0 4.6-3.2 8.2-7.5 9.6-4.3-1.4-7.5-5-7.5-9.6V6.3L12 3z"/><path d="M9.5 12l2 2 3.8-4"/>',
    13,
  ),
  wifiOff: svg(
    '<line x1="2" y1="2" x2="22" y2="22"/><path d="M8.5 16.5a5 5 0 0 1 7 0"/><path d="M2 8.8a15 15 0 0 1 4.17-2.65"/><path d="M10.7 5c2.9-.2 5.9.5 8.5 2"/><path d="M5 12.86a10 10 0 0 1 5.17-2.69"/><path d="M19 12.86a10 10 0 0 0-2-1.52"/><circle cx="12" cy="19.5" r="0.9" fill="currentColor" stroke="none"/>',
    13,
  ),
  sun: svg(
    '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"/>',
    13,
  ),
  moon: svg('<path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z"/>', 13),
  cloud: svg(
    '<path d="M17.5 19H7a4.5 4.5 0 0 1-.8-8.92A6 6 0 0 1 17.7 8.4a4.2 4.2 0 0 1-.2 10.6z"/>',
    13,
  ),
  rain: svg(
    '<path d="M17.5 15H7a4.5 4.5 0 0 1-.8-8.92A6 6 0 0 1 17.7 4.4a4.2 4.2 0 0 1-.2 10.6z"/><path d="M8.5 18.5l-1 2.5M12.5 18.5l-1 2.5M16.5 18.5l-1 2.5"/>',
    13,
  ),
  snow: svg(
    '<path d="M17.5 15H7a4.5 4.5 0 0 1-.8-8.92A6 6 0 0 1 17.7 4.4a4.2 4.2 0 0 1-.2 10.6z"/><circle cx="8.5" cy="19" r="0.9" fill="currentColor" stroke="none"/><circle cx="12.5" cy="20.2" r="0.9" fill="currentColor" stroke="none"/><circle cx="16.2" cy="18.8" r="0.9" fill="currentColor" stroke="none"/>',
    13,
  ),
  thunder: svg(
    '<path d="M17.5 15H7a4.5 4.5 0 0 1-.8-8.92A6 6 0 0 1 17.7 4.4a4.2 4.2 0 0 1-.2 10.6z"/><polyline points="12.5 15 10.2 19 13.4 19 11.4 22.5"/>',
    13,
  ),
};

export function wifiIcon(strength) {
  const s = Number.isFinite(strength) ? strength : 0;
  const muted = 'stroke-opacity="0.26"';
  const dot = '<circle cx="12" cy="19.2" r="1.15" fill="currentColor" stroke="none"/>';
  const arc1 = `<path d="M8.53 16.11a6 6 0 0 1 6.95 0" ${s >= 25 ? '' : muted}/>`;
  const arc2 = `<path d="M5 12.55a11 11 0 0 1 14.08 0" ${s >= 50 ? '' : muted}/>`;
  const arc3 = `<path d="M1.42 9a16 16 0 0 1 21.16 0" ${s >= 78 ? '' : muted}/>`;
  return svg(arc3 + arc2 + arc1 + dot, 13);
}

export function batteryIcon(percent, isCharging, darkTheme = false) {
  const pct = Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0));
  const fillW = Math.round((pct / 100) * 14 * 10) / 10;
  const isDark = typeof darkTheme === 'boolean'
    ? darkTheme
    : darkTheme === 'midnight' || darkTheme === 'twilight' || darkTheme === 'obsidian';
  const boltColor = isDark ? '#121820' : '#ffffff';
  const bolt = isCharging
    ? `<polyline points="11.4 7.4 8.9 12 11.8 12 9.5 16.6" stroke="${boltColor}" stroke-width="2" fill="none"/>`
    : '';
  const body = `
    <rect x="2" y="6.5" width="18" height="11" rx="3" stroke="currentColor" stroke-width="1.8" fill="none"/>
    <path d="M22 10.3v3.4" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>
    <rect x="4" y="8.5" width="${fillW}" height="7" rx="1.4" fill="currentColor" stroke="none"/>
    ${bolt}
  `;
  return svg(body, 15);
}

export function getWeatherIcon(status) {
  switch (status) {
    case 'clear_day': return ICONS.sun;
    case 'clear_night': return ICONS.moon;
    case 'cloudy_day':
    case 'cloudy_night': return ICONS.cloud;
    case 'light_rain_day':
    case 'light_rain_night':
    case 'heavy_rain_day':
    case 'heavy_rain_night': return ICONS.rain;
    case 'snow_day':
    case 'snow_night': return ICONS.snow;
    case 'thunder_day':
    case 'thunder_night': return ICONS.thunder;
    default: return ICONS.cloud;
  }
}

export function escapeHtml(text) {
  return String(text ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function formatRate(bytesPerSec) {
  if (!Number.isFinite(bytesPerSec) || bytesPerSec < 1024) return '';
  const kb = bytesPerSec / 1024;
  if (kb < 1000) return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)}K`;
  const mb = kb / 1024;
  if (mb < 1000) return `${mb < 10 ? mb.toFixed(1) : Math.round(mb)}M`;
  return `${(mb / 1024).toFixed(1)}G`;
}

export function formatDurationMs(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return '';
  const totalMin = Math.round(ms / 60000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export function buildSparkPaths(values, width = 24, height = 12) {
  const pts = values.length > 0 ? values : [0];
  const count = Math.max(2, pts.length);
  const stepX = width / (count - 1);
  const coords = pts.map((v, i) => {
    const clamped = Math.max(0, Math.min(100, v));
    const x = i * stepX;
    const y = height - 1.5 - (clamped / 100) * (height - 3);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  if (coords.length === 1) {
    coords.push(`${width.toFixed(1)},${coords[0].split(',')[1]}`);
  }
  const line = `M${coords.join(' L')}`;
  const area = `${line} L${width.toFixed(1)},${height.toFixed(1)} L0,${height.toFixed(1)} Z`;
  return { line, area };
}
