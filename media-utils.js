const GENERIC_AUMID_TOKENS = new Set([
  'app',
  'application',
  'exe',
  'main',
  'client',
  'desktop',
  'player',
  'music',
  'media',
  'audio',
  'video',
  'browser',
  'window',
  'microsoft',
  'windows',
]);

const MULTI_WINDOW_BROWSERS = new Set([
  'chrome',
  'msedge',
  'firefox',
  'brave',
  'arc',
  'vivaldi',
  'opera',
  'zen',
]);

export function getMediaSessionKey(session) {
  if (!session) return '';
  if (typeof session.sessionId === 'string' && session.sessionId) return session.sessionId;
  return `${session.title ?? ''}|${session.artist ?? ''}`;
}

export function getValidMediaSessions(media) {
  if (!media) return [];
  const rawList = [];
  if (Array.isArray(media.allSessions)) rawList.push(...media.allSessions);
  if (media.currentSession) rawList.push(media.currentSession);

  const seen = new Set();
  const result = [];
  for (const s of rawList) {
    if (!s || (!s.title && !s.artist)) continue;
    const key = getMediaSessionKey(s);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push(s);
  }
  return result;
}

export function extractSessionProcHints(sessionId) {
  const raw = String(sessionId ?? '').trim();
  if (!raw) return [];
  const leaf = raw.replace(/^.*[\\/]/, '');
  const hints = new Set();

  const pushClean = val => {
    const clean = String(val ?? '')
      .replace(/\.exe$/i, '')
      .replace(/_[a-z0-9]{10,}$/i, '')
      .trim()
      .toLowerCase();
    if (!clean) return;
    if (!GENERIC_AUMID_TOKENS.has(clean)) {
      hints.add(clean);
    }
    const dotLast = clean.split('.').pop();
    if (dotLast && dotLast.length >= 2 && !GENERIC_AUMID_TOKENS.has(dotLast)) {
      hints.add(dotLast);
    }
    if (clean.includes('msedge')) hints.add('msedge');
    if (clean.includes('chrome')) hints.add('chrome');
    if (clean.includes('firefox')) hints.add('firefox');
    if (clean.includes('brave')) hints.add('brave');
    if (clean.includes('spotify')) hints.add('spotify');
    if (clean.includes('cloudmusic')) hints.add('cloudmusic');
    if (clean.includes('qqmusic')) hints.add('qqmusic');
    if (clean.includes('bilibili')) hints.add('bilibili');
  };

  for (const part of leaf.split('!')) {
    pushClean(part);
  }
  return Array.from(hints);
}

function isSafeTokenMatch(procName, hint) {
  if (!procName || !hint || hint.length < 4 || GENERIC_AUMID_TOKENS.has(hint)) return false;
  if (procName === hint) return true;
  // Require token boundary or clear prefix/suffix match rather than arbitrary inner substring.
  const procTokens = procName.split(/[.\-_ ]+/).filter(Boolean);
  if (procTokens.includes(hint)) return true;
  const hintTokens = hint.split(/[.\-_ ]+/).filter(Boolean);
  if (procName.length >= 4 && !GENERIC_AUMID_TOKENS.has(procName) && hintTokens.includes(procName)) {
    return true;
  }
  return false;
}

export function findMediaSourceWindow(session, windows) {
  const list = Array.isArray(windows) ? windows : [];
  if (!session || list.length === 0) return null;

  const titleNeedle = String(session.title ?? '').trim().toLowerCase();
  const artistNeedle = String(session.artist ?? '').trim().toLowerCase();
  const hints = extractSessionProcHints(session.sessionId);

  if (hints.length > 0) {
    const exact = list.filter(w => {
      const p = String(w.processName ?? '').replace(/\.exe$/i, '').toLowerCase();
      return p && hints.includes(p);
    });
    const candidates =
      exact.length > 0
        ? exact
        : list.filter(w => {
            const p = String(w.processName ?? '').replace(/\.exe$/i, '').toLowerCase();
            return p && hints.some(h => isSafeTokenMatch(p, h));
          });

    if (candidates.length === 1) return candidates[0];
    if (candidates.length > 1) {
      if (titleNeedle.length >= 2) {
        const byTitle = candidates.find(w => String(w.title ?? '').toLowerCase().includes(titleNeedle));
        if (byTitle) return byTitle;
      }
      if (artistNeedle.length >= 3) {
        const byArtist = candidates.find(w => String(w.title ?? '').toLowerCase().includes(artistNeedle));
        if (byArtist) return byArtist;
      }
      // Avoid blindly focusing an unrelated browser window when multiple windows exist and none match.
      const allBrowser = candidates.every(w => {
        const p = String(w.processName ?? '').replace(/\.exe$/i, '').toLowerCase();
        return MULTI_WINDOW_BROWSERS.has(p);
      });
      if (allBrowser) return null;
      return candidates.find(w => w.state?.type !== 'minimized') ?? candidates[0];
    }
  }

  if (titleNeedle.length >= 3) {
    return list.find(w => String(w.title ?? '').toLowerCase().includes(titleNeedle)) ?? null;
  }

  return null;
}
