// node js/escape-words.test.js : every code line and every choice has an Arabic meaning, and every text has both languages.
'use strict';
const W = require('./escape-words.js'), C = require('./escape-core.js'), bad = [], A = /[\u0600-\u06ff]/; require('./escape-rooms.js');
const pair = (t, where) => { if (!t || !t[0] || !A.test(t[1] || '')) bad.push('no Arabic: ' + where + ' ' + JSON.stringify(t)); };
C.LEVELS.forEach(l => {
  pair(l.name, l.id); pair(l.intro, l.id); pair(l.learn.slice(0, 2), l.id); pair(l.learn.slice(2), l.id);
  for (const k in l.terms) {
    const t = l.terms[k], g = (W.LINES[l.id] || {})[k]; if (!g) { bad.push(`no lines: ${l.id} ${k}`); continue; }
    if (t.order) Object.keys(t.order).forEach(x => A.test(g[x] || '') || bad.push(`${l.id} ${k} ${x}`));
    else { if (g.length !== t.code.length) bad.push(`${l.id} ${k}: ${t.code.length} lines, ${g.length} explained`); t.code.forEach((c, i) => { if (c.join('') && !A.test(g[i] || '')) bad.push(`${l.id} ${k} line ${i + 1}`); }); }
    for (const s in t.slots || {}) { (t.slots[s].pick || []).forEach(o => { if (typeof o === 'string' && !/^\d+$/.test(o) && !W.word(o)) bad.push(`no word: ${l.id} ${o}`); }); }
    t.hint.forEach(h => pair(h, l.id + ' hint'));
    // What the computer says after a wrong answer, for every single choice
    for (const s in t.slots || {}) (t.slots[s].pick || Array.from({ length: 1 + (t.slots[s].num[1] - t.slots[s].num[0]) / t.slots[s].num[2] }, (_, i) => t.slots[s].num[0] + i * t.slots[s].num[2])).forEach(o => { const v = JSON.parse(JSON.stringify(l.v)); v[s] = o; if (!t.ok(v)) pair(t.say(v), l.id + ' says for ' + o); });
  }
});
if (bad.length) { console.log(bad.join('\n')); process.exit(1); } console.log('Arabic ok');
