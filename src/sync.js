// Optional client for the combining server (src/server.js). Without a configured
// server nothing here touches the network.
const crypto = require('crypto');
const os = require('os');
const config = require('./config');

const TIMEOUT_MS = 4000;

function getServer() {
  const file = config.getPresenceConfig().server || {};
  const url = process.env.CLAUDE_PRESENCE_SERVER || file.url;
  const token = process.env.CLAUDE_PRESENCE_TOKEN || file.token;
  if (!url || !token) return null;
  // Hashed so the hostname itself is not sent
  const name = file.machine || os.hostname();
  const machine = crypto.createHash('sha256').update(name).digest('hex').slice(0, 16);
  // The same on every machine sharing the token, without revealing it
  const partyId = crypto.createHmac('sha256', token).update('lobby').digest('hex').slice(0, 32);
  return { url: url.replace(/\/+$/, ''), token, machine, partyId };
}

// Publish this machine's sessions and get the other machines'. Returns an array of
// session arrays, or [] when the server is unconfigured or unreachable.
async function exchange(sessions, server = getServer(), fetchImpl = fetch) {
  if (!server) return [];
  try {
    const res = await fetchImpl(`${server.url}/v1/sync`, {
      method: 'POST',
      headers: { authorization: `Bearer ${server.token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ machine: server.machine, sessions }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) return [];
    const body = await res.json();
    return body.others.filter(Array.isArray);
  } catch {
    return [];
  }
}

module.exports = { getServer, exchange };
