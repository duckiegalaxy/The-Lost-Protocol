/*
 * Module: Escape the Facility, the opening and the ending film
 * Real 3D scenes, drawn live with the player's own robot, so they are sharp on every screen.
 * js/pages/escape.js shows the lines and draws the picture; this file moves everything.
 */
import * as T from '../vendor/three.module.min.js';

export function films({ Solid, mats, G, mesh, soft, X, LIT, makeVirus, simplify, env, canvas, sound }) {
  const V = (x, y, z) => new T.Vector3(x, y, z), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ease = k => k * k * (3 - 2 * k), at = (t, a, b) => clamp((t - a) / (b - a), 0, 1), mix = (a, b, k) => a + (b - a) * k;
  const flat = (c, o) => new T.MeshBasicMaterial({ color: c, ...o }), paint = (c, o) => new Solid({ color: c, roughness: .6, metalness: .05, ...o });
  const M4 = new T.Matrix4(), Q = new T.Quaternion(), rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  const PLAIN = (a, b, c) => ({ animal: 'robot', b: 'blue', pal: [a, b, c], gear: 'none', hat: 'none', pet: 'none' });
  const softDot = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), a = g.createRadialGradient(32, 32, 0, 32, 32, 32); a.addColorStop(0, 'rgba(255,255,255,1)'); a.addColorStop(.4, 'rgba(255,255,255,.45)'); a.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = a; g.fillRect(0, 0, 64, 64); const t = new T.CanvasTexture(c); t.userData.keep = true; return t; })();
  const glow = (p, c, x, y, z, s, o) => { const q = new T.Sprite(new T.SpriteMaterial({ map: softDot, color: c, transparent: true, opacity: o || .8, depthWrite: false, blending: T.AdditiveBlending, fog: false })); q.position.set(x, y, z); q.scale.setScalar(s); p.add(q); return q; };

  function actor(p, look, size) {
    TLP_3D.coarse = soft && (look ? 2 : 1); const who = TLP_3D.makeCharacter(look), g = new T.Group(); TLP_3D.coarse = false; simplify(who.root);
    // The friends stand further away: without a graphics card their small round parts get simpler shapes too.
    if (soft && look) who.root.traverse(o => { const q = o.geometry, r = q && q.parameters; if (!r) return; if (q.type === 'CapsuleGeometry') o.geometry = new T.CapsuleGeometry(r.radius, r.length || r.height, 3, 8); else if (q.type === 'SphereGeometry' && r.radius < 1) o.geometry = new T.SphereGeometry(r.radius, 10, 7); else return; q.dispose(); }); g.add(who.root); g.scale.setScalar(size || .5); p.add(g);
    who.root.traverse(o => { if (o.isMesh && !o.material.transparent) o.castShadow = true; });
    const a = { g, who, walk: false, k: 1, act: n => who.act(n), go(x, z, dt, speed) { const dx = x - g.position.x, dz = z - g.position.z, r = Math.hypot(dx, dz); a.walk = r > .05; if (a.walk) { const s = Math.min(r, speed * dt); g.position.x += dx / r * s; g.position.z += dz / r * s; a.face(Math.atan2(dx, dz), dt); } return !a.walk; }, face(to, dt) { const q = ((to - g.rotation.y + Math.PI * 3) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; g.rotation.y += q * Math.min(1, dt * 8); } };
    return a;
  }
  function friend(p) {
    const g = new T.Group(), pale = paint('#eef4ff', { roughness: .25 }), eye = flat('#6ff3ff'); mesh(g, G.ball, pale, 0, 0, 0, .62, .56, .58); mesh(g, G.ball, mats.dark, 0, .01, .13, .48, .34, .4); [-.1, .1].forEach(x => mesh(g, G.low, eye, x, .03, .32, .09, .15, .05)); const r = mesh(g, G.ring, mats.gold, 0, -.02, 0, .42); r.rotation.x = Math.PI / 2; mesh(g, G.low, mats.gold, 0, .45, 0, .1); p.add(g); return g;
  }
  function stage(bg, near, far) { const s = new T.Scene(); s.background = new T.Color(bg); s.fog = new T.Fog(bg, near, far); s.environment = env(); return s; }
  function light(s, sky, low, sun, power, shadows) {
    const h = new T.HemisphereLight(sky, low, 1.3), d = new T.DirectionalLight(sun, power); d.position.set(-14, 22, 16); s.add(h, d, d.target);
    if (shadows && !soft) { d.castShadow = true; d.shadow.mapSize.set(2048, 2048); Object.assign(d.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 80 }); d.shadow.bias = -.0006; d.shadow.normalBias = .04; }
    return { h, d, set(k, k2) { h.intensity = 1.3 * k; d.intensity = power * (k2 == null ? k : k2); if (soft) { LIT.sky.value.set(sky).multiplyScalar(1.05 * k); LIT.low.value.set(low).multiplyScalar(.7 * k); LIT.sun.value.setScalar(.8 * (k2 == null ? k : k2)); LIT.torch.value = 1.3; } } };
  }
  // shots: [end time, camera from, camera to, look from, look to, view angle]
  function direct(shots, t, cam, tall, still) {
    let from = 0, s = shots[shots.length - 1]; for (const q of shots) { if (t < q[0]) { s = q; break; } from = q[0]; } if (s === shots[shots.length - 1]) from = shots.length > 1 ? shots[shots.length - 2][0] : 0;
    const k = still ? 1 : ease(clamp((t - from) / (s[0] - from), 0, 1)); cam.position.lerpVectors(s[1], s[2], k); const l = V().lerpVectors(s[3], s[4], k), f = (s[5] || 46) * (tall ? 1.45 : 1); if (Math.abs(cam.fov - f) > .01) { cam.fov = f; cam.updateProjectionMatrix(); } cam.lookAt(l); return shots.indexOf(s);
  }
  // The heart of the facility: a crystal of light in a tall hall of code.
  function hall(p) {
    const g = new T.Group(); p.add(g); const wall = X.codeWall(9, 7, 0); wall.g.position.set(0, 1, 12); g.add(wall.g);
    const floor = mesh(g, new T.CylinderGeometry(16, 16, .4, 48), mats.floor, 0, -.2, 0); floor.receiveShadow = true; mesh(g, G.box, mats.wall, 0, 8, -14, 40, 18, .6); [-1, 1].forEach(s => mesh(g, G.box, mats.wall, s * 9.6, 8, 0, .6, 18, 40));
    mesh(g, new T.CylinderGeometry(3, 3.6, .7, 8), mats.dark, 0, .35, 0); const rim = mesh(g, new T.TorusGeometry(3.05, .07, 8, 48), mats.rim, 0, .72, 0); rim.rotation.x = Math.PI / 2;
    const skin = flat('#6ff3ff'), core = mesh(g, new T.OctahedronGeometry(1.35, 0), skin, 0, 3.4, 0, 1, 1.5, 1), cage = mesh(g, new T.OctahedronGeometry(1.7, 1), flat('#ffffff', { wireframe: true, transparent: true, opacity: .5 }), 0, 3.4, 0, 1, 1.4, 1), rings = [0, 1, 2].map(i => mesh(g, new T.TorusGeometry(2.3 + i * .45, .045, 8, 64), flat(i % 2 ? '#ffd23f' : '#35d6ff'), 0, 3.4, 0)), halo = glow(g, '#35d6ff', 0, 3.4, -.4, 11, .55), beam = mesh(g, new T.CylinderGeometry(.5, 1.5, 14, 20, 1, true), flat('#6ff3ff', { transparent: true, opacity: .16, depthWrite: false, side: T.DoubleSide }), 0, 10, 0);
    const bad = new T.Color('#ff2f5e'), good = new T.Color('#6ff3ff'), now = new T.Color();
    return { g, core, wall, spin(t, ill, k) { now.copy(good).lerp(bad, ill).multiplyScalar(k); skin.color.copy(now); halo.material.color.copy(now); beam.material.color.copy(now); core.rotation.y = t * .9; core.position.x = ill > .1 && ill < .95 ? Math.sin(t * 60) * .06 : 0; cage.rotation.set(t * .3, -t * .5, 0); rings.forEach((r, i) => { r.rotation.set(1.2 + Math.sin(t * .7 + i) * .5, t * (.6 + i * .25) * (1 + ill * 2), 0); }); wall.scr.material.map.offset.y = -t * .06; wall.scr.material.color.set('#ffffff').lerp(bad, ill).multiplyScalar(.35 + k * .65); } };
  }
  function bits(p, n, colors) { // small pieces that fly out of a point
    const o = new T.InstancedMesh(G.box, flat('#ffffff'), n), l = []; o.frustumCulled = false; for (let i = 0; i < n; i++) { const a = rnd() * 6.28, u = rnd() * 2 - 1, r = Math.sqrt(1 - u * u); l.push({ d: V(Math.cos(a) * r, u, Math.sin(a) * r).multiplyScalar(3 + rnd() * 9), s: .1 + rnd() * .34 }); o.setColorAt(i, new T.Color(colors[i % colors.length])); } p.add(o);
    return (x, y, z, u, fall) => { o.visible = u > 0 && u < 2.6; if (!o.visible) return; l.forEach((q, i) => { const k = 1 - Math.exp(-u * 1.7); o.setMatrixAt(i, M4.compose(V(x + q.d.x * k, y + q.d.y * k - (fall || 0) * u * u, z + q.d.z * k), Q.setFromEuler(new T.Euler(u * 4 + i, u * 3, 0)), V(1, 1, 1).multiplyScalar(q.s * Math.max(0, 1 - u / 2.6)))); }); o.instanceMatrix.needsUpdate = true; };
  }

  /* ---------- Opening ---------- */
  function intro() {
    const s = stage('#101a3c', 40, 150), L = light(s, '#9cc2ff', '#4a2f86', '#ffe2c0', 2.2, true), cam = new T.PerspectiveCamera(46, 1, .1, 260);
    const town = new T.Group(); s.add(town); const city = X.city(80); town.add(city.g); const street = mesh(town, G.box, mats.floor, 0, -.3, -40, 15, .6, 130); street.receiveShadow = true; [-1, 1].forEach(q => mesh(town, G.box, mats.rim, q * 7.5, .04, -40, .1, .1, 130));
    const lampOn = flat('#ffe9b0'), posts = []; for (let i = 0; i < 12; i++) [-1, 1].forEach(q => { posts.push([G.tube, new T.Matrix4().compose(V(q * 6.4, 1.6, 6 - i * 7), new T.Quaternion(), V(.14, 3.2, .14))]); }); town.add(new T.Mesh(X.fuse(posts), mats.metal)); const bulbs = new T.InstancedMesh(G.low, lampOn, 24); for (let i = 0; i < 24; i++) bulbs.setMatrixAt(i, M4.compose(V((i % 2 ? 1 : -1) * 6.4, 3.4, 6 - (i >> 1) * 7), new T.Quaternion(), V(.6, .6, .6))); town.add(bulbs);
    // The tower of the facility at the end of the street.
    const tower = new T.Group(); tower.position.set(0, 0, -86); town.add(tower); [[13, 16, 0], [9.5, 14, 15], [6, 12, 28]].forEach(([w, h, y]) => { mesh(tower, G.box, mats.wall, 0, y + h / 2, 0, w, h, w); mesh(tower, G.box, mats.rim, 0, y + h, 0, w + .4, .3, w + .4); }); mesh(tower, G.box, mats.dark, 0, 3, 6.6, 6, 6, .5); const eye = flat('#6ff3ff'), top = mesh(tower, new T.OctahedronGeometry(3, 0), eye, 0, 45, 0, 1, 1.5, 1), aura = glow(tower, '#35d6ff', 0, 45, 0, 34, .7);
    const core = hall(s); core.g.position.set(300, 0, 0); core.g.visible = false;
    const me = actor(town, undefined, .62), pals = [['#ff8a5c', '#ffd9c2', '#fff06b'], ['#8f7bff', '#dcd4ff', '#6ff3ff'], ['#3ddc84', '#cffbe0', '#ffd23f']].map(p => actor(town, PLAIN(...p), .56));
    me.g.position.set(0, 0, 0); pals[0].g.position.set(-2.6, 0, -1); pals[1].g.position.set(2.6, 0, -1.2); pals[2].g.position.set(1.2, 0, -3.4); pals.forEach((p, i) => { p.g.rotation.y = [.9, -.9, 0][i]; });
    const pet = friend(town), virus = makeVirus(), bug = new T.Group(), shards = bits(s, soft ? 40 : 90, ['#ff2f5e', '#ffffff', '#6ff3ff']); core.g.add(virus, bug); const B = paint('#8b2bd6', { emissive: '#4a0f80' }); mesh(bug, G.ball, B, 0, 0, 0, .55, .4, .7); mesh(bug, G.ball, mats.dark, 0, .02, .34, .34, .28, .28); [-.08, .08].forEach(x => mesh(bug, G.low, mats.eye, x, .06, .47, .1)); const legs = []; [-1, 1].forEach(q => [-.2, 0, .2].forEach(z => { const l = mesh(bug, G.box, mats.dark, q * .32, -.1, z, .3, .05, .05); l.rotation.z = q * -.5; legs.push(l); }));
    const H = 300, shots = [
      [6.5, V(-7, 7.5, 13), V(-3.2, 2.2, 6.4), V(0, 9, -40), V(0, 1.3, -1.5), 50],
      [11.5, V(H - 7, 2, 11), V(H + 5, 4.4, 11), V(H, 3.2, 0), V(H, 3.4, 0), 48],
      [17, V(H + 1.6, 3.6, 5.6), V(H + 1, 3.6, 8.6), V(H, 3.9, 1.2), V(H, 4, 0), 44],
      [22, V(H - 3.6, 1.6, 10.6), V(H - 1.4, 2.2, 12.6), V(H, 5, 0), V(H, 5.2, 0), 52],
      [27.5, V(3.4, 1.5, 5.4), V(1.7, 1.2, 4.4), V(0, 4, -30), V(0, 1.15, 0), 50],
      [33, V(-1.9, 1.25, 3.3), V(-1.2, 1.2, 2.9), V(0, 1.1, 0), V(0, 1.1, 0), 40],
      [38, V(0, 2, 4.6), V(0, 5.4, 6.5), V(0, 2, -10), V(0, 17, -80), 50]];
    const cues = [[1.2, () => { me.act('wave'); pals[0].act('jump'); }], [3.6, () => { pals[1].act('dance'); pals[2].act('cheer'); }], [13.4, () => sound('type')], [15.2, () => sound('error')], [17.2, () => sound('hurt')], [21.6, () => sound('die')], [28.6, () => me.act('think')], [31.6, () => me.act('nod')], [33.2, () => sound('power')]]; let c = 0;
    return { scene: s, cam, length: 38, title: [33.8, ['Escape the Facility', 'اهرب من المنشأة']], lines: [
      [.6, 's', 'Nexus City. Every light here runs on code.', 'مدينة نيكسس. كل ضوء هنا يعمل بالكود.'], [6.7, 's', 'All of it comes from one place: the Facility.', 'وكله يأتي من مكان واحد: المنشأة.'], [12, 'l', 'Wait. What is that on the core?', 'لحظة. ما هذا الشيء على النواة؟'], [17.2, 'v', 'I WILL EAT EVERY LINE OF CODE!', 'سآكل كل سطر من الكود!'], [22.4, 'l', 'The city is going dark. The other robots fell asleep!', 'المدينة تظلم. والروبوتات الأخرى نامت!'], [27.8, 'l', 'R-067, you are the only one awake. Fix the code, room by room!', 'R-067، أنت الوحيد المستيقظ. أصلح الكود، غرفة بعد غرفة!'], [33.4, 'u', 'Repair every bug. Open every door. Escape!', 'أصلح كل خلل. افتح كل باب. واهرب!']],
      update(t, dt, clock, still, tall) {
        while (c < cues.length && t >= cues[c][0]) cues[c++][1](); const n = direct(shots, t, cam, tall, still), inside = n >= 1 && n <= 3; town.visible = !inside; core.g.visible = inside;
        const ill = inside ? at(t, 14.6, 17.6) : t > 20 ? 1 : 0, dark = t < 22 ? 0 : at(t, 22, 25.5);
        s.background.set(inside ? '#0a1130' : '#22306e').lerp(new T.Color('#070a18'), inside ? ill * .7 : dark); s.fog.color.copy(s.background); const flick = inside && ill > 0 && ill < 1 && Math.sin(clock * 50) > .3 ? .5 : 1; L.set((inside ? 1.1 - ill * .55 : 1.15 - dark * .6) * flick, inside ? .5 : 1 - dark * .8);
        if (inside) {
          core.spin(clock, ill, (1 - .3 * ill) * flick); const grow = ease(at(t, 15, 18)), crawl = at(t, 11.5, 14.6);
          bug.visible = t > 11.5 && grow < .5; bug.position.set(mix(2.4, .5, crawl), mix(1.4, 4, crawl), mix(1.6, 1.25, crawl)); bug.scale.setScalar(1 + grow * 4); bug.rotation.set(-.8, .3 + Math.sin(clock * 9) * .1, .4); legs.forEach((l, i) => { l.rotation.x = Math.sin(clock * 24 + i * 2) * .5; });
          virus.visible = grow > .3; virus.scale.setScalar(Math.max(.01, (grow - .3) * 1.15)); virus.position.set(0, 5 + Math.sin(clock * 1.6) * .3, 1.4); virus.userData.spikes.rotation.y = clock; virus.userData.mouth.scale.y = .4 + Math.abs(Math.sin(clock * 9)) * (t > 17.2 ? 1.5 : .3); if (t > 17.2 && !still) cam.position.x += Math.sin(clock * 70) * .05; shards(H, 5, 1.4, t - 16.2, .6);
        } else {
          city.move(mix(-60, 170, dark), dt, clock); lampOn.color.set('#ffe9b0').multiplyScalar(1 - dark * .9); eye.color.set(dark > .1 ? '#ff2f5e' : '#6ff3ff'); aura.material.color.copy(eye.color); top.rotation.y = clock; shards(0, 0, 0, -1);
          pals.forEach((p, i) => { const z = ease(at(t, 23 + i * .5, 24 + i * .5)); p.g.rotation.x = -1.5 * z; p.g.position.y = .28 * z; }); if (n === 0) me.face(.1, dt); else if (n === 4) me.face(t < 25 ? Math.PI : .5, dt); else if (n === 5) me.face(-.35, dt); me.walk = false; if (n === 6 && t > 34) me.go(0, -60, dt, 7);
          const p = me.g.position; pet.position.set(p.x + 1.05, 1.75 + Math.sin(clock * 2.4) * .12, p.z + .1 - (n === 6 ? 1 : 0)); pet.rotation.y = n === 6 ? Math.PI : -.4;
        }
        L.d.position.set(cam.position.x - 10, 22, cam.position.z + 8); L.d.target.position.set(inside ? H : 0, 0, me.g.position.z - 3); if (soft) LIT.me.value.set(me.g.position.x, me.g.position.y + 1.2, me.g.position.z + 1.6); [me, ...pals].forEach(a => { if (a.g.visible && (a === me || !inside)) a.who.update(clock * .75, dt, canvas, a.walk, true); });
      } };
  }

  /* ---------- Ending ---------- */
  const ground = (x, z) => (Math.sin(x * .09 + 1) * Math.cos(z * .08) * 1.5 + Math.sin(x * .21 + z * .13) * .4) * clamp((Math.hypot(x, z * .55) - 9) / 16, 0, 1);
  function garden(p) {
    const n = soft ? 40 : 110, g = new T.PlaneGeometry(190, 190, n, n); g.rotateX(-Math.PI / 2); const a = g.attributes.position, col = new Float32Array(a.count * 3), c = new T.Color(), c1 = new T.Color('#58c95a'), c2 = new T.Color('#86cf4c'), c3 = new T.Color('#d9b777');
    for (let i = 0; i < a.count; i++) { const x = a.getX(i), z = a.getZ(i); a.setY(i, ground(x, z)); c.copy(c1).lerp(c2, .5 + .5 * Math.sin(x * .33 + Math.sin(z * .27) * 2)); if (Math.abs(x - Math.sin(z * .12) * 1.4) < 1.9 && z > -13) c.lerp(c3, .85); c.toArray(col, i * 3); } g.setAttribute('color', new T.BufferAttribute(col, 3)); g.computeVertexNormals();
    const m = new T.Mesh(g, paint('#d2d2d2', { vertexColors: true, roughness: 1, metalness: 0, envMapIntensity: .12 })); m.receiveShadow = true; p.add(m);
    const spot = (near, far) => { let x, z; do { x = (rnd() - .5) * far * 2; z = (rnd() - .45) * far * 2; } while (Math.abs(x - Math.sin(z * .12) * 1.4) < near || z < -11 && Math.abs(x) < 17); return [x, z]; };
    const many = (geo, mat, count, near, far, make, colors) => { const o = new T.InstancedMesh(geo, mat, count); for (let i = 0; i < count; i++) { const [x, z] = spot(near, far); make(i, x, z, o); if (colors) o.setColorAt(i, new T.Color(colors[i % colors.length])); } o.frustumCulled = false; p.add(o); return o; };
    const blade = new T.ConeGeometry(.05, .5, 3, 1, true); blade.translate(0, .22, 0); many(blade, paint('#dddddd', { roughness: 1, metalness: 0, envMapIntensity: .15 }), soft ? 500 : 5200, 2, 26, (i, x, z, o) => o.setMatrixAt(i, M4.compose(V(x, ground(x, z), z), Q.setFromEuler(new T.Euler((rnd() - .5) * .5, rnd() * 6, (rnd() - .5) * .5)), V(1, .7 + rnd() * .9, 1))), ['#4fbf52', '#7fd957', '#a9e86a']);
    // Flowers: stems, petals and a yellow heart share one place each.
    const N = soft ? 70 : 420, F = Array.from({ length: N }, () => { const [x, z] = spot(2.3, 24); return [x, z, .35 + rnd() * .4]; }), inst = (geo, mat, f, colors) => { const o = new T.InstancedMesh(geo, mat, N); F.forEach((q, i) => { f(q, i, o); if (colors) o.setColorAt(i, new T.Color(colors[i % colors.length])); }); o.frustumCulled = false; p.add(o); };
    const petals = (() => { const l = [], b = soft ? new T.OctahedronGeometry(.5) : new T.SphereGeometry(.5, 8, 6); for (let i = 0; i < 6; i++) l.push([b, new T.Matrix4().compose(V(Math.cos(i * 1.047) * .13, 0, Math.sin(i * 1.047) * .13), new T.Quaternion(), V(.2, .07, .2))]); return X.fuse(l); })();
    inst(new T.CylinderGeometry(.018, .022, 1, 4), paint('#2f9a49'), (q, i, o) => o.setMatrixAt(i, M4.compose(V(q[0], ground(q[0], q[1]) + q[2] / 2, q[1]), Q.identity(), V(1, q[2], 1))));
    inst(petals, paint('#f2f2f2', { roughness: .8, envMapIntensity: .4 }), (q, i, o) => o.setMatrixAt(i, M4.compose(V(q[0], ground(q[0], q[1]) + q[2], q[1]), Q.setFromEuler(new T.Euler(.35, i, 0)), V(1.25, 1.25, 1.25))), ['#ff5c8a', '#ffffff', '#ffb13d', '#b07bff', '#ff7ad9', '#5fb8ff']);
    inst(G.low, flat('#ffd23f'), (q, i, o) => o.setMatrixAt(i, M4.compose(V(q[0], ground(q[0], q[1]) + q[2] + .04, q[1] + .015), Q.identity(), V(.13, .1, .13))));
    // Trees.
    const bark = paint('#8a5a36', { roughness: .9 }), leaf = ['#3fae5a', '#59c65f', '#86d765', '#ff9ec4'].map(q => paint(q, { roughness: .9, envMapIntensity: .35 })), crown = new T.IcosahedronGeometry(1, soft ? 1 : 3), trees = [];
    [[-9, 6, 1.1, 0], [10, 3, 1.3, 3], [-14, -4, 1.5, 1], [15, -7, 1.4, 2], [-19, 9, 1.7, 2], [19, 11, 1.6, 0], [-25, -10, 2, 0], [26, -4, 2, 1], [-11, 17, 1.3, 3], [13, 19, 1.4, 1]].forEach(([x, z, k, i]) => { const q = new T.Group(); q.position.set(x, ground(x, z), z); q.scale.setScalar(k); mesh(q, new T.CylinderGeometry(.16, .28, 2.4, 10), bark, 0, 1.2, 0); [[0, 3.2, 0, 1.45], [-.85, 2.6, .3, 1], [.85, 2.7, -.2, 1.05], [.1, 2.6, .8, .9]].forEach(([a1, b1, c0, r]) => mesh(q, crown, leaf[i], a1, b1, c0, r)); X.bake(q); q.children.forEach(o => { o.castShadow = true; o.receiveShadow = true; }); p.add(q); trees.push(q); });
    const pond = mesh(p, new T.CircleGeometry(4.2, 48), paint('#4cc3f2', { roughness: .08, metalness: .25 }), 8.6, .16, 11, 1, .7, 1); pond.rotation.x = -Math.PI / 2; const shore = mesh(p, new T.TorusGeometry(4.25, .22, 6, 48), paint('#e8cf94', { roughness: 1 }), 8.6, .1, 11, 1, .7, 1); shore.rotation.x = -Math.PI / 2;
    // Sky: a big soft dome, the sun, a rainbow and clouds.
    const dome = new T.SphereGeometry(200, 32, 24), dp = dome.attributes.position, dc = new Float32Array(dp.count * 3), hi = new T.Color('#3d8dff'), mid = new T.Color('#a9dcff'), low = new T.Color('#ffd9a8'); for (let i = 0; i < dp.count; i++) { const h = dp.getY(i) / 200; (h > .16 ? c.copy(mid).lerp(hi, clamp((h - .16) / .5, 0, 1)) : c.copy(low).lerp(mid, clamp(h / .16, 0, 1))).toArray(dc, i * 3); } dome.setAttribute('color', new T.BufferAttribute(dc, 3)); p.add(new T.Mesh(dome, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false })));
    if (!soft) glow(p, '#ffd98a', 34, 36, 140, 100, .55); glow(p, '#fffbe6', 34, 36, 139, 34, 1);
    const bow = new T.Group(); ['#ff5c6c', '#ff9f45', '#ffe04d', '#5ddc7a', '#4cb8ff', '#9a7bff'].forEach((q, i) => mesh(bow, new T.TorusGeometry(62 - i * 1.5, .78, 6, 72, Math.PI), flat(q, { transparent: true, opacity: .42, fog: false, depthWrite: false }), 0, 0, 0)); bow.position.set(0, -6, 112); p.add(bow);
    const white = flat('#ffffff', { fog: false }), clouds = []; for (let i = 0; i < 11; i++) { const q = new T.Group(); [[0, 0, 5], [4, -.6, 3.6], [-4.2, -.8, 3.8], [1.6, 1.8, 3.4]].forEach(([x, y, r]) => mesh(q, crown, white, x, y, 0, r, r * .62, r * .7)); X.bake(q); const a0 = i / 11 * 6.28; q.position.set(Math.cos(a0) * 105, 30 + i % 4 * 8, Math.sin(a0) * 105); q.lookAt(0, q.position.y, 0); p.add(q); clouds.push(q); }
    const fly = []; for (let i = 0; i < (soft ? 6 : 14); i++) { const q = new T.Group(), w = flat(['#ffb13d', '#ff7ad9', '#6fd3ff', '#ffffff'][i % 4], { side: T.DoubleSide }); q.userData.w = [-1, 1].map(s => { const h = new T.Group(); mesh(h, new T.CircleGeometry(.09, 10), w, s * .085, 0, 0, 1, 1.25, 1).rotation.x = -Math.PI / 2; q.add(h); return h; }); p.add(q); fly.push(q); }
    return (t) => { clouds.forEach((q, i) => { q.position.x += .003 * (1 + i % 3); }); trees.forEach((q, i) => { q.rotation.z = Math.sin(t * .9 + i) * .014; }); fly.forEach((q, i) => { const a1 = t * .35 + i * 2.1, r = 4.6 + i % 5 * 1.6; q.position.set(Math.cos(a1) * r, 1.1 + Math.sin(t * 1.4 + i) * .5 + i % 3 * .4, 3 + Math.sin(a1 * 1.3) * r); q.rotation.y = -a1; q.userData.w.forEach((h, k) => { h.rotation.z = (k ? 1 : -1) * Math.sin(t * 15 + i) * .95; }); }); };
  }
  // The broken facility the player leaves behind.
  function ruin(p) {
    const g = new T.Group(); g.position.set(0, -.3, -21); p.add(g); const wall = paint('#5a6690', { roughness: .7, metalness: .3 }), pale = paint('#8794bf', { roughness: .6, metalness: .3 }), dark = paint('#1a2038'), hot = flat('#ff7a3a'), B = (x, y, z, w, h, dd, m, rz) => { const q = mesh(g, G.box, m || wall, x, y, z, w, h, dd); q.rotation.z = rz || 0; return q; };
    B(-9, 4.5, 0, 12, 9, 11); B(9, 4.5, 0, 12, 9, 11); B(0, 7.6, 0, 7, 3, 11); B(0, 2.6, -2.6, 6.2, 6.4, 5, dark); B(-9, 9.2, 0, 12.6, .5, 11.6, pale); B(9, 9.1, 0, 12.6, .5, 11.6, pale, -.03); [-1, 1].forEach(s => { B(s * 3.3, 3, 5.6, .7, 6.2, .8, pale); B(s * 15.4, 4.5, 5.2, .8, 9, .8, pale); }); B(0, 6.2, 5.6, 7.4, .7, .9, pale);
    [-12.4, -9, -5.8, 5.8, 9, 12.4].forEach((x, i) => { B(x, 5.6, 5.52, 2, 1.5, .12, i % 3 === 1 ? hot : dark); B(x, 2.6, 5.52, 2, 1.5, .12, dark); });
    // Cracks.
    [[-8, 7.8], [7.4, 8.2], [12, 6], [-13, 5.4]].forEach(([x, y], k) => { let a = x, b = y; for (let i = 0; i < 6; i++) { const dx = (i % 2 ? -.6 : .7) * (k % 2 ? -1 : 1), dy = -.72; const q = B(a + dx / 2, b + dy / 2, 5.58, .11, Math.hypot(dx, dy) + .08, .06, dark); q.rotation.z = Math.atan2(-dx, dy) + Math.PI; a += dx; b += dy; } });
    for (let i = 0; i < 16; i++) { const x = (rnd() - .5) * 30, q = B(Math.abs(x) < 5 ? x + 8 : x, .5, 6.6 + rnd() * 3.4, .6 + rnd() * 1.3, .6 + rnd(), .6 + rnd(), i % 3 ? wall : pale, rnd() * 2); q.rotation.y = rnd() * 3; } X.bake(g); g.children.forEach(q => { q.castShadow = q.receiveShadow = true; });
    // The tower leans and falls while the robot watches.
    const tw = new T.Group(); tw.position.set(-8, 9, -1); g.add(tw); mesh(tw, G.box, wall, 0, 5, 0, 5.4, 10, 5.4); mesh(tw, G.box, pale, 0, 10.2, 0, 6.2, .6, 6.2); mesh(tw, G.box, dark, 0, 7, 2.75, 3.6, 1.6, .1); mesh(tw, G.tube, pale, 0, 13, 0, .22, 5.4, .22); const beacon = mesh(tw, G.low, flat('#ff2f5e'), 0, 15.8, 0, .8); tw.children.forEach(q => { q.castShadow = true; });
    const smoke = []; for (let i = 0; i < (soft ? 3 : 20); i++) { const q = new T.Sprite(new T.SpriteMaterial({ map: softDot, color: i % 3 ? '#4d5470' : '#8b90a8', transparent: true, opacity: .5, depthWrite: false })); g.add(q); smoke.push(q); }
    const leaves = [-1, 1].map(s => mesh(g, G.box, mats.door, s * 1.5, 3, 5.4, 3, 6, .3)), beam = glow(g, '#bfe9ff', 0, 3, 5.9, 10, .7);
    return { g, tw, move(t, clock, fall) { tw.rotation.z = -.05 - fall * fall * .62; tw.position.y = 9 - fall * fall * 2.4; beacon.visible = clock % 1 < .5 && fall < .9; const o = at(t, 0, .9); leaves.forEach((q, i) => { q.position.x = (i ? 1 : -1) * (1.5 + o * 2.7); }); beam.material.opacity = .7 * o * (1 - at(t, 3, 6)); smoke.forEach((q, i) => { const u = (clock * .09 + i / smoke.length) % 1, k = i % 3; q.position.set([-8, 9, -5][k] + Math.sin(i * 3 + u * 3) * 1.6 + u * 5, [11, 9, 9.5][k] + u * 13, 0); q.scale.setScalar(2.4 + u * 8); q.material.opacity = .55 * Math.sin(u * 3.14); }); } };
  }
  function ending() {
    const s = stage('#0a1130', 60, 230), L = light(s, '#bcd8ff', '#5f8f4a', '#ffe6b8', 3.1, true), cam = new T.PerspectiveCamera(46, 1, .1, 420), H = 300;
    const core = hall(s); core.g.position.set(H, 0, 0); const virus = makeVirus(); core.g.add(virus); const boom = bits(s, soft ? 60 : 160, ['#ff2f5e', '#ffd23f', '#ffffff', '#6ff3ff']);
    const out = new T.Group(); s.add(out); const grow = garden(out), old = ruin(out);
    const me = actor(s, undefined, .62), pals = [['#ff8a5c', '#ffd9c2', '#fff06b'], ['#8f7bff', '#dcd4ff', '#6ff3ff'], ['#3ddc84', '#cffbe0', '#ffd23f']].map(p => actor(out, PLAIN(...p), .56)), pet = friend(s);
    pals.forEach((p, i) => { p.g.position.set(i - 1, 0, -17 - i * 1.4); }); const works = [0, 1, 2, 3].map(i => bits(out, soft ? 24 : 60, [['#ff5c8a', '#ffd23f'], ['#6ff3ff', '#ffffff'], ['#7dffb8', '#b07bff'], ['#ffb13d', '#ff7ad9']][i]));
    const A = 12, shots = [
      [6.5, V(H - 5, 2, 12), V(H - 2, 2.6, 10.5), V(H, 4.6, 0), V(H, 4, 0), 50],
      [A, V(H + 3, 1.7, 12), V(H + .4, 1.5, 19), V(H + 1, 1.7, 3), V(H, 1.6, 6), 46],
      [A + 6, V(2.6, 1.6, -5), V(6, 4.6, 5.5), V(0, 2, -16), V(0, 1.1, -4), 52],
      [A + 12.5, V(-6, 1.6, -3), V(-9.5, 6.5, -7), V(0, 1.4, 5), V(3, 3, 22), 56],
      [A + 19, V(1.6, 1.7, 9), V(2.4, 2.1, 12), V(0, 1.9, -10), V(-1.6, 4.6, -20), 52],
      [A + 25, V(-4.4, 1.5, 7), V(3.6, 1.9, 7.4), V(0, 1.2, 2.4), V(0, 1.2, 2.4), 46],
      [A + 34, V(0, 1.7, 7.6), V(0, 11, 20), V(0, 1.5, 0), V(0, 7.5, -14), 50]];
    const cues = [[.3, () => sound('hurt')], [4, () => sound('die')], [4.6, () => sound('power')], [6.6, () => me.act('cheer')], [8.8, () => sound('error')], [A, () => sound('power')], [A + 9.2, () => me.act('jump')], [A + 15.6, () => sound('land')], [A + 19.4, () => { pals.forEach((p, i) => p.act(['dance', 'cheer', 'jump'][i])); me.act('dance'); sound('ok'); }], [A + 22, () => { pals.forEach((p, i) => p.act(['cheer', 'jump', 'dance'][i])); me.act('cheer'); }], [A + 25.6, () => { me.act('wave'); pals.forEach(p => p.act('wave')); sound('power'); }], [A + 28.5, () => { pals.forEach(p => p.act('jump')); me.act('cheer'); }]]; let c = 0, was = -1;
    return { scene: s, cam, length: A + 34, title: [A + 27, ['You escaped!', 'لقد هربت!']], lines: [
      [.5, 'v', 'NO! MY BUGS! ALL FIXED!', 'لا! أخطائي! كلها أُصلحت!'], [4.9, 'l', 'The core is clean. You did it, R-067!', 'النواة نظيفة. لقد فعلتها يا R-067!'], [8.8, 'l', 'The old building is falling apart. Run!', 'المبنى القديم ينهار. اركض!'], [A + 2.4, 'u', 'Light! Real light!', 'ضوء! ضوء حقيقي!'], [A + 7, 'u', 'Is this a garden? It is so green!', 'هل هذه حديقة؟ إنها خضراء جداً!'], [A + 13, 'l', 'Twenty-five rooms. Every one fixed by you.', 'خمس وعشرون غرفة. كلها أصلحتها أنت.'], [A + 19.4, 'u', 'And everybody got out!', 'والجميع خرج بأمان!'], [A + 25.6, 's', 'The Lost Protocol was found. It was you.', 'وُجد البروتوكول المفقود. لقد كان أنت.']],
      update(t, dt, clock, still, tall) {
        while (c < cues.length && t >= cues[c][0]) cues[c++][1](); const n = direct(shots, t, cam, tall, still), inside = n < 2; core.g.visible = inside; out.visible = !inside; const p = me.g.position; me.walk = false;
        s.background.set(inside ? '#0a1130' : '#bfe3ff'); s.fog.color.set(inside ? '#0a1130' : '#cfe8f5'); s.fog.near = inside ? 40 : 45; s.fog.far = inside ? 90 : 170;
        if (inside) {
          if (was !== 0) { p.set(H + 1.8, 0, 6); me.g.rotation.y = Math.PI; was = 0; }
          const ill = 1 - at(t, 3.6, 5), shrink = at(t, 0, 4.2); L.set(.7 + (1 - ill) * .5, .6); core.spin(clock, ill, 1); virus.visible = t < 4.2; virus.position.set(Math.sin(clock * 50) * .12 * shrink, 4.6, 1.4); virus.scale.setScalar(.82 + Math.sin(clock * 30) * .08 * shrink - shrink * .25); virus.userData.spikes.rotation.y = clock * (1 + shrink * 9); virus.userData.mouth.scale.y = 1 + Math.sin(clock * 12) * .6; boom(H, 4.6, 1.4, t - 4.2, .8);
          if (t > 8.8) { me.go(H, 16, dt, 5.4); if (!still) cam.position.y += Math.sin(clock * 60) * .05; } else me.face(t > 6 ? .5 : Math.PI, dt);
        } else {
          const u = t - A; if (was !== 1) { p.set(0, 0, -16); me.g.rotation.y = 0; was = 1; } L.set(soft ? 1.6 : .42, soft ? 1.5 : 1); grow(clock); const fall = ease(at(u, 14.6, 17.2)); old.move(u, clock, fall); boom(-6, 6, -16, u - 16.8, 2.4); if (u > 16.6 && u < 17.6 && !still) cam.position.y += Math.sin(clock * 60) * .07;
          if (u < 12.5) { if (me.go(Math.sin(Math.min(p.z, 2.4) * .12) * 1.4, 2.4, dt, u < .8 ? 0 : 4.6)) me.face(.4 + Math.sin(clock * .8) * .5, dt); } else if (u < 19) me.face(Math.PI, dt); else me.face(0, dt);
          pals.forEach((q, i) => { q.walk = false; if (u > 11) { if (q.go([-2, 2, -3.4][i], [1.6, 1.4, 3.2][i], dt, 5.2)) q.face(u > 19 ? 0 : u > 13 ? Math.PI : 0, dt); } q.g.position.y = ground(q.g.position.x, q.g.position.z); q.g.visible = u > 11; }); p.y = ground(p.x, p.z);
          works.forEach((w, i) => { const v = u - 19.6 - i * .8, k = ((v % 3.2) + 3.2) % 3.2; w([-9, 8, -3, 12][i], [13, 15, 17, 12][i], -10, v > 0 ? k : -1, .7); if (v > 0 && k < dt) sound('coin'); });
        }
        pet.position.set(p.x + 1.05, p.y + 1.75 + Math.sin(clock * 2.4) * .12, p.z + .1); pet.rotation.y = me.g.rotation.y; L.d.position.set(p.x - 14, 24, p.z + 16); L.d.target.position.set(p.x, 0, p.z - 2); if (soft) LIT.me.value.set(me.g.position.x, me.g.position.y + 1.2, me.g.position.z + 1.6); [me, ...pals].forEach(a => { if (a.g.visible && (a === me || !inside)) a.who.update(clock * .75, dt, canvas, a.walk, true); });
      } };
  }
  /* ---------- How to play ---------- */
  // A side view of a small training room: the robot shows every move while the page shows the keys.
  function how(touch) {
    const s = stage('#16245c', 26, 80), L = light(s, '#cfe0ff', '#5a48a8', '#fff0d8', 2.6, true), cam = new T.PerspectiveCamera(44, 1, .1, 160);
    const slab = (x0, x1) => { const q = mesh(s, G.box, mats.floor, (x0 + x1) / 2, -.5, 0, x1 - x0, 1, 6); q.receiveShadow = true; mesh(s, G.box, mats.rim, (x0 + x1) / 2, .02, 3, x1 - x0, .08, .08); }; slab(-16, 1.1); slab(3.6, 34);
    mesh(s, G.box, mats.wall, 9, 5, -7, 60, 16, .4); mesh(s, G.box, flat('#ff6a2b'), 2.35, -1.3, 0, 2.6, .4, 6); glow(s, '#ff6a2b', 2.35, -.6, 0, 5, .7); const wall = X.codeWall(24, 9, 0); wall.g.scale.setScalar(.8); wall.g.position.set(4, 1, -2); s.add(wall.g);
    const spark = [mesh(s, new T.OctahedronGeometry(.32, 0), flat('#ffd23f'), 2.35, 2.5, 0, 1, 1.5, 1), mesh(s, new T.OctahedronGeometry(.32, 0), flat('#ffd23f'), -4, .9, 0, 1, 1.5, 1)], pop = bits(s, soft ? 24 : 60, ['#c77dff', '#ffd23f', '#ffffff']), yes = bits(s, soft ? 24 : 60, ['#3dffa2', '#ffffff']);
    const bug = new T.Group(), B = paint('#8b2bd6', { emissive: '#4a0f80' }); s.add(bug); mesh(bug, G.ball, B, 0, .42, 0, 1.1, .8, .9); mesh(bug, G.ball, mats.dark, -.5, .42, 0, .55, .5, .55); [-.13, .13].forEach(z => mesh(bug, G.low, mats.eye, -.72, .52, z, .16)); [-1, 1].forEach(q => [-.3, 0, .3].forEach(x => { mesh(bug, G.box, mats.dark, x, .14, q * .5, .08, .3, .08); }));
    const pc = new T.Group(); pc.position.set(17.7, 0, -1.3); s.add(pc); mesh(pc, G.box, mats.dark, 0, .6, 0, 1, 1.2, .6); mesh(pc, G.box, mats.dark, 0, 1.95, 0, 2.5, 1.6, .2); const lamp = flat('#ff3f6e'); mesh(pc, G.box, lamp, 0, 1.95, .11, 2.25, 1.35, .02); const ink = flat('#0a1130'); [[-.5, .3, .9], [-.3, 0, 1.3], [-.6, -.3, .7]].forEach(([x, y, w]) => mesh(pc, G.box, ink, x, 1.95 + y, .13, w, .13, .02)); const mark = mesh(pc, G.cone, mats.bad, 0, 3.2, 0, .5, .6, .5); mark.rotation.x = Math.PI;
    mesh(s, G.box, mats.wall, 22, 6.4, 0, 1, 5.4, 6); const doors = [-1, 1].map(q => mesh(s, G.box, mats.door, 22, 1.85, q * 1.5, .5, 3.7, 3)), beam = glow(s, '#7dffb8', 24, 2, 0, 11, 0);
    const me = actor(s, undefined, .62), pet = friend(s), p = me.g.position, path = [[0, -8], [1.4, -8], [4.6, .3], [5.8, .3], [6.7, 4.6], [8, 4.6], [9.6, 7.4], [10.6, 7.4], [10.95, 11.6], [12.4, 11.6], [13.9, 16.4], [23.6, 16.4], [26.4, 27.4]]; let last = -8, turn = 0;
    const X0 = t => { let i = 1; while (i < path.length - 1 && t > path[i][0]) i++; return mix(path[i - 1][1], path[i][1], at(t, path[i - 1][0], path[i][0])); };
    const K = (a, b) => (touch ? b : a).map(k => `<kbd>${k}</kbd>`).join(''), code = (w, ok) => `<pre class="${ok ? 'ok' : ''}">power = <mark>${w}</mark></pre>`;
    const card = (k, en, ar) => ({ html: k, text: [en, ar] });
    const cues = [[.3, () => me.act('wave')], [5.8, () => sound('jump')], [6.2, () => sound('coin')], [10.65, () => sound('pad')], [10.85, () => sound('squash')], [14.4, () => sound('open')], [17.4, () => sound('type')], [18.4, () => { sound('power'); me.act('cheer'); }], [21, () => sound('open')], [26.5, () => me.act('cheer')]]; let c = 0;
    return { scene: s, cam, length: 28,
      cards: [[.2, card(K(['←', '↑', '↓', '→', 'W A S D'], ['Left stick']), 'Move', 'تحرّك')], [4.9, card(K(['Space'], ['▲']), 'Jump', 'اقفز')], [8.6, card(K(['Shift'], ['▶▶']), 'Dash', 'اندفع')], [13, card(K(['E'], ['Use the computer']) + code('off'), 'Fix the code', 'أصلح الكود')], [17.4, card(K(['E'], ['Use the computer']) + code('on', 1), 'Fix the code', 'أصلح الكود')], [20.4, card(K(['Q'], ['Ask me']), 'Ask Unison', 'اسأل Unison')], [24.2, card('', 'Escape!', 'اهرب!')]],
      lines: [[.4, 'u', 'Hi, I am Unison! Here is how we escape. First: move.', 'مرحباً، أنا Unison! هكذا سنهرب. أولاً: تحرّك.'], [4.9, 'u', 'Jump over the lava. Hold the button to jump higher.', 'اقفز فوق الحمم. اضغط مطولاً لتقفز أعلى.'], [8.7, 'u', 'Dash into bugs to squash them.', 'اندفع نحو الحشرات لتسحقها.'], [13, 'u', 'A broken computer blocks the way. Open it, find the wrong part, change it.', 'حاسوب معطّل يسد الطريق. افتحه، جد الجزء الخطأ، وغيّره.'], [18.4, 'u', 'Good code opens the door!', 'الكود الصحيح يفتح الباب!'], [20.6, 'u', 'Lost? Ask me anything, any time. I am a real AI.', 'تائه؟ اسألني أي شيء في أي وقت. أنا ذكاء اصطناعي حقيقي.'], [24.3, 'u', 'Fix the code. Open the door. Escape. Let us go!', 'أصلح الكود. افتح الباب. اهرب. هيا بنا!']],
      update(t, dt, clock, still, tall) {
        while (c < cues.length && t >= cues[c][0]) cues[c++][1](); const x = X0(t), jump = at(t, 5.8, 6.7), ok = at(t, 18.4, 19.2); L.set(.75 + ok * .4, .7 + ok * .4); p.set(x, Math.sin(Math.PI * jump) * 1.9, 0); me.walk = dt > 0 && (x - last) / dt > .5; last = x;
        turn = t < 1.3 ? .15 : t > 14 && t < 18.3 ? 2.35 : t > 18.3 && t < 23.6 ? .35 : Math.PI / 2; me.face(turn, dt);
        const ask = at(t, 20.2, 21) * (1 - at(t, 23.8, 24.4)); pet.position.set(x - 1.1 + ask * 2.3, p.y * .6 + 1.75 + ask * .35 + Math.sin(clock * 2.4) * .12, .2 + ask * 1.7); pet.scale.setScalar(1 + ask * .5); pet.rotation.y = .5 - ask * .5;
        spark[0].visible = t < 6.2; spark[1].visible = x < -4.3; spark.forEach(q => { q.rotation.y = clock * 3; }); bug.visible = t < 10.85; bug.position.set(10 + Math.sin(clock * 3) * .25, Math.abs(Math.sin(clock * 9)) * .05, 0); pop(10, .6, 0, t - 10.85, .8); yes(17.7, 2.2, -.8, t - 18.4, .8);
        lamp.color.set(ok ? '#3dffa2' : clock % .8 < .6 ? '#ff3f6e' : '#8f1f3f'); mark.visible = !ok; mark.position.y = 3.2 + Math.sin(clock * 3.4) * .16; doors.forEach((q, i) => { q.position.z = (i ? 1 : -1) * (1.5 + ease(at(t, 18.8, 20)) * 2.8); }); beam.material.opacity = at(t, 18.8, 20) * .8;
        // The camera runs beside the robot and moves closer for the computer.
        const near = ease(at(t, 13, 14.6)), lead = Math.min(x, 21.5) + 1.3; if (Math.abs(cam.fov - (tall ? 62 : 44)) > .01) { cam.fov = tall ? 62 : 44; cam.updateProjectionMatrix(); }
        if (t > 24.4) { const e = ease(at(t, 24.4, 27.4)); cam.position.set(33 - e * 1.2, 2.6 - e * .5, 4.6 - e * 1.4); cam.lookAt(24 + e * 3, 2, 0); } else { cam.position.set(lead, 3.1 - near * .6, 10.5 - near * 2.8); cam.lookAt(lead - near * .3, 2.1, 0); } L.d.position.set(x - 6, 16, 12); L.d.target.position.set(x, 0, 0); if (soft) LIT.me.value.set(x, 1.4, 1.6); me.who.update(clock * .75, dt, canvas, me.walk, true);
      } };
  }
  return { intro, ending, how };
}
