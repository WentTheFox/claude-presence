#!/usr/bin/env node
// Optional combining server: keeps each machine's latest session summaries in memory
// and hands every machine the others'. No dependencies and nothing written to disk.
const crypto = require('crypto');
const http = require('http');

const MAX_BODY = 64 * 1024;
const MAX_SESSIONS = 50;
const MAX_MACHINES = 20;

const text = (v) => (typeof v === 'string' ? v.slice(0, 128) : null);
const number = (v) => (Number.isFinite(v) && v >= 0 ? v : 0);
const CLIENT_IDS = new Set(['claude', 'opencode']);
const MODEL_FAMILIES = new Set([
  'anthropic', 'openai', 'google', 'deepseek', 'meta', 'mistral', 'ollama', 'xai', 'other',
]);

function clean(s) {
  const repoUrl = text(s?.repoUrl);
  return {
    client: CLIENT_IDS.has(s?.client) ? s.client : 'claude',
    project: text(s?.project),
    repoUrl: repoUrl && repoUrl.startsWith('https://github.com/') ? repoUrl : null,
    model: text(s?.model),
    modelFamily: MODEL_FAMILIES.has(s?.modelFamily) ? s.modelFamily : 'other',
    version: text(s?.version),
    tokensIn: number(s?.tokensIn),
    tokensOut: number(s?.tokensOut),
    start: number(s?.start) || null,
    updated: number(s?.updated),
    status: text(s?.status),
    detail: text(s?.detail),
  };
}

function createServer({ token, ttlMs = 60_000, now = Date.now } = {}) {
  if (!token) throw new Error('a token is required');
  const machines = new Map();
  const digest = (v) => crypto.createHash('sha256').update(v).digest();
  const expected = digest(`Bearer ${token}`);

  return http.createServer((req, res) => {
    const reply = (status, body) => {
      res.writeHead(status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(body));
    };
    if (req.method === 'GET' && req.url === '/healthz') return reply(200, { ok: true });
    if (req.method !== 'POST' || req.url !== '/v1/sync') return reply(404, { error: 'not found' });
    if (!crypto.timingSafeEqual(digest(req.headers.authorization || ''), expected)) {
      return reply(401, { error: 'unauthorized' });
    }

    let raw = '';
    req.setEncoding('utf8');
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > MAX_BODY) req.destroy();
    });
    req.on('end', () => {
      let body;
      try { body = JSON.parse(raw); } catch {}
      const { machine, instance = '', sessions } = body || {};
      if (typeof machine !== 'string' || !/^[\w-]{1,64}$/.test(machine) || typeof instance !== 'string' || !/^[\w-]{0,64}$/.test(instance) || !Array.isArray(sessions)) {
        return reply(400, { error: 'bad request' });
      }
      for (const [id, entry] of machines) {
        if (now() - entry.seen > ttlMs) machines.delete(id);
      }
      const key = `${machine}/${instance}`;
      if (sessions.length === 0) {
        machines.delete(key);
      } else if (machines.has(key) || machines.size < MAX_MACHINES) {
        machines.set(key, { machine, seen: now(), sessions: sessions.slice(0, MAX_SESSIONS).map(clean) });
      }
      const same = [];
      const others = new Map();
      for (const [id, entry] of machines) {
        if (id === key) continue;
        if (entry.machine === machine) same.push(...entry.sessions);
        else others.set(entry.machine, [...(others.get(entry.machine) || []), ...entry.sessions]);
      }
      reply(200, { same, others: [...others.values()] });
    });
  });
}

if (require.main === module) {
  const token = process.env.CODE_PRESENCE_TOKEN || process.env.CLAUDE_PRESENCE_TOKEN;
  if (!token || token.length < 16) {
    console.error('Set CODE_PRESENCE_TOKEN to a secret of at least 16 characters.');
    process.exit(1);
  }
  const port = Number(process.env.PORT) || 8787;
  const server = createServer({ token });
  server.listen(port, () => console.log(`code-presence server listening on :${port}`));
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => process.exit(0));
}

module.exports = { createServer };
