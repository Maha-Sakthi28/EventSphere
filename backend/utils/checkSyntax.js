/**
 * Static check: runs `node --check` on every .js file in backend/ (and frontend/js).
 * Usage: npm run check   (does not need MongoDB or installed dependencies)
 */
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const roots = [path.resolve(__dirname, '..'), path.resolve(__dirname, '../../frontend/js')];
let failures = 0;
let checked = 0;

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.name.endsWith('.js')) {
      const result = spawnSync(process.execPath, ['--check', full], { encoding: 'utf8' });
      checked += 1;
      if (result.status !== 0) {
        failures += 1;
        console.error(`FAIL ${full}\n${result.stderr}`);
      }
    }
  }
}

roots.forEach((root) => fs.existsSync(root) && walk(root));
console.log(`${checked} files checked, ${failures} failure(s).`);
process.exit(failures ? 1 : 0);
