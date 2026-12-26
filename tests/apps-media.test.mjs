import test from 'node:test';
import assert from 'node:assert/strict';
import { extractSessionProcHints, findMediaSourceWindow, getValidMediaSessions } from '../bar/media-utils.js';
import { resolveApp, resolveKnownAppName, setAppLocale, formatWindowLabel } from '../shared/app-registry.js';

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

test('titles alone and partial process names never authorize a media focus command', () => {
  const track = { sessionId: 'Spotify.exe', title: 'Night Drive', artist: 'Nobody' };
  const editor = { processName: 'Code', title: 'Night Drive.txt - Visual Studio Code' };
  const spotify = { processName: 'Spotify', title: 'Other' };
  assert.equal(findMediaSourceWindow(track, [editor]), null);
  assert.equal(findMediaSourceWindow({ title: track.title }, [editor]), null);
  assert.equal(findMediaSourceWindow({ ...track, sessionId: 'com.example.notspotifyplayer!App' }, [spotify]), null);
  assert.equal(findMediaSourceWindow(track, [{ processName: 'spotify-helper', title: track.title }]), null);
});

test('media navigation requires a unique window within the source app', () => {
  const track = { sessionId: 'chrome.ABC', title: 'Night Drive', artist: 'Artist A' };
  const doc = { processName: 'Chrome.exe', title: 'Night Drive - Docs' };
  const video = { processName: 'chrome', title: 'Night Drive - Video' };
  assert.equal(findMediaSourceWindow(track, [doc, video]), null);
  video.title += ' - Artist A';
  assert.equal(findMediaSourceWindow(track, [doc, video]), video);
  const players = [{ processName: 'potplayermini', title: 'One' }, { processName: 'PotPlayerMini64', title: 'Two' }];
  assert.equal(findMediaSourceWindow({ ...track, sessionId: 'PotPlayerMini.exe' }, players), null);
  assert.equal(findMediaSourceWindow({ ...track, sessionId: 'PotPlayerMini.exe' }, players.slice(1)), players[1]);
  assert.equal(findMediaSourceWindow({ ...track, sessionId: 'MSEdge.UserData.Profile1' },
    [{ processName: 'msedge', title: 'Other' }])?.processName, 'msedge');
});
