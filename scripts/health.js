/**
 * health.js
 * ---------
 * `npm run health` — one look at whether all four layers are up.
 * Useful when a screen is blank and you need to know which layer is missing.
 */
const http = require('http');

const get = (url) =>
  new Promise((resolve) => {
    const req = http.get(url, { timeout: 4000 }, (res) => {
      let body = '';
      res.on('data', (c) => (body += c));
      res.on('end', () => resolve({ status: res.statusCode, body }));
    });
    req.on('timeout', () => {
      req.destroy();
      resolve(null);
    });
    req.on('error', () => resolve(null));
  });

(async () => {
  const api = await get('http://localhost:5000/api/health');
  const web = await get('http://localhost:5173/');

  console.log('\nSprintLens health\n');

  if (!api) {
    console.log('  \x1b[31mdown\x1b[0m  backend        http://localhost:5000  — not responding');
    console.log('  \x1b[90m?\x1b[0m     database       (cannot tell without the backend)');
    console.log('  \x1b[90m?\x1b[0m     AI service     (cannot tell without the backend)');
  } else {
    // The backend reports on its own dependencies, so one call covers three layers.
    const s = JSON.parse(api.body);
    const line = (label, value, url) =>
      console.log(
        `  ${value === 'ok' ? '\x1b[32mok\x1b[0m  ' : '\x1b[31mdown\x1b[0m'}  ${label.padEnd(14)} ${url}${
          value === 'ok' ? '' : `  — ${value}`
        }`
      );
    line('backend', s.api, 'http://localhost:5000');
    line('database', s.database, '');
    line('AI service', s.ai_service, 'http://localhost:8000/docs');
  }

  console.log(
    `  ${web ? '\x1b[32mok\x1b[0m  ' : '\x1b[31mdown\x1b[0m'}  ${'frontend'.padEnd(14)} http://localhost:5173`
  );
  console.log('');
})();
