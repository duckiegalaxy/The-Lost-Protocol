// Run with: node js/tlp-arena.test.js
const assert = require('assert'), A = require('./tlp-arena.js');
const M = o => A.match(Object.assign({ kind: 'duel', game: 1, phase: 'play', round: 1, seeds: ['AA', 'BB', 'CC'], left: 74000, dbl: { '0-AA': 1 } }, o));
const P = o => A.player(Object.assign({ id: 'P1', role: 'host', name: 'Mariam', at: '1-BB', pos: 4, res: { '0-AA': { pts: 300, n: 3 } }, miss: {} }, o));

// Messages from another device cannot carry HTML, odd types or unknown fields into the page.
const bad = P({ name: { x: 1 }, n: '<img onerror=x>', pos: 99, role: '<b>', res: { '0-AA': { pts: '<b>9</b>', n: '<i>' }, '<b>': {} }, look: { animal: '"><script>', pal: ['red', 1, 2] }, lines: [['<', '<b>', 5], 'x'], extra: 1 });
assert.deepEqual([bad.name, bad.n, bad.pos, bad.role, bad.extra], ['Player', 0, 8, 'guest', undefined]);
assert.deepEqual(bad.res, { '0-AA': { pts: 0, g: 0, n: 0, left: 0 } });
assert.deepEqual([bad.look.animal, bad.look.pal, bad.lines], ['robot', null, [[0, '', '']]]);
assert.equal(A.player({ id: '<b>' }), null);
assert.equal(M({ kind: 'constructor' }), null);
assert.equal(M({ phase: 'x' }), null);
assert.equal(M({ seeds: ['A', '<b>', 'C'] }), null);
assert.equal(M({ round: '<b>' }).round, 0);
// A checked message passes through unchanged a second time.
assert.deepEqual(A.player(P()), P());
assert.deepEqual(A.match(M()), M());

// Score and hearts.
const a = P(), b = P({ id: 'P2', role: 'guest', name: 'Sara', miss: { '1-BB': 2 }, res: { '0-AA': { pts: 200, n: 4 } } });
assert.equal(A.pts(a, M()), 600);
assert.equal(A.lives(M(), [a, b], b), 1);
assert.equal(A.lives(M({ kind: 'coop', hb: { '0-AA': 1 }, lost: 1 }), [a, b]), 2);

// Arena state and reactions.
const s = (m, x, y, ms) => A.state(M(m), [x, y], ms == null ? 74000 : ms);
assert.equal(s({}, a, b).screen, '1:14');
assert.deepEqual([3700, 2100, 0].map(ms => s({ phase: 'count' }, a, b, ms).screen), ['2 / 3', '3', 'GO']);
assert.equal(s({ phase: 'over', why: 'done' }, a, b).win, 0);
assert.equal(s({ phase: 'over', why: 'left' }, a, b).win, -1);
assert.equal(s({ phase: 'over', why: 'lives', kind: 'coop' }, a, b).win, -2);
assert.equal(s({}, a, null).players[1], null);
const solved = P({ res: { '1-BB': { pts: 400, n: 2 } } });
assert.deepEqual(A.events(s({}, a, b), s({}, solved, P({ id: 'P2', miss: { '1-BB': 3 } }))), ['cheer', 'shake']);
assert.deepEqual(A.events(s({}, a, null), s({}, a, b)), ['', 'wave']);
assert.deepEqual(A.events(s({}, a, b), s({ phase: 'over', why: 'done' }, a, b)), ['cheer', 'sad']);
assert.deepEqual(A.events(s({}, a, b), s({}, a, b)), ['', '']);
// Goblet Football: goals first, then points. Co-op cannot be a cup.
const c1 = P({ res: { '0-AA': { pts: 100, g: 2 } } }), c2 = P({ id: 'P2', res: { '0-AA': { pts: 600, g: 9 }, '1-BB': { pts: 0, out: true } } }), end = { phase: 'over', why: 'done', cup: true, dbl: {} };
assert.equal(c2.res['0-AA'].g, 2);
assert.equal(s(end, c1, c2).screen, '2 : 2');
assert.equal(s(end, c1, c2).win, 1);
assert.equal(s(end, P({ res: { '0-AA': { pts: 100, g: 2 } } }), P({ res: { '0-AA': { pts: 600, g: 1 } } })).win, 0);
assert.equal(A.goals(c1, M({ cup: true })), 4);
assert.equal(M({ kind: 'coop', cup: true }).cup, false);
console.log('arena rules ok');
