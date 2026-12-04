const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { getActivityDetail, prettyToolName } = require('../src/opencode/activity');

test('maps OpenCode tool names and camelCase inputs', () => {
  assert.strictEqual(getActivityDetail('write', { filePath: 'src/app.ts' }), 'Editing app.ts');
  assert.strictEqual(getActivityDetail('edit', { file_path: 'C:\\x\\app.ts' }), 'Editing app.ts');
  assert.strictEqual(getActivityDetail('read', { path: 'src/app.ts' }), 'Reading app.ts');
  assert.strictEqual(getActivityDetail('patch', { filePath: 'src/app.ts' }), 'Editing app.ts');
  assert.strictEqual(getActivityDetail('bash', { command: 'ls' }), 'Running terminal command');
  assert.strictEqual(getActivityDetail('grep', { pattern: 'todo' }), 'Searching codebase');
  assert.strictEqual(getActivityDetail('glob', { pattern: '**/*.ts' }), 'Finding files');
  assert.strictEqual(getActivityDetail('webfetch', { url: 'https://example.com' }), 'Fetching web content');
  assert.strictEqual(getActivityDetail('task', { description: 'review' }), 'Running subagent');
  assert.strictEqual(getActivityDetail('skill', { name: 'docs' }), 'Using a skill');
  assert.strictEqual(getActivityDetail('todowrite', {}), 'Updating todo list');
  assert.strictEqual(getActivityDetail('question', {}), 'Asking a question');
  assert.strictEqual(getActivityDetail('custom_tool', {}), 'Using custom_tool');
});

test('is case-insensitive and tolerates missing input', () => {
  assert.strictEqual(getActivityDetail('BASH'), 'Running terminal command');
  assert.strictEqual(getActivityDetail('Edit', null), 'Editing a file');
  assert.strictEqual(getActivityDetail(undefined, {}), 'Using undefined');
});

test('pretty tool names are readable', () => {
  assert.strictEqual(prettyToolName('my_namespace.custom-tool'), 'Custom Tool');
});
