// Run: node --test plugins/groundwork/skills/work/shared-lock.test.js
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

const script = path.join(__dirname, 'shared-lock.js');

function setup(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shared-lock-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return { dir, lock: path.join(dir, 'lock') };
}

function run(dir, lock, command) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [script, lock, command], { cwd: dir, env: { ...process.env, SHARED_LOCK_BEAT_MS: '50' } });
    let err = '';
    child.stderr.on('data', (chunk) => { err += chunk; });
    child.on('close', (code) => resolve({ code, err }));
  });
}

test('passes the exit code through and releases the lock', async (t) => {
  const { dir, lock } = setup(t);
  assert.strictEqual((await run(dir, lock, 'true && exit 7')).code, 7);
  assert.strictEqual(fs.existsSync(lock), false);
});

test('never overlaps, even when a command outlasts the stale limit', async (t) => {
  const { dir, lock } = setup(t);
  // 2 s is longer than 24 polls of 50 ms, so only the heartbeat keeps the lock alive.
  const command = 'echo start >> log; sleep 2; echo end >> log';
  const results = await Promise.all([1, 2, 3].map(() => run(dir, lock, command)));
  assert.deepStrictEqual(results.map((r) => r.code), [0, 0, 0]);
  assert.strictEqual(fs.readFileSync(path.join(dir, 'log'), 'utf8'), 'start\nend\n'.repeat(3));
});

test('takes over a dead lock without letting two waiters overlap', async (t) => {
  const { dir, lock } = setup(t);
  fs.writeFileSync(lock, 'dead');
  const command = 'echo start >> log; sleep 0.3; echo end >> log';
  const results = await Promise.all([1, 2].map(() => run(dir, lock, command)));
  assert.match(results.map((r) => r.err).join(''), /dead run/);
  assert.strictEqual(fs.readFileSync(path.join(dir, 'log'), 'utf8'), 'start\nend\n'.repeat(2));
});

test('fails at once when the lock folder is missing', async (t) => {
  const { dir } = setup(t);
  assert.strictEqual((await run(dir, path.join(dir, 'missing', 'lock'), 'true')).code, 1);
});
