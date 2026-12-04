#!/usr/bin/env node
const { detectWorkspace } = require('../workspace');

function readStdin(timeoutMs) {
  return new Promise((resolve) => {
    let data = '';
    const timer = setTimeout(() => resolve(data), timeoutMs);
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (chunk) => { data += chunk; });
    process.stdin.on('end', () => { clearTimeout(timer); resolve(data); });
    process.stdin.on('error', () => { clearTimeout(timer); resolve(data); });
    process.stdin.resume();
  });
}

async function main() {
  try {
    const raw = await readStdin(3000);
    if (!raw) return;

    const input = JSON.parse(raw);
    const sessionId = input.session_id;
    const cwd = input.cwd || process.cwd();
    if (!sessionId) return;

    const config = require('../config');
    const bridge = require('../bridge');
    const key = config.bridgeKey('claude', sessionId);

    bridge.write(key, {
      session_id: sessionId,
      client: 'claude',
      session_start: Date.now(),
      timestamp: Math.floor(Date.now() / 1000),
      workspace: detectWorkspace(cwd),
      activity: {
        status: 'idle',
        detail: 'Starting session',
        tool: null,
        updated_at: Math.floor(Date.now() / 1000),
      },
    });

    bridge.ensureDaemon(key, cwd);
  } catch {
    // Never break Claude Code
  }
}

main().then(() => process.exit(0));
