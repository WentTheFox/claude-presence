const test = require('node:test');
const assert = require('node:assert');
const { mergePresenceConfig } = require('../src/config');

test('a new config file keeps legacy server settings', () => {
  const merged = mergePresenceConfig(
    { server: { url: 'https://old', token: 't' }, originalStatusline: 'old' },
    { images: 'model' },
  );
  assert.deepStrictEqual(merged, {
    server: { url: 'https://old', token: 't' },
    originalStatusline: 'old',
    images: 'model',
  });
});

test('new server keys override legacy ones individually', () => {
  assert.deepStrictEqual(
    mergePresenceConfig(
      { server: { url: 'https://old', token: 'old' } },
      { server: { token: 'new' } },
    ).server,
    { url: 'https://old', token: 'new' },
  );
});
