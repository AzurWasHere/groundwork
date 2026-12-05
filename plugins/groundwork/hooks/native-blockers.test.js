// Run: node --test plugins/groundwork/hooks/native-blockers.test.js
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { check } = require('./native-blockers.js');

const run = (command, cwd) => check({ tool_input: { command }, cwd });

test('refuses text blockers in an inline body', () => {
  assert.ok(run('gh issue create --title x --body "Blocked by #12"'));
  assert.ok(run('gh issue edit 5 --body "Depends on: #7"'));
  assert.ok(run("gh issue create --title x --body \"## Blocked by\n\n- #3\""));
});

test('refuses text blockers in a heredoc or a body file', () => {
  assert.ok(run("gh issue create --title x --body-file - <<'EOF'\nSome context.\n\nBlocked by #12\nEOF"));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nb-'));
  fs.writeFileSync(path.join(dir, 'body.md'), 'Waiting on #4 before this starts.');
  assert.ok(run('gh issue create --title x --body-file body.md', dir));
});

test('allows native blockers and unrelated commands', () => {
  assert.strictEqual(run('gh issue create --title x --body "Adds export" --blocked-by 12,13'), null);
  assert.strictEqual(run('gh issue edit 5 --add-blocked-by 12'), null);
  assert.strictEqual(run('gh issue comment 5 --body "Blocked by #12"'), null);
  assert.strictEqual(run('git commit -m "blocked by #12"'), null);
});

test('judges only the gh issue create/edit segment of a chained command', () => {
  assert.strictEqual(
    run('gh issue edit 5 --add-label needs-triage --remove-label ready-for-agent; gh issue comment 5 --body "Body says Blocked by #12 in text; set it natively."'),
    null,
  );
  assert.ok(run('gh issue comment 5 --body "fyi" && gh issue edit 5 --body "Blocked by #12"'));
});

test('names the gh version and the older-gh fallback', () => {
  const message = run('gh issue create --title x --body "Blocked by #12"');
  assert.match(message, /2\.94/);
  assert.match(message, /gh api --method POST/);
});
