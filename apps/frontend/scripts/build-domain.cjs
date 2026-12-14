// Bundles the rules shared with the API (src/domain/server.ts) into apps/backend/src/domain.js.
// `--check` only compares: CI fails when the committed copy is stale.
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
// esbuild comes with tsx, so no separate dependency is needed.
const esbuild = createRequire(require.resolve('tsx/package.json'))('esbuild');
const root = path.resolve(__dirname, '..');
const target = path.resolve(root, '../backend/src/domain.js');
const lines = text => text.replace(/\r\n/g, '\n');
const banner = '// ЗГЕНЕРОВАНО з apps/frontend/src/domain (npm run build:domain). Не редагуйте вручну.';
const built = lines(esbuild.buildSync({ absWorkingDir: root, entryPoints: ['src/domain/server.ts'], bundle: true, write: false, platform: 'node', format: 'cjs', target: 'node24', charset: 'utf8', banner: { js: banner }, logLevel: 'error' }).outputFiles[0].text);
const current = fs.existsSync(target) ? lines(fs.readFileSync(target, 'utf8')) : '';
if (process.argv.includes('--check')) {
  if (built !== current) { console.error('apps/backend/src/domain.js застарів. Виконайте в apps/frontend: npm run build:domain'); process.exit(1); }
  console.log('Спільні правила сервера й застосунку збігаються.');
} else {
  fs.writeFileSync(target, built);
  console.log(`apps/backend/src/domain.js: ${Math.round(built.length / 1024)} КБ${built === current ? ', без змін' : ''}`);
}
