const test = require('node:test');
const assert = require('node:assert');
const { EventEmitter } = require('node:events');
const DiscordPresence = require('../src/discord');

function fakes(login) {
  const made = [];
  class Fake extends EventEmitter {
    constructor() { super(); this.destroyed = false; made.push(this); }
    login() { return login(); }
    async destroy() { this.destroyed = true; }
  }
  const presence = new DiscordPresence('1');
  presence.ClientClass = Fake;
  presence._scheduleReconnect = () => {};
  return { presence, made };
}
const settle = () => new Promise(setImmediate);

test('a failed login closes its client', async () => {
  const { presence, made } = fakes(async () => { throw new Error('Connection timed out'); });
  await presence.connect();
  await presence.connect();
  await settle();
  assert.deepStrictEqual(made.map((c) => c.destroyed), [true, true]);
});

test('reconnecting closes the previous client and ignores its events', async () => {
  const { presence, made } = fakes(async () => {});
  await presence.connect();
  await presence.connect();
  await settle();
  assert.deepStrictEqual(made.map((c) => c.destroyed), [true, false]);
  made[0].emit('disconnected');
  assert.strictEqual(presence.connected, true);
});
