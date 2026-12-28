/*
 * Module: 3D World, Character and Mission Stage
 * Draws the player's avatar as a live 3D character that watches the pointer,
 * reacts to clicks and explains the interface. It also draws the toy world
 * behind the page and mirrors the mission track as floating 3D platforms.
 * The mission engine is never modified from here: the stage only reads the
 * classes and CSS variables that pages/webgame.js already writes on #track.
 * Without WebGL nothing is replaced and the original 2D interface stays.
 */

import * as T from './vendor/three.module.min.js';

const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
const osCalm = matchMedia('(prefers-reduced-motion: reduce)');
const still = () => osCalm.matches || !!(window.TLP && TLP.FX && TLP.FX.get());
const arabic = () => !!(window.TLP_ARABIC && TLP_ARABIC.isActive());
const lerp = (a, b, k) => a + (b - a) * k;
const ease = k => 1 - Math.pow(1 - k, 3);
const pointer = { x: innerWidth / 2, y: innerHeight / 2 };

/* ---------- Colours ---------- */
// Theme colours use color-mix(), which three.js cannot parse, so the browser
// paints one pixel and the result is read back.
const px = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
// Each reading makes the browser restyle the page, so answers are kept until the theme or place changes.
let cssKey = '', cssSeen = {}, probe = null;
function css(name) {
  const key = [document.documentElement, document.body].map(e => [...e.attributes].map(a => a.name + a.value).join()).join();
  if (key !== cssKey) { cssKey = key; cssSeen = {}; }
  return (cssSeen[name] = cssSeen[name] || readCss(name)).clone();
}
function readCss(name) {
  if (!probe) { probe = document.createElement('i'); probe.hidden = true; document.body.appendChild(probe); }
  probe.style.cssText = 'display:none;color:var(' + name + ')';
  px.clearRect(0, 0, 1, 1);
  px.fillStyle = getComputedStyle(probe).color;
  px.fillRect(0, 0, 1, 1);
  const d = px.getImageData(0, 0, 1, 1).data;
  return new T.Color().setRGB(d[0] / 255, d[1] / 255, d[2] / 255, T.SRGBColorSpace);
}

/* ---------- Views: one canvas, one scene, drawn only while visible ---------- */
const views = [];
// Slow machines (frames that keep arriving late) get a lite version:
// a still world behind the page, fewer extra pixels, 15 frames a second.
let lite = false, late = 0, lastFrame = 0;
// soft: the browser has no graphics card to use (often "graphics acceleration" is off in its settings), so the
// processor draws. The world behind the page is then drawn sharply once and stays still, which leaves the time for
// the characters; if it is still too slow, they are drawn less often.
let soft = false, slow = 0;
const tooSlow = () => { try { return sessionStorage.getItem('tlp-flat') === '1'; } catch (e) { return false; } };
// Characters keep their 3D picture and are only drawn less often. A mission board has to answer at once, so it goes flat.
function easeOff() {
  if (views.some(v => v.board)) try { sessionStorage.setItem('tlp-flat', '1'); } catch (e) {}
  views.forEach(v => { if (v.board) v.swap(true); else v.gap = Math.min(500, Math.max(62, v.gap) * 2); });
}
function makeRenderer(canvas, board) {
  // Smooth edges cost the processor more than half its speed on a mission board, so only the other pictures get them.
  const o = { canvas, alpha: true, antialias: !(soft && board), powerPreference: 'low-power', failIfMajorPerformanceCaveat: !soft };
  if (board && tooSlow()) throw new Error('This computer draws the flat board.');
  if (soft) return new T.WebGLRenderer(o);
  try { return new T.WebGLRenderer(o); } catch (e) {
    const r = new T.WebGLRenderer({ ...o, antialias: !board, failIfMajorPerformanceCaveat: false });
    soft = true; goLite(); setTimeout(tellSoft, 4000);
    return r;
  }
}
// Says once how to get the full picture back. A card that was only busy for a moment needs no message.
function tellSoft() {
  if (document.body.dataset.own3d) return; // that page has its own message
  try { if (localStorage.getItem('tlp-soft-told')) return; } catch (e) {}
  if ($('#intro, #cine, #installBox[open]') || document.body.classList.contains('in-game')) return setTimeout(tellSoft, 3000);
  const test = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
  if (test) { const x = test.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); return; }
  const box = document.createElement('div');
  box.id = 'softTip'; box.setAttribute('role', 'status');
  box.innerHTML = '<div><b>Make the 3D smoother</b><p>Graphics acceleration is off in this browser. Open its Settings, search for graphics acceleration, turn it on, then restart the browser.</p></div><button type="button">OK</button>';
  $('button', box).onclick = () => { try { localStorage.setItem('tlp-soft-told', '1'); } catch (e) {} box.remove(); };
  document.body.appendChild(box);
}
function goLite() {
  if (lite) return;
  lite = true; document.documentElement.classList.add('b3-lite');
  views.forEach(v => { v.gap = v.canvas.id === 'b3World' ? 1000 : 62; v.size(); });
}
function makeView(canvas, fov, tick, maxFps) {
  // Without any WebGL this throws, and the page keeps its 2D interface.
  const renderer = makeRenderer(canvas, !maxFps);
  // Asking the graphics card for compile errors freezes the page, and the scenes are fixed.
  renderer.debug.checkShaderErrors = false;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(fov, 1, .1, 120);
  const v = { board: !maxFps && canvas.closest('.game-stage'), canvas, renderer, scene, camera, tick, on: false, last: 0, t: 0, drawn: 0, gap: lite ? 62 : maxFps ? 1000 / maxFps - 4 : 0, resized: null };
  const size = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    // Character-sized pictures are drawn with extra pixels and scaled down, so their
    // edges stay clean on every screen. Page-sized ones are capped to protect speed.
    const dpr = devicePixelRatio || 1, small = w * h < 6e5;
    renderer.setPixelRatio(soft ? 1 : small ? Math.min(Math.max(dpr, Math.sqrt(1.4e6 / (w * h))), lite ? Math.max(1.5, Math.min(dpr, 2)) : Math.min(3, Math.max(2, dpr * 1.25)))
      : lite ? 1 : Math.min(dpr, maxFps ? 1 : 2, Math.max(1, Math.sqrt(5e6 / (w * h)))));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (v.resized) v.resized();
    v.last = v.drawn = 0;
  };
  v.size = size;
  v.ro = new ResizeObserver(size); v.ro.observe(canvas);
  v.io = new IntersectionObserver(e => { v.on = e[e.length - 1].isIntersecting; }); v.io.observe(canvas);
  // The graphics card can drop a picture at any time (sleep, driver restart, low memory):
  // show the flat page meanwhile, and come back when the browser gives the picture back.
  const swap = gone => { const c = canvas.closest('.game-stage'); v.gone = gone; canvas.style.display = gone ? 'none' : ''; if (c) c.classList.toggle('stage3d', !gone); if (!gone) { if (v.relight) v.relight(); size(); } };
  v.swap = swap;
  canvas.addEventListener('webglcontextlost', () => swap(true));
  canvas.addEventListener('webglcontextrestored', () => setTimeout(swap, 0, false));
  views.push(v);
  size();
  return v;
}
function lights(v) {
  const room = new T.Scene(), g = new T.BoxGeometry();
  room.background = new T.Color('#141a2b');
  // Each row: position x y z, size x y z, brightness of one studio light panel.
  [[0, 6, 0, 8, .2, 8, 5], [-6, 2, 3, .2, 6, 5, 3], [6, 2, 1, .2, 5, 5, 2.4], [0, 2, 7, 5, 2, .2, 1.6]].forEach(b => {
    const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: new T.Color(b[6], b[6], b[6]) }));
    m.position.set(b[0], b[1], b[2]); m.scale.set(b[3], b[4], b[5]); room.add(m);
  });
  v.relight = () => {
    const pm = new T.PMREMGenerator(v.renderer);
    v.scene.environment = pm.fromScene(room, .03).texture;
    pm.dispose();
  };
  v.relight();
  const key = new T.DirectionalLight('#ffffff', 1.6); key.position.set(3, 6, 6);
  const rimA = new T.PointLight(css('--a'), 40, 30), rimB = new T.PointLight(css('--b'), 40, 30);
  rimA.position.set(-4, 3, -3); rimB.position.set(4, 2, -3);
  v.scene.add(key, rimA, rimB, new T.AmbientLight('#8fa4d8', .5));
}
let tapped = 0;
['pointerdown', 'pointerup', 'keydown'].forEach(n => addEventListener(n, () => { tapped = performance.now(); }, { capture: true, passive: true }));
let looping = false;
function run() { if (!looping) { looping = true; requestAnimationFrame(loop); } }
function loop(now) {
  requestAnimationFrame(loop);
  const wait = now - lastFrame; lastFrame = now;
  if (document.hidden) { late = 0; return; }
  // The intro, the story and the live arena cover the page, so only the view inside them is drawn.
  const live = $('#liveOv:not([hidden]) .arena > canvas'), cover = $('#cine') || $('#intro:not(.out)') || (live && live.parentNode);
  const calm = still();
  // 40 more late frames (under 25 a second) than good ones means this device is struggling.
  if (!lite && wait < 1000) { late = Math.max(0, late + (wait > 40 ? 1 : -1)); if (late > 40) goLite(); }
  // Under 10 pictures a second for a while: draw less often.
  if (soft && wait < 1000 && (slow = Math.max(0, slow + (wait > 100 ? 1 : -1))) > 40) { slow = 0; easeOff(); }
  for (let i = views.length - 1; i >= 0; i--) {
    const v = views[i];
    if (cover && !cover.contains(v.canvas)) continue;
    // Reduced effects: the picture refreshes four times a second with time frozen.
    if (soft && v.drawn > 2 && v.canvas.id === 'b3World') continue;
    if (v.gone || !v.on || now - v.last < (calm ? 250 : v.gap)) continue;
    const dt = calm ? 0 : Math.min(.05, (now - v.last) / 1000);
    v.last = now; v.t += dt;
    // A tap comes first: the 3D waits a moment so the button can answer at once.
    if (now - tapped < 90 && !v.busy) continue;
    if (v.warm && now < v.until && [...v.warm].some(m => { const p = v.renderer.properties.get(m).currentProgram; return p && !p.isReady(); })) continue;
    v.tick(v.t, dt, calm);
    // First picture: the card prepares the scene in the background, so moving between pages stays smooth.
    if (!v.warm) { v.warm = v.renderer.compile(v.scene, v.camera); v.until = now + 1500; continue; }
    v.until = 0;
    // A frame can fail while the graphics context starts up; skip it instead of stopping the picture.
    try { v.renderer.render(v.scene, v.camera); v.drawn++; } catch (e) {}
  }
}

/* ---------- Shapes ---------- */
// Rounded box: a sphere pushed out towards a cube. Higher n means squarer.
function pillow(w, h, d, n) {
  const few = window.TLP_3D && TLP_3D.coarse, g = new T.SphereGeometry(1, few === 2 ? 16 : few ? 28 : 56, few === 2 ? 12 : few ? 20 : 40), p = g.attributes.position; n = n || 4;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 1 / Math.pow(Math.pow(Math.abs(x), n) + Math.pow(Math.abs(y), n) + Math.pow(Math.abs(z), n), 1 / n);
    p.setXYZ(i, x * k * w / 2, y * k * h / 2, z * k * d / 2);
  }
  g.computeVertexNormals();
  return g;
}
const toy = (c, o) => new T.MeshPhysicalMaterial(Object.assign({ color: c, roughness: .32, metalness: .12, clearcoat: .8, clearcoatRoughness: .2 }, o));
const lamp = (c, k) => new T.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: k || 1.6, roughness: .4 });
function add(parent, geo, mat, x, y, z, rx, ry, rz) {
  const m = new T.Mesh(geo, mat);
  m.position.set(x || 0, y || 0, z || 0); m.rotation.set(rx || 0, ry || 0, rz || 0);
  parent.add(m);
  return m;
}
const pivot = (parent, x, y, z) => { const g = new T.Group(); g.position.set(x, y, z); parent.add(g); return g; };
const free = root => root.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } });

/* ---------- Character ---------- */
const EARS = { cat: 'point', fox: 'point', tiger: 'round', panda: 'round', dog: 'flop', horse: 'point', bunny: 'long', axolotl: 'gill', dragon: 'horn', giraffe: 'stalk' };
function ears(head, kind, main, tip, glow) {
  [-1, 1].forEach(s => {
    if (kind === 'point') { add(head, new T.ConeGeometry(.26, .52, 4), main, s * .48, .72, 0, 0, Math.PI / 4, -s * .22); add(head, new T.ConeGeometry(.14, .32, 4), tip, s * .48, .69, .1, 0, Math.PI / 4, -s * .22); }
    else if (kind === 'round') { add(head, new T.SphereGeometry(.25, 28, 20), main, s * .56, .58, 0); add(head, new T.SphereGeometry(.15, 28, 20), tip, s * .56, .59, .14); }
    else if (kind === 'flop') add(head, pillow(.26, .72, .3, 3), main, s * .8, .16, .02, 0, 0, s * .22);
    else if (kind === 'long') { add(head, new T.CapsuleGeometry(.13, .62, 8, 24), main, s * .32, 1, 0, 0, 0, -s * .14); add(head, new T.CapsuleGeometry(.065, .46, 8, 24), tip, s * .33, 1, .1, 0, 0, -s * .14); }
    else if (kind === 'gill') [-.5, 0, .5].forEach(a => add(head, new T.CapsuleGeometry(.055, .34, 8, 24), tip, s * .9, .12 + a * .5, 0, 0, 0, s * (a - Math.PI / 2)));
    else if (kind === 'horn') add(head, new T.ConeGeometry(.13, .5, 28), glow, s * .42, .74, 0, -.25, 0, -s * .35);
    else if (kind === 'stalk') { add(head, new T.CapsuleGeometry(.045, .34, 8, 24), main, s * .34, .78, 0, 0, 0, -s * .25); add(head, new T.SphereGeometry(.11, 28, 20), glow, s * .4, 1.02, 0); }
    else add(head, new T.CylinderGeometry(.2, .2, .14, 24), tip, s * .8, .02, 0, 0, 0, Math.PI / 2);
  });
}
function hat(head, id, main, tip, glow) {
  const gold = toy('#ffc93c', { metalness: .8, roughness: .22 }), dark = toy('#1b1f33'), red = toy('#ef4565');
  if (id === 'cap') { add(head, new T.SphereGeometry(.62, 28, 14, 0, 6.3, 0, 1.5), red, 0, .34, 0); add(head, new T.CylinderGeometry(.42, .42, .06, 28), red, 0, .42, .5); }
  else if (id === 'beanie' || id === 'bucket') { add(head, new T.SphereGeometry(.66, 28, 14, 0, 6.3, 0, 1.5), tip, 0, .3, 0); if (id === 'beanie') add(head, new T.SphereGeometry(.14, 28, 20), red, 0, 1, 0); else add(head, new T.CylinderGeometry(.66, .86, .16, 32), tip, 0, .4, 0); }
  else if (id === 'crown') { add(head, new T.CylinderGeometry(.46, .4, .24, 28), gold, 0, .72, 0); for (let i = 0; i < 6; i++) add(head, new T.ConeGeometry(.1, .28, 28), gold, Math.sin(i * 1.047) * .4, .95, Math.cos(i * 1.047) * .4); }
  else if (id === 'halo') return add(head, new T.TorusGeometry(.46, .055, 18, 56), lamp('#ffe27a', 2), 0, 1.02, 0, Math.PI / 2);
  else if (id === 'wizard') { add(head, new T.CylinderGeometry(.82, .82, .06, 36), toy('#6d4be0'), 0, .6, 0); add(head, new T.ConeGeometry(.48, 1, 28), toy('#6d4be0'), 0, 1.1, 0, 0, 0, .1); }
  else if (id === 'tophat') { add(head, new T.CylinderGeometry(.68, .68, .06, 32), dark, 0, .6, 0); add(head, new T.CylinderGeometry(.42, .4, .58, 32), dark, 0, .9, 0); add(head, new T.CylinderGeometry(.425, .425, .12, 32), red, 0, .7, 0); }
  else if (id === 'phones') { add(head, new T.TorusGeometry(.82, .06, 18, 56, Math.PI), dark, 0, .06, 0); [-1, 1].forEach(s => add(head, new T.CylinderGeometry(.27, .27, .2, 24), red, s * .84, .02, 0, 0, 0, Math.PI / 2)); }
  else if (id === 'horns') [-1, 1].forEach(s => add(head, new T.ConeGeometry(.12, .42, 28), red, s * .4, .7, .1, 0, 0, -s * .4));
  else if (id === 'visor') add(head, pillow(1.3, .3, .3, 5), new T.MeshPhysicalMaterial({ color: '#22e0ff', transparent: true, opacity: .4, roughness: .1 }), 0, .1, .62);
  else if (id === 'bow') [-1, 1].forEach(s => add(head, new T.ConeGeometry(.15, .3, 28), red, s * .15, -.68, .42, 0, 0, s * Math.PI / 2));
  else if (id === 'prop') { const p = pivot(head, 0, .86, 0); add(p, new T.BoxGeometry(.9, .03, .14), red); add(head, new T.CylinderGeometry(.03, .03, .24, 8), dark, 0, .74, 0); return p; }
  else if (id === 'band') add(head, pillow(1.68, .22, 1.3, 3.6), red, 0, .36, 0);
  else if (id === 'flower') { const q = pivot(head, .5, .66, .3); for (let i = 0; i < 6; i++) add(q, new T.SphereGeometry(.11, 28, 20), toy('#ff8fc4'), Math.cos(i * 1.047) * .15, Math.sin(i * 1.047) * .15, 0); add(q, new T.SphereGeometry(.1, 28, 20), gold, 0, 0, .06); }
  else if (id === 'laurel') for (let i = 0; i < 14; i++) { const a = .5 + i / 13 * 5.28; add(head, pillow(.13, .34, .08, 2), gold, Math.sin(a) * .7, .62, Math.cos(a) * .52, 0, a, .5); }
  else if (id === 'sprout') { const green = toy('#4ade80'); add(head, new T.CylinderGeometry(.035, .05, .42, 10), toy('#16a34a'), 0, .8, 0); [-1, 1].forEach(s => add(head, pillow(.46, .2, .12, 2), green, s * .22, 1.06, 0, 0, 0, s * .45)); }
  else if (id === 'cloud') { const white = toy('#f1f6ff', { clearcoat: 0, roughness: .9 }); [[0, 0, .34], [-.36, -.06, .24], [.36, -.07, .26], [.12, .14, .24]].forEach(b => add(head, new T.SphereGeometry(b[2], 28, 20), white, b[0], 1.02 + b[1], 0)); }
  else if (id === 'bulb') { add(head, new T.CylinderGeometry(.13, .1, .2, 18), dark, 0, .74, 0); add(head, new T.SphereGeometry(.27, 24, 18), lamp('#ffe27a', 1.1), 0, 1.04, 0); }
  else if (id === 'planet') { add(head, new T.SphereGeometry(.3, 28, 20), toy('#fb923c'), 0, 1.06, 0); add(head, new T.TorusGeometry(.48, .045, 18, 56), toy('#c4b5fd'), 0, 1.06, 0, 1.25, .3, 0); }
  else { add(head, new T.CylinderGeometry(.03, .04, .3, 10), main, 0, .74, 0); return add(head, new T.SphereGeometry(.11, 28, 20), glow, 0, .94, 0); }
  return null;
}

