// Run with: node js/pages/placement.test.js
const assert = require('assert'), P = require('./placement.js');
P.BANK.forEach(q => { assert(q.o[q.a] !== undefined, q.q[0]); assert(P.TOPICS[q.topic], q.topic); assert.equal(new Set(q.o.map(String)).size, 4, q.q[0]); });
[1, 2, 3].forEach(l => assert(P.BANK.filter(q => q.lv === l).length >= P.TOTAL));
const run = (lv, answers) => { const log = answers.map(ok => { const x = { lv, ok }; lv = P.nextLevel(lv, ok); return x; }); return P.ruleLevel(log); };
const all = v => Array(P.TOTAL).fill(v);
assert.equal(run(2, all(true)), 2); assert.equal(run(1, all(true)), 2);
assert.equal(run(2, all(false)), 0); assert.equal(run(1, all(false)), 0);
assert.equal(run(2, [true, false, true, false, true, false]), 1);
assert.equal(run(1, [true, false, true, false, true, false]), 0);
assert.equal(P.readReply('no level here', 1), null);
assert.equal(P.readReply('LEVEL: pro\nEN: Hi', 0).level, 1); // at most one step above the score
assert.equal(P.readReply('LEVEL: beg', 2).level, 1);
assert.deepEqual(P.readReply('**LEVEL:** int\nEN: Good.\nAR: جيد.', 1), { level: 1, en: 'Good.', ar: 'جيد.' });
console.log('placement rules ok');
