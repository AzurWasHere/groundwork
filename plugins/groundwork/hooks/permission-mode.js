// UserPromptSubmit hook: tells /groundwork:work the session's real permission mode.
// The router cannot see the mode itself, and an overnight run must not start outside auto mode.
function note(input) {
  if (!/^\s*\/(groundwork:)?work\b/.test(input.prompt || '')) return null;
  return 'groundwork: permission mode is ' + (input.permission_mode || 'unknown');
}

if (require.main === module || process.argv[1] === undefined) {
  let raw = '';
  process.stdin.on('data', (chunk) => { raw += chunk; });
  process.stdin.on('end', () => {
    let line = null;
    try { line = note(JSON.parse(raw)); } catch { /* unreadable input: say nothing */ }
    if (line) process.stdout.write(line + '\n'); // stdout of this event is added to the model's context
  });
}

module.exports = { note };