/* The Nexus Crew in 3D: the same characters as CREW in js/tlp-avatar.js.
 * hat: height offset and size of a worn hat. face: y, z and size of the face.
 * limbs and torso: false when the character has its own.
 * make() adds the meshes and returns an optional function called every frame. */
const flat = c => toy(c, { flatShading: true, roughness: .18 });
const CREW = {
  loopi: { hat: [.02, .78], face: [0, .6, .84], make(k) {
    add(k.head, pillow(1.3, 1.24, 1.16, 2.3), k.flow);
    const ring = pivot(k.head, 0, 0, 0);
    add(ring, new T.TorusGeometry(.93, .13, 18, 56, 5.2), k.tip);
    add(ring, new T.ConeGeometry(.27, .46, 20), k.third, Math.cos(5.35) * .93, Math.sin(5.35) * .93, 0, 0, 0, 5.35);
    return t => { ring.rotation.z = t * 1.3; };
  } },
  varra: { hat: [.3, .74], face: [-.12, .69, .84], make(k) {
    add(k.head, pillow(1.38, .86, 1.16, 4.4), k.main, 0, -.17, 0);
    const glass = add(k.head, pillow(1.56, 1.36, 1.32, 4), new T.MeshPhysicalMaterial({ color: k.pal[1], transparent: true, opacity: .26, roughness: .05, clearcoat: 1, depthWrite: false }));
    glass.renderOrder = 1;
    add(k.head, new T.CylinderGeometry(.6, .6, .24, 36), k.third, 0, .74, 0);
    const cube = add(k.head, pillow(.27, .27, .27, 6), k.glow, .22, .42, .1);
    return t => { cube.position.y = .43 + Math.sin(t * 2) * .07; cube.rotation.set(t * .7, t, 0); };
  } },
  forka: { hat: [.34, .6], face: [-.02, .6, .86], make(k) {
    const g = pillow(1.95, 1.6, 1.15, 1.45), p = g.attributes.position, col = new Float32Array(p.count * 3), a = new T.Color(k.pal[0]), b = new T.Color(k.pal[1]);
    for (let i = 0; i < p.count; i++) (p.getX(i) < 0 ? a : b).toArray(col, i * 3);
    g.setAttribute('color', new T.BufferAttribute(col, 3));
    add(k.head, g, toy('#ffffff', { vertexColors: true }));
    [-1, 1].forEach(s => {
      const way = new T.QuadraticBezierCurve3(new T.Vector3(s * .2, .55, 0), new T.Vector3(s * .28, 1.08, 0), new T.Vector3(s * .78, 1.02, 0));
      add(k.head, new T.TubeGeometry(way, 18, .1, 12), s < 0 ? k.main : k.tip);
    });
    const yes = add(k.head, new T.SphereGeometry(.2, 24, 18), k.glow, -.86, 1.02, 0), no = add(k.head, new T.OctahedronGeometry(.25), lamp(k.pal[2], 1), .88, 1.02, 0);
    // The two answers light up in turn, like a condition being checked.
    return t => { const on = Math.sin(t * 2) > 0; yes.scale.setScalar(on ? 1.25 : .9); no.scale.setScalar(on ? .9 : 1.25); no.rotation.y = t * 1.5; };
  } },
  stakk: { hat: [.22, .72], face: [.04, .62, .76], make(k) {
    const low = add(k.head, pillow(1.6, .48, 1.16, 5), k.tip, -.04, -.5, 0), mid = add(k.head, pillow(1.6, .66, 1.18, 5), k.main, .04, .06, 0), up = add(k.head, pillow(1.2, .42, .96, 5), k.third, -.08, .62, 0, 0, 0, .1);
    for (let i = 0; i < 3; i++) add(up, new T.CylinderGeometry(.09, .09, .08, 18), k.tip, (i - 1) * .3, .22, 0);
    return t => { low.position.x = -.04 + Math.sin(t * 1.7) * .05; up.position.x = -.08 + Math.sin(t * 1.7 + 2) * .07; up.position.y = .62 + Math.abs(Math.sin(t * 2.2)) * .07; mid.rotation.y = Math.sin(t * .9) * .03; };
  } },
  snag: { hat: [.04, .86], face: [0, .63, .95], make(k) {
    add(k.head, pillow(1.6, 1.32, 1.22, 2.5), k.main);
    const leaves = [-1, 1].map(s => { const q = pivot(k.head, s * .34, .5, 0); q.rotation.z = -s * .62; add(q, pillow(.42, .92, .16, 2), k.third, 0, .42, 0); return q; });
    const lens = pivot(k.head, .27, .1, .74), gold = toy('#ffc93c', { metalness: .85, roughness: .2 });
    add(lens, new T.TorusGeometry(.29, .055, 18, 56), gold);
    add(lens, new T.CircleGeometry(.28, 32), new T.MeshPhysicalMaterial({ color: '#dff8ff', transparent: true, opacity: .2, roughness: .05 })).renderOrder = 3;
    add(lens, new T.CapsuleGeometry(.055, .38, 8, 24), toy('#c2410c'), .37, -.37, 0, 0, 0, Math.PI / 4);
    [-1, 0, 1].forEach(i => add(k.head, new T.CapsuleGeometry(.018, .13, 4, 8), toy('#3f6212'), -.46 + i * .1, .43 - i * .01, .47, -.7, 0, .3 * i));
    return t => { leaves.forEach((q, i) => { q.rotation.x = Math.sin(t * 2.6 + i) * .14; }); };
  } },
  octabit: { hat: [.12, .92], face: [.04, .9, .92], torso: false, limbs: false, make(k) {
    const jelly = toy(k.pal[0], { transparent: true, opacity: .93 });
    add(k.head, new T.SphereGeometry(.88, 40, 24, 0, Math.PI * 2, 0, 1.95), jelly);
    [[-.4, .6, .5, .1], [.46, .62, .42, .075], [.2, .8, .3, .05]].forEach(d => add(k.head, new T.SphereGeometry(d[3], 28, 20), k.tip, d[0], d[1], d[2]));
    for (let i = 0; i < 9; i++) add(k.head, new T.SphereGeometry(.2, 28, 20), jelly, Math.sin(i * .698) * .7, -.34, Math.cos(i * .698) * .7);
    // Eight arms, one bit each. The two outer ones wave with the usual reactions.
    const bits = [], arms = [];
    for (let i = 0; i < 8; i++) {
      const a = -1.45 + i * .414, side = i === 0 ? k.armL : i === 7 ? k.armR : null, q = side ? pivot(side, 0, .3, 0) : pivot(k.body, Math.sin(a) * .5, 1.36, Math.cos(a) * .42 - .1);
      if (!side) { arms.push(q); q.rotation.z = Math.sin(a) * .42; }
      add(q, new T.CapsuleGeometry(.085, .92, 8, 24), i % 2 ? k.main : k.tip, 0, -.5, 0);
      bits.push(add(q, new T.SphereGeometry(.14, 28, 20), new T.MeshStandardMaterial({ color: '#1b2338', emissive: k.pal[2], emissiveIntensity: 0, roughness: .3 }), 0, -1.04, 0));
    }
    return t => {
      const n = Math.floor(t * 2.5) % 256;
      bits.forEach((b, i) => { b.material.emissiveIntensity = n >> (7 - i) & 1 ? 2.4 : 0; });
      arms.forEach((q, i) => { q.rotation.x = Math.sin(t * 2.2 + i * .9) * .2; });
    };
  } },
  nullo: { hat: [.12, .84], face: [-.02, .76, .9], dark: true, torso: false, limbs: false, make(k) {
    add(k.head, pillow(1.64, 1.5, 1.36, 2.3), k.main);
    add(k.head, pillow(1.24, 1, .4, 2.4), toy('#05070f', { roughness: .6 }), 0, -.02, .52);
    add(k.head, new T.TorusGeometry(.6, .05, 18, 56), k.tip, 0, -.02, .64).scale.y = .82;
    const cloak = add(k.body, new T.CylinderGeometry(.3, .66, .86, 9, 1), flat(k.pal[0]), 0, .84, 0);
    for (let i = 0; i < 9; i++) add(cloak, new T.ConeGeometry(.2, .34, 4), k.main, Math.sin(i * .698) * .5, -.55, Math.cos(i * .698) * .5, Math.PI);
    const bits = [];
    for (let i = 0; i < 9; i++) bits.push(add(k.head, new T.BoxGeometry(1, 1, 1), i % 3 ? k.tip : k.glow));
    // Pixels peel off the hood, drift away and disappear.
    return t => { k.body.position.y += .12 + Math.sin(t * 1.8) * .07; bits.forEach((b, i) => { const u = (t * .3 + i / 9) % 1; b.position.set(.5 + u * .75 + Math.sin(i * 5) * .12, .45 + u * .75 + Math.cos(i * 7) * .16, Math.sin(i * 3) * .3); b.scale.setScalar(.16 * (1 - u) + .001); b.rotation.set(u * 2, u * 3, 0); }); };
  } },
  kernox: { hat: [.12, .74], face: [-.02, .8, .84], torso: false, make(k) {
    add(k.head, new T.IcosahedronGeometry(.88, 1), flat(k.pal[0])).scale.set(1, .9, .92);
    const two = flat(k.pal[1]), three = flat(k.pal[2]);
    const shards = [[0, .16, .8, three], [.7, .13, .62, two], [-.7, .13, .62, two], [1.5, .11, .42, three], [-1.5, .11, .42, three]].map(s => { const q = pivot(k.head, 0, 0, -.12); q.rotation.z = s[0]; add(q, new T.ConeGeometry(s[1] * 1.7, s[2], 5), s[3], 0, .92, 0); return q; });
    add(k.body, new T.IcosahedronGeometry(.56, 0), flat(k.pal[0]), 0, .78, 0).scale.set(1, .95, .8);
    add(k.body, new T.OctahedronGeometry(.27), k.glow, 0, .8, .4).scale.z = .6;
    return t => { shards.forEach((q, i) => { q.children[0].position.y = .92 + Math.sin(t * 2 + i * 1.3) * .05; }); };
  } }
};

/* Outfits and pets. Clothes that wrap the body share one tinted shell. */
const CLOTH = { hoodie: '#6366f1', vest: '#f59e0b', overalls: '#2563eb', jersey: '#ef4565', apron: '#f8fafc', tux: '#1b1f33', keys: '#252b40', circuit: '#0b3b36' };
function outfit(body, id, glow) {
  const g = pivot(body, 0, 0, 0);
  if (CLOTH[id]) {
    const cloth = toy(CLOTH[id], { clearcoat: .1, roughness: .7 }), at = (geo, mat, x, y, z) => add(g, geo, mat, x, y, z === undefined ? .46 : z);
    add(g, pillow(1.1, id === 'overalls' || id === 'apron' ? .62 : .8, .88, 3.4), cloth, 0, id === 'overalls' || id === 'apron' ? .64 : .78, 0);
    if (id === 'tux') { at(pillow(.34, .62, .1, 4), toy('#ffffff'), 0, .8, .42); [-1, 1].forEach(s => add(g, new T.ConeGeometry(.09, .18, 28), toy('#ef4565'), s * .09, 1.08, .5, 0, 0, s * Math.PI / 2)); }
    else if (id === 'keys') for (let i = 0; i < 9; i++) at(pillow(.19, .15, .1, 6), i === 4 ? glow : toy('#e8edf8'), (i % 3 - 1) * .24, .98 - Math.floor(i / 3) * .2);
    else if (id === 'circuit') { [-.28, 0, .28].forEach((x, i) => { at(new T.BoxGeometry(.03, .34 + i * .06, .03), lamp('#34ffc6', 2), x, .8); at(new T.SphereGeometry(.05, 12, 10), lamp('#ffe27a', 2), x, 1 + i * .03); }); }
    else if (id === 'jersey') at(new T.BoxGeometry(.12, .4, .04), toy('#ffffff'), 0, .78);
    else if (id === 'hoodie') { at(pillow(.5, .22, .1, 4), toy('#818cf8'), 0, .6); add(g, new T.TorusGeometry(.42, .13, 18, 56), cloth, 0, 1.18, -.04, Math.PI / 2); }
    else [-1, 1].forEach(s => at(new T.BoxGeometry(.1, .4, .04), cloth, s * .26, 1));
  } else if (id === 'scarf' || id === 'bandana') {
    const red = toy(id === 'scarf' ? '#ef4565' : '#f59e0b', { clearcoat: 0, roughness: .8 });
    add(g, new T.TorusGeometry(.44, .12, 18, 56), red, 0, 1.2, 0, Math.PI / 2);
    if (id === 'scarf') add(g, pillow(.2, .52, .1, 4), red, .24, .94, .46, 0, 0, .12); else add(g, new T.ConeGeometry(.3, .4, 3), red, 0, 1, .42, 0, 0, Math.PI);
  } else if (id === 'cape' || id === 'galaxy') {
    const cloth = toy(id === 'cape' ? '#dc2645' : '#2a1360', { side: T.DoubleSide, clearcoat: .2 });
    const c = add(g, new T.CylinderGeometry(.5, .86, 1.15, 28, 1, true, Math.PI * .56, Math.PI * .88), cloth, 0, .66, 0);
    if (id === 'galaxy') for (let i = 0; i < 14; i++) { const a = Math.PI * (.62 + (i * .37 % 1) * .76), y = (i * .29 % 1) - .5, r = .7 - y * .34; add(c, new T.SphereGeometry(.028, 8, 6), lamp(i % 3 ? '#ffffff' : '#f0abfc', 2), Math.sin(a) * r, y, Math.cos(a) * r); }
    add(g, new T.TorusGeometry(.42, .07, 18, 56), cloth, 0, 1.2, 0, Math.PI / 2);
  } else if (id === 'backpack') { add(g, pillow(.8, .84, .44, 4), toy('#f08a24'), 0, .82, -.56); add(g, pillow(.52, .32, .16, 4), toy('#ffc93c'), 0, .68, -.8); [-1, 1].forEach(s => add(g, new T.TorusGeometry(.32, .045, 18, 56, Math.PI), toy('#8a4b12'), s * .34, .86, .1, 0, Math.PI / 2)); }
  else if (id === 'wings') {
    // Two curly brackets, open to the sides.
    const wings = [-1, 1].map(s => {
      const q = pivot(g, s * .5, 1, -.42), P = (x, y) => new T.Vector3(s * x, y, 0);
      const way = new T.CatmullRomCurve3([P(.1, .8), P(.42, .72), P(.5, .36), P(.56, .1), P(.86, 0), P(.56, -.1), P(.5, -.36), P(.42, -.72), P(.1, -.8)]);
      add(q, new T.TubeGeometry(way, 48, .075, 10), lamp('#7df9ff', 1.2)); return q;
    });
    return t => { wings.forEach((q, i) => { q.rotation.y = (i ? 1 : -1) * (.15 + Math.sin(t * 5) * .3); }); };
  }
  return null;
}
// The pet floats beside the character and is painted from its 2D artwork.
function petSprite(root, id) {
  const art = id && id !== 'none' && window.TLP_AVATAR && TLP_AVATAR.petSvg && TLP_AVATAR.petSvg(id);
  if (!art) return null;
  const s = new T.Sprite(new T.SpriteMaterial({ transparent: true, opacity: 0 })), img = new Image();
  s.position.set(-1.2, .5, .5); s.scale.setScalar(.85); root.add(s);
  img.onload = () => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 512; cv.getContext('2d').drawImage(img, 0, 0, 512, 512);
    const m = new T.CanvasTexture(cv); m.colorSpace = T.SRGBColorSpace;
    s.material.map = m; s.material.opacity = 1; s.material.needsUpdate = true;
  };
  img.src = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="40.5 46.5 14 14">' + art + '</svg>');
  return s;
}

