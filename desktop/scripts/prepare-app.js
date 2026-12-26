// Copies the website into desktop/app so the installer ships a complete, offline copy of the game.
const fs = require('fs');
const path = require('path');

const SITE = path.resolve(__dirname, '..', '..');
const OUT = path.resolve(__dirname, '..', 'app');
// Folders and files that belong to the web project or the database, not to the game itself.
const SKIP = new Set(['desktop', '.git', '.github', '.vercel', 'node_modules', 'supabase', 'pilot', 'demo', 'docs', 'sw.js', 'README.md', '.gitignore', '.vercelignore']);
const SKIP_FILE = /\.test\.js$/;

function copy(src, dest) {
  const st = fs.statSync(src);
  if (st.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const name of fs.readdirSync(src)) {
      if (SKIP.has(name) || SKIP_FILE.test(name)) continue;
      copy(path.join(src, name), path.join(dest, name));
    }
  } else {
    fs.copyFileSync(src, dest);
  }
}

fs.rmSync(OUT, { recursive: true, force: true });
copy(SITE, OUT);
let count = 0;
(function walk(d) { for (const n of fs.readdirSync(d)) { const p = path.join(d, n); if (fs.statSync(p).isDirectory()) walk(p); else count++; } })(OUT);
console.log('Bundled ' + count + ' files into ' + OUT);
