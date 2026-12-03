// Pure combining/rendering of session summaries, local and from other machines.
const config = require('./config');

function formatTokens(n) {
  if (n == null) return '0';
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M';
  if (n >= 1_000) return (n / 1_000).toFixed(1) + 'k';
  return String(n);
}

function activityToImageKey(status) {
  switch (status) {
    case 'coding': return config.IMAGE_KEYS.coding;
    case 'thinking': return config.IMAGE_KEYS.thinking;
    case 'idle':
    default: return config.IMAGE_KEYS.idle;
  }
}

function activityToSmallText(session) {
  if (session.detail) return session.detail;
  switch (session.status) {
    case 'coding': return 'Working...';
    case 'thinking': return 'Thinking...';
    case 'idle': return 'Waiting for input';
    default: return 'Claude Code';
  }
}

const toMs = (t) => (t < 1e12 ? t * 1000 : t);

// The only fields that are rendered, and the only ones ever sent to a server.
// A hidden project (visible = false) also drops the activity detail, which can name files.
function summarize(session, { visible, repoUrl } = {}) {
  const project = (visible && session.workspace?.project) || null;
  return {
    project,
    repoUrl: (project && repoUrl) || null,
    model: session.model || null,
    version: session.version || null,
    tokensIn: session.tokens?.in || 0,
    tokensOut: session.tokens?.out || 0,
    start: session.session_start ? toMs(session.session_start) : null,
    updated: session.activity?.updated_at || session.timestamp || 0,
    status: session.activity?.status || null,
    detail: (project && session.activity?.detail) || null,
  };
}

// machines: one array of summaries per machine. Order does not affect the result, so
// every machine renders the same presence.
// partyId: when set and several machines are active, they show as a multiplayer lobby.
function buildPresence(machines, { partyId } = {}) {
  const active = machines.filter((m) => m.length > 0);
  const sessions = active.flat();
  if (sessions.length === 0) return null;

  const primary = [...sessions].sort((a, b) =>
    (b.updated - a.updated) || String(a.project).localeCompare(String(b.project)))[0];
  const count = sessions.length;
  const tokensIn = sessions.reduce((n, s) => n + s.tokensIn, 0);
  const tokensOut = sessions.reduce((n, s) => n + s.tokensOut, 0);
  const starts = sessions.map((s) => s.start).filter(Boolean);

  const counts = [];
  if (count > 1) counts.push(`${count} sessions`);
  if (active.length > 1) counts.push(`${active.length} machines`);

  // Details line: git project name (never the branch), unless hidden by the blocklist
  const base = primary.project ? `Working on ${primary.project}` : 'Using Claude Code';
  const details = counts.length ? `${base} [${counts.join(', ')}]` : base;
  const state = `${formatTokens(tokensIn + tokensOut)} tokens | ${primary.model || 'Claude'}`;

  const presence = {
    details: details.slice(0, 128),
    state: state.slice(0, 128),
    largeImageKey: config.IMAGE_KEYS.large,
    largeImageText: count > 1
      ? `${count} sessions | ${formatTokens(tokensIn)} in / ${formatTokens(tokensOut)} out`
      : (primary.version ? `Claude Code v${primary.version}` : 'Claude Code'),
    smallImageKey: activityToImageKey(primary.status),
    smallImageText: activityToSmallText(primary).slice(0, 128),
  };

  // Discord rejects an empty buttons array, so only set it when there is a public repo
  if (primary.repoUrl) presence.buttons = [{ label: 'View Repository', url: primary.repoUrl }];
  // No join secret is set, so the lobby is for show only
  if (partyId && active.length > 1) {
    presence.partyId = partyId;
    presence.partySize = active.length;
    presence.partyMax = Math.max(config.LOBBY_SIZE, active.length);
  }
  if (starts.length) presence.startTimestamp = new Date(Math.min(...starts));

  return presence;
}

module.exports = { formatTokens, summarize, buildPresence };