// Every reaction is a small function of progress k (0 to 1) that edits the pose.
const ACTS = {
  wave: [1.5, (k, p) => { p.ar = 2.5 + Math.sin(k * 22) * .35; p.hz = -.12; }],
  jump: [.8, (k, p) => { const u = Math.sin(k * Math.PI); p.y += u * .75; p.sq = 1 + Math.sin(k * Math.PI * 2) * .14; p.al = p.ar = 1 + u * 1.4; p.leg = u * .5; }],
  spin: [.9, (k, p) => { p.ry += ease(k) * Math.PI * 2; p.y += Math.sin(k * Math.PI) * .35; p.al = p.ar = 1.3; }],
  dance: [2.4, (k, p) => { const s = Math.sin(k * 30); p.rz = s * .14; p.y += Math.abs(s) * .16; p.al = 1.5 + s; p.ar = 1.5 - s; p.hz = -s * .16; }],
  nod: [.6, (k, p) => { p.hx += Math.sin(k * Math.PI * 4) * .2; }],
  shake: [.8, (k, p) => { p.hy += Math.sin(k * 26) * .4 * (1 - k); p.al = p.ar = .1; }],
  cheer: [1.8, (k, p) => { const u = Math.abs(Math.sin(k * Math.PI * 3)); p.y += u * .5; p.al = p.ar = 2.5 + Math.sin(k * 30) * .25; p.sq = 1 + (u - .5) * .12; }],
  think: [1.6, (k, p) => { const u = Math.sin(k * Math.PI); p.arx = -2.1 * u; p.hz = .16 * u; p.hx -= .12 * u; }],
  point: [1.5, (k, p) => { const u = Math.min(1, Math.sin(k * Math.PI) * 2); p.al = lerp(.25, 1.5, u); p.alx = -.5 * u; p.hz = .08 * u; }],
  sad: [1.6, (k, p) => { const u = Math.sin(k * Math.PI); p.hx += .38 * u; p.sq = 1 - .07 * u; p.al = p.ar = .08; }],
  poke: [.55, (k, p) => { p.sq = 1 - Math.sin(k * Math.PI * 3) * .22 * (1 - k); }]
};
// The animation the player chose for their character, repeated for as long as nothing else happens.
const LOOPS = {
  idle: (t, p) => { p.y += .05 + Math.sin(t * 1.9) * .05; p.rz = Math.sin(t * .95) * .035; p.hz = -p.rz; },
  wiggle: (t, p) => { const s = Math.sin(t * 4.5); p.rz = s * .12; p.hz = -s * .1; p.y += Math.abs(s) * .1; p.al = .6 + s * .3; p.ar = .6 - s * .3; },
  spin: (t, p) => { const k = Math.min(1, t % 3 / 1.1), u = Math.sin(k * Math.PI); p.ry += ease(k) * Math.PI * 2; p.y += u * .25; p.al += u; p.ar += u; },
  pulse: (t, p) => { const u = .5 + Math.sin(t * 3) * .5; p.glow = .6 + u * 2.4; p.sc = 1 + u * .05; },
  float: (t, p) => { p.y += .24 + Math.sin(t * 1.7) * .16; p.rz = Math.sin(t * .85) * .08; p.al += .3; p.ar += .3; p.leg = .15; },
  blink: (t, p) => { p.shut = t % .8 < .14; p.hz = Math.sin(t * 1.4) * .06; },
  dance: (t, p) => { const s = Math.sin(t * 6); p.rz = s * .14; p.y += Math.abs(s) * .16; p.al = 1.5 + s; p.ar = 1.5 - s; p.hz = -s * .16; },
  sway: (t, p) => { p.rz = Math.sin(t * 1.6) * .13; p.hz = p.rz * .6; },
  zoom: (t, p) => { p.sc = 1.04 + Math.sin(t * 2.4) * .1; },
  rocket: (t, p) => { p.y += .3 + Math.sin(t * 4.5) * .2; p.rz = Math.sin(t * 2.2) * .07; p.al = p.ar = .1; p.glow = 2; },
  hop: (t, p) => { const u = Math.abs(Math.sin(t * 3.4)); p.y += u * .4; p.sq = 1 + (u - .5) * .14; p.al = p.ar = .4 + u * .8; },
  wave: (t, p) => { const u = Math.max(0, Math.min(1, Math.sin(t * 1.6) * 3)); p.ar = lerp(p.ar, 2.5 + Math.sin(t * 9) * .35, u); p.hz = -.12 * u; },
  bubble: (t, p) => { p.sc = 1 + Math.max(0, Math.sin(t * 4)) * .1; },
  laser: (t, p) => { p.hy += Math.sin(t * 1.3) * .35; p.glow = 2 + Math.sin(t * 3.5) * 1.6; },
  glitch: (t, p) => { if (t % 1.6 < .3) { p.x = Math.sin(t * 90) * .08; p.ry += Math.sin(t * 70) * .2; p.glow = 2.5; } },
  moon: (t, p) => { p.y += .4 + Math.sin(t * 1.1) * .24; p.rz = Math.sin(t * .8) * .18; p.al = p.ar = .9; p.leg = .25; },
  fire: (t, p) => { p.glow = 2 + Math.sin(t * 11) * .7 + Math.sin(t * 17) * .5; p.sc = 1.02 + Math.sin(t * 4.8) * .03; p.y += .06 + Math.sin(t * 2.4) * .06; },
  bop: (t, p) => { const u = Math.abs(Math.sin(t * 4)); p.y += u * .12; p.sq = 1 + (u - .5) * .12; p.hx += u * .14; }
};
const FACE = { cheer: 'happy', jump: 'happy', dance: 'happy', wave: 'happy', spin: 'happy', sad: 'sad', shake: 'sad', poke: 'wow', think: 'think' };

