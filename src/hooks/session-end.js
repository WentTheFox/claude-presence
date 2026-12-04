#!/usr/bin/env node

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
    if (!sessionId) return;

    const config = require('../config');
    const bridge = require('../bridge');
    const key = config.bridgeKey('claude', sessionId);

    // Kill the daemon
    bridge.killDaemon(key);

    // Clean up bridge files
    bridge.remove(key);
  } catch {
    // Never break Claude Code
  }
}

main().then(() => process.exit(0));
