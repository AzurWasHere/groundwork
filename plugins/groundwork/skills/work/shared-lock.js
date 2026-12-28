// Runs one Bash command while holding a lock file, so sessions on the same repo never overlap on a shared resource.
// Usage: node shared-lock.js <lock file> "<bash command>". Waits for the lock; exits with the command's code.
// The holder touches the file on every beat. A waiter that sees no beat for STALE_POLLS polls treats the holder as dead.
// Counting polls instead of comparing clocks keeps a live lock safe when the machine sleeps.
const fs = require('node:fs');
const { spawn } = require('node:child_process');
const { randomUUID } = require('node:crypto');
const { dirname } = require('node:path');

const BEAT_MS = Number(process.env.SHARED_LOCK_BEAT_MS) || 5000;
const STALE_POLLS = 24; // two minutes at the default beat
const [file, command] = process.argv.slice(2);
const token = randomUUID();

function read() {
  try { return fs.readFileSync(file, 'utf8') + ' ' + fs.statSync(file).mtimeMs; } catch (e) {
    if (e.code === 'ENOENT') return null;
    throw e;
  }
}

function release() {
  try { if (fs.readFileSync(file, 'utf8') === token) fs.unlinkSync(file); } catch { /* already gone */ }
}

async function acquire() {
  let last = null;
  let same = 0;
  for (;;) {
    try { fs.writeFileSync(file, token, { flag: 'wx' }); return; } catch (e) {
      // Windows reports EPERM or EBUSY while another process is deleting the file; wait like for a held lock.
      if (!['EEXIST', 'EPERM', 'EBUSY'].includes(e.code) || !fs.existsSync(dirname(file))) throw e;
    }
    const now = read();
    if (last === null && now) console.error('shared-lock: waiting for ' + file);
    same = now && now === last ? same + 1 : 0;
    last = now;
    if (same >= STALE_POLLS && read() === last) {
      console.error('shared-lock: removing the lock of a dead run');
      fs.rmSync(file, { force: true });
      same = 0;
    }
    // Always wait before the next try, also after a removal: another waiter may be removing the same dead lock.
    await new Promise((resolve) => setTimeout(resolve, BEAT_MS));
  }
}

async function main() {
  if (!file || !command) throw new Error('usage: node shared-lock.js <lock file> "<bash command>"');
  await acquire();
  process.on('exit', release);
  const beat = setInterval(() => { try { fs.utimesSync(file, new Date(), new Date()); } catch { /* next beat */ } }, BEAT_MS);
  const child = spawn('bash', ['-c', command], { stdio: 'inherit' });
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => child.kill(signal));
  child.on('error', (e) => { console.error(e.message); process.exit(1); });
  child.on('close', (code) => { clearInterval(beat); process.exit(code ?? 1); });
}

main().catch((e) => { console.error(e.message); process.exit(1); });
