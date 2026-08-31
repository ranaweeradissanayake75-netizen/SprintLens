/**
 * stop.js
 * -------
 * `npm run stop` — frees the three ports SprintLens uses.
 *
 * Needed because a terminal closed without Ctrl+C, or a second `npm run dev`,
 * leaves servers behind. The symptom is confusing: the backend dies with
 * EADDRINUSE on 5000 while Vite quietly moves to 5174, which then fails CORS
 * because the backend only allows 5173.
 *
 * MySQL is deliberately not touched — it is a shared XAMPP service.
 */
const { PORTS, listenersOn, killTree } = require('./ports');

console.log('\nStopping SprintLens servers\n');

let stopped = 0;
for (const { port, label } of PORTS) {
  const pids = listenersOn(port);
  if (pids.length === 0) {
    console.log(`  \x1b[90m-\x1b[0m     ${label.padEnd(11)} :${port} was not running`);
    continue;
  }
  for (const pid of pids) {
    // Tree kill: uvicorn's reloader child would otherwise keep holding 8000.
    if (killTree(pid)) {
      console.log(`  \x1b[32mok\x1b[0m    ${label.padEnd(11)} :${port} stopped (pid ${pid})`);
      stopped++;
    } else {
      console.log(`  \x1b[31mfail\x1b[0m  ${label.padEnd(11)} :${port} could not stop pid ${pid}`);
    }
  }
}

console.log(
  stopped
    ? '\nMySQL was left running - it is a shared XAMPP service.\n'
    : '\nNothing to stop.\n'
);
