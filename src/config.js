const path = require('path');
const os = require('os');
const fs = require('fs');

const DISCORD_CLIENT_ID = process.env.CLAUDE_PRESENCE_CLIENT_ID || '1484378196735426561';

const BRIDGE_DIR = path.join(os.tmpdir(), 'claude-presence');

const CLAUDE_CONFIG_DIR = process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
const SETTINGS_PATH = path.join(CLAUDE_CONFIG_DIR, 'settings.json');
const PRESENCE_CONFIG_PATH = path.join(CLAUDE_CONFIG_DIR, 'claude-presence.json');

const BLOCKLIST_PATH = path.join(CLAUDE_CONFIG_DIR, 'claude-presence-blocklist');

const IMAGE_KEYS = {
  large: 'claude-logo',
  coding: 'status-coding',
  thinking: 'status-thinking',
  idle: 'status-idle',
};

const PACKAGE_ROOT = path.resolve(__dirname, '..');

// Scripts this package installs into settings.json.
const OWNED_SCRIPTS = [
  'session-start.js',
  'post-tool-use.js',
  'stop.js',
  'session-end.js',
  'statusline.js',
];

function toPosixLower(value) {
  return String(value).replace(/\\/g, '/').toLowerCase();
}

// True for a hook or statusline command this package installed - either this install or
// an earlier one at a different path. Deliberately narrow: a user hook that merely
// mentions claude-presence (their own claude-presence-extras/mylog.js) is not ours to
// rewrite or remove.
function isOwnedCommand(command) {
  if (typeof command !== 'string') return false;
  const normalized = toPosixLower(command);
  if (normalized.includes(toPosixLower(PACKAGE_ROOT))) return true;
  if (!normalized.includes('claude-presence')) return false;
  return OWNED_SCRIPTS.some((script) => normalized.includes('/' + script));
}

const IDLE_TIMEOUT_MS = 120_000;
const RECONNECT_INTERVAL_MS = 15_000;
const ORPHAN_TIMEOUT_MS = 600_000;
const WATCH_INTERVAL_MS = 1500;
const STDIN_TIMEOUT_MS = 3000;
const SYNC_INTERVAL_MS = 15_000;
const LOBBY_SIZE = 4;

function bridgePath(sessionId) {
  return path.join(BRIDGE_DIR, `session-${sessionId}.json`);
}

function pidPath(sessionId) {
  return path.join(BRIDGE_DIR, `daemon-${sessionId}.pid`);
}

function getPresenceConfig() {
  try {
    return JSON.parse(fs.readFileSync(PRESENCE_CONFIG_PATH, 'utf8'));
  } catch {
    return {};
  }
}

// User-owned list of path globs (one per line, '#' comments) whose project name is never
// shown. Lives in the Claude config dir, outside any repo, and is never written or deleted
// by setup/uninstall.
function getBlocklist() {
  try {
    return fs.readFileSync(BLOCKLIST_PATH, 'utf8')
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith('#'));
  } catch {
    return [];
  }
}

function savePresenceConfig(config) {
  fs.writeFileSync(PRESENCE_CONFIG_PATH, JSON.stringify(config, null, 2));
}

function getOriginalStatusline() {
  const config = getPresenceConfig();
  return config.originalStatusline || null;
}

module.exports = {
  DISCORD_CLIENT_ID,
  BRIDGE_DIR,
  CLAUDE_CONFIG_DIR,
  SETTINGS_PATH,
  PRESENCE_CONFIG_PATH,
  BLOCKLIST_PATH,
  IMAGE_KEYS,
  PACKAGE_ROOT,
  isOwnedCommand,
  IDLE_TIMEOUT_MS,
  RECONNECT_INTERVAL_MS,
  ORPHAN_TIMEOUT_MS,
  WATCH_INTERVAL_MS,
  STDIN_TIMEOUT_MS,
  SYNC_INTERVAL_MS,
  LOBBY_SIZE,
  bridgePath,
  pidPath,
  getPresenceConfig,
  getBlocklist,
  savePresenceConfig,
  getOriginalStatusline,
};
