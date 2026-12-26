import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveApp, setAppLocale } from '../shared/app-registry.js';

function probe(t, registry, shellExec) {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1_000_000 });
  registry.configureNativeMetaProbe({
    currentWidget: () => ({ htmlPath: 'C:\\Users\\test\\.glzr\\zebar\\atri-bar\\index.html' }),
    shellExec,
  });
}

test('pick useful metadata per field, preserving distinct app names', async t => {
  const r = await import('../shared/app-registry.js?metadata');
  const info = {
    ide_sample: { desc: 'Android Studio (GUI launcher)', prod: 'Android Studio' },
    tex_sample: { desc: 'LaTeX editor', prod: 'TeXstudio' },
    runner_sample: { desc: 'PowerToys.Runner', prod: 'PowerToys' },
    torrent_sample: { desc: 'qBittorrent - A Bittorrent Client', prod: 'qBittorrent' },
    system_sample: { desc: 'Microsoft® Windows® Operating System', prod: 'Useful Name' },
    suite_sample: { desc: 'Acme Writer Application (64-bit)', prod: 'Acme Office' },
    generic_sample: { desc: 'Application', prod: 'Microsoft Windows Operating System' },
  };
  const shellExec = t.mock.fn(async () => ({ stdout: JSON.stringify(info) }));
  probe(t, r, shellExec);
  const names = () => Object.keys(info).map(processName => r.resolveApp({ processName }).name);
  names();
  names();
  t.mock.timers.tick(300);
  await Promise.resolve();
  assert.equal(shellExec.mock.callCount(), 1);
  assert.deepEqual(names(), [
    'Android Studio', 'TeXstudio', 'PowerToys', 'qBittorrent', 'Useful Name', 'Acme Writer', 'Generic Sample',
  ]);
});

test('an icon override preserves probed names, legacy names and localized built-ins', async t => {
  const r = await import('../shared/app-registry.js?overrides');
  r.setAppLocale('zh');
  t.mock.method(globalThis, 'fetch', async () => ({
    ok: true, json: async () => ({ apps: { legacy: { name: 'Legacy Office' } } }),
  }));
  const args = [];
  probe(t, r, async (program, argv) => {
    args.push(argv.at(-1));
    return { stdout: JSON.stringify({ fooapp: { prod: 'Foo Suite' } }) };
  });
  await r.loadUserAppOverrides({
    'FooApp.exe': { icon: 'doc' }, legacy: { icon: 'chat' }, wechat: { icon: 'game' },
    named: { name: 'Manual' },
  });
  const app = processName => r.resolveApp({ processName });
  assert.equal(app('FooApp').iconType, 'doc');
  assert.equal(app('legacy').name, 'Legacy Office');
  assert.equal(app('wechat').name, '微信');
  assert.equal(app('named').name, 'Manual');
  t.mock.timers.tick(300);
  await Promise.resolve();
  assert.deepEqual(args, ['FooApp']);
  assert.equal(app('fooapp').name, 'Foo Suite');
  assert.equal(r.resolveKnownAppName(['fooapp']), 'Foo Suite');
});

test('a failed probe cools down and retries on demand without polling', async t => {
  const r = await import('../shared/app-registry.js?retry');
  let calls = 0;
  probe(t, r, async () => {
    if (++calls === 1) throw new Error('temporarily unavailable');
    return { stdout: '{"sampleproc":{"prod":"Recovered App"}}' };
  });
  const read = () => r.resolveApp({ processName: 'sampleproc' }).name;
  read();
  t.mock.timers.tick(300);
  await Promise.resolve();
  read();
  t.mock.timers.tick(600_000);
  assert.equal(calls, 1);
  read();
  t.mock.timers.tick(300);
  await Promise.resolve();
  assert.equal(read(), 'Recovered App');
});

test('fallback labels are readable without sending unsupported process names to the shell', async t => {
  const r = await import('../shared/app-registry.js?labels');
  const shellExec = t.mock.fn();
  probe(t, r, shellExec);
  r.setAppLocale('zh');
  assert.equal(r.resolveApp({ processName: '我的工具.exe' }).name, '我的工具');
  assert.equal(r.resolveApp({ processName: 'My Editor.exe' }).name, 'My Editor');
  const noProcess = r.resolveApp({ title: 'README - Chrome' });
  assert.equal(noProcess.name, 'README - Chrome');
  assert.equal(noProcess.iconKind, 'monogram');
  assert.equal(r.resolveApp({}).name, '窗口');
  assert.equal(r.resolveApp({ processName: '__', title: 'Notes' }).name, 'Notes');
  assert.equal(r.resolveApp({ title: 'a'.repeat(90) }).name.length <= 28, true);
  t.mock.timers.tick(500);
  assert.equal(shellExec.mock.callCount(), 0);
});

test('generic console classes indicate a terminal without implying CMD', () => {
  setAppLocale('en');
  const app = processName => resolveApp({ processName, className: 'ConsoleWindowClass' });
  assert.equal(app('cmd').name, 'CMD');
  assert.equal(app('pwsh').name, 'PowerShell');
  assert.equal(app('python').name, 'Python');
  assert.equal(app('python').iconType, 'terminal');
  assert.equal(app('python').disambiguate, 'terminal');
});

test('process aliases share one identity, while unrelated apps with the same icon do not', () => {
  const id = processName => resolveApp({ processName }).id;
  assert.equal(id('WeChat.exe'), id('Weixin'));
  assert.equal(id('Lark'), id('Feishu'));
  assert.notEqual(id('chrome'), id('msedge'));
  assert.notEqual(id('ZKit'), id('ZBuild'));
});

test('common editors, utilities and office apps use the window process, not the launcher or title', () => {
  setAppLocale('zh');
  for (const [processName, name] of Object.entries({
    'studio64.exe': 'Android Studio', texstudio: 'TeXstudio', qbittorrent: 'qBittorrent',
    'git-bash': 'Git Bash', 'git-cmd': 'Git CMD', 'git-gui': 'Git GUI',
    'PowerToys.Settings': 'PowerToys', 'ms-teams': 'Teams', olk: 'Outlook',
    'Adobe Premiere Pro': 'Premiere Pro', UnrealEditor: 'Unreal Editor',
    'Godot_v4.5.1-stable_win64.exe': 'Godot', 'Godot_v4.5-stable_mono_win64': 'Godot',
    et: 'WPS 表格', wpp: 'WPS 演示', BaiduNetdisk: '百度网盘',
  })) {
    assert.equal(resolveApp({ processName, title: 'Unrelated title' }).name, name);
  }
  assert.notEqual(resolveApp({ processName: 'godot_game', title: 'Godot' }).name, 'Godot');
  assert.equal(resolveApp({ processName: 'EpicGamesLauncher' }).name, 'Epic Games');
});
