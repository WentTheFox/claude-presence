const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { detectWorkspace } = require('../src/workspace');

test('falls back to the folder name outside git', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'code-presence-ws-'));
  try {
    const ws = detectWorkspace(dir);
    assert.strictEqual(ws.project, path.basename(dir));
    assert.strictEqual(ws.dir, dir);
    assert.strictEqual(ws.branch, null);
    assert.strictEqual(ws.root, null);
    assert.strictEqual(ws.remote, null);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('uses the git root folder name and branch', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'code-presence-git-'));
  try {
    try {
      execFileSync('git', ['init', '-q'], { cwd: dir, stdio: 'ignore', windowsHide: true });
    } catch {
      t.skip('git is not available');
      return;
    }
    const ws = detectWorkspace(dir);
    assert.strictEqual(ws.project, path.basename(dir));
    assert.strictEqual(path.basename(ws.root), path.basename(dir));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('never exposes the user home directory name', () => {
  const ws = detectWorkspace(os.homedir());
  assert.strictEqual(ws.project, 'Home');
});
