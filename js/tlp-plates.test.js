// Run with: node js/tlp-plates.test.js
// A plate is described in the shop, on the leaderboard and in the styles. All three must agree.
const a = require('assert'), fs = require('fs'), read = f => fs.readFileSync(__dirname + '/' + f, 'utf8');
const shop = read('tlp-economy.js'), board = read('pages/leaderboard.js'), css = read('../css/style.css');
const names = {}, onBoard = {};
for (const m of /var TITLES = \{([\s\S]*?)\n  \};/.exec(shop)[1].matchAll(/(\w+):\s*\{ name: '([^']+)',\s*cls: '([^']+)',\s*phrase: '([^']+)'/g)) names[m[1]] = m.slice(2, 5).join('|');
for (const m of /const PLATES = \{([\s\S]*?)\n\};/.exec(board)[1].matchAll(/(\w+):\s*\['([^']+)',\s*'([^']+)',\s*'([^']+)'\]/g)) onBoard[m[1]] = m.slice(2, 5).join('|');
a.deepStrictEqual(names, onBoard);
const sold = [...shop.matchAll(/id: 'title:(\w+)',\s*kind: 'title'/g)].map(m => m[1]).concat('coadmin').sort();
a.deepStrictEqual(sold, Object.keys(names).sort());
for (const id in names) for (const end of [' ', '::before']) a.ok(css.includes('.lb-plate.t-' + id + end), id + end);
console.log('plates ok:', Object.keys(names).length);
