// Run with: node js/escape-core.test.js [level]. A search plays every level with the real movement rules:
// it must reach each spark, key, bug and computer, and the exit, and the exit must stay shut until the code is right.
const assert = require('assert'), C = require('./escape-core.js');
const DIRS = [[0, 1], [.7, .7], [-.7, .7], [1, 0], [-1, 0], [0, 0], [0, -1], [.7, -.7], [-.7, -.7]], ACT = [];
DIRS.forEach(a => [0, 1].forEach(j => ACT.push({ x: a[0], z: a[1], jump: !!j })));
const copy = d => ({ ...d, fall: { ...d.fall }, got: { ...d.got }, keys: { ...d.keys }, save: d.save.slice(), ev: [] });
function seek(level, els, v, from, goal, aim) {
  const seen = new Set(), heap = [];
  const push = n => { let i = heap.push(n) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p].f <= n.f) break; heap[i] = heap[p]; i = p; } heap[i] = n; };
  const pop = () => { const top = heap[0], n = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1].f < heap[c].f) c++; if (heap[c].f >= n.f) break; heap[i] = heap[c]; i = c; } heap[i] = n; } return top; };
  const dist = d => { const a = aim(d); return Math.hypot(a.x - d.x, a.z - d.z) / 6.6; };
  push({ d: from, g: 0, f: dist(from) });
  for (let n = 0; heap.length && n < 60000; n++) {
    const q = pop();
    for (const a of ACT) {
      const d = copy(q.d); let ok = false;
      if (a.jump && !d.on && !d.held) continue;
      for (let i = 0; i < 9 && !d.dead; i++) { C.step(level, els, v, d, a, 1 / 60); if (goal(d)) { ok = true; break; } }
      if (d.dead && !ok) continue;
      if (ok) return d;
      const key = [Math.round(d.x * 1.6), Math.round(d.y * 2), Math.round(d.z * 1.6), Math.round(d.vy / 4), Math.round(d.t * 2) % 14, d.held | 0, Object.keys(d.fall).length].join();
      if (seen.has(key)) continue;
      seen.add(key); const g = q.g + .15; push({ d, g, f: g + dist(d) * 1.6 });
    }
  }
  return null;
}
const only = process.argv[2] && +process.argv[2] - 1;
C.LEVELS.forEach((level, n) => {
  if (only !== undefined && only !== n && process.argv[2]) return;
  const v = JSON.parse(JSON.stringify(level.v)), tag = n + 1 + ' ' + level.name[0]; let els = C.build(level, v), d = C.start(level);
  for (const [k, t] of Object.entries(level.terms)) { assert(!t.ok(v), tag + ': starts broken'); assert(t.say(v)[1] && t.hint.length === 2, tag + ' texts'); }
  // Order: walk forward, fixing each computer on the way.
  const goals = els.filter(e => /coin|key|bug|term/.test(e.t)).sort((a, b) => a.z - b.z);
  const answers = [{ door: '"open"' }, { bridge: 10 }, { n: 5 }, { near: 'OFF' }, { order: ['wait', 'up', 'exit'] }, { op: '==', n: 0 }, { g: 4 }, { power: 3, call: 'launch()' }, { i: 2 }, { r: 5, c: 3 }, { op: 'and', k: 'blue_key' }, null][n];
  const last = { a: { power: 100 }, b: { n: 3 }, c: { act: 'delete' } };
  let missing = [];
  for (const e of goals) {
    if (d.got[e.id]) continue;
    const aim = q => C.at(e, q.t, q);
    const goal = e.t === 'term' ? q => q.on && (C.nearTerm(els, q) || {}).id === e.id : q => !!q.got[e.id];
    const r = seek(level, els, v, d, goal, aim);
    if (!r) { missing.push(e.id); continue; }
    d = r;
    if (e.t === 'term') {
      assert(!C.isOpen(els[els.length - 1], level, v, { ...d, bugsLeft: 0, keys: { red: 1, blue: 1 } }), tag + ': exit is shut before the fix');
      Object.assign(v, answers || last[e.id]); assert(level.terms[e.id].ok(v), tag + ': answer'); els = C.build(level, v);
    }
  }
  assert(C.fixed(level, v), tag + ': all computers reached, missing ' + missing);
  const end = seek(level, els, v, d, q => q.done, () => ({ x: 0, z: level.len + 1 }));
  const s = end && C.stars(level, end);
  console.log(end && !missing.length ? 'ok  ' : 'FAIL', tag, end ? `finished in ${s.time.toFixed(1)} s, target ${s.par} s` : 'cannot finish', missing.length ? 'missing ' + missing : '');
  if (!end || missing.length) process.exitCode = 1;
});
