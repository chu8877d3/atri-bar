import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_CONFIG } from '../shared/config.js';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const zpack = JSON.parse(fs.readFileSync(path.join(rootDir, 'zpack.json'), 'utf8'));

test('the example configuration matches the runtime defaults', () => {
  const example = fs.readFileSync(path.join(rootDir, 'user-config.example.json'), 'utf8');
  assert.deepEqual(JSON.parse(example), DEFAULT_CONFIG);
});

for (const widget of zpack.widgets) {
  test(`${widget.name} includes its HTML, styles and imported modules`, () => {
    const files = new Set([path.posix.normalize(widget.htmlPath)]);
    for (const file of files) {
      assert.ok(widget.includeFiles.some(glob => path.posix.matchesGlob(file, glob)), `Missing from includeFiles: ${file}`);
      const source = fs.readFileSync(path.join(rootDir, file), 'utf8');
      if (!/\.(html|js)$/.test(file)) continue;
      const references = file.endsWith('.html')
        ? /<(?:link|script)\b[^>]*\b(?:href|src)=["'](\.\.?\/[^"']+)["']/g
        : /(?:\bfrom\s+|\bimport\s*\(?\s*)["'](\.\.?\/[^"']+)["']/g;
      for (const [, ref] of source.matchAll(references)) {
        files.add(path.posix.join(path.posix.dirname(file), ref));
      }
    }
  });
}

test('zpack.json includeFiles avoids *.json wildcard and argsRegex rejects traversal', () => {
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

test('personal CSS and brand assets stay local but remain available to Zebar', () => {
  const gitignore = fs.readFileSync(path.join(rootDir, '.gitignore'), 'utf8');
  assert.match(gitignore, /^user-custom\.css$/m);
  const publishYml = fs.readFileSync(path.join(rootDir, '.github', 'workflows', 'publish.yml'), 'utf8');
  assert.match(publishYml, /user-custom\.css/);
  for (const w of zpack.widgets) {
    assert.ok((w.includeFiles || []).includes('*.css'), `widget ${w.name} must allowlist *.css for user-custom.css`);
  }
  assert.match(gitignore, /^user-\*\.svg$/m);
  assert.match(gitignore, /^user-\*\.png$/m);
  assert.match(publishYml, /user-\*\.svg/);
  assert.match(publishYml, /user-\*\.png/);
  for (const imgPath of zpack.previewImages || []) {
    assert.ok(fs.existsSync(path.join(rootDir, imgPath)), `previewImage ${imgPath} must exist`);
  }
  const mainBar = zpack.widgets.find(w => w.name === 'main-bar');
  assert.ok((mainBar.includeFiles || []).includes('user-*.svg'));
  assert.ok((mainBar.includeFiles || []).includes('user-*.png'));
});
