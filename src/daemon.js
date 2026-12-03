#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const config = require('./config');
const bridge = require('./bridge');
const DiscordPresence = require('./discord');
const { isBlocked } = require('./blocklist');
const repo = require('./repo');
const { summarize, buildPresence } = require('./presence');
const { getServer, exchange } = require('./sync');

const sessionId = process.argv[2];
if (!sessionId) {
  process.exit(1);
}

// [patch] Exit if another live daemon already owns this session
{
  const other = bridge.readPid(sessionId);
  if (other && other !== process.pid && bridge.isAlive(other)) process.exit(0);
}
// Write PID so session-end can kill us
bridge.writePid(sessionId, process.pid);

// [patch] Never die on a Discord IPC error; log it and let the reconnect loop recover
function logError(err) {
  try {
    fs.appendFileSync(path.join(config.BRIDGE_DIR, 'daemon.log'),
      `${new Date().toISOString()} [${sessionId}] ${err && err.stack || err}\n`);
  } catch {}
}
process.on('uncaughtException', (err) => { logError(err); discord.connected = false; discord._scheduleReconnect(); });
process.on('unhandledRejection', (err) => { logError(err); });

const discord = new DiscordPresence();
// [patch] Re-send presence after every (re)connect, e.g. when Discord restarts
discord.onReady = () => { lastSent = null; onBridgeChange().catch(() => {}); };
let idleTimer = null;
let orphanTimer = null;

// A session is stale when it has had no activity for longer than the orphan timeout
// and its daemon is gone (e.g. Claude Code crashed before SessionEnd ran).
function isStale(session) {
  const last = session.activity?.updated_at || session.timestamp || 0;
  if (Date.now() - last * 1000 < config.ORPHAN_TIMEOUT_MS) return false;
  return !bridge.isAlive(bridge.readPid(session.session_id));
}

// Local sessions, with stale ones removed from disk.
function liveSessions() {
  return bridge.readAllSessions().filter((s) => {
    if (s.session_id !== sessionId && isStale(s)) {
      bridge.remove(s.session_id);
      return false;
    }
    return true;
  });
}

// Whether the project may be shown: false when absent or hidden by the user's blocklist file.
// Read per render so edits to the config apply without restarting sessions.
function isVisible(session) {
  const ws = session.workspace;
  if (!ws || !ws.project) return false;
  return !isBlocked([ws.dir, ws.root], config.getBlocklist());
}

// What may be shown (and sent to the server) about a session. The GitHub URL is only
// included if the project is visible and the repo is public.
async function summary(session) {
  const visible = isVisible(session);
  const url = visible && session.workspace.remote;
  const repoUrl = url && (await repo.isPublic(url)) ? url : null;
  return summarize(session, { visible, repoUrl });
}

function resetIdleTimer() {
  if (idleTimer) clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    const data = bridge.read(sessionId);
    if (data) {
      bridge.write(sessionId, {
        activity: { status: 'idle', detail: 'Waiting for input', tool: null, updated_at: Math.floor(Date.now() / 1000) },
      });
    }
  }, config.IDLE_TIMEOUT_MS);
}

function resetOrphanTimer() {
  if (orphanTimer) clearTimeout(orphanTimer);
  orphanTimer = setTimeout(() => {
    cleanup();
    process.exit(0);
  }, config.ORPHAN_TIMEOUT_MS);
}

// Other machines' sessions from the last exchange with the optional server
let remote = { same: [], others: [] };
let localSessions = [];
let lastSent = null;
let syncTimer = null;

async function render() {
  const presence = buildPresence([[...localSessions, ...remote.same], ...remote.others], { partyId: getServer()?.partyId });
  if (!presence || !discord.connected) return;
  const key = JSON.stringify(presence);
  if (key === lastSent) return;
  lastSent = key;
  await discord.setActivity(presence);
}

async function syncRemote() {
  localSessions = await Promise.all(liveSessions().map(summary));
  remote = await exchange(localSessions);
  await render();
}

async function onBridgeChange() {
  const myData = bridge.read(sessionId);
  if (!myData) return;

  resetIdleTimer();
  resetOrphanTimer();

  localSessions = await Promise.all(liveSessions().map(summary));
  await render();
}

async function cleanup() {
  if (idleTimer) clearTimeout(idleTimer);
  if (orphanTimer) clearTimeout(orphanTimer);
  if (syncTimer) clearInterval(syncTimer);

  try { fs.unwatchFile(config.bridgePath(sessionId)); } catch {}

  // Tell the server what is left on this machine; other local daemons carry on
  const remaining = bridge.readAllSessions().filter((s) => s.session_id !== sessionId);
  await exchange(await Promise.all(remaining.map(summary)));
  await discord.destroy();

  // Remove PID file
  try { fs.unlinkSync(config.pidPath(sessionId)); } catch {}
}

async function main() {
  // Connect to Discord
  await discord.connect();

  // Watch our own bridge file for changes
  const bridgeFile = config.bridgePath(sessionId);
  fs.watchFile(bridgeFile, { interval: config.WATCH_INTERVAL_MS }, () => {
    onBridgeChange().catch(() => {});
  });

  // Also watch the bridge directory for new/removed sessions
  try {
    fs.watch(config.BRIDGE_DIR, (eventType, filename) => {
      if (filename && filename.startsWith('session-') && filename.endsWith('.json')) {
        onBridgeChange().catch(() => {});
      }
    });
  } catch {
    // fs.watch not supported - fall back to own file only
  }

  // Initial read
  await onBridgeChange();

  // Heartbeat with the combining server, if one is configured
  if (getServer()) {
    const tick = () => syncRemote().catch(logError);
    tick();
    syncTimer = setInterval(tick, config.SYNC_INTERVAL_MS);
  }

  // Start orphan protection
  resetOrphanTimer();

  // Graceful shutdown
  const shutdown = async () => {
    await cleanup();
    process.exit(0);
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
  process.on('exit', () => {
    try { fs.unlinkSync(config.pidPath(sessionId)); } catch {}
  });
}

main().catch(() => process.exit(1));
