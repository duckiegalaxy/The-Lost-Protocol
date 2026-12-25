/*
 * Module: Robo Goblet arena in 3D
 * Draws both teams' boards in one scene: side by side, or stacked on a phone.
 * It only reads TLP_GOBLET.board(), so what you see is exactly what was scored.
 * goblet.js falls back to a flat drawing when WebGL is missing.
 */
import * as T from '../vendor/three.module.min.js';

const COLOR = { wall: '#39425e', shut: '#ff7a1a', hazard: '#ff4a1c', warning: '#ffb020', toxic: '#6fbf2a', black: '#020205', ramp: '#7a6a55', charge: '#1fc8e8', check: '#c9d3e6', safe: '#2fbf7a', water: '#1668d8', '': '#59637f' };
const VICTIM = { green: '#37d67a', yellow: '#ffd23f', red: '#ff4d5e', critical: '#d14dff', golden: '#ffb800' };
const TEAM = ['#ff4655', '#2f8dff'];

export function mount(canvas) {
  // Without a graphics card the processor draws, with fewer pixels to stay quick.
  let gl, soft = false; const o = { canvas, antialias: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true };
  try { gl = new T.WebGLRenderer(o); } catch (e) { soft = true; gl = new T.WebGLRenderer({ ...o, antialias: false, failIfMajorPerformanceCaveat: false }); }
  gl.setPixelRatio(soft ? .8 : Math.min(devicePixelRatio || 1, 2)); gl.outputColorSpace = T.SRGBColorSpace;
  const scene = new T.Scene(); scene.background = new T.Color('#0a0c14');
  const cam = new T.PerspectiveCamera(26, 1, .1, 200), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  scene.add(new T.HemisphereLight('#bcd0ff', '#3a2a22', 2.1));
  const sun = new T.DirectionalLight('#fff1dc', 2.7); sun.position.set(-8, 18, 10); scene.add(sun);

  const mats = {}, geos = {};
  const mat = (c, glow) => mats[c + (glow || 0)] || (mats[c + (glow || 0)] = new T.MeshStandardMaterial({ color: c, roughness: .5, metalness: .15, emissive: glow ? c : '#000', emissiveIntensity: glow || 0 }));
  const box = (x, y, z) => geos['b' + [x, y, z]] || (geos['b' + [x, y, z]] = new T.BoxGeometry(x, y, z));
  const tube = (a, b, h, s) => geos['c' + [a, b, h, s]] || (geos['c' + [a, b, h, s]] = new T.CylinderGeometry(a, b, h, s || 20));
  const ball = r => geos['s' + r] || (geos['s' + r] = new T.SphereGeometry(r, 20, 14));
  const add = (g, geo, m, x, y, z) => { const o = new T.Mesh(geo, m); o.position.set(x || 0, y || 0, z || 0); g.add(o); return o; };

  // Four robots that can be told apart from above: dish, rescue box, power coil and shovel.
  function robot(type, team) {
    const g = new T.Group(), c = mat(TEAM[team]), dark = mat('#1a2033'), pale = mat('#eef2fb'), big = type === 'heavy' ? 1.2 : type === 'scout' ? .85 : 1;
    [-.27, .27].forEach(x => add(g, box(.16, .24, .74), dark, x, .13, 0));
    add(g, box(.46, .26, .6), c, 0, .32, 0); add(g, box(.36, .24, .3), pale, 0, .54, .08);
    add(g, box(.28, .12, .02), mat('#0a0f1c'), 0, .55, .24); [-.07, .07].forEach(x => add(g, ball(.032), mat('#7cf3ff', 1.4), x, .555, .25));
    if (type === 'scout') { const d = add(g, tube(.2, .03, .1), pale, 0, .82, 0); d.rotation.x = .7; add(g, tube(.02, .02, .18, 8), dark, 0, .7, 0); g.userData.spin = d; }
    if (type === 'rescue') { add(g, box(.34, .16, .24), pale, 0, .53, -.2); add(g, box(.2, .02, .06), mat('#ff3347', .5), 0, .62, -.2); add(g, box(.06, .02, .2), mat('#ff3347', .5), 0, .62, -.2); }
    if (type === 'support') { [0, .1, .2].forEach(y => add(g, tube(.14, .14, .05), mat('#38e0ff', .9), 0, .5 + y, -.2)); }
    if (type === 'heavy') { const s = add(g, box(.74, .26, .06), mat('#ffb020'), 0, .18, .46); s.rotation.x = -.25; }
    const load = add(g, ball(.13), mat('#fff', .3), 0, .78, -.2); load.visible = false; g.userData.load = load;
    const off = add(g, new T.TorusGeometry(.42, .03, 8, 24), mat('#b46bff', 1), 0, .06, 0); off.rotation.x = Math.PI / 2; off.visible = false; g.userData.off = off;
    g.scale.setScalar(big * 1.6); return g;
  }
  function person(type) {
    const g = new T.Group(), c = mat(VICTIM[type], .35), skin = mat('#f2c39b');
    const b = add(g, new T.CapsuleGeometry(.12, .24, 6, 12), c, 0, .14, 0); b.rotation.z = Math.PI / 2; add(g, ball(.11), skin, .3, .15, 0);
    const mark = new T.Group(); mark.position.y = .85; g.add(mark);
    if (type === 'golden') add(mark, new T.OctahedronGeometry(.24), mat(VICTIM.golden, .8)); else { add(mark, box(.32, .1, .1), mat(VICTIM[type], .9)); add(mark, box(.1, .32, .1), mat(VICTIM[type], .9)); }
    g.scale.setScalar(1.3); g.userData.mark = mark; return g;
  }

  let world = null, boards = [], play = null, tall = false;
  const M = new T.Matrix4(), Q = new T.Quaternion(), P = new T.Vector3(), Z = new T.Vector3(), tint = new T.Color(), black = new T.Color('#10131f');
  function load(p) {
    if (world) { scene.remove(world); world.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); }
    play = p; world = new T.Group(); scene.add(world); const { map } = p, n = map.n;
    boards = [p.red, p.blue].map((run, team) => {
      const g = new T.Group(); world.add(g);
      const pos = i => [i % n - (n - 1) / 2, ((i / n) | 0) - (n - 1) / 2];
      add(g, box(n + .7, .3, n + .7), mat('#171c2c'), 0, -.32, 0);
      [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(([x, z]) => add(g, z ? box(n + .9, .16, .16) : box(.16, .16, n + .9), mat(TEAM[team], .9), x * (n + .75) / 2, -.1, z * (n + .75) / 2));
      const tiles = new T.InstancedMesh(new T.BoxGeometry(.96, 1, .96), new T.MeshStandardMaterial({ roughness: .75 }), n * n); tiles.frustumCulled = false; g.add(tiles);
      // Props that never move.
      const props = [], prop = (i, o) => { const [x, z] = pos(i); o.position.x = x; o.position.z = z; g.add(o); props.push([i, o]); return o; };
      map.floor.forEach(i => {
        const k = map.kind[i], o = new T.Group();
        if (k === 'charge') { add(o, tube(.3, .34, .08), mat('#1fc8e8', .7), 0, .06, 0); add(o, tube(.05, .05, .7), mat('#d9f7ff', .4), -.34, .35, -.34); add(o, ball(.1), mat('#1fc8e8', 1.4), -.34, .74, -.34); }
        else if (k === 'check') { add(o, tube(.26, .3, .1, 6), mat('#e8eefb', .3), 0, .07, 0); }
        else if (k === 'debris') [[-.18, .16, .1, .3], [.2, .13, -.12, .26], [0, .34, -.02, .22]].forEach(([x, y, z, r]) => { const s = add(o, new T.DodecahedronGeometry(r), mat('#8b7f74'), x, y, z); s.rotation.set(x * 9, y * 7, z * 5); });
        else if (k === 'safe') { const own = i === map.starts[team], c = mat(own ? TEAM[team] : '#2fdb8a', .7); const ring = add(o, new T.TorusGeometry(.38, .045, 8, 28), c, 0, .05, 0); ring.rotation.x = Math.PI / 2; add(o, box(.07, .03, .36), c, -.12, .04, 0); add(o, box(.07, .03, .36), c, .12, .04, 0); add(o, box(.24, .03, .07), c, 0, .04, 0); }
        else if (k === 'ramp') { const s = add(o, box(.86, .1, .9), mat('#96815f'), 0, .1, 0); s.rotation.x = -.18; }
        else return;
        prop(i, o);
      });
      const water = new Set(map.events.filter(e => e.type === 'flood').flatMap(e => e.tiles)), fires = map.floor.filter(i => map.harmAt[i] < 1e6 && !water.has(i)).map(i => { const o = new T.Group(); [[-.2, .1, .42], [.18, -.1, .5], [0, .2, .34]].forEach(([x, z, h]) => add(o, new T.ConeGeometry(.12, h, 8), mat('#ff8a1f', 1.1), x, h / 2, z)); return [i, prop(i, o)]; });
      // Orange emergency lights at two corners.
      const lamps = [[-1, -1], [1, 1]].map(([x, z]) => { const l = new T.PointLight('#ff7a1a', 26, n * .9, 1.6); l.position.set(x * n / 2, 1.8, z * n / 2); g.add(l); add(g, tube(.09, .12, 1.5), mat('#2a3148'), l.position.x, .6, l.position.z); add(g, ball(.2), mat('#ff8a1f', 1.6), l.position.x, 1.45, l.position.z); return l; });
      const people = map.victims.map(v => { const o = person(v.type); g.add(o); return o; }), bots = run.bots.map(b => { const o = robot(b.type, team); g.add(o); return o; });
      return { g, run, pos, tiles, props, water, fires, lamps, people, bots, tick: -1 };
    });
    size();
  }

  function paint(b, t, state) {
    const { map } = play, n = map.n;
    for (let i = 0; i < n * n; i++) {
      const k = b.water.has(i) && state.tile(i) === 'hazard' ? 'water' : state.tile(i), seen = state.seen(i), [x, z] = b.pos(i), high = k === 'wall' ? .8 : k === 'shut' ? .62 : k === 'black' ? .02 : .12;
      P.set(x, high / 2 - .12, z); Z.set(1, high, 1); b.tiles.setMatrixAt(i, M.compose(P, Q, Z));
      tint.set(COLOR[k] === undefined ? COLOR[''] : COLOR[k]); if (!seen) tint.lerp(black, k === 'wall' ? .5 : .82);
      b.tiles.setColorAt(i, tint);
    }
    b.tiles.instanceMatrix.needsUpdate = true; if (b.tiles.instanceColor) b.tiles.instanceColor.needsUpdate = true;
    b.props.forEach(([i, o]) => { o.visible = state.seen(i) && !(map.kind[i] === 'debris' && !state.tile(i)); });
    b.fires.forEach(([i, o]) => { o.visible = state.seen(i) && state.tile(i) === 'hazard'; });
  }

  // `t` may be between two ticks; robots glide, everything else changes on whole ticks.
  function draw(t, now) {
    if (!play) return;
    const tick = Math.min(play.map.end, Math.floor(t)), part = t - tick, beat = calm ? 0 : now / 1000;
    boards.forEach(b => {
      const s = TLP_GOBLET.board(play.map, b.run, tick), next = TLP_GOBLET.board(play.map, b.run, Math.min(play.map.end, tick + 1));
      if (b.tick !== tick) { paint(b, tick, s); b.tick = tick; }
      s.bots.forEach((r, k) => {
        const o = b.bots[k], q = next.bots[k], A = b.pos(r.a), B = b.pos(r.b), C = b.pos(q.a), D = b.pos(q.b);
        const x0 = A[0] + (B[0] - A[0]) * r.k, z0 = A[1] + (B[1] - A[1]) * r.k, x1 = C[0] + (D[0] - C[0]) * q.k, z1 = C[1] + (D[1] - C[1]) * q.k;
        // Robots on one tile stand side by side.
        const side = (k - (s.bots.length - 1) / 2) * .34;
        o.position.set(x0 + (x1 - x0) * part + side, .02, z0 + (z1 - z0) * part + side * .6);
        const dx = x1 - x0 || B[0] - A[0], dz = z1 - z0 || B[1] - A[1];
        if (dx || dz) { const want = Math.atan2(dx, dz), d = Math.atan2(Math.sin(want - o.rotation.y), Math.cos(want - o.rotation.y)); o.rotation.y += d * .25; }
        o.rotation.z = r.act === 'lost' ? .5 : 0; o.userData.load.visible = r.load > 0; o.userData.off.visible = !r.on && r.act !== 'lost';
        if (o.userData.spin) o.userData.spin.rotation.y = beat * 3;
      });
      s.victims.forEach((v, k) => { const o = b.people[k], [x, z] = b.pos(v.at); o.visible = v.state === 'here' && s.seen(v.at); o.position.set(x, .02, z); o.userData.mark.rotation.y = beat * 1.6; o.userData.mark.position.y = .85 + Math.sin(beat * 3 + k) * .06; });
      b.lamps.forEach((l, k) => { l.intensity = 20 + 14 * Math.sin(beat * 4 + k * Math.PI); });
      b.fires.forEach(([i, o]) => { if (o.visible) o.scale.y = 1 + Math.sin(beat * 9 + i) * .22; });
    });
    if (!calm) world.rotation.y = Math.sin(now / 6000) * .035;
    gl.render(scene, cam);
  }
  function size() {
    const w = canvas.clientWidth || 300, h = canvas.clientHeight || 200; gl.setSize(w, h, false); cam.aspect = w / h; tall = cam.aspect < 1.05;
    if (!play) return;
    const n = play.map.n, gap = n / 2 + .9;
    boards.forEach((b, k) => { b.g.position.set(tall ? 0 : (k ? gap : -gap), 0, tall ? (k ? gap : -gap) : 0); });
    // Step back until both boards fit.
    const wide = (tall ? n + 1.6 : 2 * n + 3.4) / 2, deep = (tall ? 2 * n + 3.4 : n + 1.6) / 2, tan = Math.tan(cam.fov * Math.PI / 360), lean = tall ? .32 : .62;
    const far = Math.max(wide / (tan * cam.aspect) + deep * lean, deep * Math.cos(lean) / tan + deep * Math.sin(lean)) * 1.02;
    cam.position.set(0, far * Math.cos(lean), far * Math.sin(lean)); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix();
  }
  return { load, draw, size, drop() { gl.dispose(); gl.forceContextLoss(); } };
}
