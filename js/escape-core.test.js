// Run with: node js/escape-core.test.js [level]. A search plays every level with the real movement rules:
// hard: the same in hard mode. mystery from to: plays those mystery rooms.
// it must reach each spark, key, bug and computer, and the exit, and the exit must stay shut until the code is right.
const assert = require('assert'), C = require('./escape-core.js'); require('./escape-rooms.js');
const DIRS = [[0, 1], [.7, .7], [-.7, .7], [1, 0], [-1, 0], [0, 0], [0, -1], [.7, -.7], [-.7, -.7]], ACT = [];
DIRS.forEach(a => [0, 1].forEach(j => ACT.push({ x: a[0], z: a[1], jump: !!j })));
const copy = d => ({ ...d, fall: { ...d.fall }, got: { ...d.got }, keys: { ...d.keys }, save: d.save.slice(), boss: d.boss && { ...d.boss }, ev: [] });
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
const [mode, m1, m2] = process.argv.slice(2), hard = mode === 'hard', list = mode === 'mystery' ? Array.from({ length: m2 - m1 }, (_, i) => require('./escape-daily.js')(+m1 + i)) : C.LEVELS.concat(C.PROLOGUE);
const only = mode === 'mystery' || hard && !m1 ? undefined : hard ? +m1 - 1 : mode && +mode - 1;
list.forEach((level, n) => {
  if (only !== undefined && only !== n) return;
  const v = JSON.parse(JSON.stringify(level.v)), tag = n + 1 + ' ' + level.name[0]; let els = C.build(level, v), d = C.start(level, { hard, seed: hard ? n + 7 : 0 }); if (level.seed) assert(!level.make(v).some(e => e.id === 'bridge') || !level.terms.a.ok(v));
  for (const [k, t] of Object.entries(level.terms)) { assert(!t.ok(v), tag + ': starts broken'); assert(t.say(v)[1] && t.hint.length === 2, tag + ' texts'); }
  // Order: walk forward, fixing each computer on the way.
  if (level.boss && level.boss.chase) { // Run, repair three computers, then hit it.
    for (const k of 'abc') { const e = els.find(q => q.id === k), r = seek(level, els, v, d, q => q.on && (C.nearTerm(els, q) || {}).id === k, () => e); if (!r) { console.log('FAIL', tag, 'cannot reach computer', k); process.exitCode = 1; return; } d = r; Object.assign(v, level.terms[k].fix); els = C.build(level, v); }
    const r = seek(level, els, v, d, q => q.boss.hp < 1, q => C.bossAt(level, q)); if (!r) { console.log('FAIL', tag, 'cannot hit it'); process.exitCode = 1; return; } d = r;
  } else if (level.boss) { // A guardian: reach the computer, repair it, then hit it. Three times.
    for (const k of 'abc') {
      const e = els.find(q => q.id === k), hp = d.boss.hp; let r = seek(level, els, v, d, q => q.on && (C.nearTerm(els, q) || {}).id === k, () => e);
      if (!r) { console.log('FAIL', tag, 'cannot reach computer', k); process.exitCode = 1; return; } d = r; Object.assign(v, level.terms[k].fix);
      r = seek(level, els, v, d, q => q.boss.hp < hp, q => C.bossAt(level, q)); if (!r) { console.log('FAIL', tag, 'cannot hit in phase', k); process.exitCode = 1; return; } d = r;
      assert.strictEqual(C.isOpen(els[els.length - 1], level, v, d), d.boss.hp === 0, tag + ': exit opens only after the last hit');
    }
  }
  const goals = els.filter(e => (level.boss ? level.boss.chase ? /none/ : /coin/ : /coin|key|bug|term/).test(e.t)).sort((a, b) => a.z - b.z);
  let missing = [];
  for (const e of goals) {
    if (d.got[e.id]) continue;
    const aim = q => C.at(e, q.t, q);
    const safe = q => { const c = copy(q); for (let i = 0; i < 15; i++) C.step(level, els, v, c, { x: 0, z: 0 }, 1 / 60); return !c.dead; };
    const goal = e.t === 'term' ? q => q.on && (C.nearTerm(els, q) || {}).id === e.id : q => q.on && !!q.got[e.id] && safe(q); // collected, and still standing a moment later
    const r = seek(level, els, v, d, goal, aim);
    if (!r) { missing.push(e.id); continue; }
    d = r;
    if (e.t === 'term') {
      assert(!C.isOpen(els[els.length - 1], level, v, { ...d, bugsLeft: 0, keys: { red: 1, blue: 1 } }), tag + ': exit is shut before the fix');
      Object.assign(v, level.terms[e.id].fix); assert(level.terms[e.id].ok(v), tag + ': answer'); els = C.build(level, v);
    }
  }
  assert(C.fixed(level, v), tag + ': all computers reached, missing ' + missing);
  const end = seek(level, els, v, d, q => q.done, () => ({ x: 0, z: level.len + 1 }));
  const s = end && C.stars(level, end);
  console.log(end && !missing.length ? 'ok  ' : 'FAIL', tag, end ? `finished in ${s.time.toFixed(1)} s, target ${s.par} s` : 'cannot finish', missing.length ? 'missing ' + missing : '');
  if (!end || missing.length) process.exitCode = 1;
});
// Dash: covers ground, waits before the next one, smashes bugs and never passes a shut door.
if (!process.argv[2]) {
  const level = C.LEVELS.find(l => l.id === 'room6'), els = C.build(level, level.v), d = C.start(level), run = (n, i) => { while (n--) C.step(level, els, level.v, d, i, 1 / 120); };
  run(20, { x: 0, z: 0, dash: true }); assert(d.z > 2 && d.z < 3.5, 'dash distance ' + d.z); const z = d.z; run(10, { x: 0, z: 0 }); run(10, { x: 0, z: 0, dash: true }); assert(d.z - z < 1.5, 'dash waits');
  const bug = els.find(e => e.t === 'bug'); let p = C.at(bug, d.t + .05, d); Object.assign(d, { x: p.x, z: p.z - 1.6, vx: 0, vz: 0, y: 0, ready: 0, tapped: false }); run(14, { x: 0, z: 1, dash: true }); assert(d.got[bug.id] && !d.dead, 'dash smashes a bug');
  Object.assign(d, { x: 0, y: 0, z: 56.8, vy: 0 }); for (let i = 0; i < 12; i++) { d.ready = 0; d.tapped = false; run(20, { x: 0, z: 1, dash: true }); } assert(d.z < level.len && !d.done, 'dash does not pass the exit'); console.log('dash ok');
}
{ // Standing still is standing still: no tick may count as falling, and a computer cannot be walked through.
  const level = C.LEVELS[0], v = { door: '"open"' }, els = C.build(level, v), d = C.start(level), still = { x: 0, z: 0 };
  for (let i = 0; i < 600; i++) { C.step(level, els, v, d, still, 1 / 120); assert(d.on && d.y === 0 && d.x === 0, 'the robot shakes while standing'); }
  const e = els.find(q => q.t === 'term'); Object.assign(d, { x: e.x, z: e.z - 2, save: [0, 0, 0] }); for (let i = 0; i < 240; i++) C.step(level, els, v, d, { x: 0, z: 1 }, 1 / 120);
  assert(d.z < e.z, 'walked through the computer');
  const shut = { door: '"closed"' }, E2 = C.build(level, shut), q = C.start(level); Object.assign(q, { x: -2, z: e.z - 1 }); for (let i = 0; i < 240; i++) C.step(level, E2, shut, q, { x: 0, z: 1 }, 1 / 120);
  assert(q.z < e.z + 1.5, 'walked past broken code');
  // A short tap is a small step.
  const s = C.start(level); for (let i = 0; i < 60; i++) C.step(level, els, v, s, { x: i < 10 ? 1 : 0, z: 0 }, 1 / 120); assert(s.x > .05 && s.x < .35, 'tap moves ' + s.x); console.log('still ok, tap moves', s.x.toFixed(2), 'm');
}
{ // Hearts, health and what a fall takes away.
  const assert = require('assert'), L = C.LEVELS, room = L.find(l => !l.boss && l.make(l.v).some(e => e.t === 'coin')), idle = { x: 0, z: 0 };
  const d = C.start(room), els = C.build(room, room.v), coin = els.find(e => e.t === 'coin'), sink = () => { d.x = 60; d.y = -30; d.on = false; for (let i = 0; i < 400 && !d.dead; i++) C.step(room, els, room.v, d, idle, 1 / 120); assert(d.dead); };
  d.got[coin.id] = 1; sink(); assert.equal(d.hearts, 2); C.respawn(d); assert(!d.got[coin.id], 'a spark without a checkpoint is lost');
  const c = els.find(e => e.t === 'check'); if (c) { d.got[coin.id] = 1; Object.assign(d, { x: c.x, y: c.y, z: c.z, on: true, vy: 0 }); d.savedId = ''; C.step(room, els, room.v, d, idle, 1 / 120); assert.equal(d.savedId, c.id); sink(); C.respawn(d); assert(d.got[coin.id], 'a checkpoint keeps the spark'); }
  d.hearts = 1; sink(); assert(d.over);
  const boss = L[4], b = C.start(boss), be = C.build(boss, boss.v); let hits = 0;
  for (let i = 0; i < 120 * 120 && !b.over; i++) { const p = C.bossAt(boss, b); b.x = p.x; b.z = p.z; b.y = Math.max(0, b.y); C.step(boss, be, boss.v, b, idle, 1 / 120); hits += b.ev.splice(0).filter(k => k === 'ouch').length; if (b.dead && !b.over) C.respawn(b); }
  assert(b.over && b.hp === 0 && hits >= 4, 'the guardian empties the health bar in parts: ' + hits); console.log('hearts ok, guardian needs', hits, 'hits');
}
{ // The Virus: among the three copies exactly one fits the rule on the screen, wherever they stand.
  const l = C.LEVELS.find(x => x.boss && x.boss.copies), fits = [n => n % 2 === 0, n => n > 10, n => n === 12];
  for (let p = 0; p < 3; p++) for (let s = 1; s < 300; s++) for (let mix = 0; mix < 3; mix++) { const q = C.copies(l, { t: 9, seed: s, boss: { mode: 'open', hp: 3 - p, mix, t: 2, fx: 0, fz: 20 } }); assert(q.filter(x => x.real).length === 1 && q.every(x => fits[p](x.n) === x.real) && new Set(q.map(x => x.n)).size === 3, 'copies ' + p + ' ' + s); }
  console.log('copies ok');
}
