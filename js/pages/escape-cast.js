/*
 * Module: Escape the Facility, guardians, traps and scenery
 * Pictures only. js/pages/escape.js passes in its materials and moves these every frame.
 */
import * as T from '../vendor/three.module.min.js';

export function cast({ Solid, mats, G, mesh, soft, C }) {
  const M4 = new T.Matrix4(), col = c => new T.Color(c);
  // Joins shapes that use one material into one shape: far less work for a weak computer.
  function fuse(list) {
    const pos = [], nor = [], uv = [], v = new T.Vector3(), nm = new T.Matrix3();
    list.forEach(([g, m]) => { const q = g.index ? g.toNonIndexed() : g, p = q.attributes.position, n = q.attributes.normal, u = q.attributes.uv; nm.getNormalMatrix(m); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z); uv.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0); } if (q !== g) q.dispose(); });
    const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); o.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); return o;
  }
  // Joins the still meshes inside a group. Meshes in keep stay separate because they move or change.
  function bake(g, keep) {
    const by = new Map(); keep = new Set(keep || []);
    g.children.slice().forEach(o => { if (!o.isMesh || o.isInstancedMesh || keep.has(o) || o.children.length || o.material.map) return; o.updateMatrix(); if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push(o); });
    by.forEach((l, m) => { if (l.length < 2) return; const q = new T.Mesh(fuse(l.map(o => [o.geometry, o.matrix])), m); l.forEach(o => g.remove(o)); g.add(q); }); return g;
  }
  // A rounded box.
  function puff(w, h, d, n) {
    const g = new T.SphereGeometry(1, soft ? 24 : 44, soft ? 16 : 30), p = g.attributes.position; n = n || 4.5;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = Math.pow(Math.pow(Math.abs(x), n) + Math.pow(Math.abs(y), n) + Math.pow(Math.abs(z), n), -1 / n); p.setXYZ(i, x * k * w / 2, y * k * h / 2, z * k * d / 2); }
    g.computeVertexNormals(); return g;
  }
  const paint = (c, o) => new Solid({ color: c, roughness: .3, metalness: .25, ...o }), flat = (c, o) => new T.MeshBasicMaterial({ color: c, ...o });
  const glyphs = {};
  function glyph(text, color) {
    const k = text + color; if (glyphs[k]) return glyphs[k];
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = color || '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${text.length > 3 ? 44 : text.length > 1 ? 62 : 96}px ui-monospace, Consolas, monospace`; g.fillText(text, 64, 68);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.userData.keep = true; return glyphs[k] = t;
  }
  const CAPS = ['{ }', 'if', '</>', '01', ';', '==', '( )', 'for', '&&', '[ ]', '#', 'fn', '++', '=>'];
  let cap = 0;
  const decal = (g, text) => { const m = mesh(g, new T.PlaneGeometry(1, 1), flat('#ffffff', { map: glyph(text || CAPS[cap++ % CAPS.length], '#ffffff'), transparent: true, opacity: .5, depthWrite: false }), 0, .02, 0); m.rotation.x = -Math.PI / 2; return m; };

  /* ---------- Traps ---------- */
  const conesFor = (w, d, h, step) => { const l = [], nx = Math.max(1, Math.round(w / step)), nz = Math.max(1, Math.round(d / step)), cone = new T.ConeGeometry(.5, 1, soft ? 4 : 8, 1, soft); for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) l.push([cone, new T.Matrix4().compose(new T.Vector3((i + .5) / nx * w - w / 2, h / 2, (k + .5) / nz * d - d / 2), new T.Quaternion(), new T.Vector3(step * .62, h, step * .62))]); return fuse(l); };
  const stripe = (g, w, d) => { const m = mesh(g, new T.PlaneGeometry(w, d), flat('#ff3b5c', { transparent: true, opacity: .3, depthWrite: false }), 0, .025, 0); m.rotation.x = -Math.PI / 2; return m; };
  function trap(e, g) {
    const o = { trap: true, out: 0, mark: stripe(g, e.w, e.d) }, q = o.move = new T.Group(); g.add(q);
    if (e.k === 'floor') { mesh(q, conesFor(e.w * .96, e.d, e.h + .15, .62), mats.spike); [-1, 1].forEach(s => mesh(g, G.box, mats.bad, s * (e.w / 2 - .06), .04, 0, .1, .08, e.d)); }
    else if (e.k === 'wall') {
      const s = e.s, l = [], t = []; [.35, .95, 1.5].forEach((y, i) => [-.3, .3].forEach(z => { l.push([G.tube, new T.Matrix4().compose(new T.Vector3(0, y, z + (i % 2) * .1), new T.Quaternion().setFromEuler(new T.Euler(0, 0, Math.PI / 2)), new T.Vector3(.17, e.w - .7, .17))]); t.push([G.cone, new T.Matrix4().compose(new T.Vector3(-s * (e.w / 2 - .3), y, z + (i % 2) * .1), new T.Quaternion().setFromEuler(new T.Euler(0, 0, s * Math.PI / 2)), new T.Vector3(.4, .75, .4))]); }));
      mesh(q, fuse(l), mats.metal); mesh(q, fuse(t), mats.spike); mesh(g, G.box, mats.dark, s * (e.w / 2 - .1), .95, 0, .5, 2.2, 1.5);
    } else { mesh(q, G.box, mats.hammer, 0, 1.25, 0, e.w, 2.3, e.d); mesh(q, conesFor(e.w * .96, e.d * .9, -.4, .7), mats.spike, 0, .3, 0); mesh(q, G.box, mats.bad, 0, 2.2, e.d / 2 + .02, e.w, .2, .06); [-1, 1].forEach(s => mesh(q, G.tube, mats.metal, s * e.w * .3, 6.4, 0, .4, 8, .4)); }
    return o;
  }
  function moveTrap(o, e, d, dt) {
    const t = d.t, on = C.lit(e, t, d), q = e.per ? (t * d.k / e.per + (e.ph || 0)) % 1 : 0, soon = !on && e.per && (1 - q) * e.per < .5, to = on ? 1 : soon ? .16 : 0;
    o.out += (to - o.out) * Math.min(1, dt * (on ? 26 : 9)); const hide = 1 - o.out;
    if (e.k === 'floor') { o.move.position.y = -(e.h + .2) * hide; o.move.visible = o.out > .02; } else if (e.k === 'wall') o.move.position.x = e.s * e.w * hide; else o.move.position.y = 4.6 * hide;
    o.mark.material.opacity = on ? .5 : soon ? .4 : .16;
  }

  /* ---------- Guardians ---------- */
  function guardian(k, a, b) {
    const g = new T.Group(), head = new T.Group(), A = paint(a), B = paint(b), dark = paint('#12142b', { roughness: .15 }), glow = flat('#ffffff'), o = { g, head, k, extra: [], glow, hurt: 0 };
    g.add(head); head.position.y = 1.35; const wide = k === 1 ? 3.3 : 2.9;
    mesh(head, puff(wide, 2.3, 2.3), A); mesh(head, puff(wide * .8, 1.45, .5), dark, 0, -.02, .98);
    o.eyes = [-1, 1].map(s => { const e = new T.Group(); e.position.set(s * .58, .16, 1.26); mesh(e, G.low, glow, 0, 0, 0, k === 2 ? .62 : .5, k === 2 ? .62 : .5, .1); const lid = mesh(e, G.box, dark, 0, .27, .06, .8, .26, .12); lid.rotation.z = s * .42; head.add(e); return e; });
    o.mouth = new T.Group(); o.mouth.position.set(0, -.45, 1.24); head.add(o.mouth); const zig = []; for (let i = 0; i < 6; i++) zig.push([G.box, new T.Matrix4().compose(new T.Vector3((i - 2.5) * .19, i % 2 ? .05 : -.05, 0), new T.Quaternion().setFromEuler(new T.Euler(0, 0, i % 2 ? .8 : -.8)), new T.Vector3(.2, .07, .06))]); mesh(o.mouth, fuse(zig), glow);
    [-1, 1].forEach(s => { mesh(head, G.tube, B, s * (wide / 2 + .02), .1, 0, .7, .34, .7).rotation.z = Math.PI / 2; const an = mesh(head, G.cone, B, s * .75, 1.35, 0, .42, .95, .42); an.rotation.z = -s * .35; });
    bakeHead(head, o); o.hands = [-1, 1].map(s => mesh(g, puff(.95, .85, .95, 3), B, s * 2.35, .7, .4));
    const X = (geo, m, r, y, sc) => { const q = mesh(g, geo, m, r, y, 0, sc); o.extra.push(q); return q; };
    if (k === 0) for (let i = 0; i < 9; i++) X(G.box, i % 2 ? flat(b) : flat(a), 0, 0, .2 + i % 3 * .12);
    if (k === 1) { const crate = paint('#b9793a'), gold = mats.gold; [[-.7, 2.95, .9], [.55, 2.95, 1.05], [0, 3.85, .85]].forEach((c, i) => { const q = X(G.box, i === 1 ? gold : crate, c[0], c[1], c[2]); q.rotation.y = i * .5; }); }
    if (k === 2) for (let i = 0; i < 3; i++) { const q = X(new T.TorusGeometry(2.1 + i * .42, .07, 6, 40), i % 2 ? flat(a) : flat(b), 0, 1.35); q.rotation.x = 1.2; }
    if (k === 3) for (let i = 0; i < 2; i++) X(puff(2.9, 2.3, 2.3), flat(a, { transparent: true, opacity: .2 - i * .07, depthWrite: false }), 0, 1.35, 1);
    if (k === 4) for (let i = 0; i < 8; i++) { const q = new T.Sprite(new T.SpriteMaterial({ map: glyph(i % 3 ? '1' : '0', '#ffffff'), color: i % 2 ? a : b, depthWrite: false })); q.scale.setScalar(.95); g.add(q); o.extra.push(q); }
    if (k === 5) for (let i = 0; i < 11; i++) { const q = X(G.cone, i % 2 ? A : B, 0, 0, 1); q.scale.set(.62, 1.5, .62); }
    o.shield = mesh(g, new T.IcosahedronGeometry(2.55, 2), flat(b, { transparent: true, opacity: .16, depthWrite: false }), 0, 1.35); o.wire = mesh(g, new T.IcosahedronGeometry(2.62, 1), flat(b, { wireframe: true, transparent: true, opacity: .55 }), 0, 1.35);
    o.stars = new T.Group(); o.stars.position.y = 2.95; for (let i = 0; i < 4; i++) mesh(o.stars, G.bolt, mats.gold, Math.cos(i * 1.57) * 1.3, 0, Math.sin(i * 1.57) * 1.3, .5); g.add(o.stars);
    o.arrow = mesh(g, G.cone, mats.good, 0, 4.3, 0, .9, 1, .9); o.arrow.rotation.x = Math.PI; return o;
  }
  function bakeHead(head, o) { bake(head, [...o.eyes, o.mouth]); }
  function moveGuardian(o, level, d, clock, dt, at) {
    const b = d.boss, p = at || C.bossAt(level, d), g = o.g, open = b.mode === 'open', dead = b.mode === 'dead', u = d.t - b.t; o.hurt = Math.max(0, o.hurt - dt * 1.6);
    g.position.set(p.x, p.y + (open || dead ? .05 : Math.sin(clock * 2.2) * .25), -p.z); const face = Math.atan2(d.x - p.x, -d.z + p.z); g.rotation.y = open ? face + Math.sin(clock * 3) * .25 : face * .8;
    const s = dead ? Math.max(.001, 1 - u * .8) : 1 + o.hurt * .25; g.visible = s > .01; g.scale.set(s * (1 + o.hurt * .3), s * (1 - o.hurt * .35), s); if (dead) g.rotation.y = u * 14;
    o.head.rotation.z = open ? Math.sin(clock * 5) * .16 : Math.sin(clock * 1.4) * .05; o.head.position.x = o.k === 0 && !open && Math.sin(clock * 9) * Math.sin(clock * 3.1) > .7 ? .35 * Math.sin(clock * 90) : 0;
    o.glow.color.set(o.hurt > 0 ? '#ffffff' : open ? '#7dffb8' : level.b); o.eyes.forEach((e, i) => { e.scale.y = open ? .35 : clock % 4 < .1 ? .1 : 1; }); o.mouth.scale.y = 1 + Math.abs(Math.sin(clock * 8)) * (open ? .2 : .9);
    o.hands.forEach((h, i) => { const s2 = i ? 1 : -1, w = open ? 0 : Math.sin(clock * 2.6 + i * 2); h.position.set(s2 * (2.35 + w * .15), open ? .3 : .8 + w * .5, .5 + Math.max(0, w) * .7); });
    o.shield.visible = o.wire.visible = b.mode === 'guard'; o.wire.rotation.y = clock * .5; o.shield.material.opacity = .13 + Math.sin(clock * 4) * .04; o.stars.visible = open; o.stars.rotation.y = clock * 3; o.arrow.visible = open && u > 1 && o.k !== 5; // finding the real virus is the puzzle
    o.arrow.position.y = 4.3 + Math.sin(clock * 6) * .25;
    o.extra.forEach((q, i) => { const a = clock * (.7 + o.k * .1) + i * Math.PI * 2 / o.extra.length;
      if (o.k === 0) { q.position.set(Math.cos(a * 1.7 + i) * 2.3, 1.4 + Math.sin(a * 2.3 + i) * 1.4, Math.sin(a * 1.3) * 1.6); q.rotation.set(a, a * 2, 0); } else if (o.k === 1) q.position.x += Math.sin(clock * 3 + i) * .002;
      else if (o.k === 2) q.rotation.set(1.2 + Math.sin(clock + i) * .4, clock * (.6 + i * .3), 0); else if (o.k === 3) { q.position.set(Math.sin(clock * 2 - (i + 1) * .6) * .9, 1.35 + (i + 1) * .1, -.5 - i * .6); }
      else if (o.k === 5) { const w = i / o.extra.length * Math.PI * 2 + clock * .5, l = 2 + Math.sin(clock * 5 + i * 2) * .16; q.position.set(Math.cos(w) * l, 1.35 + Math.sin(w) * l * .86, -.35); q.rotation.z = w - Math.PI / 2; } else q.position.set(Math.cos(a) * 2.7, 1.4 + Math.sin(a * 2) * .5, Math.sin(a) * 2.7); });
  }
  // The attacks, drawn from the same list that the rules use.
  function attacks(room, b) {
    const pool = { wave: [], lane: [], row: [], rain: [] }, red = () => flat('#ff2f5e', { transparent: true, opacity: .3, depthWrite: false });
    for (let i = 0; i < 4; i++) { const g = new T.Group(); mesh(g, G.box, flat(b), 0, .27, 0, 15, .5, .34); mesh(g, G.box, flat(b, { transparent: true, opacity: .3, depthWrite: false }), 0, .3, .5, 15, .4, 1.1); room.add(g); pool.wave.push({ g }); }
    const strip = (w, d, step) => { const g = new T.Group(), m = mesh(g, new T.PlaneGeometry(w, d), red(), 0, .03, 0); m.rotation.x = -Math.PI / 2; const s = mesh(g, conesFor(w, d, 1.5, step), mats.spike); room.add(g); return { g, m, s, up: 0 }; };
    for (let i = 0; i < 3; i++) { pool.lane.push(strip(3.2, 25, 1.25)); pool.row.push(strip(14, 3.6, 1.2)); }
    const disc = new T.CircleGeometry(1.6, 28); for (let i = 0; i < 9; i++) { const g = new T.Group(), m = mesh(g, disc, red(), 0, .035, 0); m.rotation.x = -Math.PI / 2; const s = mesh(g, G.box, i % 2 ? mats.gold : mats.hammer, 0, 9, 0, 1.5); room.add(g); pool.rain.push({ g, m, s }); }
    Object.values(pool).flat().forEach(q => { q.g.visible = false; });
    return (list, dt, clock) => {
      const used = { wave: 0, lane: 0, row: 0, rain: 0 };
      list.forEach(h => { const k = h.k === 'lane' && h.w > 5 ? 'row' : h.k, q = pool[k][used[k]++]; if (!q) return; q.g.visible = true; q.g.position.set(h.x, 0, -h.z);
        if (k === 'wave') { q.g.scale.y = 1 + Math.sin(clock * 30) * .12; return; }
        q.m.material.opacity = h.on ? .6 : .2 + .25 * Math.abs(Math.sin(clock * (6 + h.f * 8)));
        if (k === 'rain') { q.s.position.y = h.on ? .75 : .75 + 11 * (1 - Math.pow(Math.min(1, h.f), 3)); q.s.rotation.set(clock * 2 * !h.on, clock * 2 * !h.on, 0); q.m.scale.setScalar(.4 + .6 * Math.min(1, h.f)); } else { q.up += ((h.on ? 1 : .08) - q.up) * Math.min(1, dt * 24); q.s.position.y = -1.55 * (1 - q.up); }
      });
      for (const k in pool) for (let i = used[k]; i < pool[k].length; i++) { pool[k][i].g.visible = false; pool[k][i].up = 0; }
    };
  }

  /* ---------- Scenery ---------- */
  // Screens full of code on the walls. One picture and one shape for each side.
  let codeTex = null;
  function codeWall(half, n, H) {
    if (!codeTex) {
      const c = document.createElement('canvas'); const big = soft ? 2 : 4; c.width = c.height = 512 * big; const g = c.getContext('2d'); g.scale(big, big); g.fillStyle = '#060b20'; g.fillRect(0, 0, 512, 512); g.font = '700 25px ui-monospace, Consolas, monospace'; g.textBaseline = 'top';
      const S = [['#ff7ad9', 'function '], ['#6ff3ff', 'open_door'], ['#ffffff', '() {']], lines = [S, [['#8d9ad8', '  // wake up, robot']], [['#ff7ad9', '  if '], ['#ffffff', '(power > '], ['#ffc93c', '50'], ['#ffffff', ') {']], [['#6ff3ff', '    lights'], ['#ffffff', '.on();']], [['#ffffff', '  }']], [['#ff7ad9', '  for '], ['#ffffff', '(i = '], ['#ffc93c', '0'], ['#ffffff', '; i < '], ['#ffc93c', '8'], ['#ffffff', ';)']], [['#6ff3ff', '    door'], ['#ffffff', '[i].unlock();']], [['#ff7ad9', '  while '], ['#ffffff', '(bugs > '], ['#ffc93c', '0'], ['#ffffff', ')']], [['#6ff3ff', '    squash'], ['#ffffff', '(bug);']], [['#ff7ad9', '  return '], ['#7dffb8', '"freedom"'], ['#ffffff', ';']], [['#ffffff', '}']], [['#8d9ad8', '// 01000111 01001111']], [['#ff7ad9', 'let '], ['#ffffff', 'sparks = '], ['#ffc93c', '25'], ['#ffffff', ';']], [['#6ff3ff', 'core'], ['#ffffff', '.restart();']]];
      lines.forEach((l, i) => { let x = 48; g.fillStyle = '#44508c'; g.fillText(String(i + 1).padStart(2), 8, 8 + i * 36); l.forEach(([k, t]) => { g.fillStyle = k; g.fillText(t, x, 8 + i * 36); x += g.measureText(t).width; }); });
      codeTex = new T.CanvasTexture(c); codeTex.colorSpace = T.SRGBColorSpace; codeTex.wrapS = codeTex.wrapT = T.RepeatWrapping; codeTex.anisotropy = soft ? 2 : 16; codeTex.userData.keep = true;
    }
    const l = [], fr = []; for (let i = 0; i < n - 1; i++) [-1, 1].forEach(s => { if ((i + (s > 0 ? 1 : 0)) % 2) return; const m = new T.Matrix4().compose(new T.Vector3(s * (half + .2), 3.3, -1.5 - i * 7), new T.Quaternion().setFromEuler(new T.Euler(0, -s * Math.PI / 2, 0)), new T.Vector3(5, 4.2, 1)); l.push([new T.PlaneGeometry(1, 1), m]); fr.push([G.box, new T.Matrix4().compose(new T.Vector3(s * (half + .24), 3.3, -1.5 - i * 7), new T.Quaternion(), new T.Vector3(.05, 4.5, 5.3))]); });
    const o = new T.Group(); const scr = new T.Mesh(fuse(l), flat('#ffffff', { map: codeTex })); o.add(new T.Mesh(fuse(fr), mats.rim), scr); return { g: o, scr };
  }
  // Night city for the prologue.
  let winTex = null;
  function city(len) {
    if (!winTex) { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#1c2550'; g.fillRect(0, 0, 64, 128); for (let y = 5; y < 124; y += 12) for (let x = 5; x < 60; x += 14) { g.fillStyle = Math.random() < .7 ? '#fff' : '#33407a'; g.fillRect(x, y, 9, 7); } winTex = new T.CanvasTexture(c); winTex.colorSpace = T.SRGBColorSpace; winTex.userData.keep = true; }
    const N = 130, o = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), flat('#ffffff', { map: winTex }), N), S = new T.Vector3(), P = new T.Vector3(), Q = new T.Quaternion(), tone = ['#5fd8f5', '#ffc46b', '#c39bff', '#ff8ac0'].map(col), list = [];
    for (let i = 0; i < N; i++) { const s = i % 2 ? 1 : -1, z = -8 + i / N * (len + 60), h = 9 + Math.random() * 17, far = Math.random(); o.setMatrixAt(i, M4.compose(P.set(s * (9.5 + far * 15), h / 2 - 9 + far * 5, -z), Q, S.set(3.4 + Math.random() * 3, h, 3.4 + Math.random() * 2.4))); list.push({ z, on: 1, c: tone[i % 4], r: Math.random() * 9 }); o.setColorAt(i, tone[i % 4]); }
    o.frustumCulled = false; const now = col('#fff'), off = col('#10162f');
    return { g: o, move(z, dt, clock) { list.forEach((q, i) => { const on = q.z > z + 15 + q.r ? 1 : 0; q.on += (on - q.on) * Math.min(1, dt * 5); const f = Math.abs(on - q.on) > .1 && Math.sin(clock * 40 + i) > 0 ? .4 : 1; o.setColorAt(i, now.copy(off).lerp(q.c, q.on * f)); }); o.instanceColor.needsUpdate = true; } };
  }
  return { bake, fuse, puff, glyph, decal, trap, moveTrap, guardian, moveGuardian, attacks, codeWall, city };
}
