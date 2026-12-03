const test = require('node:test');
const assert = require('node:assert');
const { createServer } = require('../src/server');
const { exchange } = require('../src/sync');
const { summarize, buildPresence } = require('../src/presence');

const TOKEN = 'test-token-0123456789';
const none = { same: [], others: [] };
const session = (project, updated) => summarize({
  workspace: { project, dir: `/home/me/${project}`, branch: 'secret-branch' },
  tokens: { in: 1000, out: 500 },
  session_start: 1_800_000_000_000,
  activity: { status: 'coding', detail: `Editing ${project}.js`, updated_at: updated },
}, { visible: true });

async function withServer(options, run) {
  const server = createServer({ token: TOKEN, ...options });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${server.address().port}`;
  try {
    await run((machine, token = TOKEN, instance = '') => ({ url, token, machine, instance }));
  } finally {
    server.close();
  }
}

test('machines see each other, not themselves, and leave on an empty update', () =>
  withServer({}, async (as) => {
    assert.deepStrictEqual(await exchange([session('a', 1)], as('one')), none);
    assert.deepStrictEqual(await exchange([session('b', 2)], as('two')), { same: [], others: [[session('a', 1)]] });
    await exchange([], as('one'));
    assert.deepStrictEqual(await exchange([session('b', 2)], as('two')), none);
  }));

test('systems sharing a machine are combined, not overwritten or counted twice', () =>
  withServer({}, async (as) => {
    await exchange([session('a', 1)], as('pc', TOKEN, 'windows'));
    assert.deepStrictEqual(await exchange([session('b', 2)], as('pc', TOKEN, 'wsl')),
      { same: [session('a', 1)], others: [] });
    const seen = await exchange([session('c', 3)], as('laptop'));
    assert.strictEqual(seen.others.length, 1);
    assert.strictEqual(seen.others[0].length, 2);
  }));

test('silent machines expire', () => {
  let time = 0;
  return withServer({ ttlMs: 100, now: () => time }, async (as) => {
    await exchange([session('a', 1)], as('one'));
    time = 101;
    assert.deepStrictEqual(await exchange([session('b', 2)], as('two')), none);
  });
});

test('wrong token stores nothing', () =>
  withServer({}, async (as) => {
    await exchange([session('a', 1)], as('one', 'wrong'));
    assert.deepStrictEqual(await exchange([session('b', 2)], as('two')), none);
  }));

test('unconfigured or unreachable server falls back to nothing', async () => {
  assert.deepStrictEqual(await exchange([session('a', 1)], null), none);
  assert.deepStrictEqual(await exchange([session('a', 1)], { url: 'http://127.0.0.1:1', token: TOKEN, machine: 'x' }), none);
});

test('hidden projects leak neither name, detail, repo nor path', () => {
  const hidden = summarize(
    { workspace: { project: 'secret', dir: '/secret' }, activity: { detail: 'Editing secret.js' } },
    { visible: false, repoUrl: 'https://github.com/x/secret' },
  );
  assert.ok(!JSON.stringify(hidden).includes('secret'));
  assert.ok(!JSON.stringify(session('a', 1)).match(/secret-branch|\/home/));
});

test('combined presence counts machines and is order independent', () => {
  const one = [session('a', 1), session('b', 3)];
  const two = [session('c', 2)];
  const presence = buildPresence([one, two]);
  assert.strictEqual(presence.details, 'Working on b [3 sessions, 2 machines]');
  assert.strictEqual(presence.state, '4.5k tokens | Claude');
  assert.deepStrictEqual(buildPresence([two, one]), presence);
  assert.strictEqual(buildPresence([one, []]).details, 'Working on b [2 sessions]');
  assert.strictEqual(buildPresence([[]]), null);

  const lobby = buildPresence([one, two], { partyId: 'p' });
  assert.deepStrictEqual([lobby.partyId, lobby.partySize, lobby.partyMax], ['p', 2, 4]);
  assert.strictEqual(buildPresence([one], { partyId: 'p' }).partySize, undefined);
});
