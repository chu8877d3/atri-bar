export function svg(body, size = 14, extraClass = '') {
  return `<svg class="svg-icon ${extraClass}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

export const ICONS = {
  windows: `<svg class="svg-icon" width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <rect x="2.5" y="2.5" width="8.6" height="8.6" rx="1.6"/>
    <rect x="12.9" y="2.5" width="8.6" height="8.6" rx="1.6"/>
    <rect x="2.5" y="12.9" width="8.6" height="8.6" rx="1.6"/>
    <rect x="12.9" y="12.9" width="8.6" height="8.6" rx="1.6"/>
  </svg>`,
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

export function batteryIcon(percent, isCharging, themeId = 'cloud') {
  const pct = Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0));
  const fillW = Math.round((pct / 100) * 14 * 10) / 10;
  const boltColor = themeId === 'midnight' ? '#121820' : '#ffffff';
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
