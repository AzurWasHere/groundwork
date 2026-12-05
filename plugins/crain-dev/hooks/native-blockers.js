// PreToolUse hook: refuse `gh issue create|edit` when the issue body names a blocker as text.
// /work and /parallel-work only see GitHub's native issue dependencies, so a text blocker lets an issue start too early.
const fs = require('fs');
const path = require('path');

const TEXT_BLOCKER = /(blocked\s+(by|on)|depends?\s+on|dependent\s+on|waiting\s+(on|for))\W{0,40}#\d+/i;

function bodyFileText(command, cwd) {
  const match = command.match(/(?:--body-file|-F)[=\s]+("([^"]+)"|'([^']+)'|(\S+))/);
  const file = match && (match[2] || match[3] || match[4]);
  if (!file || file === '-') return ''; // `-` reads stdin, which is already in the command (heredoc)
  try {
    return fs.readFileSync(path.resolve(cwd || process.cwd(), file), 'utf8');
  } catch {
    return '';
  }
}

// Only the `gh issue create|edit` segments of a chained command count, so a sibling
// `gh issue comment` that quotes a text blocker (as /work's own skip comment does) passes.
function issueWriteSegments(command) {
  return command
    .split(/\s*(?:;|&&|\|\|)\s*/)
    .map((segment) => segment.match(/\bgh\s+issue\s+(?:create|edit)\b[\s\S]*/))
    .filter(Boolean)
    .map((match) => match[0]);
}

function check(input) {
  const command = (input.tool_input && input.tool_input.command) || '';
  const offending = issueWriteSegments(command)
    .find((segment) => TEXT_BLOCKER.test(segment + '\n' + bodyFileText(segment, input.cwd)));
  if (!offending) return null;
  return 'Blocked: this issue body names a blocker as text. Blocking relationships must be GitHub native issue dependencies, '
    + 'which /work and /parallel-work check before starting an issue. Remove the dependency from the body and set it natively '
    + '(gh 2.94 or newer): `gh issue create --blocked-by <n>,<n> ...` or `gh issue edit <issue> --add-blocked-by <blocker>`. '
    + 'On an older gh: `gh api --method POST repos/{owner}/{repo}/issues/<issue>/dependencies/blocked_by -F issue_id=<blocker database id>`.';
}

if (require.main === module || process.argv[1] === undefined) {
  let raw = '';
  process.stdin.on('data', (chunk) => { raw += chunk; });
  process.stdin.on('end', () => {
    let reason = null;
    try { reason = check(JSON.parse(raw)); } catch { /* unreadable input: let the call through */ }
    if (reason) {
      process.stderr.write(reason + '\n');
      process.exit(2);
    }
  });
}

module.exports = { check };
