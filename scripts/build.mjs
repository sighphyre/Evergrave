import { rmSync, readFileSync, writeFileSync, copyFileSync, readdirSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const hash = createHash('sha256');
function hashSources(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a,b) => a.name.localeCompare(b.name))) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) hashSources(path);
    else hash.update(path).update(readFileSync(path));
  }
}
hashSources('src');
hash.update(readFileSync('index.html')).update(readFileSync('scripts/build.mjs'));
const buildId = /^[0-9a-f]{40}$/i.test(process.env.GITHUB_SHA ?? '') ? process.env.GITHUB_SHA.slice(0, 12) : hash.digest('hex').slice(0, 12);
const assets = 'assets/' + buildId;
rmSync('dist', { recursive: true, force: true });
mkdirSync('dist/' + assets, { recursive: true });
execFileSync('tsc', ['--outDir', 'dist/' + assets], { stdio: 'inherit', shell: process.platform === 'win32' });
copyFileSync('src/style.css', 'dist/' + assets + '/style.css');
const html = readFileSync('index.html', 'utf8')
  .replace('<title>', '<meta name="evergrave-build" content="' + buildId + '"><title>')
  .replace('./style.css', './' + assets + '/style.css')
  .replace('./main.js', './' + assets + '/main.js');
writeFileSync('dist/index.html', html);