// look: optional fixed avatar settings. Without it the player's own avatar is used.
// A head material with a bright band of light that flows through it, like water moving inside the head.
function flowing(mat) {
  const u = { value: 0 };
  mat.onBeforeCompile = sh => {
    sh.uniforms.uFlow = u;
    sh.fragmentShader = 'uniform float uFlow;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float flow = sin(vViewPosition.y * 4.5 + vViewPosition.x * 2.5 - uFlow * 2.4) * .5 + .5;
      totalEmissiveRadiance += diffuseColor.rgb * smoothstep(.5, .95, flow) * .6;`);
  };
  mat.userData.flow = u;
  return mat;
}
function makeCharacter(look) {
  const root = new T.Group();
  let flowU, body, head, armL, armR, legL, legR, top, tail, faceTex, core, extra, wear, pet, skin, shine, own, faceKey = '', act = null, talkUntil = 0, blinkAt = 2, lx = 0, ly = 0;
  const cv = document.createElement('canvas'); cv.width = 768; cv.height = 528;
  const c = cv.getContext('2d'); c.scale(3, 3); // drawn at three times its 256 x 176 layout

  function build() {
    free(root); root.clear(); faceKey = '';
    const av = window.TLP_AVATAR, cfg = look || (av ? av.get() : {}), kit = CREW[cfg.animal] || ANIMAL_KIT[cfg.animal];
    skin = !!kit && !kit.dark;
    const pal = cfg.pal || (av && av.palette(cfg.b)) || ['#35c9e8', '#67e8f9', '#fde047'];
    const main = toy(pal[0]), tip = toy(pal[1]), glow = lamp(pal[2], 1.3), dark = toy('#0a1122', { roughness: .12 });
    const flow = flowing(toy(pal[0])); flowU = flow.userData.flow;
    shine = glow; own = LOOPS[cfg.anim] || LOOPS.idle;
    body = pivot(root, 0, 0, 0);
    core = null;
    if (!kit || kit.torso !== false) {
      add(body, pillow(1.02, .9, .8, 3.4), main, 0, .78, 0);
      add(body, pillow(.66, .56, .2, 3.4), tip, 0, .78, .34);
      core = add(body, new T.SphereGeometry(.17, 24, 18), glow, 0, .8, .44);
    }
    legL = pivot(body, -.26, .42, 0); legR = pivot(body, .26, .42, 0);
    const limbs = !kit || kit.limbs !== false;
    if (limbs) [legL, legR].forEach(l => { add(l, new T.CapsuleGeometry(.14, .12, 8, 24), main, 0, -.12, 0); add(l, pillow(.4, .22, .54, 3), tip, 0, -.31, .07); });
    armL = pivot(body, -.52, 1.04, 0); armR = pivot(body, .52, 1.04, 0);
    if (limbs) [armL, armR].forEach(a => { add(a, new T.CapsuleGeometry(.12, .34, 8, 24), main, 0, -.26, 0); add(a, new T.SphereGeometry(.19, 28, 20), tip, 0, -.56, 0); });
    head = pivot(body, 0, 1.82, 0);
    extra = null;
    if (kit) extra = kit.make({ head, body, armL, armR, main, tip, glow, flow, third: toy(pal[2]), pal });
    else {
      add(head, pillow(1.62, 1.26, 1.24, 3.6), flow);
      add(head, pillow(1.28, .88, .3, 4.5), dark, 0, 0, .54);
    }
    faceTex = new T.CanvasTexture(cv); faceTex.colorSpace = T.SRGBColorSpace; faceTex.anisotropy = 8;
    const at = kit ? kit.face : [0, .705, 1];
    const plate = add(head, new T.PlaneGeometry(1.14, .78), new T.MeshBasicMaterial({ map: faceTex, transparent: true, toneMapped: false, depthWrite: false }), 0, at[0], at[1]);
    plate.scale.setScalar(at[2]); plate.renderOrder = 2;
    if (!kit) ears(head, EARS[cfg.animal], main, tip, glow);
    let peg = head;
    // Hats that sit on top follow the height of each head; the others stay level with the face.
    if (kit) { const low = /phones|visor|bow|band/.test(cfg.hat); peg = pivot(head, 0, low ? 0 : kit.hat[0], 0); peg.scale.setScalar(low ? .98 : kit.hat[1]); }
    top = kit && (!cfg.hat || cfg.hat === 'none') ? null : hat(peg, cfg.hat, main, tip, glow);
    wear = outfit(body, cfg.gear, glow); pet = petSprite(root, cfg.pet); if (top) top.userData.y = top.position.y;
    tail = null;
    if (EARS[cfg.animal] && !/axolotl|giraffe/.test(cfg.animal)) { tail = pivot(body, 0, .55, -.38); add(tail, cfg.animal === 'bunny' ? new T.SphereGeometry(.2, 28, 20) : new T.CapsuleGeometry(.1, .6, 8, 24), tip, 0, .22, -.2, -.7); }
  }
  function draw(mood, open, talk, dx, dy) {
    const key = [mood, open, talk, Math.round(dx * 8), Math.round(dy * 8)].join();
    if (key === faceKey) return;
    faceKey = key;
    c.clearRect(0, 0, 256, 176);
    c.fillStyle = c.strokeStyle = skin ? '#0b1220' : '#eafcff'; c.shadowColor = '#7ae9ff'; c.shadowBlur = skin ? 0 : 40; c.lineCap = 'round'; c.lineWidth = 13;
    const X = dx * 16, Y = dy * 10;
    [-1, 1].forEach(s => {
      const x = 128 + s * 52 + X, y = 72 + Y;
      c.beginPath();
      if (mood === 'happy') { c.arc(x, y + 12, 22, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); }
      else if (!open) { c.moveTo(x - 17, y); c.lineTo(x + 17, y); c.stroke(); }
      else if (mood === 'sad') { c.ellipse(x, y + 6, 15, 17, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(x - 20, y - 24 - s * 7); c.lineTo(x + 20, y - 24 + s * 7); c.lineWidth = 8; c.stroke(); c.lineWidth = 13; }
      else { const w = mood === 'wow'; c.ellipse(x, y, w ? 23 : 17, w ? 27 : mood === 'think' && s > 0 ? 13 : 24, 0, 0, 7); c.fill();
        if (skin) { c.fillStyle = '#fff'; c.beginPath(); c.arc(x + 6, y - 9, 5.5, 0, 7); c.fill(); c.fillStyle = '#0b1220'; } }
    });
    c.lineWidth = 9; c.beginPath();
    const mx = 128 + X * .7, my = 128 + Y * .6;
    if (talk) { c.ellipse(mx, my, 17, 5 + talk * 5, 0, 0, 7); c.fill(); }
    else if (mood === 'wow') { c.arc(mx, my, 9, 0, 7); c.stroke(); }
    else if (mood === 'sad') { c.arc(mx, my + 16, 18, Math.PI * 1.2, Math.PI * 1.8); c.stroke(); }
    else { c.arc(mx, my - 14, mood === 'happy' ? 25 : 19, Math.PI * .2, Math.PI * .8); c.stroke(); }
    faceTex.needsUpdate = true;
  }
  build();
  let box = null, boxAt = 0;
  return {
    root, build,
    act(name) { if (!still() && ACTS[name]) act = { name, k: 0 }; },
    talk(ms) { talkUntil = performance.now() + ms; },
    // canvas: used to aim the head at the pointer. walk: limbs swing while travelling.
    // steady: a game character. It ignores the pointer and stands still when it is not walking.
    update(t, dt, canvas, walk, steady) {
      // Measuring the page on every picture is slow; four times a second is enough to aim the eyes.
      if (!box || t - boxAt > .25 || t < boxAt) { box = canvas.getBoundingClientRect(); boxAt = t; }
      const r = box, calm = !dt, fixed = calm || steady;
      const tx = Math.max(-1, Math.min(1, (pointer.x - r.left - r.width / 2) / (innerWidth * .4)));
      const ty = Math.max(-1, Math.min(1, (pointer.y - r.top - r.height * .4) / (innerHeight * .5)));
      lx = fixed ? 0 : lerp(lx, tx, Math.min(1, dt * 7)); ly = fixed ? 0 : lerp(ly, ty, Math.min(1, dt * 7));
      const p = { y: 0, ry: lx * .22, rz: 0, hx: ly * .28, hy: lx * .55, hz: 0, al: .25 + Math.sin(t * 2) * .06, ar: .25 + Math.sin(t * 2 + 1) * .06, alx: 0, arx: 0, leg: 0, sq: 1 + Math.sin(t * 2.4) * .014, x: 0, sc: 1, glow: 1, shut: false };
      let mood = '';
      if (walk) { const s = Math.sin(t * 20); p.alx = s * .9; p.arx = -s * .9; p.leg = s * .7; }
      else if (steady) { p.al = p.ar = .25; p.sq = 1 + Math.sin(t * 2.4) * .006; } else if (!act && !calm) own(t, p);
      if (act) {
        const a = ACTS[act.name]; act.k += dt / a[0];
        if (act.k >= 1 || calm) act = null; else { a[1](act.k, p); mood = FACE[act.name] || ''; }
      }
      body.position.set(p.x, p.y, 0); body.rotation.set(0, p.ry, p.rz);
      body.scale.set((2 - p.sq) * p.sc, p.sq * p.sc, (2 - p.sq) * p.sc); shine.emissiveIntensity = 1.3 * p.glow;
      head.rotation.set(p.hx, p.hy, p.hz); head.position.y = 1.82 + (steady ? 0 : Math.sin(t * 2.4) * .02);
      armL.rotation.set(p.alx, 0, -p.al); armR.rotation.set(p.arx, 0, p.ar);
      legL.rotation.x = p.leg; legR.rotation.x = -p.leg;
      if (core) core.scale.setScalar(1 + Math.sin(t * 3.4) * .1);
      if (flowU) flowU.value = t;
      if (extra) extra(t);
      if (wear) wear(t);
      if (pet) { pet.position.y = .5 + Math.sin(t * 2.6) * .1; pet.material.rotation = Math.sin(t * 1.9) * .1; }
      if (tail) tail.rotation.z = Math.sin(t * 4) * .35;
      if (top) { top.position.y = top.userData.y + Math.sin(t * 3) * .02; if (top.type === 'Group') top.rotation.y = t * 9; }
      if (t > blinkAt + .13) blinkAt = t + 1.6 + Math.random() * 3;
      const talking = !calm && performance.now() < talkUntil;
      draw(mood, !(p.shut || t > blinkAt), talking ? 1 + Math.round(Math.abs(Math.sin(t * 13)) * 2) : 0, lx, ly);
    }
  };
}

// Animals get the same kind of 3D kit as the Nexus Crew: a glossy head, dark crew-style eyes,
// a ring that turns round the head, and the details that make each species recognisable.
const ANIMAL_DETAIL = {
  cat(k) { [-1, 1].forEach(s => [0, .16].forEach(dy => add(k.head, new T.CapsuleGeometry(.02, .6, 6, 12), k.glow, s * .66, .14 - dy, .66, 0, 0, Math.PI / 2 + s * .1))); },
  dog(k) { add(k.head, new T.SphereGeometry(.13, 24, 18), toy('#0b1220', { roughness: .2 }), 0, .18, .68); },
  fox(k) { [-1, 1].forEach(s => add(k.head, new T.SphereGeometry(.22, 24, 18), k.tip, s * .62, -.22, .42)); },
  panda(k) { [-1, 1].forEach(s => add(k.head, new T.SphereGeometry(.24, 24, 18), toy('#0b1220', { roughness: .3 }), s * .32, .2, .6, 0, 0, 0)); },
  tiger(k) { [-.34, 0, .34].forEach((x, i) => add(k.head, pillow(.14, .34, .18, 2), k.tip, x, .58 - Math.abs(i - 1) * .06, .3, 0, 0, x * .6)); },
  horse(k) { [-.5, -.1, .3].forEach((z, i) => add(k.head, pillow(.36, .3, .36, 2), k.tip, 0, .6 + i * .05, z - .3)); },
  dragon(k) { [-.5, 0, .5].forEach(z => add(k.head, new T.ConeGeometry(.12, .38, 16), k.glow, 0, .7, z - .1, 0, 0, 0)); },
  bunny() {}, giraffe() {}, axolotl() {}
};
const ANIMAL_KIT = {};
Object.keys(ANIMAL_DETAIL).forEach(id => {
  ANIMAL_KIT[id] = { hat: [.1, .8], face: [0, .66, .9], make(k) {
    add(k.head, pillow(1.6, 1.26, 1.22, 3.6), k.flow);
    ears(k.head, EARS[id], k.main, k.tip, k.glow);
    ANIMAL_DETAIL[id](k);
    const ring = pivot(k.head, 0, .05, 0);
    add(ring, new T.TorusGeometry(.98, .045, 14, 56), k.glow);
    return t => { ring.rotation.z = t * 1.1; };
  } };
});
// The fixed look of one crew member in its own colours.
const crewLook = id => { const c = window.TLP_AVATAR && TLP_AVATAR.crew && TLP_AVATAR.crew[id]; return c && { animal: id, b: 'blue', pal: c.pal, gear: 'none', hat: 'none', pet: 'none' }; };

/* ---------- Hosts: places the character can stand and speak ---------- */
const hosts = [];
const activeHost = () => hosts.find(h => h.view.on);
function bubble(parent) {
  const b = document.createElement('div');
  b.className = 'b3-say'; b.hidden = true;
  parent.appendChild(b);
  return b;
}
// en/ar: the line in both languages. announce: only read out what the player asked for.
function say(en, ar, actName, announce) {
  const h = activeHost();
  if (!h) return;
  const text = arabic() ? (ar || TLP_ARABIC.t(en) || en) : en, b = h.bubble;
  if (announce) b.setAttribute('aria-live', 'polite'); else b.removeAttribute('aria-live');
  b.dir = /[؀-ۿ]/.test(text) ? 'rtl' : 'ltr';
  b.hidden = false; b.textContent = text;
  b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
  clearTimeout(h.timer);
  h.timer = setTimeout(() => { b.hidden = true; }, Math.max(3200, text.length * 75));
  h.who.talk(Math.min(2600, text.length * 38));
  if (actName) h.who.act(actName);
}

// A pedestal with orbiting rings and code cubes, used for the large heroes.
function heroHost(holder, zoom, look, again) {
  try { heroView(holder, zoom, look); $$('.b3-flat', holder).forEach(e => e.remove()); } catch (e) {
    // The graphics card can be busy for a while: show the flat robot meanwhile and keep trying.
    $$('.b3-canvas', holder).forEach(c => c.remove()); again = again || 0;
    if (!$('.b3-flat', holder) && window.TLP_AVATAR) { const f = document.createElement('div'); f.className = 'b3-flat'; f.innerHTML = TLP_AVATAR.svg(look || TLP_AVATAR.get(), 240); holder.appendChild(f); }
    if (again < 8) setTimeout(heroHost, 2500, holder, zoom, look, again + 1);
  }
}
function heroView(holder, zoom, look) {
  const canvas = document.createElement('canvas');
  canvas.className = 'b3-canvas'; canvas.setAttribute('aria-hidden', 'true');
  holder.appendChild(canvas);
  const who = makeCharacter(look), rings = [], cubes = [];
  const v = makeView(canvas, 32, (t, dt) => {
    who.update(t, dt, canvas);
    rings.forEach((r, i) => { r.rotation.z = t * (i ? -.5 : .35); });
    cubes.forEach((q, i) => {
      const a = t * .45 + i * Math.PI * 2 / cubes.length;
      q.position.set(Math.cos(a) * 2.35, 1.35 - Math.sin(a) * .95 + Math.sin(t * 1.3 + i * 2) * .12, Math.sin(a) * 1.5);
      q.rotation.set(t * .6 + i, t * .8, 0);
    });
    v.camera.position.x = lerp(v.camera.position.x, (pointer.x / innerWidth - .5) * 1.3, dt * 3);
    v.camera.lookAt(0, 1.38, 0);
  }, 30);
  lights(v);
  v.camera.position.set(0, 2.2, 8.5 / zoom);
  const a = css('--a'), b = css('--b');
  add(v.scene, new T.CylinderGeometry(1.35, 1.6, .22, 6), toy('#141a2e', { metalness: .6 }), 0, -.13, 0, 0, Math.PI / 6);
  add(v.scene, new T.TorusGeometry(1.42, .035, 8, 6), lamp(a, 2.2), 0, -.02, 0, Math.PI / 2);
  rings.push(add(v.scene, new T.TorusGeometry(1.85, .016, 8, 64, 5.2), lamp(b, 2.2), 0, -.18, 0, Math.PI / 2));
  rings.push(add(v.scene, new T.RingGeometry(1.95, 2.05, 48, 1, 0, 4.4), new T.MeshBasicMaterial({ color: a, transparent: true, opacity: .5, side: T.DoubleSide }), 0, -.18, 0, -Math.PI / 2));
  ['#ffc93c', '#43e0a0', '#a78bfa', '#ff6b8b', '#4cc9ff'].forEach(col => cubes.push(add(v.scene, pillow(.34, .34, .34, 5), toy(col, { emissive: col, emissiveIntensity: .25 }))));
  v.scene.add(who.root);
  hosts.push({ view: v, who, bubble: bubble(holder), timer: 0 });
  canvas.addEventListener('click', poke);
}

/* ---------- Corner companion ---------- */
function companion(look) {
  const box = document.createElement('div');
  box.id = 'b3';
  box.innerHTML = '<canvas class="b3-canvas" aria-hidden="true"></canvas><button type="button" class="b3-hit" aria-label="Ask your robot for a tip"></button><button type="button" class="b3-x" aria-label="Turn the robot off" title="Turn the robot off">&times;</button>';
  document.body.appendChild(box);
  // The bin appears while the robot is dragged. Dropping the robot on it turns the robot off until Settings turns it on.
  const bin = document.createElement('div');
  bin.id = 'b3Bin'; bin.className = 'b3-bin'; bin.setAttribute('aria-hidden', 'true');
  bin.innerHTML = '<span class="b3-lid">&#128465;</span><span class="b3-binlab">Drop here to turn off</span>';
  document.body.appendChild(bin);
  const canvas = $('canvas', box), who = makeCharacter(look);
  const v = makeView(canvas, 30, (t, dt) => who.update(t, dt, canvas), 30);
  lights(v);
  v.camera.position.set(0, 2.1, 7.8); v.camera.lookAt(0, 1.62, 0);
  v.scene.add(who.root);
  hosts.push({ view: v, who, bubble: bubble(box), timer: 0 });

  const store = (k, val) => { try { if (val == null) localStorage.removeItem(k); else localStorage.setItem(k, val); } catch (e) {} };
  const load = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const setOff = on => { box.classList.toggle('off', on); store('tlp-buddy-off', on ? '1' : '0'); };

  // Position: saved as left/top in pixels and kept inside the screen on every size.
  const place = (x, y) => {
    const w = box.offsetWidth || 128, h = box.offsetHeight || 150;
    x = Math.max(4, Math.min(innerWidth - w - 4, x));
    y = Math.max(4, Math.min(innerHeight - h - 4, y));
    box.style.left = x + 'px'; box.style.top = y + 'px'; box.style.right = 'auto'; box.style.bottom = 'auto';
    return { x, y };
  };
  const saved = (() => { try { return JSON.parse(load('tlp-buddy-pos') || 'null'); } catch (e) { return null; } })();
  if (saved && typeof saved.x === 'number') place(saved.x, saved.y);
  addEventListener('resize', () => { if (box.style.left) { const r = box.getBoundingClientRect(); place(r.left, r.top); } });

  const hit = (el, x, y) => { const r = el.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; };
  let drag = null, moved = false, justDragged = false;
  box.addEventListener('pointerdown', e => {
    if (e.target.closest('.b3-x') || box.classList.contains('off')) return;
    const r = box.getBoundingClientRect();
    drag = { id: e.pointerId, dx: e.clientX - r.left, dy: e.clientY - r.top, sx: e.clientX, sy: e.clientY };
    moved = false;
  });
  addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 6) return;
    if (!moved) { moved = true; box.classList.add('dragging'); bin.classList.add('on'); try { box.setPointerCapture(e.pointerId); } catch (err) {} }
    place(e.clientX - drag.dx, e.clientY - drag.dy);
    bin.classList.toggle('hot', hit(bin, e.clientX, e.clientY));
  });
  const end = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const wasMoved = moved, overBin = wasMoved && hit(bin, e.clientX, e.clientY);
    drag = null; moved = false;
    box.classList.remove('dragging'); bin.classList.remove('on', 'hot');
    if (!wasMoved) return;
    justDragged = true; setTimeout(() => { justDragged = false; }, 0);
    if (overBin) {
      box.classList.add('bye');
      say('Bye bye! You can turn me back on in Settings.', 'باي باي! تقدر تشغّلني من الإعدادات.', 'wave', true);
      setTimeout(() => { box.classList.remove('bye'); setOff(true); }, 900);
      return;
    }
    const r = box.getBoundingClientRect();
    store('tlp-buddy-pos', JSON.stringify(place(r.left, r.top)));
  };
  addEventListener('pointerup', end);
  addEventListener('pointercancel', end);

  // Only one click action: a plain tap asks for a tip, and a drag never counts as a tap.
  $('.b3-hit', box).onclick = e => {
    if (justDragged) { e.preventDefault(); return; }
    if (box.classList.contains('off')) { setOff(false); setTimeout(() => say('I am back!', 'أنا رجعت!', 'wave', true), 150); } else poke();
  };
  $('.b3-x', box).onclick = () => {
    box.classList.add('bye');
    say('Bye bye! You can turn me back on in Settings.', 'باي باي! تقدر تشغّلني من الإعدادات.', 'wave', true);
    setTimeout(() => { box.classList.remove('bye'); setOff(true); }, 900);
  };
  // Settings turns the robot on or off through this, and the page shows the current state.
  window.TLP_BUDDY = {
    isOff: () => box.classList.contains('off'),
    set: on => { if (on) { setOff(false); say('I am back!', 'أنا رجعت!', 'wave', true); } else setOff(true); }
  };
  if (load('tlp-buddy-off') === '1') box.classList.add('off');

  // One character at a time: the corner robot steps aside for a hero or the mission stage.
  setInterval(() => {
    const other = hosts.some(h => h.view !== v && h.view.on), game = $('#game');
    box.classList.toggle('away', other || !!(game && !game.hidden));
  }, 300);
}

/* ---------- World behind the page ---------- */
// The outline of a code block: a notch on top and a matching tab below.
function blockGeo(w) {
  const s = new T.Shape(), h = .62, n = -w / 2 + .42;
  s.moveTo(-w / 2, -h / 2); s.lineTo(n, -h / 2); s.lineTo(n + .1, -h / 2 - .16); s.lineTo(n + .42, -h / 2 - .16); s.lineTo(n + .52, -h / 2);
  s.lineTo(w / 2, -h / 2); s.lineTo(w / 2, h / 2); s.lineTo(n + .52, h / 2); s.lineTo(n + .42, h / 2 - .16); s.lineTo(n + .1, h / 2 - .16); s.lineTo(n, h / 2); s.lineTo(-w / 2, h / 2);
  return new T.ExtrudeGeometry(s, { depth: .4, bevelEnabled: true, bevelSize: .07, bevelThickness: .07, bevelSegments: 3 }).center();
}
// Hills, clouds, floating islands and loose code blocks. Colours come from the
// page's zone in css/play.css, so every place in the game has its own scenery.
/* ---------- Living sky: star rain, comets and glowing waves ---------- */
// Hangs from the camera, so it always fills the picture. waveY: height of the waves, -1 to 1.
// plain: only the waves and a rare comet, so the board stays easy to read.
function livingSky(v, waveY, plain) {
  const g = new T.Group(), D = 58, TAU = Math.PI * 2, COL = ['#39c8ff', '#ff5fd0', '#8f6bff', '#ffd84d'];
  let made = '', waves = [], comets = [], drops = null, a = 1;
  v.camera.add(g);
  const soft = (o, op) => new T.MeshBasicMaterial(Object.assign({ vertexColors: true, transparent: true, opacity: op, depthWrite: false, fog: false, side: T.DoubleSide }, o));
  const rgba = (geo, list) => geo.setAttribute('color', new T.BufferAttribute(new Float32Array(list), 4));
  function star() {
    const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 64;
    x.fillStyle = '#fff'; x.lineJoin = 'round'; x.lineWidth = 8; x.strokeStyle = '#fff'; x.beginPath();
    for (let i = 0; i < 10; i++) { const q = i * Math.PI / 5 - Math.PI / 2, d = i % 2 ? 11 : 25; x.lineTo(32 + Math.cos(q) * d, 32 + Math.sin(q) * d); }
    x.closePath(); x.fill(); x.stroke();
    return new T.CanvasTexture(c);
  }
  function make(light) {
    free(g); g.clear(); waves = []; comets = []; a = v.camera.aspect;
    const half = D * Math.tan(v.camera.fov * Math.PI / 360);
    g.position.z = -D; g.scale.setScalar(half);
    [0, 1, 2].forEach(i => {
      const geo = new T.PlaneGeometry(a * 2.2, .62, 56, 1), n = 57, c = new T.Color(light ? ['#ffffff', '#ffe3f4', '#d8f6ff'][i] : COL[i]), col = [];
      for (let k = 0; k < n * 2; k++) col.push(c.r, c.g, c.b, k < n ? 1 : 0);
      rgba(geo, col);
      const m = add(g, geo, soft(light ? {} : { blending: T.AdditiveBlending }, light ? .5 : .32), 0, waveY - i * .2, i * .004); m.userData.base = geo.attributes.position.array.slice(); waves.push(m);
    });
    for (let i = 0; i < (plain ? 2 : 4); i++) {
      const c = new T.Color(light ? ['#ff8a3d', '#ff5fae', '#7a5cff', '#1fa8e0'][i] : COL[i]), geo = new T.BufferGeometry(), p = pivot(g, 0, 0, .02);
      geo.setAttribute('position', new T.BufferAttribute(new Float32Array([0, .026, 0, 0, -.026, 0, .8, 0, 0]), 3));
      rgba(geo, [c.r, c.g, c.b, .95, c.r, c.g, c.b, .95, c.r, c.g, c.b, 0]);
      add(p, geo, soft({}, 1)); add(p, new T.CircleGeometry(.034, 20), new T.MeshBasicMaterial({ color: light ? c : '#ffffff', fog: false }), 0, 0, .001);
      p.rotation.z = .62; comets.push(p);
    }
    if (plain) return;
    const N = Math.round(14 + 26 * Math.min(2, a)), pos = new Float32Array(N * 3), col = [];
    for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - .5) * 2.2 * a; pos[i * 3 + 1] = Math.random() * 2.2 - 1.1; const c = new T.Color(light ? ['#ffffff', '#ffb52e', '#ff7fc4'][i % 3] : ['#ffffff', '#ffe27a', '#9fe8ff'][i % 3]); col.push(c.r, c.g, c.b); }
    drops = new T.Points(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(pos, 3)).setAttribute('color', new T.BufferAttribute(new Float32Array(col), 3)),
      new T.PointsMaterial({ map: star(), size: 2 * D * 20 / Math.max(300, v.canvas.clientHeight || 600), vertexColors: true, transparent: true, opacity: .8, depthWrite: false, fog: false }));
    drops.frustumCulled = false; g.add(drops);
  }
  return (t, dt, calm) => {
    const light = document.documentElement.dataset.theme === 'light', key = v.camera.aspect.toFixed(2) + light;
    if (key !== made) { made = key; make(light); }
    waves.forEach((m, i) => {
      const p = m.geometry.attributes.position, b = m.userData.base;
      for (let k = 0; k < p.count; k++) p.array[k * 3 + 1] = b[k * 3 + 1] + Math.sin(b[k * 3] * (2.1 + i * .5) + t * (.55 + i * .16) + i * 2) * .1 + Math.sin(b[k * 3] * 5 - t * .8 + i) * .025;
      p.needsUpdate = true;
    });
    comets.forEach((c, i) => {
      // One comet every few seconds, each time from another place.
      const span = plain ? 13 + i * 6 : 7 + i * 2.3, at = t + i * 3.1, u = at % span / 1.9, seed = Math.sin(Math.floor(at / span) * 12.9 + i * 78.2) * 43758.5, x = seed - Math.floor(seed);
      c.visible = !calm && u < 1;
      if (c.visible) { const go = u * 2.9; c.position.x = (x * 1.7 - .3) * a + .5 - go * Math.cos(.62); c.position.y = 1.15 - go * Math.sin(.62); }
    });
    if (!calm && drops) {
      const p = drops.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) { p.array[i * 3 + 1] -= dt * (.07 + i % 5 * .025); p.array[i * 3] -= dt * .02; if (p.array[i * 3 + 1] < -1.1) { p.array[i * 3 + 1] = 1.1; p.array[i * 3] = (Math.random() - .5) * 2.2 * a; } }
      p.needsUpdate = true;
    }
  };
}

function world() {
  const canvas = document.createElement('canvas');
  canvas.id = 'b3World'; canvas.setAttribute('aria-hidden', 'true');
  document.body.insertBefore(canvas, document.body.firstChild);
  const TOYS = ['#ffb91f', '#ff6b5e', '#38c976', '#3aa7ff', '#a26bff', '#ff6fb5'];
  let bits = [], clouds = [], isles = [], hills = [], stars, orb, paint, sky, hemi;
  const v = makeView(canvas, 50, (t, dt, calm) => {
    sky(t, dt, calm);
    bits.forEach((b, i) => { b.position.y = b.userData.y + Math.sin(t * .6 + i) * .35; b.rotation.y = Math.sin(t * .3 + i * 2) * .6; b.rotation.z = b.userData.r + Math.sin(t * .4 + i) * .14; });
    clouds.forEach(c => { c.position.x += dt * c.userData.v; if (c.position.x > 34) c.position.x = -34; });
    isles.forEach((o, i) => { o.position.y = o.userData.y + Math.sin(t * .35 + i * 2) * .3; o.rotation.y = t * .06 + i; });
    if (stars) stars.rotation.z = t * .004;
    const k = Math.min(1, dt * 2.5), c = v.camera.position;
    c.x = lerp(c.x, (pointer.x / innerWidth - .5) * 1.8, k);
    c.y = lerp(c.y, 2.2 - (pointer.y / innerHeight - .5) * .7 - Math.min(1.6, scrollY / 1400), k);
    v.camera.lookAt(0, 2.4, -20);
  }, 30);
  v.camera.position.set(0, 2.2, 8);
  sky = livingSky(v, .62);
  function make() {
    v.drawn = 0; v.scene.remove(v.camera); free(v.scene); v.scene.clear(); v.scene.add(v.camera); bits = []; clouds = []; isles = []; hills = []; stars = null;
    const light = document.documentElement.dataset.theme === 'light', hill = css('--hill'), sky = css('--sky2'), mat = c => new T.MeshLambertMaterial({ color: c }), wide = Math.min(1.25, Math.max(.42, v.camera.aspect / 1.7));
    v.scene.fog = new T.Fog(sky, 16, 62);
    hemi = new T.HemisphereLight(light ? '#ffffff' : '#c9d2ff', hill, light ? 2.6 : 1.7); v.scene.add(hemi);
    const sun = new T.DirectionalLight(light ? '#fff3d0' : '#dfe4ff', light ? 1.8 : 1.5); sun.position.set(-6, 9, 8); v.scene.add(sun);
    orb = add(v.scene, new T.SphereGeometry(2.2, 32, 24), new T.MeshBasicMaterial({ color: light ? '#ffdf6b' : '#fff1c4', fog: false }), 20 * wide, 14.5, -38);
    // Three rows of hills; far rows fade into the sky.
    const round = new T.SphereGeometry(1, 40, 20);
    [[-34, -7, 15, 9, .34], [-22, -7.4, 12, 7.4, .16], [-11, -7.6, 9, 5.6, 0]].forEach(([z, y, w, h, mix], row) => {
      for (let i = -2; i <= 2; i++) { const m = add(v.scene, round, mat('#fff'), i * w * 1.05 + row * 3, y, z); m.scale.set(w, h * (i & 1 ? 1 : .82), w * .6); m.userData.mix = mix + (i & 1 ? .08 : 0); hills.push(m); }
    });
    tint();
    const puff = new T.SphereGeometry(1, 20, 14), white = mat(light ? '#ffffff' : '#8b93e6');
    for (let i = 0; i < 6; i++) {
      const c = pivot(v.scene, -30 + i * 11, 7.5 + (i % 3) * 2.4, -30 + (i % 2) * 6);
      [[0, 0, 1.5], [1.5, -.2, 1.1], [-1.5, -.3, 1], [.6, .7, 1]].forEach(([x, y, r]) => add(c, puff, white, x, y).scale.set(r * 1.25, r * .8, r * .8));
      c.userData.v = .22 + i % 3 * .1; clouds.push(c);
    }
    // Small islands made of the same blocks the player programs with.
    [[-10.5, 4.4, -17], [11, 3.2, -19], [-15, 9.2, -30]].forEach(([x, y, z], i) => {
      const o = pivot(v.scene, x * wide, y, z); o.userData.y = y;
      add(o, new T.CylinderGeometry(1.9, 1.7, .5, 9), mat('#4fce63')); add(o, new T.ConeGeometry(1.7, 2.4, 9), mat('#9a6a4a'), 0, -1.42, 0, Math.PI);
      add(o, new T.CylinderGeometry(.14, .18, .7, 8), mat('#7a4f35'), -.6, .55, .2); add(o, new T.IcosahedronGeometry(.62, 1), mat(TOYS[i * 2]), -.6, 1.25, .2);
      add(o, blockGeo(1.3), mat(TOYS[i + 1]), .55, .72, .1); add(o, blockGeo(1.3), mat(TOYS[(i + 4) % 6]), .55, 1.36, .1);
      isles.push(o);
    });
    for (let i = 0; i < 12; i++) {
      const b = add(v.scene, blockGeo(1.5 + i % 3 * .5), mat(TOYS[i % 6]), (i % 2 ? 1 : -1) * (5.8 + (i * 1.7) % 5.5) * wide, 0, -4 - (i * 3.1) % 15);
      b.userData.y = -.6 + (i * 2.3) % 7.5; b.userData.r = (i % 5 - 2) * .16; b.scale.setScalar(.62 + i % 4 * .12); bits.push(b);
    }
    if (!light) {
      const p = new Float32Array(660);
      for (let i = 0; i < 660; i += 3) { p[i] = (Math.random() - .5) * 90; p[i + 1] = Math.random() * 34; p[i + 2] = -44; }
      stars = new T.Points(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(p, 3)), new T.PointsMaterial({ color: '#fff6d8', size: .2, transparent: true, opacity: .85, fog: false }));
      v.scene.add(stars);
    }
  }
  make();
  // Another place in the game only changes the hills, the haze and the ground light, so nothing is rebuilt.
  function tint() {
    const hill = css('--hill'), ink = new T.Color(document.documentElement.dataset.theme === 'light' ? '#ffffff' : '#0c0f3a');
    v.scene.fog.color.copy(css('--sky2')); hemi.groundColor.copy(hill);
    v.drawn = 0; hills.forEach(m => m.material.color.copy(hill).lerp(ink, m.userData.mix));
  }
  const remake = () => { clearTimeout(paint); paint = setTimeout(make, 80); };
  new MutationObserver(remake).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  new MutationObserver(() => setTimeout(tint, 80)).observe(document.body, { attributes: true, attributeFilter: ['data-zone'] });
  let wasTall = innerWidth < innerHeight; addEventListener('resize', () => { const t = innerWidth < innerHeight; if (t !== wasTall) { wasTall = t; remake(); } });
}

/* ---------- Intro: the crew wakes up inside the network ---------- */
function tunnel(intro) {
  const canvas = document.createElement('canvas');
  canvas.className = 'b3-canvas b3-cover'; canvas.setAttribute('aria-hidden', 'true');
  intro.insertBefore(canvas, intro.firstChild);
  const a = css('--a'), b = css('--b'), rings = [], ids = Object.keys((window.TLP_AVATAR && TLP_AVATAR.crew) || {});
  let speed = 5, woke = -1, stars;
  const v = makeView(canvas, 50, (t, dt, calm) => {
    const out = intro.classList.contains('out'), two = intro.classList.contains('two');
    speed = lerp(speed, out ? 60 : two ? 3 : 9, Math.min(1, dt * 3));
    rings.forEach((r, i) => { r.position.z += dt * speed; if (r.position.z > 8) r.position.z -= rings.length * 5; r.rotation.z = r.position.z * .05 + i * .2; });
    stars.position.z = (stars.position.z + dt * speed * 1.4) % 40;
    if (two && woke < 0) woke = t;
    crew.forEach((c, i) => {
      // One member wakes every 0.22 seconds, starting on the left.
      const k = calm && two ? 1 : woke < 0 ? 0 : Math.max(0, Math.min(1, (t - woke - i * .22) * 1.8));
      if (k > 0 && !c.up) { c.up = true; c.who.act(['wave', 'cheer', 'jump', 'dance'][i % 4]); }
      c.who.root.visible = k > 0;
      c.who.root.scale.setScalar(c.size * (k < 1 ? ease(k) * (1 + Math.sin(k * Math.PI) * .25) : 1));
      if (k > 0) c.who.update(t + i, dt, canvas);
    });
    v.camera.position.x = lerp(v.camera.position.x, (pointer.x / innerWidth - .5) * 1.2, dt * 3);
    v.camera.lookAt(0, .4, -10);
  });
  lights(v);
  v.camera.position.set(0, .8, 9);
  v.scene.fog = new T.Fog('#060a14', 14, 62);
  for (let i = 0; i < 14; i++) { const r = add(v.scene, new T.TorusGeometry(7.4, i % 3 ? .03 : .1, 6, 6), new T.MeshBasicMaterial({ color: i % 2 ? a : b }), 0, 1, 6 - i * 5); rings.push(r); }
  const p = new Float32Array(1800);
  for (let i = 0; i < 1800; i += 3) { const g = Math.random() * 6.283, d = 2.5 + Math.random() * 9; p[i] = Math.cos(g) * d; p[i + 1] = 1 + Math.sin(g) * d; p[i + 2] = -80 + Math.random() * 80; }
  stars = new T.Points(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(p, 3)), new T.PointsMaterial({ color: '#bfefff', size: .09, transparent: true, opacity: .85 }));
  v.scene.add(stars);
  const crew = ids.map(id => { const who = makeCharacter(crewLook(id)); who.root.visible = false; v.scene.add(who.root); return { who, size: 1 }; });
  // A shallow arc on wide screens, two rows of four on phones.
  v.resized = () => {
    const wide = v.camera.aspect > 1, half = Math.tan(25 * Math.PI / 180) * 9 * v.camera.aspect;
    crew.forEach((c, i) => {
      const n = wide ? crew.length : crew.length / 2, col = i % n, u = n > 1 ? col / (n - 1) * 2 - 1 : 0, row = wide ? 0 : Math.floor(i / n);
      c.size = wide ? .62 : .36;
      c.who.root.position.set(u * half * (wide ? .82 : .74), wide ? -3.35 + u * u * .5 : -1.75 - row * 1.25, wide ? 0 : row * .3);
      c.who.root.rotation.y = -u * .35;
    });
  };
  v.resized();
  intro.classList.add('i3d');
  const gone = setInterval(() => { if (intro.isConnected) return; clearInterval(gone); drop(v); }, 1000);
}
// Frees a view that will not be shown again.
function drop(v) { views.splice(views.indexOf(v), 1); v.ro.disconnect(); v.io.disconnect(); free(v.scene); v.renderer.dispose(); v.renderer.forceContextLoss(); }

// One character as a small 3D picture, for the shop and the Character Studio.
// release() frees its graphics context; call it before the holder is redrawn.
function preview(holder, look, zoom) {
  const canvas = document.createElement('canvas');
  canvas.className = 'b3-canvas tlp-preview3d'; canvas.setAttribute('aria-hidden', 'true');
  holder.appendChild(canvas);
  const who = makeCharacter(look);
  const v = makeView(canvas, 30, (t, dt) => { who.update(t, dt, canvas); v.camera.lookAt(0, 1.3, 0); }, 30);
  lights(v);
  v.camera.position.set(0, 2.1, 9 / (zoom || 1));
  v.scene.add(who.root);
  run(); // a page with its own 3D world has not started the drawing
  return { view: v, release() { drop(v); canvas.remove(); } };
}
window.TLP_3D = Object.assign(window.TLP_3D || {}, { preview, makeCharacter });

/* ---------- Story: the Nexus city, whose lights follow the plot ---------- */
let city;
function makeCity() {
  const canvas = document.createElement('canvas');
  canvas.className = 'b3-canvas b3-cover'; canvas.setAttribute('aria-hidden', 'true');
  const N = 190, val = new Float32Array(N), rank = [], tone = [], off = new T.Color('#0d1526'), now = new T.Color(), a = new T.Color('#5fd8f5'), b = new T.Color('#ffc46b'), c = new T.Color('#c39bff');
  const cast = { r: makeCharacter(), u: makeCharacter({ animal: 'robot', b: 'blue', pal: ['#eef6ff', '#35c9e8', '#3ddc84'], gear: 'none', hat: 'none', pet: 'none' }) };
  const pad = new T.Group();
  let blocks, core, halo, power = .6, want = .6, who = '', mark = 0;
  const v = makeView(canvas, 42, (t, dt, calm) => {
    power = calm ? want : lerp(power, want, Math.min(1, dt * 1.1));
    for (let i = 0; i < N; i++) {
      const on = power > rank[i] ? 1 : 0;
      val[i] = calm ? on : lerp(val[i], on, Math.min(1, dt * 5));
      // Lamps flicker while they change.
      const f = Math.abs(val[i] - on) > .08 && Math.sin(t * 40 + i) > .2 ? .4 : 1;
      blocks.setColorAt(i, now.copy(off).lerp(tone[i], val[i] * f));
    }
    blocks.instanceColor.needsUpdate = true;
    core.rotation.y = t * .6; core.material.emissiveIntensity = .15 + power * 2.4;
    halo.forEach((h, i) => { h.rotation.z = t * (i ? -.4 : .3); h.material.opacity = .08 + power * .6; });
    const typing = $('#cine .cs-scene.typing');
    Object.keys(cast).forEach(k => {
      const m = cast[k], s = lerp(m.root.scale.x, k === who ? 1 : .001, calm ? 1 : Math.min(1, dt * 9));
      m.root.scale.setScalar(s); m.root.visible = s > .02;
      if (m.root.visible) { if (typing && k === who) m.talk(160); m.update(t, dt, canvas); }
    });
    const far = !cast[who], g = calm ? 1 : Math.min(1, dt * 1.6), cam = v.camera.position;
    cam.x = lerp(cam.x, (pointer.x / innerWidth - .5) * 1.6 + (far ? Math.sin(t * .15) * 5 : 0), g); cam.y = lerp(cam.y, far ? 7 : 2.4, g); cam.z = lerp(cam.z, far ? 14 : 9.6, g);
    pad.visible = !far;
    v.camera.lookAt(0, far ? 9 : 1.6, far ? -22 : 0);
  });
  lights(v);
  v.scene.fog = new T.Fog('#070b16', 16, 80);
  // Window pattern shared by every building; the instance colour switches it on and off.
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 128;
  const g = cv.getContext('2d'); g.fillStyle = '#26324d'; g.fillRect(0, 0, 64, 128);
  for (let y = 6; y < 124; y += 12) for (let x = 6; x < 60; x += 14) { g.fillStyle = Math.random() < .72 ? '#fff' : '#3a4a6b'; g.fillRect(x, y, 8, 6); }
  const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace;
  blocks = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ map: tex }), N);
  const m = new T.Matrix4(), pos = new T.Vector3(), rot = new T.Quaternion(), size = new T.Vector3();
  for (let i = 0; i < N; i++) {
    let x, z;
    do { x = (Math.random() - .5) * 74; z = -7 - Math.random() * 58; } while (Math.abs(x) < 3.4 + (z > -14 ? 3 : 0) || Math.hypot(x, z + 34) < 6);
    const h = 2 + Math.random() * 7 + Math.max(0, 9 - Math.abs(x) * .3) * Math.random();
    blocks.setMatrixAt(i, m.compose(pos.set(x, h / 2 - 1, z), rot, size.set(1.6 + Math.random() * 1.6, h, 1.6 + Math.random() * 1.6)));
    rank.push(Math.random() * .96 + .02); tone.push([a, a, b, c][i % 4]); blocks.setColorAt(i, off);
  }
  v.scene.add(blocks);
  const floor = new T.GridHelper(140, 70, '#35c9e8', '#1b4a63'); floor.position.y = -1; v.scene.add(floor);
  // The network core at the end of the avenue.
  add(v.scene, new T.CylinderGeometry(.8, 1.8, 11, 6), toy('#1a2338', { metalness: .7 }), 0, 4.5, -34);
  core = add(v.scene, new T.OctahedronGeometry(2.1), lamp('#7ceaff', 2), 0, 12.4, -34);
  halo = [3.6, 4.6].map(r => add(v.scene, new T.TorusGeometry(r, .09, 8, 48), new T.MeshBasicMaterial({ color: '#7ceaff', transparent: true, fog: false }), 0, 12.4, -34, 1.2));
  v.scene.add(pad);
  add(pad, new T.CylinderGeometry(1.35, 1.6, .22, 6), toy('#141a2e', { metalness: .6 }), 0, -.13, 0, 0, Math.PI / 6);
  add(pad, new T.TorusGeometry(1.42, .035, 8, 6), lamp('#35c9e8', 2.2), 0, -.02, 0, Math.PI / 2);
  Object.keys(cast).forEach(k => { cast[k].root.scale.setScalar(.001); v.scene.add(cast[k].root); });
  // The picture moves up, so the dialogue box has the lower half.
  v.resized = () => { const w = canvas.clientWidth, h = canvas.clientHeight; v.camera.setViewOffset(w, h, 0, h * .17, w, h); };
  v.resized();
  document.addEventListener('tlp-avatar-change', () => cast.r.build());
  return {
    view: v,
    beat(d) {
      const first = !canvas.isConnected, box = $('#cine');
      if (!box) return;
      if (first) { box.insertBefore(canvas, box.firstChild); box.classList.add('c3d'); }
      const k = d.last ? d.scene / d.last : 1;
      want = d.power === 'down' ? .95 - k * .85 : d.power === 'up' ? .25 + k * .75 : .6;
      if (first) { power = d.power === 'down' ? 1 : d.power === 'up' ? .05 : .6; v.size(); }
      who = cast[d.who] ? d.who : '';
      if (who) cast[who].act(d.power === 'up' ? ['cheer', 'jump', 'dance'][mark % 3] : ['wave', 'point', 'think', 'nod'][mark % 4]);
      mark++;
    }
  };
}
function tellStory() {
  if (!window.__tlpBeat || !$('#cine.c-story')) return;
  try { city = city || makeCity(); city.beat(window.__tlpBeat); } catch (x) { console.warn('3D story skipped:', x); }
}

/* ---------- Mission stage ---------- */
// One colour set per level: [tile, rim, blocked tile]. Gold is left out, because it marks the target.
const BOARDS = [
  ['#0c9c74', '#d6fff0', '#1d1450'], ['#1673d6', '#e0f4ff', '#2c1252'], ['#d63384', '#ffe6f5', '#171a5c'], ['#6b45dc', '#f0eaff', '#10264f'],
  ['#d9532b', '#fff0e6', '#27144f'], ['#0a8fa8', '#dcfbff', '#321048'], ['#3a8f2a', '#f0ffe6', '#1b1850'], ['#a733c4', '#fbe8ff', '#0f2850']];
// `S` is the engine's state in js/pages/webgame.js. Five steps per chapter, so neighbours always differ.
const boardNo = () => { try { return ((S.ci || 0) * 5 + (S.li || 0)) % BOARDS.length; } catch (e) { return 0; } };
function label(text) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const c = cv.getContext('2d');
  c.font = '800 92px "Space Grotesk", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = '#fff'; c.fillText(text, 64, 68);
  const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
// Fades a light beam out towards its top, or towards its foot.
function fadeTex(down) {
  const cv = document.createElement('canvas'); cv.width = 1; cv.height = 64;
  const c = cv.getContext('2d'), g = c.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0, down ? '#fff' : '#000'); g.addColorStop(1, down ? '#000' : '#fff'); c.fillStyle = g; c.fillRect(0, 0, 1, 64);
  return new T.CanvasTexture(cv);
}
function stage() {
  const card = $('.game-stage'), track = $('#track'), bot = $('#bot');
  if (!card || !track || !bot) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'b3-canvas b3-stage'; canvas.setAttribute('aria-hidden', 'true');
  card.insertBefore(canvas, card.firstChild);
  // The camera looks down at 50 degrees, so the whole character shows. SIDE: it stands left of the numbers.
  const GAP = 1.16, UP = .766, BACK = .643, SIDE = .16, who = makeCharacter(), up = y => new T.Vector3(0, y, 0);
  let cells = [], pts = [], blocks = [], sig = '', shape = '', cur = 0, hop = null, goal = -1, win = 0, seen = '', taken = 0, hurt = 0, dist = 9, shake = 0, due = 0;
  const mid = new T.Vector3(), look = new T.Vector3(), tmp = new T.Vector3();
  const pathGroup = new T.Group(), prize = new T.Group(), foe = new T.Group(), ghost = new T.Group();
  let pal = null, palLook = '', sky = null;

  const v = makeView(canvas, 34, (t, dt, calm) => {
    if (sky) sky(t, dt, calm);
    if (calm) win = taken = hurt = shake = 0; // time is frozen, so these would never run out
    const walking = !!hop;
    // Full speed only while something happens; 30 pictures a second are enough for standing still.
    v.busy = walking || win > 0 || taken > 0 || hurt > 0 || shake > 0; v.gap = lite ? 62 : v.busy ? 0 : 29;
    if (hop) {
      hop.k = calm ? 1 : Math.min(1, hop.k + dt / .56);
      const n = hop.way.length - 1, f = hop.k * n, i = Math.min(n - 1, Math.floor(f)), u = f - i;
      const A = pts[hop.way[i]], B = pts[hop.way[i + 1]];
      who.root.position.lerpVectors(A, B, u); who.root.position.y += Math.sin(u * Math.PI) * .34;
      hop.yaw = Math.atan2(B.x - A.x, B.z - A.z);
      if (hop.k >= 1) { cur = hop.way[n]; hop = null; }
    } else if (pts[cur]) {
      const y = who.root.position.y;
      who.root.position.copy(pts[cur]);
      if (!calm) who.root.position.y = lerp(y, pts[cur].y, Math.min(1, dt * 9));
    }
    const turnBy = (hop ? hop.yaw : 0) - who.root.rotation.y;
    who.root.rotation.y += Math.atan2(Math.sin(turnBy), Math.cos(turnBy)) * (calm ? 1 : Math.min(1, dt * 14));
    who.update(t, dt, canvas, walking);
    cells.forEach((q, i) => {
      const on = i === (hop ? hop.way[hop.way.length - 1] : cur), m = q.edge.material;
      q.tile.position.y = calm ? 0 : lerp(q.tile.position.y, on ? -.07 : Math.sin(t * 1.4 + i * .8) * .025, Math.min(1, dt * 10));
      m.emissiveIntensity = lerp(m.emissiveIntensity, on ? 3.2 : q.lit, calm ? 1 : .15);
      m.color.lerp(q.col, calm ? 1 : .15); m.emissive.copy(m.color);
    });
    if (goal > 0 && pts[goal]) {
      prize.position.copy(pts[goal]);
      taken = Math.max(0, taken - dt);
      const gem = prize.userData.gem;
      gem.rotation.y = t * 1.8; gem.position.y = .72 + Math.sin(t * 2.6) * .08;
      // Collected: swell, then vanish while the robot stands on the cell.
      gem.scale.setScalar(taken ? 1 + Math.sin((1.1 - taken) / 1.1 * Math.PI) * 1.3 : cur === goal && !hop ? .001 : 1);
      foe.position.set(pts[goal].x, pts[goal].y + 1.15 + Math.sin(t * 1.7) * .1, pts[goal].z - .55);
      hurt = Math.max(0, hurt - dt);
      foe.rotation.set(0, Math.sin(t * .8) * .3 + (hurt ? Math.sin(t * 60) * .5 : 0), hurt ? Math.sin(t * 50) * .2 : 0);
    }
    const gh = ghost.visible && $('#ghost');
    if (gh && pal) {
      const to = pts[Math.max(0, Math.min(8, Math.round(+gh.style.getPropertyValue('--gp') || 0)))], at = pal.root.position;
      tmp.copy(to); tmp.x += .24; tmp.z -= .3;
      const far = tmp.distanceTo(at), k = calm || far > 6 ? 1 : Math.min(1, dt * 5);
      if (far > .08) pal.root.rotation.y = calm ? 0 : Math.atan2(tmp.x - at.x, tmp.z - at.z); else pal.root.rotation.y *= .85;
      at.lerp(tmp, k); pal.update(t, dt, canvas, far > .08);
    } else if (gh) {
      const gp = Math.max(0, Math.min(8, +gh.style.getPropertyValue('--gp') || 0)), i = Math.floor(gp);
      ghost.position.lerpVectors(pts[i], pts[Math.min(8, i + 1)], gp - i); ghost.position.y += .5;
    }
    // The camera leans with the pointer, and glides to the robot after a win.
    win = Math.max(0, win - dt); shake = Math.max(0, shake - dt);
    const z = Math.min(1, Math.sin(win / 2.2 * Math.PI) * 1.4), d = lerp(dist, dist * .5, z);
    look.copy(mid).lerp(tmp.copy(who.root.position).add(up(.5)), z * .85);
    v.camera.position.set(look.x + (calm ? 0 : (pointer.x / innerWidth - .5) * .5) + Math.sin(t * 70) * shake * .25, look.y + d * UP, look.z + d * BACK);
    v.camera.lookAt(look);
  });
  lights(v);
  v.scene.add(pathGroup, prize, foe, ghost, who.root);
  who.root.scale.setScalar(.42); who.root.rotation.x = -.2; // the face leans up to the player

  // Goal crystal with a light beam.
  const gold = toy('#ffb21f', { metalness: .5, roughness: .18, emissive: '#ff9d00', emissiveIntensity: .35, flatShading: true });
  prize.userData.gem = add(prize, new T.OctahedronGeometry(.27), gold, 0, .72, 0);
  const beam = add(prize, new T.CylinderGeometry(.36, .42, 2.2, 28, 1, true), new T.MeshBasicMaterial({ color: '#ffc93c', alphaMap: fadeTex(), transparent: true, opacity: .4, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending }), 0, 1.1, 0);
  // Boss guardian: a floating one-eyed machine that hovers over the target cell.
  add(foe, pillow(.95, .85, .7, 5), toy('#1a0d1c', { metalness: .7 }));
  add(foe, new T.SphereGeometry(.24, 24, 18), lamp('#ff3355', 2.6), 0, .02, .32);
  add(foe, new T.TorusGeometry(.72, .03, 8, 6), lamp('#ff3355', 2), 0, 0, 0, Math.PI / 2.4);
  [-1, 1].forEach(s => add(foe, new T.ConeGeometry(.12, .5, 5), toy('#3a1330'), s * .4, .5, 0, 0, 0, -s * .5));
  add(ghost, new T.IcosahedronGeometry(.24), new T.MeshBasicMaterial({ color: '#9fe8ff', wireframe: true, transparent: true, opacity: .6 }));
  v.scene.add(v.camera); sky = livingSky(v, -.3, true);

  function build(w, h) {
    const maze = track.classList.contains('maze'), kids = $$(':scope > i', track), wide = w / h > 1.9, no = boardNo();
    // The platforms are made once per level; a new size only moves the camera.
    const want = [maze, wide, no, kids.map(k => k.style.getPropertyValue('--x') + ':' + k.style.getPropertyValue('--y')), $$('.wall', track).map(k => k.style.cssText)].join('|');
    if (want !== shape) { shape = want; hop = null; platforms(maze, kids, wide, BOARDS[no]); }
    fit(kids, w, h);
  }
  function platforms(maze, kids, wide, [face, rim, wall]) {
    const a = new T.Color(rim);
    free(pathGroup); pathGroup.clear(); cells = []; pts = []; blocks = [];
    kids.slice(0, 9).forEach((el, i) => {
      let x, z;
      if (maze) { x = +el.style.getPropertyValue('--x'); z = +el.style.getPropertyValue('--y'); }
      else if (wide) { x = i; z = Math.sin(i * .8) * .25; }
      else { const r = Math.floor(i / 3), k = i % 3; x = r % 2 ? 2 - k : k; z = 2 - r; }
      const y = maze ? 0 : i * (wide ? .03 : .09);
      const g = pivot(pathGroup, x * GAP, y, z * GAP), tile = pivot(g, 0, 0, 0);
      const top = add(tile, pillow(1.1, .3, 1.1, 7), toy(face, { metalness: 0, roughness: .65, clearcoat: .25 }), 0, -.15, 0).material;
      const edge = add(tile, new T.TorusGeometry(.69, .024, 6, 4), new T.MeshStandardMaterial({ color: a, emissive: a, emissiveIntensity: .8 }), 0, 0, 0, Math.PI / 2, 0, Math.PI / 4);
      add(tile, new T.PlaneGeometry(.5, .5), new T.MeshBasicMaterial({ map: label(String(i)), color: '#1a1145', transparent: true }), .27, .014, .25, -Math.PI / 2);
      cells.push({ tile, edge, top, face: new T.Color(face), rim: a, col: a.clone(), lit: .5, g });
      pts.push(new T.Vector3(x * GAP - SIDE, y + .02, z * GAP));
      if (i) { const A = pts[i - 1], B = pts[i], l = add(g, new T.BoxGeometry(.07, .03, A.distanceTo(B) - .9), lamp(a, .7)); l.position.copy(A).lerp(B, .5).sub(g.position); l.position.x += SIDE; l.position.y -= .16; l.rotation.y = Math.atan2(B.x - A.x, B.z - A.z); }
    });
    if (maze) $$('.wall', track).forEach(el => {
      const x = +el.style.getPropertyValue('--x') * GAP, z = +el.style.getPropertyValue('--y') * GAP;
      add(pathGroup, pillow(.9, .34, .9, 6), toy(wall, { metalness: 0, roughness: .8, clearcoat: 0 }), x, -.34, z);
      add(pathGroup, new T.ConeGeometry(.15, .24, 4), lamp('#ff4d6d', .35), x, -.08, z, 0, Math.PI / 4);
      blocks.push(new T.Vector3(x, -.17, z));
    });
  }
  function fit(kids, w, h) {
    new T.Box3().setFromPoints(pts.concat(blocks)).getCenter(mid); mid.y += .25;
    // Step the camera back until every platform and the robot on it fit.
    const cam = v.camera, probe = [];
    pts.forEach(p => [-1, 1].forEach(s => probe.push(new T.Vector3(p.x + s * .36, p.y + 1.25, p.z), new T.Vector3(p.x + SIDE + s * .57, p.y, p.z + .57))));
    blocks.forEach(p => [-.5, .5].forEach(dx => probe.push(new T.Vector3(p.x + dx, p.y, p.z + .5))));
    for (dist = 4; dist < 30; dist += .2) {
      cam.position.set(mid.x, mid.y + dist * UP, mid.z + dist * BACK); cam.lookAt(mid); cam.updateMatrixWorld();
      if (probe.every(p => { tmp.copy(p).project(cam); return Math.abs(tmp.x) < .97 && tmp.y < .84 && tmp.y > -.95; })) break;
    }
    // Keep the invisible 2D cells over their platforms, because the engine
    // aims sparks, rings and speech at their positions.
    const cr = canvas.getBoundingClientRect(), tr = track.getBoundingClientRect(), ox = cr.left - tr.left - track.clientLeft, oy = cr.top - tr.top - track.clientTop;
    const at = p => { tmp.copy(p).project(cam); return [(tmp.x + 1) / 2 * w + ox, (1 - tmp.y) / 2 * h + oy]; };
    pts.forEach((p, i) => {
      const foot = at(p), crown = at(p.clone().add(up(1.2))), s = foot[1] - crown[1];
      cells[i].at = [foot[0] - s / 2, crown[1], s];
      put(kids[i], i);
    });
    if (!hop) who.root.position.copy(pts[cur]);
  }
  function put(el, i) { if (el && cells[i]) ['--sx', '--sy', '--ss'].forEach((k, j) => { const s = cells[i].at[j].toFixed(1) + 'px'; if (el.style.getPropertyValue(k) !== s) el.style.setProperty(k, s); }); }

  // Reads the engine's DOM state and turns differences into motion.
  function sync() {
    const kids = $$(':scope > i', track), w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h || kids.length < 9) return;
    const s = [w, h, track.classList.contains('maze'), boardNo(), kids.map(k => k.style.getPropertyValue('--x') + ':' + k.style.getPropertyValue('--y')).join('|')].join();
    if (s !== sig) { sig = s; build(w, h); }
    const p = Math.max(0, Math.min(8, +track.style.getPropertyValue('--p') || 0)), g = +track.style.getPropertyValue('--g');
    const from = hop ? hop.way[hop.way.length - 1] : cur;
    if (p !== from) {
      if (bot.classList.contains('walk') && !still()) {
        const way = [from]; for (let i = from; i !== p;) way.push(i += Math.sign(p - i));
        hop = { way, k: 0, yaw: 0 };
      } else { hop = null; cur = p; who.root.position.copy(pts[p]); if (!still()) who.root.position.y += 1.6; }
    }
    goal = g;
    const boss = $('#boss'), fight = !!(boss && !boss.hidden), fog = track.classList.contains('fogmod');
    prize.visible = g > 0 && !fight; foe.visible = g > 0 && fight;
    const g2 = $('#ghost'), l2 = g2 && g2.dataset.look || '';
    if (l2 !== palLook) {
      if (pal) { v.scene.remove(pal.root); free(pal.root); }
      palLook = l2; pal = l2 ? makeCharacter(JSON.parse(l2)) : null;
      if (pal) { pal.root.scale.setScalar(.32); pal.root.rotation.x = -.2; pal.root.position.copy(pts[0]); v.scene.add(pal.root); }
    }
    ghost.visible = !!g2; ghost.children[0].visible = !pal;
    beam.material.opacity = fog ? .08 : .26; gold.transparent = fog; gold.opacity = fog ? .25 : 1;
    const B = css('--b'), gilt = new T.Color('#f2a900');
    cells.forEach((c, i) => {
      const k = kids[i].classList, stop = k.contains('stop'), vis = k.contains('vis');
      c.col.copy(stop ? new T.Color('#ff3b52') : i === g ? new T.Color('#fff3c4') : vis ? B : c.rim);
      c.top.color.copy(i === g ? gilt : c.face); // the target is the one gold tile
      c.lit = stop ? 3 : i === g || vis ? 1.2 : .5;
    });
    put(bot, p); put($('.chip', track), g > 0 ? g : 0);
    const cls = bot.className;
    if (cls !== seen) {
      const got = k => cls.includes(k) && !seen.includes(k);
      if (got('win')) { who.act('cheer'); win = 2.2; }
      else if (got('oops')) { who.act('shake'); shake = .5; }
      else if (got('celebrate')) { taken = 1.1; who.act('spin'); }
      seen = cls;
    }
    const hit = fight && !!$('.hurt', boss);
    if (hit && !foe.userData.hit) hurt = 1;
    foe.userData.hit = hit;
  }
  const queue = () => { if (!due) due = requestAnimationFrame(() => { due = 0; sync(); }); };
  const mo = new MutationObserver(queue);
  mo.observe(track, { attributes: true, attributeFilter: ['class', 'style'], childList: true, subtree: true });
  if ($('#boss')) mo.observe($('#boss'), { attributes: true, attributeFilter: ['class', 'hidden'], childList: true, subtree: true });
  v.resized = () => { sig = ''; queue(); };
  addEventListener('tlp-mood-change', v.resized);
  hosts.push({ view: v, who, bubble: bubble(card), timer: 0 });
  card.classList.add('stage3d');
  sync();
}

/* ---------- Live arena: both players on one stage ---------- */
// Used by the match page and the admin's live games tab. TLP_ARENA.state()
// decides what is true; this only draws it. host: the left character also
// speaks the page's lines.
function mountArena(holder, o) {
  const canvas = document.createElement('canvas');
  canvas.className = 'b3-canvas'; canvas.setAttribute('aria-hidden', 'true');
  const PLAIN = { animal: 'robot', b: 'blue', pal: null, gear: 'none', hat: 'none', pet: 'none' }, FANS = 72, BITS = 110;
  const look = new T.Vector3(0, 1.8, 0), aim = new T.Vector3(), m4 = new T.Matrix4(), pos = new T.Vector3(), rot = new T.Quaternion(), size = new T.Vector3(), turn = new T.Euler();
  let st = null, seen = null, loud = 0, pop = 0, party = 0, bits = [], v;
  holder.appendChild(canvas);
  try {
    v = makeView(canvas, 32, (t, dt, calm) => {
      const k = calm ? 1 : Math.min(1, dt * 4), over = !!st && st.phase === 'over', one = over && (st.win === 0 || st.win === 1);
      sides.forEach((s, i) => {
        const p = st && st.players[i], won = over && (st.win === 2 || st.win === i);
        const up = !p || cup ? 0 : over && st.win !== -1 ? (st.win === 2 ? .7 : won ? .8 : .2) : Math.min(.8, p.pts / 1800);
        s.g.position.y = lerp(s.g.position.y, up, k);
        s.beam.material.opacity = lerp(s.beam.material.opacity, !p || !p.here ? .05 : won ? .5 : .24, k);
        s.ask.visible = !p; s.ask.rotation.y = Math.sin(t * 1.6) * .6; s.ask.position.y = 1.5 + Math.sin(t * 2) * .08;
        s.dots.forEach((d, n) => { d.material.emissiveIntensity = lerp(d.material.emissiveIntensity, p && n <= p.pos && st.phase === 'play' ? 2.6 : .12, k); });
        if (s.who) { s.who.root.rotation.y = i ? -.22 : .22; s.who.update(t, dt, canvas, !!(p && p.run && st.phase === 'play')); }
      });
      if (over && st.win >= 0 && t > party) {
        party = t + 2.4;
        sides.forEach((s, i) => { if (s.who && (st.win === 2 || st.win === i)) { s.who.act(['dance', 'cheer', 'spin'][Math.floor(t) % 3]); burst(s.g.position.x, 24); } });
      }
      loud = Math.max(0, loud - dt * .35); pop = Math.max(0, pop - dt * 3);
      screen.scale.setScalar(1 + pop * .22); screen.position.y = 4.55 + (one ? .15 : 0) + Math.sin(t * 1.1) * .05;
      rot.identity();
      fans.forEach((f, i) => {
        const hop = calm ? 0 : Math.abs(Math.sin(t * (3 + f.r * 2) + f.r * 9)) * (.05 + loud * .4);
        crowd.setMatrixAt(i, m4.compose(pos.set(f.x, f.y + hop, f.z), rot, size.setScalar(f.s)));
      });
      crowd.instanceMatrix.needsUpdate = true;
      if (cup && st) football(t, dt, calm);
      if (calm) bits = [];
      paper.visible = bits.length > 0;
      if (paper.visible) {
        bits = bits.filter(b => b.y > -.3);
        for (let i = 0; i < BITS; i++) {
          const b = bits[i];
          if (b) { b.vy = Math.max(b.vy - dt * 5, -1.5); b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; rot.setFromEuler(turn.set(t * 5 + b.r, t * 3 + b.r, 0)); }
          paper.setMatrixAt(i, b ? m4.compose(pos.set(b.x, b.y, b.z), rot, size.setScalar(1)) : m4.makeScale(0, 0, 0));
        }
        paper.instanceMatrix.needsUpdate = true;
      }
      // Step back until both players fit, lean in for the countdown, glide to the winner.
      const fit = 2 * Math.tan(Math.PI * 16 / 180), dist = Math.max(6.5, (cup ? 9.6 : 7.2) / v.camera.aspect) / fit * (!st || v.camera.aspect < 1.2 ? 1 : st.phase === 'count' ? .88 : one ? .85 : 1);
      const g = calm ? 1 : Math.min(1, dt * 2), sway = calm ? 0 : (pointer.x / innerWidth - .5) * 1.2 + Math.sin(t * .4) * .5, c = v.camera.position;
      look.lerp(aim.set(one ? sides[st.win].g.position.x * (v.camera.aspect < 1.2 ? 0 : .4) : 0, 2.35, 0), g);
      c.set(lerp(c.x, look.x + sway, g), lerp(c.y, 2.7, g), lerp(c.z, dist, g));
      v.camera.lookAt(look);
    });
  } catch (e) { canvas.remove(); throw e; }
  lights(v);
  v.scene.fog = new T.Fog('#0a1024', 16, 44);
  v.camera.position.set(0, 4.5, 20);

  add(v.scene, new T.CylinderGeometry(5.2, 5.6, .3, 48), [new T.MeshBasicMaterial({ color: '#0e1536' }), toy('#121a33', { metalness: .55, roughness: .3 })], 0, -.4, 0);
  add(v.scene, new T.TorusGeometry(5.2, .05, 8, 64), lamp('#8b6cf6', 1), 0, -.25, 0, Math.PI / 2);
  const sides = [[-1.9, '#35c9e8'], [1.9, '#ff8a4c']].map(([x, col]) => {
    const g = pivot(v.scene, x, 0, 0), dots = [];
    add(g, new T.CylinderGeometry(1.2, 1.35, 1.6, 6), toy('#1a2342', { metalness: .6 }), 0, -.82, 0, 0, Math.PI / 6);
    add(g, new T.TorusGeometry(1.24, .045, 8, 6), lamp(col, 1.2), 0, -.03, 0, Math.PI / 2);
    // One small light for each cell of the board, lit up to the robot's cell.
    for (let i = 0; i < 9; i++) { const a = (i / 8 - .5) * 2; dots.push(add(v.scene, new T.SphereGeometry(.075, 12, 8), lamp(col, .12), x + Math.sin(a) * 1.7, -.19, Math.cos(a) * 1.7)); }
    const beam = add(v.scene, new T.CylinderGeometry(.2, 1.5, 14, 32, 1, true), new T.MeshBasicMaterial({ color: col, alphaMap: fadeTex(true), transparent: true, opacity: .1, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending, fog: false }), x, 6.8, 0);
    const ask = add(g, new T.PlaneGeometry(1.9, 1.9), new T.MeshBasicMaterial({ map: label('?'), color: col, transparent: true, side: T.DoubleSide, depthWrite: false }), 0, 1.5, 0);
    return { g, col, dots, beam, ask, who: null, key: '' };
  });
  // The floating screen: versus, countdown, clock and score.
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 224;
  const pen = cv.getContext('2d'), tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace;
  const screen = add(v.scene, new T.PlaneGeometry(4.2, 1.84), new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }), 0, 4.55, -2.2);
  function write(text) {
    pen.clearRect(0, 0, 512, 224);
    pen.fillStyle = 'rgba(12,22,48,.82)'; pen.strokeStyle = '#7ceaff'; pen.lineWidth = 6;
    pen.fillRect(11, 11, 490, 202); pen.strokeRect(11, 11, 490, 202);
    pen.font = '800 130px "Space Grotesk", system-ui, sans-serif'; pen.textAlign = 'center'; pen.textBaseline = 'middle';
    pen.shadowColor = '#35c9e8'; pen.shadowBlur = 24; pen.direction = /[؀-ۿ]/.test(text) ? 'rtl' : 'ltr'; pen.fillStyle = '#fff'; pen.fillText(text, 256, 120, 450); pen.shadowBlur = 0;
    tex.needsUpdate = true;
  }
  const PARTY = ['#ffc93c', '#43e0a0', '#a78bfa', '#ff6b8b', '#4cc9ff'].map(c => new T.Color(c));
  const crowd = new T.InstancedMesh(new T.CapsuleGeometry(.26, .28, 4, 10), new T.MeshStandardMaterial({ roughness: .6 }), FANS), fans = [];
  for (let i = 0; i < FANS; i++) {
    const row = i % 3, a = ((i - row) / (FANS - 3) - .5) * 2.5, r = 7 + row * 1.1;
    fans.push({ x: Math.sin(a) * r, y: .1 + row * .6, z: 1.5 - Math.cos(a) * r, s: .85 + Math.random() * .4, r: Math.random() });
    crowd.setColorAt(i, new T.Color(PARTY[Math.floor(Math.random() * 5)]).multiplyScalar(.5));
  }
  const paper = new T.InstancedMesh(new T.PlaneGeometry(.12, .18), new T.MeshBasicMaterial({ side: T.DoubleSide }), BITS);
  for (let i = 0; i < BITS; i++) paper.setColorAt(i, PARTY[i % 5]);
  crowd.frustumCulled = paper.frustumCulled = paper.visible = false;
  v.scene.add(crowd, paper);
  function burst(x, n) { while (n-- && bits.length < BITS) bits.push({ x: x + Math.random() - .5, y: 2.6 + Math.random(), z: Math.random() - .5, vx: (Math.random() - .5) * 4, vy: 2 + Math.random() * 3.5, vz: (Math.random() - .5) * 3, r: Math.random() * 6 }); }

  /* Goblet Football: a pitch, two goals with keepers and a ball on the same stage. */
  let cup = null, shots = [], shout = 0;
  function kickOff() {
    const g = pivot(v.scene, 0, 0, 0), cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512;
    const c = cv.getContext('2d');
    for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#1f8f5a' : '#25a368'; c.fillRect(i * 128, 0, 128, 512); }
    c.strokeStyle = '#e9fff4'; c.lineWidth = 7; c.strokeRect(24, 24, 976, 464); c.strokeRect(24, 126, 130, 260); c.strokeRect(870, 126, 130, 260);
    c.beginPath(); c.moveTo(512, 24); c.lineTo(512, 488); c.stroke(); c.beginPath(); c.arc(512, 256, 84, 0, 7); c.stroke();
    const grass = new T.CanvasTexture(cv); grass.colorSpace = T.SRGBColorSpace; grass.anisotropy = 8;
    const side = toy('#12324a'), top = new T.MeshStandardMaterial({ map: grass, roughness: .9 });
    add(g, new T.BoxGeometry(9.6, .3, 5), side, 0, -.16, 0);
    add(g, new T.PlaneGeometry(9.6, 5), top, 0, 0, 0, -Math.PI / 2);
    const net = document.createElement('canvas'); net.width = net.height = 128;
    const n = net.getContext('2d'); n.strokeStyle = 'rgba(255,255,255,.75)'; n.lineWidth = 2;
    for (let i = 0; i <= 128; i += 16) { n.moveTo(i, 0); n.lineTo(i, 128); n.moveTo(0, i); n.lineTo(128, i); }
    n.stroke();
    const posts = [-1, 1].map(d => {
      const p = pivot(g, d * 4.3, 0, 0), white = toy('#f4f8ff'), bar = new T.CylinderGeometry(.07, .07, 1, 16);
      [-1.2, 1.2].forEach(z => { add(p, bar, white, 0, .85, z).scale.y = 1.7; });
      add(p, bar, white, 0, 1.7, 0, Math.PI / 2).scale.y = 2.54;
      add(p, new T.PlaneGeometry(2.4, 1.8), new T.MeshBasicMaterial({ map: new T.CanvasTexture(net), transparent: true, side: T.DoubleSide, depthWrite: false }), d * .3, .85, 0, 0, Math.PI / 2);
      const keep = makeCharacter({ animal: 'robot', b: 'blue', pal: ['#ffc93c', '#fff3c4', sides[d < 0 ? 0 : 1].col], gear: 'none', hat: 'none', pet: 'none' });
      keep.root.scale.setScalar(.62); keep.root.position.set(-d * .45, .02, 0); keep.root.rotation.y = -d * .85; p.add(keep.root);
      return { keep };
    });
    const ball = pivot(g, 0, .3, 1.35), dark = toy('#1b2550'), ico = new T.IcosahedronGeometry(.27, 0).attributes.position, had = {};
    add(ball, new T.SphereGeometry(.28, 40, 28), toy('#ffffff'));
    for (let i = 0; i < ico.count; i++) {
      const at = new T.Vector3().fromBufferAttribute(ico, i), k = at.toArray().map(x => x.toFixed(1)).join();
      if (had[k]) continue;
      had[k] = 1;
      const s = add(ball, new T.CircleGeometry(.1, 5), dark); s.position.copy(at.setLength(.284)); s.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), at.clone().normalize());
    }
    sides.forEach(s => s.dots.forEach(d => { d.visible = false; }));
    return { ball, posts };
  }
  // The ball follows the robot that is closer to its chip, and flies when a run ends.
  function football(t, dt, calm) {
    const b = cup.ball.position, s = shots[0], x0 = b.x;
    if (shout > 0 && (shout -= dt) <= 0) write(seen);
    if (!s) {
      const at = i => st.players[i] && st.phase === 'play' ? st.players[i].pos : 0, k = calm ? 1 : Math.min(1, dt * 3);
      b.set(lerp(b.x, (at(0) - at(1)) / 8 * 2.6, k), lerp(b.y, .3, k), lerp(b.z, 1.35, k));
    } else {
      const d = s.i ? -1 : 1, keep = cup.posts[s.i ? 0 : 1].keep, z = s.goal ? .75 * s.z : 0;
      if (s.x == null) { s.x = b.x; keep.act(s.goal ? 'jump' : 'cheer'); }
      s.t += calm ? 2 : dt / .8;
      const u = Math.min(1, s.t);
      if (u < 1) b.set(lerp(s.x, d * (s.goal ? 4.35 : 3.5), u), .3 + Math.sin(u * Math.PI) * 1.1 + (s.goal ? u * .5 : 0), lerp(1.35, z, u));
      else if (!s.goal) { b.x -= d * dt * 3; b.y = Math.max(.3, b.y - dt * 2); }
      keep.root.position.z = lerp(keep.root.position.z, -z, Math.min(1, dt * 6));
      if (u === 1 && !s.hit) { s.hit = true; if (s.goal) { shout = 1; loud = 1; pop = 1; write(arabic() ? 'هدف!' : 'GOAL!'); burst(d * 3.9, 40); } }
      if (s.t > 1.5) shots.shift();
    }
    cup.ball.rotation.z -= (b.x - x0) * 3.4;
    cup.posts.forEach((p, i) => { p.keep.update(t + i, dt, canvas, false); if (!s) p.keep.root.position.z = calm ? 0 : Math.sin(t * 1.3 + i * 2) * .5; });
  }

  const me = o && o.host ? { view: v, who: null, bubble: bubble(holder), timer: 0 } : null;
  return {
    set(next) {
      const acts = TLP_ARENA.events(st, next);
      if (next.cup && !cup) cup = kickOff();
      if (cup && st) next.players.forEach((p, i) => {
        const q = st.players[i]; if (!p || !q) return;
        for (let n = Math.min(2, p.goals - q.goals); n > 0; n--) shots.push({ i, goal: true, t: 0, z: n % 2 ? 1 : -1 });
        if (acts[i] === 'shake') shots.push({ i, goal: false, t: 0 });
        shots = shots.slice(0, 4);
      });
      next.players.forEach((p, i) => {
        const s = sides[i], key = p ? JSON.stringify(p.look || PLAIN) : '';
        if (key !== s.key) {
          if (s.who) { s.g.remove(s.who.root); free(s.who.root); }
          s.key = key; s.who = p ? makeCharacter(p.look || PLAIN) : null;
          if (s.who) s.g.add(s.who.root);
          if (me && !i && s.who) { me.who = s.who; if (!hosts.includes(me)) hosts.unshift(me); }
        }
        if (s.who && acts[i]) s.who.act(acts[i]);
        if (acts[i] === 'cheer') { loud = 1; burst(s.g.position.x, 36); }
      });
      if (next.screen !== seen) { seen = next.screen; if (shout <= 0) write(seen); if (next.phase === 'count') { pop = 1; loud = Math.max(loud, .4); } }
      st = next;
    },
    drop() {
      const i = hosts.indexOf(me); if (i >= 0) hosts.splice(i, 1);
      if (me) { clearTimeout(me.timer); me.bubble.remove(); }
      canvas.remove(); drop(v);
    }
  };
}

/* ---------- What the character says ---------- */
// [selector, English, Arabic, reaction]. The first match wins.
const GUIDE = [
  ['#findLevel, a[href^="placement"]', 'Not sure where to start? Three minutes and our AI suggests your level.', 'مش عارف تبدأ منين؟ تلات دقايق والذكاء الاصطناعي يقترحلك مستواك.', 'point'],
  ['.crew-card', 'One of the Nexus Crew. Each of us is a coding idea.', 'ده واحد من طاقم Nexus. كل واحد فينا فكرة برمجة.', 'dance'],
  ['.shop-deal', 'Today only! This price is gone tomorrow.', 'النهارده بس! السعر ده مش هيبقى موجود بكرة.', 'jump'],
  ['#shopRandom', 'Let me pick a whole outfit for you.', 'سيبني أختارلك طقم كامل.', 'spin'],
  ['#tabUp, #rgGo', 'An account keeps your stars and Sparks on every device.', 'الحساب بيحفظ نجومك والـ Sparks على كل أجهزتك.', 'nod'],
  ['#mId', 'Got a Player ID from a parent or teacher? Use it here.', 'معاك Player ID من ولي أمرك أو مدرسك؟ استخدمه هنا.', 'point'],
  ['.tc-go, .playcard', 'This takes you straight into the game. Ready?', 'ده بيدخّلك اللعبة على طول. جاهز؟', 'cheer'],
  ['#homeLife', 'Your lifeline. Repeated failed tries drain it, and it refills every day.', 'دي طاقتك. المحاولات الفاشلة المتكررة بتقللها، وبترجع تتملي كل يوم.', 'point'],
  ['#home-wotd', 'One coding word every day. Small steps add up!', 'كلمة برمجة جديدة كل يوم. الخطوات الصغيرة بتفرق!', 'think'],
  ['.gnode', 'A guardian! Each one blocks a section until you out-code it.', 'ده حارس! كل حارس قافل قسم لحد ما تغلبه بالكود.', 'shake'],
  ['.pvcard', 'Read, build, run. That is the whole game loop.', 'اقرأ، ابني، شغّل. هي دي اللعبة كلها.', 'nod'],
  ['#tabHome', 'Home base. Your next mission is always waiting here.', 'دي القاعدة. مهمتك الجاية دايماً مستنياك هنا.', 'nod'],
  ['#tabCampaign, #enterCampaign, #enterFacility, #hfContinue', 'The campaign: learn one idea, then use it to move me.', 'الحملة: اتعلم فكرة واحدة، وبعدين استخدمها عشان تحركني.', 'jump'],
  ['#tabArcade', 'The arcade! Quick coding challenges, no campaign pressure.', 'الأركيد! تحديات برمجة سريعة من غير ضغط الحملة.', 'dance'],
  ['#tabMulti', 'Bring a friend. Team up or duel on the same puzzle.', 'هات صاحبك. العبوا سوا أو اتحدوا بعض على نفس اللغز.', 'wave'],
  ['#tabProfile', 'Your rank, stars and skills live here.', 'هنا رتبتك ونجومك ومهاراتك.', 'nod'],
  ['#tabCollections', 'Everything you have unlocked so far.', 'كل اللي فتحته لحد دلوقتي.', 'think'],
  ['#tabRewards', 'Prizes! Spend your Sparks and spin the wheel.', 'جوايز! اصرف الـ Sparks ولف العجلة.', 'spin'],
  ['#quickPlay', 'One tap and we are playing.', 'دوسة واحدة ونبدأ نلعب.', 'jump'],
  ['#quickDaily', 'Today every player gets this same puzzle.', 'النهارده كل اللاعبين بيلعبوا نفس اللغز ده.', 'cheer'],
  ['#run', 'Run sends me through your blocks, top to bottom.', 'زرار Run بيخليني أنفذ الكتل بتاعتك من فوق لتحت.', 'jump'],
  ['#reset', 'Reset puts me back at the start.', 'زرار Reset بيرجعني للبداية.', 'spin'],
  ['#hint', 'Stuck? A hint gives you a small push, not the answer.', 'واقف؟ التلميح بيديك زقة صغيرة، مش الحل.', 'think'],
  ['#ttOpen', 'Rewind your last run and watch each step again.', 'رجّع آخر تشغيل واتفرج على كل خطوة تاني.', 'think'],
  ['#voiceBtn', 'Say a block out loud and I will add it.', 'قول اسم الكتلة بصوتك وأنا هضيفها.', 'nod'],
  ['#stepB, #stepF', 'Walk me by hand to count the cells.', 'حرّكني بإيدك عشان تعد الخانات.', 'nod']
];
const TIPS = [
  ['Click anything and I will react. Hover to hear what it does.', 'دوس على أي حاجة وهتفاعل معاك. وقّف الماوس وأنا أشرحلك.', 'wave'],
  ['Hey, that tickles!', 'إيه ده، بتزغزغ!', 'poke'],
  ['Computers do exactly what you say, in order. Order is everything.', 'الكمبيوتر بينفذ اللي بتقوله بالظبط وبالترتيب. الترتيب هو كل حاجة.', 'think'],
  ['Repeating yourself? That is a loop waiting to happen.', 'بتكرر نفس الحاجة؟ يبقى محتاج loop.', 'spin'],
  ['A bug is not a failure. It is a clue.', 'الـ bug مش فشل. ده دليل.', 'nod'],
  ['Dance break!', 'استراحة رقص!', 'dance']
];
let tip = 0;
function poke() { const x = TIPS[tip++ % TIPS.length]; sound(660); say(x[0], x[1], x[2], true); }
function explain(target, clicked) {
  const blk = target.closest('#pal .blk');
  // WHY is the engine's own one-line description of every block type.
  if (blk && typeof WHY !== 'undefined' && WHY[blk.dataset.new]) {
    const why = WHY[blk.dataset.new];
    say(why, null, clicked ? 'jump' : 'point');
    return true;
  }
  const g = GUIDE.find(x => target.closest(x[0]));
  if (g) say(g[1], g[2], g[3]);
  return !!g;
}

/* ---------- Click feedback ---------- */
let ac;
function sound(f) {
  try {
    if (localStorage.getItem('tlp-mute') === '1') return;
    const vol = window.TLP_VOL ? TLP_VOL.factor('fx') : 1; if (!(vol > 0)) return;
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
    o.type = 'triangle'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.6, t + .07);
    g.gain.setValueAtTime(.05 * vol, t); g.gain.exponentialRampToValueAtTime(.001, t + .12);
    o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + .13);
  } catch (e) {}
}
function sparks(x, y) {
  if (still()) return;
  for (let i = 0; i < 9; i++) {
    const s = document.createElement('i'), a = i / 9 * 6.283, d = 26 + Math.random() * 26;
    s.className = 'b3-bit'; s.style.cssText = 'left:' + x + 'px;top:' + y + 'px;background:' + ['#ffc93c', 'var(--a)', 'var(--b)'][i % 3];
    document.body.appendChild(s);
    s.animate([{ transform: 'translate(-50%,-50%) scale(1)' }, { transform: 'translate(calc(-50% + ' + Math.cos(a) * d + 'px),calc(-50% + ' + Math.sin(a) * d + 'px)) scale(0)' }], { duration: 420 + Math.random() * 160, easing: 'cubic-bezier(.1,.8,.3,1)' }).onfinish = () => s.remove();
  }
}
const REACT = ['jump', 'nod', 'spin', 'wave'], CARDS = '.mode-card, .mini-card, .pvcard, .playcard, .home-feat';
let turn = 0, hoverT = 0;
function wire() {
  const aim = e => { pointer.x = e.clientX; pointer.y = e.clientY; };
  addEventListener('pointermove', aim, { passive: true });
  addEventListener('pointerdown', aim, { passive: true });
  document.addEventListener('click', e => {
    const el = e.target.closest && e.target.closest('button, a[href], [role="button"], summary');
    if (!el || el.closest('#b3') || el.disabled) return;
    clearTimeout(hoverT);
    if (e.clientX || e.clientY) sparks(e.clientX, e.clientY);
    sound(420 + (turn % 4) * 70);
    if (!explain(e.target, true)) { const h = activeHost(); if (h) h.who.act(REACT[turn % REACT.length]); }
    turn++;
  }, true);
  document.addEventListener('pointerover', e => {
    if (e.pointerType !== 'mouse') return;
    clearTimeout(hoverT);
    if (e.target.closest) hoverT = setTimeout(() => explain(e.target), 450);
  });
  // Cards lean towards the pointer.
  document.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || still() || !e.target.closest) return;
    const c = e.target.closest(CARDS);
    if (!c) return;
    const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    c.classList.add('b3-tilt');
    c.style.setProperty('--rx', (.5 - y) * 9 + 'deg'); c.style.setProperty('--ry', (x - .5) * 11 + 'deg');
    c.style.setProperty('--gx', x * 100 + '%'); c.style.setProperty('--gy', y * 100 + '%');
  }, { passive: true });
  document.addEventListener('pointerout', e => {
    const c = e.target.closest && e.target.closest('.b3-tilt');
    if (c && !c.contains(e.relatedTarget)) c.classList.remove('b3-tilt');
  });
  // The mission engine announces its own lines through buddySay().
  document.addEventListener('tlp-buddy', e => { const h = activeHost(); if (h) { h.who.talk(1600); if (e.detail.mood) h.who.act({ happy: 'cheer', hype: 'jump', worried: 'sad', sad: 'sad' }[e.detail.mood] || 'nod'); } });
  document.addEventListener('tlp-say', e => say(e.detail.en, e.detail.ar, e.detail.act));
  document.addEventListener('tlp-avatar-change', () => hosts.forEach(h => { h.who.build(); h.who.act('spin'); }));
}

/* ---------- Every page has its own host ---------- */
// file name: [crew member, heading it stands above, English, Arabic]. Without a
// heading the host stays in the corner, so the archive books keep their own look.
const BOOK = ['nullo', '', 'Old pages hide good stories. Turn one!', 'الصفحات القديمة مليانة حكايات. اقلب صفحة!'];
const PAGES = {
  auth: ['varra', '.acct-head', 'I am Varra. I keep one value safe: your progress.', 'أنا Varra. بحافظ على قيمة واحدة: تقدمك.'],
  placement: ['forka', '.acct-head', 'I am Forka. Your answers choose the path!', 'أنا Forka. إجاباتك هي اللي بتختار الطريق!'],
  leaderboard: ['kernox', '.lbhero', 'I am Kernox. Every star on this board was earned.', 'أنا Kernox. كل نجمة هنا صاحبها تعب فيها.'],
  friends: ['stakk', '.fr-hero', 'I am Stakk. Every friend you add makes us taller!', 'أنا Stakk. كل صاحب بتضيفه بيخلينا أطول!'],
  progress: ['loopi', '.prog h2', 'I am Loopi. A little every day, again and again!', 'أنا Loopi. شوية كل يوم، ونكرر تاني وتاني!'],
  bonus: ['octabit', '.wrap.bl h1', 'I am Octabit. Eight arms, and bonus missions for all of them.', 'أنا Octabit. عندي تمن دراعات ومهمات إضافية ليهم كلهم.'],
  parent: ['loopi', 'h1.glitch', 'I am Loopi. Here you can follow every small step they take.', 'أنا Loopi. هنا تقدر تتابع كل خطوة صغيرة.'],
  admin: ['snag', 'h1.glitch', 'I am Snag. If something breaks, I will sniff it out.', 'أنا Snag. لو في حاجة خربانة هلاقيها.'],
  privacy: ['varra', 'main h1', 'I am Varra. This page says what we keep, and why.', 'أنا Varra. الصفحة دي بتقول إحنا بنحتفظ بإيه وليه.'],
  tutor: ['', '', 'Ask RoboUnison anything about code. No question is too small.', 'اسأل RoboUnison أي سؤال عن البرمجة. مفيش سؤال صغير.'],
  history: ['octabit', '', 'I am Octabit. This is where all of us come from!', 'أنا Octabit. من هنا بدأت حكايتنا كلنا!']
};

/* ---------- Start ---------- */
// A busy graphics card can refuse a new picture, so a refusal is tried twice more.
let tries = 0;
function start() {
  const file = location.pathname.split('/').pop().replace('.html', ''), book = /^archives/.test(file), page = book ? BOOK : PAGES[file], root = document.documentElement;
  const hero = $('#home .hero'), hub = $('.hero-stage'), intro = $('#intro'), at = page && page[1] && $(page[1]), look = page && page[0] ? crewLook(page[0]) : undefined;
  // Without its world the page still has its characters.
  try { if (intro) tunnel(intro); } catch (e) { $$('.b3-cover').forEach(c => c.remove()); }
  try { if (!book && file !== 'history') world(); } catch (e) { $$('#b3World').forEach(c => c.remove()); }
  if (window.TLP_ARENA) TLP_ARENA.mount = mountArena;
  // The opening story can already be playing when this file is ready.
  document.addEventListener('tlp-story', tellStory); tellStory();
  // Each canvas takes a moment to set up, so the page gets a breath between them.
  const steps = [
    () => { if (hero) { const slot = document.createElement('div'), d = document.createElement('div'); slot.className = 'b3-slot'; d.className = 'b3-holder b3-home'; slot.append(d); hero.insertBefore(slot, hero.firstChild); heroHost(d, 1.05);
      // The robot stays beside the title while its column is on screen, then follows in the corner.
      // The page around it has effects that would stop it from being pinned, so the small one sits outside.
      new IntersectionObserver(e => { const mini = !e[e.length - 1].isIntersecting; if (mini !== d.classList.contains('mini')) { d.classList.toggle('mini', mini); (mini ? document.body : slot).append(d); } }, { rootMargin: '-200px 0px 0px 0px' }).observe(slot); } },
    () => { if (at) { const d = document.createElement('div'); d.className = 'b3-holder b3-page'; at.parentNode.insertBefore(d, at); heroHost(d, 1.05, look); } },
    () => { if (hub) { hub.classList.add('b3-holder'); heroHost(hub, 1.1); } root.classList.add('has-3d'); },
    function mission() { try { stage(); } catch (e) { $$('.b3-stage').forEach(c => c.remove()); if (tries++ < 2) setTimeout(mission, 2500); else throw e; } },
    () => companion(at ? undefined : look),
    () => {
      wire();
      const greet = () => { if ($('#intro, #cine')) return setTimeout(greet, 900); if ($('#liveOv')) return; if (page) say(page[2], page[3], 'wave'); else say('Hi! I am your robot. Click me, or point at anything and I will explain it.', 'أهلاً! أنا الروبوت بتاعك. دوس عليّا، أو شاور على أي حاجة وأنا أشرحهالك.', 'wave'); };
      setTimeout(greet, 1000);
    }
  ];
  run();
  (function next() {
    const step = steps.shift();
    if (!step) return;
    try { step(); } catch (e) { console.warn('3D view skipped:', e); }
    setTimeout(next, 60);
  })();
}
// The page itself comes first; the 3D layer starts once it has loaded.
// A page that draws its own world (escape.html) only borrows the character.
if (document.body.dataset.own3d) { /* nothing to start */ } else if (document.readyState === 'complete') start(); else addEventListener('load', start, { once: true });
