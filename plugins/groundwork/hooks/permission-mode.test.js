// Run: node --test plugins/groundwork/hooks/permission-mode.test.js
const test = require('node:test');
const assert = require('node:assert');
const { note } = require('./permission-mode.js');

test('reports the mode for /groundwork:work', () => {
  assert.strictEqual(note({ prompt: '/groundwork:work overnight 3', permission_mode: 'auto' }), 'groundwork: permission mode is auto');
  assert.strictEqual(note({ prompt: ' /work #42', permission_mode: 'default' }), 'groundwork: permission mode is default');
});

test('says unknown when the mode is missing', () => {
  assert.strictEqual(note({ prompt: '/groundwork:work' }), 'groundwork: permission mode is unknown');
});

test('stays silent for every other prompt', () => {
  assert.strictEqual(note({ prompt: 'how does /groundwork:work run?', permission_mode: 'auto' }), null);
  assert.strictEqual(note({ prompt: '/groundwork:workflow', permission_mode: 'auto' }), null);
  assert.strictEqual(note({ prompt: '/groundwork:intake build a shop', permission_mode: 'auto' }), null);
});
