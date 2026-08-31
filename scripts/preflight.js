/**
 * preflight.js
 * ------------
 * Runs automatically before `npm run dev` (as npm's "predev" script).
 *
 * The three application layers are started by npm, but MySQL is not — it is
 * part of XAMPP and lives outside this project. So this script checks the
 * things that make `npm run dev` fail confusingly, and fixes or explains them
 * before the logs of three servers start interleaving:
 *
 *   1. dependencies installed in backend/ and frontend/
 *   2. Python and uvicorn available for the AI service
 *   3. MySQL reachable — and if XAMPP's MySQL is found but not running,
 *      it is started here so one command really does bring the whole system up
 *
 * Nothing here is fatal: it reports and continues, so a partially available
 * environment still starts whatever it can.
 */
const net = require('net');
const fs = require('fs');
const path = require('path');
const { spawnSync, spawn } = require('child_process');
const { PORTS, listenersOn } = require('./ports');

const ROOT = path.join(__dirname, '..');
const ok = (m) => console.log(`  \x1b[32mok\x1b[0m    ${m}`);
const warn = (m) => console.log(`  \x1b[33mwarn\x1b[0m  ${m}`);
const info = (m) => console.log(`        ${m}`);

/** Reads backend/.env into a plain object (no dependency on dotenv). */
function readEnv() {
  const file = path.join(ROOT, 'backend', '.env');
  if (!fs.existsSync(file)) return {};
  return Object.fromEntries(
    fs
      .readFileSync(file, 'utf8')
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith('#') && line.includes('='))
      .map((line) => {
        const i = line.indexOf('=');
        return [line.slice(0, i).trim(), line.slice(i + 1).trim()];
      })
  );
}

/** True if something is accepting TCP connections on host:port. */
function portOpen(host, port, timeout = 1000) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    const done = (result) => {
      socket.destroy();
      resolve(result);
    };
    socket.setTimeout(timeout);
    socket.once('connect', () => done(true));
    socket.once('timeout', () => done(false));
    socket.once('error', () => done(false));
    socket.connect(port, host);
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Waits for a port to open, up to `seconds`. */
async function waitForPort(host, port, seconds) {
  for (let i = 0; i < seconds; i++) {
    if (await portOpen(host, port)) return true;
    await sleep(1000);
  }
  return false;
}

const XAMPP_MYSQLD = ['C:/xampp/mysql/bin/mysqld.exe', 'C:/xampp8/mysql/bin/mysqld.exe'];

(async () => {
  console.log('\nSprintLens preflight\n');

  /* ---- 1. node dependencies ---- */
  let depsMissing = false;
  for (const part of ['backend', 'frontend']) {
    if (fs.existsSync(path.join(ROOT, part, 'node_modules'))) {
      ok(`${part} dependencies installed`);
    } else {
      warn(`${part}/node_modules is missing`);
      depsMissing = true;
    }
  }
  if (depsMissing) {
    info('run:  npm run install:all');
  }

  /* ---- 2. python + uvicorn for the AI service ---- */
  // A single shell string, not an args array: with shell:true Node concatenates
  // args without quoting, which split the import list and made this a false negative.
  const py = spawnSync('python -c "import fastapi, uvicorn, xgboost, shap"', {
    stdio: 'ignore',
    shell: true,
  });
  if (py.status === 0) {
    ok('Python AI dependencies available');
  } else {
    warn('Python cannot import fastapi / uvicorn / xgboost / shap');
    info('run:  pip install -r ai-service/requirements.txt');
  }

  /* ---- 3. MySQL ---- */
  const env = readEnv();
  const host = env.DB_HOST || 'localhost';
  const port = Number(env.DB_PORT) || 3306;

  if (await portOpen(host, port)) {
    ok(`MySQL reachable on ${host}:${port}`);
  } else {
    const mysqld = XAMPP_MYSQLD.find((p) => fs.existsSync(p));
    if (!mysqld) {
      warn(`MySQL is not running on ${host}:${port}, and XAMPP's mysqld was not found`);
      info('Start MySQL yourself, then run this again.');
    } else {
      warn(`MySQL is not running on ${host}:${port} — starting XAMPP MySQL…`);
      // Detached so it survives Ctrl+C on the dev servers; XAMPP MySQL is a
      // shared service and stopping it here would take down other projects.
      spawn(mysqld, ['--standalone'], { detached: true, stdio: 'ignore' }).unref();

      // A first start after an unclean shutdown runs InnoDB recovery, which
      // can take well over half a minute.
      if (await waitForPort(host, port, 60)) {
        ok(`MySQL started on ${host}:${port}`);
        info('It keeps running after you stop the dev servers (stop it from the XAMPP panel).');
      } else {
        warn('MySQL did not come up within 60 seconds');
        info('Check C:/xampp/mysql/data/mysql_error.log');
      }
    }
  }

  /* ---- 4. ports free ---- */
  // A previous run left behind by a closed terminal is the commonest cause of a
  // confusing start: the backend dies with EADDRINUSE while Vite silently moves
  // to 5174 and then fails CORS, because the backend only allows 5173.
  const busy = PORTS.map((p) => ({ ...p, pids: listenersOn(p.port) })).filter((p) => p.pids.length);
  if (busy.length === 0) {
    ok('ports 5000, 5173 and 8000 are free');
  } else {
    for (const b of busy) {
      warn(`port ${b.port} (${b.label}) is already in use by pid ${b.pids.join(', ')}`);
    }
    info('Something is already running. Stop it with:  npm run stop');
  }

  console.log('\nStarting AI service (8000), backend (5000) and frontend (5173)…\n');
})();
