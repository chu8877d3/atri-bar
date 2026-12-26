export function svg(body, size = 14, extraClass = '') {
  const cls = extraClass ? `svg-icon ${extraClass}` : 'svg-icon';
  return `<svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

function line(d, width = 2.6) {
  return `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${width}"/>`;
}

// Keep the cutouts transparent so the same silhouettes work on every chip and theme.
export const APP_ICON_BODIES = {
  ai: '<path d="M10.6 1.7c.6 0 .9.4 1 1 1.1 5.2 2.4 6.5 7.5 7.7 1.3.3 1.3 1.9 0 2.2-5.1 1.2-6.4 2.5-7.5 7.7-.3 1.3-1.8 1.3-2.1 0-1.1-5.2-2.4-6.5-7.5-7.7-1.3-.3-1.3-1.9 0-2.2 5.1-1.2 6.4-2.5 7.5-7.7.1-.6.5-1 1.1-1Z"/><path d="m19 1 1.3 3L23 5.2l-2.7 1.1L19 9l-1.1-2.7L15 5.2 17.9 4Z"/>',
  code: line('M6.5 6.6 1.8 12l4.7 5.4M17.5 6.6l4.7 5.4-4.7 5.4M14.2 4 9.8 20', 3),
  terminal: '<path d="M5 3h14a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H5a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4ZM5.3 10l3.1 2.3-3.1 2.4a1.2 1.2 0 0 0 1.5 1.9l4.3-3.4a1.2 1.2 0 0 0 0-1.9L6.8 8a1.25 1.25 0 0 0-1.5 2ZM13.7 14.5a1.2 1.2 0 0 0 0 2.4H18a1.2 1.2 0 0 0 0-2.4Z"/>',
  browser: '<path d="M22.5 12a10.5 10.5 0 1 1-21 0 10.5 10.5 0 1 1 21 0ZM18.1 5.9l-8.7 3.5-3.5 8.7 8.7-3.5Z"/><circle cx="12" cy="12" r="1.5"/>',
  chat: '<path d="M1.5 11.1C1.5 5.7 5.9 2 12 2s10.5 3.7 10.5 9.1c0 5.3-4.6 9-10.5 9-1.1 0-2.4-.1-3.5-.4l-4.4 2c-.8.4-1.7-.2-1.4-1.2l1-4A8.3 8.3 0 0 1 1.5 11.1ZM7.2 11a1.75 1.75 0 1 0 3.5 0 1.75 1.75 0 1 0-3.5 0ZM13.3 11a1.75 1.75 0 1 0 3.5 0 1.75 1.75 0 1 0-3.5 0Z"/>',
  folder: '<path d="M1.5 6.2A3.2 3.2 0 0 1 4.7 3h3.5c1.2 0 1.8.4 2.6 1.2l1.8 1.9h6.7a3.2 3.2 0 0 1 3.2 3.2H4.8a1.1 1.1 0 1 0 0 2.2h17.7v6.3a3.2 3.2 0 0 1-3.2 3.2H4.7a3.2 3.2 0 0 1-3.2-3.2Z"/>',
  media: '<path d="M22.5 12a10.5 10.5 0 1 1-21 0 10.5 10.5 0 1 1 21 0ZM9 7.9v8.2c0 .9.9 1.3 1.7.9l6.4-4.1a1.1 1.1 0 0 0 0-1.8L10.7 7c-.8-.4-1.7 0-1.7.9Z"/>',
  game: '<path d="M7.3 4.5h9.4c3.5 0 4.8 2.4 5.4 5.6l1.2 6.3c.7 4-2.9 5.3-5.5 2.5l-2.2-2.4H8.4l-2.2 2.4c-2.6 2.8-6.2 1.5-5.5-2.5l1.2-6.3c.6-3.2 1.9-5.6 5.4-5.6ZM4 9.6v2.2h2.2V14h2.2v-2.2h2.2V9.6H8.4V7.4H6.2v2.2ZM13 11.9a1.45 1.45 0 1 0 2.9 0 1.45 1.45 0 1 0-2.9 0ZM16.5 9.1a1.45 1.45 0 1 0 2.9 0 1.45 1.45 0 1 0-2.9 0Z"/>',
  doc: '<path d="M4 5a3 3 0 0 1 3-3h6v5.1a2.3 2.3 0 0 0 2.3 2.3H20V19a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3ZM8.3 12a1.1 1.1 0 1 0 0 2.2h7.4a1.1 1.1 0 1 0 0-2.2ZM8.3 16.2a1.1 1.1 0 1 0 0 2.2h4.7a1.1 1.1 0 1 0 0-2.2ZM15 2.3l5 5h-5Z"/>',
  shield: '<path d="m11 1.5-7.5 3a1.6 1.6 0 0 0-1 1.5v4.7c0 5.4 3.3 9.6 8.8 12 .5.2.9.2 1.4 0 5.5-2.4 8.8-6.6 8.8-12V6a1.6 1.6 0 0 0-1-1.5l-7.5-3a2.6 2.6 0 0 0-2 0ZM6.7 12.5l3.1 3.1c.5.5 1.3.5 1.8 0l6-6a1.3 1.3 0 0 0-1.9-1.9l-5 5-2.1-2.1a1.3 1.3 0 0 0-1.9 1.9Z"/>',
  creative: '<path d="m4.7 2 11.6 2.9 2.1 6.6-6.9 6.9-6.6-2.1L2 4.7l5.9 5.9a2.8 2.8 0 1 0 2.7-2.7ZM13 20l7-7 2 2a1.3 1.3 0 0 1 0 1.9L16.9 22a1.3 1.3 0 0 1-1.9 0Z"/>',
  settings: '<path d="M9.6 1.2h4.8l.9 3 1.9.9 3-.7 2.4 4.1-2.1 2.3v2.4l2.1 2.3-2.4 4.1-3-.7-1.9.9-.9 3H9.6l-.9-3-1.9-.9-3 .7-2.4-4.1 2.1-2.3v-2.4L1.4 8.5l2.4-4.1 3 .7 1.9-.9ZM16 12a4 4 0 1 0-8 0 4 4 0 1 0 8 0Z"/>',
  default: '<path d="M5 3h14a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H5a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4ZM4 9v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V9Z"/>',
};

