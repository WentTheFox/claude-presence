// Optional client for the combining server (src/server.js). Without a configured
// server nothing here touches the network.
const crypto = require('crypto');
const os = require('os');
const tls = require('tls');
const config = require('./config');

const TIMEOUT_MS = 4000;

// Also trust the operating system's certificates, so a server behind a private CA
// works. Needs Node 22.19+ or 24.5+; older versions need NODE_EXTRA_CA_CERTS.
function trustSystemCertificates() {
  try {
    tls.setDefaultCACertificates([
      ...tls.getCACertificates('default'),
      ...tls.getCACertificates('system'),
    ]);
  } catch {}
}

function getServer() {
  const file = config.getPresenceConfig().server || {};
  const url = process.env.CODE_PRESENCE_SERVER || process.env.CLAUDE_PRESENCE_SERVER || file.url;
  const token = process.env.CODE_PRESENCE_TOKEN || process.env.CLAUDE_PRESENCE_TOKEN || file.token;
  if (!url || !token) return null;
  if (url.startsWith('https:')) trustSystemCertificates();
  // Hashed so the hostname itself is not sent. Systems sharing a hostname (dual boot,
  // WSL, a VM) count as one machine, while `instance` keeps their sessions apart.
  const hash = (v) => crypto.createHash('sha256').update(v).digest('hex').slice(0, 16);
  const name = (file.machine || os.hostname()).toLowerCase();
  const machine = hash(name);
  const instance = hash(`${name} ${os.platform()} ${os.release()}`);
  // The same on every machine sharing the token, without revealing it
  const partyId = crypto.createHmac('sha256', token).update('lobby').digest('hex').slice(0, 32);
  return { url: url.replace(/\/+$/, ''), token, machine, instance, partyId };
}

const NOTHING = { same: [], others: [] };

// Publish this system's sessions and get the rest: `same` is the sessions of other
// systems on this machine, `others` one session array per other machine. Both are
// empty when the server is unconfigured or unreachable.
async function exchange(sessions, server = getServer(), fetchImpl = fetch) {
  if (!server) return NOTHING;
  try {
    const res = await fetchImpl(`${server.url}/v1/sync`, {
      method: 'POST',
      headers: { authorization: `Bearer ${server.token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ machine: server.machine, instance: server.instance, sessions }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) return NOTHING;
    const body = await res.json();
    return { same: body.same || [], others: body.others.filter(Array.isArray) };
  } catch {
    return NOTHING;
  }
}

module.exports = { getServer, exchange };
