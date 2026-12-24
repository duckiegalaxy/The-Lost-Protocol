// Run with: node js/goblet-core.test.js
const a = require('assert'), G = require('./goblet-core.js');
const good = { name: 'A', robots: ['scout', 'rescue', 'rescue'], route: 'safe', rules: [['bat30', 'charge'], ['full', 'deliver'], ['seen', 'best'], ['carry', 'deliver']] };
for (let s = 0; s < 60; s++) for (const level of [0, 1, 2]) {
  const m = G.generate('T' + s, level);
  a.strictEqual(G.check(m), ''); a.ok(m.fair >= 85 && m.mods.length >= 2 && m.mods.length <= 3);
  a.strictEqual(m.victims.filter(v => v.type === 'golden').length, 1);
  m.events.forEach(e => a.ok(e.t > 0 && e.t < m.end));
}
// The same seed and programs give the same match, down to every frame.
const x = G.play({ seed: '829104', level: 1, red: good, blue: good }), y = G.play({ seed: '829104', level: 1, red: good, blue: good });
a.strictEqual(x.map.hash, y.map.hash); a.deepStrictEqual(x.red, y.red); a.notStrictEqual(x.map.hash, G.generate('829105', 1).hash);
// A run never changes the map, so the second team gets an identical copy.
const m = G.generate('582910', 2), before = JSON.stringify(m); G.simulate(m, good, 0); a.strictEqual(JSON.stringify(m), before);
// Scores stay inside the 1,000 points.
for (let s = 0; s < 40; s++) { const r = G.play({ seed: 'S' + s, level: s % 3, red: good, blue: G.rival(G.RIVALS[s % 8].name, s) }); [r.red, r.blue].forEach(t => { a.ok(t.total >= 0 && t.total <= 1000); for (const k in G.CAPS) a.ok(t.score[k] <= G.CAPS[k]); }); }
// A crew that saves nobody must not beat even the weakest rescuers.
const mean = t => { let s = 0; for (let k = 0; k < 40; k++) s += G.simulate(G.generate('L' + k, k % 3), G.cleanTeam(t), k % 2).total; return s / 40; };
const idle = mean({ robots: ['scout', 'rescue'], rules: [], route: 'safe' }), weak = mean(G.RIVALS[0]); a.ok(idle < weak, idle + ' < ' + weak);
// Links are untrusted.
a.deepStrictEqual(G.cleanTeam({ name: '<img src=x>', robots: ['tank', '__proto__'], rules: [['always', 'hack'], 5], key: 'yes' }), { name: 'img srcx', robots: ['rescue'], rules: [], route: 'safe', key: false });
a.strictEqual(G.cleanMatch({ seed: '"><b>', level: 9 }).level, 1);
a.notStrictEqual(G.lockSeed('n', 1, good, good), G.lockSeed('n', 1, good, G.RIVALS[0]));
for (let s = 0; s < 200; s++) { const q = G.quiz(s); a.strictEqual(new Set(q.options).size, 4); a.ok(q.answer >= 0); }
console.log('goblet ok');
