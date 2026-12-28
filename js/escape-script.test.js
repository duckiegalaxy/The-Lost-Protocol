// node js/escape-script.test.js : every story line is recorded, and ends before the next one starts.
'use strict';
const fs = require('fs'), path = require('path'), S = require('./escape-script.js'), V = require('./tlp-voice.js'), dir = path.join(__dirname, '../assets/story');
const bad = [], secs = (who, t) => { const f = path.join(dir, V.clipName(who + '|' + t) + '.mp3'); if (!fs.existsSync(f)) { bad.push('not recorded: ' + t); return 0; } return fs.statSync(f).size * 8 / 64000; }; // 64 kbit/s
S.all().forEach(q => { secs(q[1], q[2]); secs(q[1], q[3]); });
[['intro', 38], ['how', 28], ['ending', 46]].forEach(([film, len]) => S[film].forEach((q, i) => [2, 3].forEach(k => {
  const end = q[0] + secs(q[1], q[k]), next = S[film][i + 1] ? S[film][i + 1][0] : len; if (end > next + .05) bad.push(`${film}: ends ${(end - next).toFixed(2)} s late: ${q[k]}`);
})));
const names = new Set(S.all().flatMap(q => [2, 3].map(k => V.clipName(q[1] + '|' + q[k]) + '.mp3'))); if (fs.existsSync(dir)) fs.readdirSync(dir).forEach(f => { if (!names.has(f)) bad.push('not used: ' + f); });
if (bad.length) { console.log(bad.join('\n')); process.exit(1); } console.log('story ok,', names.size, 'recordings');
