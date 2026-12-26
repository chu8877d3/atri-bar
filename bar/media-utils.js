import { getBuiltinAppId } from '../shared/app-registry.js';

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
  const leaf = String(sessionId ?? '').trim().replace(/^.*[\\/]/, '').toLowerCase();
  const hints = new Set();
  for (const part of leaf.split('!')) {
    const key = part.replace(/\.exe$/, '').replace(/_[a-z0-9]{13}$/, '').trim();
    if (!key || GENERIC_AUMID_TOKENS.has(key)) continue;
    hints.add(key);
    // Match complete components of packaged IDs and browser profiles, never substrings.
    if (key.includes('.')) {
      const tokens = key.split('.');
      for (const token of [tokens[0], tokens.at(-1)]) {
        if (getBuiltinAppId(token)) hints.add(token);
      }
    }
  }
  return [...hints];
}

export function findMediaSourceWindow(session, windows) {
  if (!session || !windows?.length) return null;
  const hints = extractSessionProcHints(session.sessionId);
  if (!hints.length) return null;
  const ids = new Set(hints.map(hint => getBuiltinAppId(hint) ?? hint));
  let matches = windows.filter(w => {
    const key = String(w.processName ?? '').trim().replace(/\.exe$/i, '').toLowerCase();
    return ids.has(getBuiltinAppId(key) ?? key);
  });
  if (matches.length < 2) return matches[0] ?? null;

  // Titles may narrow a set of verified windows, never identify an unrelated app.
  for (const [value, minLength] of [[session.title, 2], [session.artist, 3]]) {
    const needle = String(value ?? '').trim().toLowerCase();
    if (needle.length < minLength) continue;
    const subset = matches.filter(w => String(w.title ?? '').toLowerCase().includes(needle));
    if (subset.length === 1) return subset[0];
    if (subset.length) matches = subset;
  }
  return null;
}
