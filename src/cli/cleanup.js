const fs = require('fs');
const path = require('path');
const config = require('../config');

function stopDaemons(dir) {
  let killed = 0;
  try {
    for (const file of fs.readdirSync(dir)) {
      if (!file.startsWith('daemon-') || !file.endsWith('.pid')) continue;
      try {
        const pid = parseInt(fs.readFileSync(path.join(dir, file), 'utf8').trim(), 10);
        process.kill(pid, 'SIGTERM');
        killed++;
      } catch {}
    }
  } catch {}
  return killed;
}

function removeBridgeDir(dir) {
  try {
    if (!fs.existsSync(dir)) return false;
    fs.rmSync(dir, { recursive: true, force: true });
    return true;
  } catch {
    return false;
  }
}

// The bridge directory moved from `claude-presence` to `code-presence`. Stop daemons
// started by the old build so they cannot keep writing the old presence, then remove
// their files. Running sessions respawn a daemon on their next hook/event.
function cleanupLegacyBridge() {
  if (config.LEGACY_BRIDGE_DIR === config.BRIDGE_DIR) return 0;
  const killed = stopDaemons(config.LEGACY_BRIDGE_DIR);
  removeBridgeDir(config.LEGACY_BRIDGE_DIR);
  return killed;
}

module.exports = { stopDaemons, removeBridgeDir, cleanupLegacyBridge };
