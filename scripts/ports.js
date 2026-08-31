/**
 * ports.js
 * --------
 * Shared helpers for the three ports SprintLens owns.
 *
 * Windows-specific by design: this project runs on XAMPP, and the failure this
 * guards against is Windows-flavoured — `uvicorn --reload` runs a reloader
 * process plus a worker child, so killing only the parent leaves the worker
 * orphaned and still holding port 8000. Every kill here is a tree kill for
 * that reason.
 */
const { execSync } = require('child_process');

const PORTS = [
  { port: 5000, label: 'backend' },
  { port: 5173, label: 'frontend' },
  { port: 8000, label: 'AI service' },
];

/** PIDs currently LISTENING on a port, according to netstat. */
function listenersOn(port) {
  let out = '';
  try {
    out = execSync('netstat -ano', { encoding: 'utf8', windowsHide: true });
  } catch {
    return [];
  }
  const pids = new Set();
  const suffix = ':' + port;
  for (const line of out.split('\n')) {
    // netstat columns: proto | local address | foreign address | state | pid
    const parts = line.trim().split(/\s+/);
    if (parts.length < 5 || parts[3] !== 'LISTENING') continue;
    if (!parts[1].endsWith(suffix)) continue;
    const pid = parts[4];
    if (pid && pid !== '0') pids.add(pid);
  }
  return [...pids];
}

/** Kills a process and everything it spawned. Returns true if it went away. */
function killTree(pid) {
  try {
    execSync(`taskkill /PID ${pid} /T /F`, { stdio: 'ignore', windowsHide: true });
    return true;
  } catch {
    return false;
  }
}

module.exports = { PORTS, listenersOn, killTree };