export function renderAppIconSvg(appSpec, size = 13) {
  const key = appSpec.iconType;
  if (appSpec.iconKind === 'vector' && Object.hasOwn(APP_ICON_BODIES, key)) {
    return svg(APP_ICON_BODIES[key], size);
  }
  const glyph = String(appSpec.monogram ?? '?');
  const fontSize = glyph.charCodeAt(0) > 127 ? 16 : 17;
  return svg(
    `<rect x="1" y="1" width="22" height="22" rx="6" fill-opacity=".16"/><text x="12" y="18.5" text-anchor="middle" font-size="${fontSize}" font-weight="700" font-family="Segoe UI Variable Text, Microsoft YaHei UI, sans-serif">${escapeHtml(glyph)}</text>`,
    size,
    'monogram-icon',
  );
}

export const BRAND_ICONS = {
  windows: svg(
    '<rect x="1.5" y="1.5" width="9.3" height="9.3" rx="2"/><rect x="13.2" y="1.5" width="9.3" height="9.3" rx="2"/><rect x="1.5" y="13.2" width="9.3" height="9.3" rx="2"/><rect x="13.2" y="13.2" width="9.3" height="9.3" rx="2"/>',
    13,
  ),
  sparkle: svg(APP_ICON_BODIES.ai, 13),
  cat: svg(
    '<path d="M2 4.3c0-1.3 1-1.8 2.1-1.1l4.3 3a13 13 0 0 1 7.2 0l4.3-3C21 2.5 22 3 22 4.3V13c0 5.1-4.2 8.5-10 8.5S2 18.1 2 13ZM6.4 12.3v1.6a1.3 1.3 0 1 0 2.6 0v-1.6a1.3 1.3 0 1 0-2.6 0Zm8.6 0v1.6a1.3 1.3 0 1 0 2.6 0v-1.6a1.3 1.3 0 1 0-2.6 0ZM10 15.2l2 2.2 2-2.2Z"/>',
    14,
  ),
  cherry: svg(
    '<path d="M12 1c3 0 4.2 3 3.7 6.1 2.7-1.5 6-1.2 7 1.8.9 2.9-1.7 5-4.5 5.5 2.3 2.3 2.4 5.5-.1 7.1-2.5 1.7-5.1-.2-6.1-2.6-1 2.4-3.6 4.3-6.1 2.6-2.5-1.6-2.4-4.8-.1-7.1C3 13.9.4 11.8 1.3 8.9c1-3 4.3-3.3 7-1.8C7.8 4 9 1 12 1Zm3 11a3 3 0 1 0-6 0 3 3 0 1 0 6 0Z"/>',
    14,
  ),
  terminal: svg(APP_ICON_BODIES.terminal, 13),
  prism: svg(
    '<path d="M10.5 1.9a2 2 0 0 1 3 0l9 9a1.7 1.7 0 0 1 0 2.2l-9 9a2 2 0 0 1-3 0l-9-9a1.7 1.7 0 0 1 0-2.2ZM12 5.5 6 12h6v6.5l6-6.5h-6Z"/>',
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
  if (Object.hasOwn(BRAND_ICONS, key)) return BRAND_ICONS[key];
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

const SPEAKER = '<path d="M1.4 9.8c0-1 .8-1.8 1.8-1.8H6l5.1-4.2c1-.8 2.2-.3 2.2 1v14.4c0 1.3-1.2 1.8-2.2 1L6 16H3.2c-1 0-1.8-.8-1.8-1.8Z"/>';
const CLOUD = '<path d="M6 15a5 5 0 0 1-.6-10 6.4 6.4 0 0 1 12.2.9A4.6 4.6 0 1 1 18.4 15Z"/>';

export const ICONS = {
  windows: BRAND_ICONS.windows,
  chevronDown: svg(line('M5 8.5 12 15.5 19 8.5', 3), 12, 'tray-chevron'),
  chevronLeft: svg(line('M15.5 5 8.5 12l7 7', 3), 12, 'tray-chevron'),
  chevronRight: svg(line('M8.5 5 15.5 12l-7 7', 3), 12),
  reset: svg(line('M4 10a8.2 8.2 0 1 1 .5 6M4 4v6h6', 2.8), 13),
  splitH: svg('<path d="M5 3h14a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H5a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4Zm8.4 2.8v12.4H19a1.2 1.2 0 0 0 1.2-1.2V7A1.2 1.2 0 0 0 19 5.8Z"/>', 13),
  splitV: svg('<path d="M5 3h14a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H5a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4ZM3.8 13.4V17A1.2 1.2 0 0 0 5 18.2h14a1.2 1.2 0 0 0 1.2-1.2v-3.6Z"/>', 13),
  prev: svg('<rect x="2" y="3" width="4" height="18" rx="1.6"/><path d="M21 5v14c0 1.6-1.5 2.1-2.6 1.3l-10-7a1.6 1.6 0 0 1 0-2.6l10-7C19.5 2.9 21 3.4 21 5Z"/>', 10),
  next: svg('<rect x="18" y="3" width="4" height="18" rx="1.6"/><path d="M3 5v14c0 1.6 1.5 2.1 2.6 1.3l10-7a1.6 1.6 0 0 0 0-2.6l-10-7C4.5 2.9 3 3.4 3 5Z"/>', 10),
  play: svg('<path d="M5 4.7c0-1.6 1.7-2.4 3.1-1.6l12 7.3a1.9 1.9 0 0 1 0 3.2l-12 7.3C6.7 21.7 5 20.9 5 19.3Z"/>', 10),
  pause: svg('<rect x="4" y="3" width="6" height="18" rx="2"/><rect x="14" y="3" width="6" height="18" rx="2"/>', 10),
  volZero: svg(`<g transform="translate(4.5)">${SPEAKER}</g>`, 13),
  volLow: svg(`<g transform="translate(1)">${SPEAKER}</g>` + line('M18.4 7.6a6.55 6.55 0 0 1 0 8.8', 2.7), 13),
  volHigh: svg(`<g transform="translate(-1)">${SPEAKER}</g>` + line('M15.5 8.4a5.4 5.4 0 0 1 0 7.2m3.5-11a10.7 10.7 0 0 1 0 14.8', 2.35), 13),
  volMute: svg(`<g transform="translate(-1)">${SPEAKER}</g>` + line('M16 9.1l5.8 5.8m0-5.8L16 14.9'), 13),
  mic: svg(
    '<rect x="8.2" y="1" width="7.6" height="13" rx="3.8"/>' + line('M4.8 10.5a7.2 7.2 0 0 0 14.4 0M12 17.7v4M9 21.7h6', 2.4),
    13,
  ),
  micOff: svg(
    '<path d="M8.5 3.4a3.8 3.8 0 0 1 7.3 1.4v5.9ZM8.2 8v2.2a3.8 3.8 0 0 0 5.1 3.6Z"/>' +
      line('M4.8 10.5a7.2 7.2 0 0 0 11.8 5.6M12 17.7v4M9 21.7h6M2.8 2.8l18.4 18.4', 2.4),
    13,
    'mic-off',
  ),
  ethernet: svg(
    '<path d="M5 3h14a4 4 0 0 1 4 4v8a3 3 0 0 1-3 3h-6.5v1.5H18a1.3 1.3 0 0 1 0 2.6H6a1.3 1.3 0 0 1 0-2.6h4.5V18H4a3 3 0 0 1-3-3V7a4 4 0 0 1 4-4Zm-.8 3v8.8h15.6V6ZM7 6h2v4H7Zm4 0h2v4h-2Zm4 0h2v4h-2Z"/>',
    13,
  ),
  vpn: svg(APP_ICON_BODIES.shield, 13),
  wifiOff: svg(
    line('M2.5 8.7a15 15 0 0 1 3.3-2.1M10 5.3a15 15 0 0 1 11.5 3.4M5.6 12.6a10 10 0 0 1 4.6-2.2M8.7 16.3a5.6 5.6 0 0 1 5.7-.5M3 2l18 19') +
      '<circle cx="12" cy="20" r="1.9"/>',
    13,
  ),
  sun: svg(
    '<circle cx="12" cy="12" r="5.3"/>' + line('M12 1.8v2M12 20.2v2M1.8 12h2M20.2 12h2M4.7 4.7l1.5 1.5M17.8 17.8l1.5 1.5M4.7 19.3l1.5-1.5M17.8 6.2l1.5-1.5', 2.4),
    13,
  ),
  moon: svg('<path d="M10.7 2c1-.1 1.5.7 1 1.6a7.9 7.9 0 0 0 8.8 11.7c.9-.3 1.6.6 1.1 1.4A10.4 10.4 0 1 1 10.7 2Z"/>', 13),
  cloud: svg(`<g transform="translate(0 4)">${CLOUD}</g>`, 13),
  rain: svg(CLOUD + line('M7.3 18.3 6 21.5m7-3.2-1.3 3.2m7-3.2-1.3 3.2'), 13),
  snow: svg(
    line('M12 1.8v20.4M3.2 6.9l17.6 10.2M3.2 17.1 20.8 6.9M9 3.4l3 2.4 3-2.4M9 20.6l3-2.4 3 2.4M3 10l3.6-1.1L7 5M17 19l.4-3.9L21 14M3 14l3.6 1.1L7 19M17 5l.4 3.9L21 10', 2.2),
    13,
  ),
  thunder: svg('<path d="M13.4 1.4C14.2.4 16 1 15.7 2.5l-1.5 6.7h5.3c1.3 0 1.8 1.2 1 2.2l-10 11.2c-.9 1-2.6.4-2.3-1.1L9.8 15H4.5c-1.3 0-1.8-1.3-1-2.2Z"/>', 13),
};

export function volumeIcon(volume, isMuted) {
  if (isMuted) return ICONS.volMute;
  if (volume <= 0) return ICONS.volZero;
  return volume < 35 ? ICONS.volLow : ICONS.volHigh;
}

export function wifiIcon(strength) {
  const s = Number.isFinite(strength) ? strength : 0;
  const arc = (min, d) => `<path d="${d}" stroke-opacity="${s >= min ? 1 : 0.26}"/>`;
  return svg(
    '<g fill="none" stroke="currentColor" stroke-width="2.7">' +
      arc(78, 'M2.2 8.2a15 15 0 0 1 19.6 0') +
      arc(50, 'M5.3 12.1a10.4 10.4 0 0 1 13.4 0') +
      arc(25, 'M8.6 16a5.4 5.4 0 0 1 6.8 0') +
      '</g><circle cx="12" cy="20" r="2"/>',
    13,
  );
}

export function batteryIcon(percent, isCharging) {
  const pct = Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0));
  const shell = 'M4 4.5h13a3.5 3.5 0 0 1 3.5 3.5v8a3.5 3.5 0 0 1-3.5 3.5H4A3.5 3.5 0 0 1 .5 16V8A3.5 3.5 0 0 1 4 4.5Z';
  const cap = '<rect x="21.6" y="9" width="2.4" height="6" rx="1.2"/>';
  if (isCharging) {
    const charging = `<path d="${shell}M12.6 5.5 5.9 13h4.2l-1.6 5.5 6.7-7.6h-4.1Z"/>`;
    return svg(`<g opacity=".5">${charging}</g><g clip-path="inset(0 ${100 - pct}% 0 0) fill-box">${charging}</g>${cap}`, 15);
  }
  const fillWidth = ((pct / 100) * 13).toFixed(1);
  return svg(
    `<path d="${shell}M4 6.7a1.3 1.3 0 0 0-1.3 1.3v8A1.3 1.3 0 0 0 4 17.3h13a1.3 1.3 0 0 0 1.3-1.3V8A1.3 1.3 0 0 0 17 6.7Z"/>${cap}` +
      `<rect x="4" y="8" width="${fillWidth}" height="8" rx="1"/>`,
    15,
  );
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
