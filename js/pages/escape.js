/*
 * Module: Escape the Facility, 3D view and controls
 * Draws the rooms described by js/escape-core.js, moves the player's own avatar
 * through them and opens the computers. No rule of the game lives here.
 */
import * as T from '../vendor/three.module.min.js';
import { cast } from './escape-cast.js?v=6';
import { films } from './escape-films.js?v=2';

window.TLP_BUSY = true; // no "are you still here?" window in this game: stopping to think is part of it
const SONG = window.TLP_ESCAPE_MUSIC, WORDS = window.TLP_ESCAPE_WORDS, SCRIPT = window.TLP_ESCAPE_SCRIPT, AI = window.TLP_ESCAPE_AI, C = window.TLP_ESCAPE, L = C.LEVELS, MYS = 99, $ = (s, r) => (r || document).querySelector(s);
const ui = $('#escUi'), canvas = $('#escView'), body = document.body;
const lerp = (a, b, k) => a + (b - a) * k, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches || !!(window.TLP && TLP.FX && TLP.FX.get());
const touch = matchMedia('(pointer: coarse)').matches;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// Every text is [English, Arabic]; the Arabic shows under it when that setting is on.
const two = (t, tag) => `<${tag || 'span'}>${esc(t[0])}<i class="ar" lang="ar" dir="rtl">${esc(t[1])}</i></${tag || 'span'}>`;
const flag = (k, x) => { try { if (x === undefined) return localStorage.getItem(k) !== '0'; localStorage.setItem(k, x ? '1' : '0'); } catch (e) { return true; } };
const sound = k => { if (!flag('tlp-escape-fx')) return; try { TLP_MUSIC.blip(k, true); } catch (e) {} };

/* ---------- Saved progress: best stars, time and collected rewards for each room ---------- */
const store = () => { let id = 'guest'; try { id = TLP_AUTH.getActiveLearner().id || id; } catch (e) {} return 'tlp-escape:' + id; };
function load() {
  let p = null; try { p = JSON.parse(localStorage.getItem(store())); } catch (e) {}
  // The first version kept a plain list in the old order of rooms.
  if (p && Array.isArray(p.stars)) { const o = { stars: {}, best: {} }; C.OLD.forEach((id, i) => { o.stars[id] = p.stars[i]; o.best[id] = (p.best || [])[i]; }); p = o; }
  const s = p && p.stars || {}, b = p && p.best || {};
  return { stars: L.map(l => clamp(Math.floor(+s[l.id]) || 0, 0, 3)), best: L.map(l => Math.max(0, +b[l.id]) || 0), story: !!(p && p.story), trail: p && typeof p.trail === 'string' ? p.trail : 'none', hard: !!(p && p.hard), fire: Object.assign({}, p && p.fire), day: String(p && p.day || ''), solved: Math.max(0, Math.floor(+(p && p.solved)) || 0) };
}
// The best run of each room, as x, y, z ten times a second, so the player can race it.

function keep(p) { const o = { stars: {}, best: {}, story: p.story, trail: p.trail, hard: p.hard, fire: p.fire, day: p.day, solved: p.solved }; L.forEach((l, i) => { if (p.stars[i]) o.stars[l.id] = p.stars[i]; if (p.best[i]) o.best[l.id] = p.best[i]; }); try { localStorage.setItem(store(), JSON.stringify(o)); } catch (e) {} }
const nextRoom = p => { const i = p.stars.findIndex(x => !x); return i < 0 ? L.length - 1 : i; };
// Trails behind the robot: stars open them, and a new one is put on at once.
const TRAILS = [['none', 0, 'Off', 'بدون', '#5b6aa8'], ['spark', 1, 'Spark', 'شرارة', '#ffd23f'], ['fire', 9, 'Fire', 'نار', '#ff7a2b'], ['code', 21, 'Code', 'كود', '#3dffa2'], ['rainbow', 36, 'Rainbow', 'قوس قزح', '#ff5cc8'], ['star', 60, 'Galaxy', 'مجرة', '#b48bff']];
// The mystery room: the first one of a day is the same for everybody and pays a bonus, every one after it is random.
const today = () => { const t = new Date(); return t.getFullYear() * 10000 + t.getMonth() * 100 + 100 + t.getDate(); };
let riddle = null;
const total = p => p.stars.reduce((a, b) => a + (b || 0), 0);

/* ---------- Renderer ---------- */
let gl = null, soft = false;
try {
  const o = { canvas, antialias: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true };
  try { gl = new T.WebGLRenderer(o); } catch (e) { soft = true; gl = new T.WebGLRenderer({ ...o, antialias: false, failIfMajorPerformanceCaveat: false }); }
} catch (e) { gl = null; }
const scene = new T.Scene(), cam = new T.PerspectiveCamera(56, 1, .1, 130);
// The exact brightness curve is slow to work out for every pixel; a square root looks the same.
if (soft) T.ShaderChunk.colorspace_fragment = 'gl_FragColor.rgb = sqrt(max(gl_FragColor.rgb, 0.));';
// Never blurry: without a graphics card the picture may move a little less smoothly, but it stays sharp.
let quality = soft ? .9 : Math.min(devicePixelRatio || 1, 1.75);
const FLOOR = soft ? .65 : .8;
function size() {
  if (!gl) return;
  const w = innerWidth, h = innerHeight;
  gl.setPixelRatio(soft && mode === 'title' ? Math.max(quality, 1.3) : quality); // the start screen stands still, so it can afford smooth edges
  gl.setSize(w, h, false);
  // A narrow phone needs a wider view to show the same path.
  cam.aspect = w / h; cam.fov = w < h ? 70 : 56; cam.updateProjectionMatrix();
}
addEventListener('resize', size);

/* ---------- Materials ---------- */
const uni = { time: { value: 0 }, power: { value: .15 }, me: { value: new T.Vector3() } };
// Without a graphics card the processor draws every pixel. This paint works out the light once per corner instead of
// once per pixel, so the time goes into sharpness. The seams and the light around the player stay per pixel, and cheap.
const LIT = { sky: { value: new T.Color() }, low: { value: new T.Color() }, sun: { value: new T.Vector3() }, torch: { value: 1 }, me: uni.me, uPower: uni.power };
class Paint extends T.MeshBasicMaterial {
  constructor(o) {
    const { emissive, emissiveIntensity, roughness, metalness, envMapIntensity, glow, ...rest } = o; super(rest);
    const shine = new T.Color(emissive || 0), much = emissiveIntensity == null ? 1 : emissiveIntensity; this.userData.glow = new T.Color(0);
    this.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, LIT, { uE: { value: shine }, uK: { value: much }, uGlow: { value: this.userData.glow } });
      sh.vertexShader = 'uniform vec3 sky, low, sun; varying vec4 vL; varying vec3 vW; varying vec2 vG;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
        mat4 M = modelMatrix;
        #ifdef USE_INSTANCING
          M = modelMatrix * instanceMatrix;
        #endif
        vec3 nn = normalize(mat3(M) * (normal / vec3(dot(M[0].xyz, M[0].xyz), dot(M[1].xyz, M[1].xyz), dot(M[2].xyz, M[2].xyz))));
        vW = (M * vec4(transformed, 1.)).xyz; vG = (abs(nn.y) > .5 ? vW.xz : abs(nn.x) > .5 ? vW.zy : vW.xy) * .5;
        vec3 eye = normalize(cameraPosition - vW); float edge = 1. - max(0., dot(nn, eye));
        vL.rgb = mix(low, sky, nn.y * .5 + .5) + sun * max(0., dot(nn, vec3(-.32, .81, .49))) + sky * edge * edge * .35;
        vL.a = pow(max(0., dot(nn, normalize(eye + vec3(-.32, .81, .49)))), 22.) * .55;
        #ifdef USE_INSTANCING
          vL.a = 0.; // the flat pillars
        #endif`);
      sh.fragmentShader = 'varying vec4 vL; varying vec3 vW; varying vec2 vG; uniform vec3 me, uE, uGlow; uniform float torch, uK, uPower;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `
        vec3 off = vW - me; vec3 L = vL.rgb + vec3(1., .92, .76) * (torch / (1. + dot(off, off) * .16));
        #ifdef SEAMS
          outgoingLight *= L;
          vec2 q = abs(fract(vG) - .5); float s = smoothstep(.478, .492, max(q.x, q.y));
          outgoingLight = outgoingLight * (1. - s * .5) + uGlow * s * (.05 + uPower * .2);
        #else
          outgoingLight = outgoingLight * L * (1.15 / (.75 + L.g * .7)) * .8 + vL.a;
        #endif
        outgoingLight += uE * uK;
        #include <opaque_fragment>`);
    };
  }
  customProgramCacheKey() { return 'paint'; }
}
const Solid = soft ? Paint : T.MeshStandardMaterial, plain = o => o;
function simplify(root) {
  if (!soft) return;
  const seen = new Map();
  root.traverse(o => { const m = o.material; if (!m || !m.isMeshStandardMaterial) return; if (!seen.has(m)) seen.set(m, new Paint({ color: m.color, map: m.map, emissive: m.emissive, emissiveIntensity: m.emissiveIntensity, vertexColors: m.vertexColors, transparent: m.transparent, opacity: m.opacity, side: m.side, depthWrite: m.depthWrite })); o.material = seen.get(m); });
}
// Panels, seams and a soft pool of light around the player, worked out from the world position.
function panel(color, o) {
  const m = new Solid(plain(Object.assign({ color, roughness: .55, metalness: .45 }, o)));
  m.userData.glow = m.userData.glow || new T.Color('#000'); if (soft) { m.defines = { SEAMS: 1 }; return m; }
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uPower: uni.power, uGlow: { value: m.userData.glow } });
    sh.vertexShader = 'varying vec3 vW; varying vec3 vN2;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 wq = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        wq = instanceMatrix * wq;
      #endif
      vW = (modelMatrix * wq).xyz; vN2 = normalize(mat3(modelMatrix) * objectNormal);`);
    sh.fragmentShader = 'varying vec3 vW; varying vec3 vN2; uniform float uPower; uniform vec3 uGlow;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      vec2 gp = abs(vN2.y) > .5 ? vW.xz : abs(vN2.x) > .5 ? vW.zy : vW.xy;
      vec2 gd = abs(fract(gp / 2.0) - .5) * 2.0;
      float seam = smoothstep(.968, .99, max(gd.x, gd.y));
      vec2 cell = floor(gp / 2.0); float rnd = fract(sin(dot(cell, vec2(12.9, 78.2))) * 43758.5);
      diffuseColor.rgb *= (.82 + rnd * .3) * (1.0 - seam * .55);
      totalEmissiveRadiance += uGlow * seam * (.03 + uPower * .2);
      float dot1 = smoothstep(.09, .06, length(fract(gp / 2.0) - vec2(.12)));
      totalEmissiveRadiance += uGlow * dot1 * step(.72, rnd) * (.25 + uPower);`);
  };
  m.customProgramCacheKey = () => 'panel';
  return m;
}
const mats = {
  floor: panel('#39456b'), code: panel('#2f6d78'), fall: panel('#7a5638'), move: panel('#6d6230'), belt: panel('#44506e'), wall: panel('#26304f', { roughness: .7 }), door: panel('#4a5170', { metalness: .7, roughness: .35 }),
  dark: new Solid(plain({ color: '#151b30', roughness: .5, metalness: .6 })), metal: new Solid(plain({ color: '#8a97bd', roughness: .3, metalness: .8 })),
  rim: new T.MeshBasicMaterial({ color: '#35d6ff' }), codeRim: new T.MeshBasicMaterial({ color: '#7dffcf' }), fallRim: new T.MeshBasicMaterial({ color: '#ff9a3a' }), moveRim: new T.MeshBasicMaterial({ color: '#ffe14d' }), bad: new T.MeshBasicMaterial({ color: '#ff2f5e' }), good: new T.MeshBasicMaterial({ color: '#3dffa2' }),
  lamp: new T.MeshBasicMaterial({ color: '#222a40' }), gold: new Solid(plain({ color: '#ffd23f', emissive: '#ffb300', emissiveIntensity: .9, roughness: .3, metalness: .5 })),
  spike: new Solid({ color: '#ff5f78', emissive: '#6b0a22', roughness: .3, metalness: .4 }), hammer: new Solid({ color: '#5b6794', roughness: .35, metalness: .6 }),
  bug: new Solid(plain({ color: '#8b2bd6', emissive: '#4a0f80', roughness: .35, metalness: .2 })), eye: new T.MeshBasicMaterial({ color: '#f6ff5a' }),
  beam: new T.MeshBasicMaterial({ color: '#ff3b6b', transparent: true, opacity: .85, depthWrite: false }), halo: new T.MeshBasicMaterial({ color: '#ff2f5e', transparent: true, opacity: .2, depthWrite: false, blending: T.AdditiveBlending })
};
const G = { box: new T.BoxGeometry(1, 1, 1), ball: new T.SphereGeometry(.5, 24, 18), low: new T.SphereGeometry(.5, 14, 10), tube: new T.CylinderGeometry(.5, .5, 1, 28), ring: new T.TorusGeometry(1, .06, 8, 40), bolt: null, cone: new T.ConeGeometry(.5, 1, 16) };
{ const s = new T.Shape(); [[.1, .55], [-.32, -.08], [-.04, -.08], [-.12, -.55], [.32, .1], [.04, .1]].forEach((p, i) => (i ? s.lineTo(...p) : s.moveTo(...p))); G.bolt = new T.ExtrudeGeometry(s, { depth: .14, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 1 }).center(); }
const mesh = (p, g, m, x, y, z, sx, sy, sz) => { const o = new T.Mesh(g, m); o.position.set(x || 0, y || 0, z || 0); if (sx) o.scale.set(sx, sy === undefined ? sx : sy, sz === undefined ? sx : sz); p.add(o); return o; };

// Smooth noise that repeats without an edge, as a picture. Used when there is no graphics card.
function noisePic() {
  const N = 256, px = new Uint8Array(N * N * 4), r = [8, 18, 40].map(k => ({ k, v: Float32Array.from({ length: k * k }, Math.random) })), f = x => x * x * (3 - 2 * x);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let s = 0; r.forEach(({ k, v }, i) => { const a = x / N * k, b = y / N * k, i0 = Math.floor(a), j0 = Math.floor(b), u = f(a - i0), w = f(b - j0), g = (p, q) => v[(q % k) * k + p % k]; s += lerp(lerp(g(i0, j0), g(i0 + 1, j0), u), lerp(g(i0, j0 + 1), g(i0 + 1, j0 + 1), u), w) * [.5, .33, .17][i]; }); px.fill(s * 255, (y * N + x) * 4, (y * N + x) * 4 + 3); px[(y * N + x) * 4 + 3] = 255; }
  const t = new T.DataTexture(px, N, N); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapNearestFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
// Molten lava, or a starry void where the level asks for one.
const lavaMat = new T.ShaderMaterial({
  defines: soft ? { SOFT: 1 } : {},
  uniforms: { t: uni.time, pic: { value: soft ? noisePic() : null }, me: uni.me, hot: { value: 1 }, cA: { value: new T.Vector3() }, cB: { value: new T.Vector3() }, cC: { value: new T.Vector3() }, far: { value: new T.Color('#05070f') }, power: uni.power },
  vertexShader: 'varying vec3 w; varying float dist; void main(){ vec4 q = modelMatrix * vec4(position,1.); w = q.xyz; vec4 v = viewMatrix * q; dist = -v.z; gl_Position = projectionMatrix * v; }',
  fragmentShader: `varying vec3 w; varying float dist; uniform float t, hot, power; uniform vec3 far, cA, cB, cC; uniform sampler2D pic;
    float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
    float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
    void main(){
      vec2 p = w.xz * .34;
      #ifdef SOFT
        float a = texture2D(pic, p*.12 + t*.012).r, b = texture2D(pic, p*.19 - t*.016 + a*.12).r, c = b;
      #else
        float a = n(p + t*.12), b = n(p*2.3 - t*.16 + a*2.), c = n(p*5. + b*3.);
      #endif
      float k = a*.5 + b*.34 + c*.16, crack = pow(1. - abs(k - .5)*2., 6.);
      vec3 lava = mix(cA, cB, smoothstep(.38,.78,k)); lava = mix(lava, cC, smoothstep(.55, 1., crack)); lava *= .75 + power * .45;
      float star = hot > .5 ? 0. : step(.975, h(floor(w.xz*2.))) * smoothstep(.22, .06, length(fract(w.xz*2.) - .5)) * (.6 + .4*sin(t*2. + h(floor(w.xz*2.))*40.));
      vec3 space = mix(vec3(.02,.01,.07), vec3(.23,.08,.45), a*b*1.6) + star;
      vec3 col = mix(space, lava, hot);
      gl_FragColor = vec4(mix(col, far, smoothstep(26., 78., dist)), 1.);
      #include <colorspace_fragment>
    }`
});

/* ---------- Lights ---------- */
scene.background = new T.Color('#05070f'); scene.fog = new T.Fog('#05070f', 12, 62);
const sky = new T.HemisphereLight('#a9c4ff', '#ff6a2a', .4), sun = new T.DirectionalLight('#dfe9ff', .3), torch = new T.PointLight('#fff0d0', 26, 13, 1.6), glow = new T.PointLight('#35d6ff', 14, 16, 1.7);
sun.position.set(-4, 10, 6); scene.add(sky, sun, sun.target, torch, glow);
function studio() {
  if (soft) { scene.remove(torch, glow, sky, sun); return; }
  const room = new T.Scene(), pm = new T.PMREMGenerator(gl); room.background = new T.Color('#18203a');
  [[0, 6, 0, 8, .2, 8, 5], [-6, 2, 3, .2, 6, 5, 3], [6, 2, 1, .2, 5, 5, 2.4]].forEach(b => mesh(room, G.box, new T.MeshBasicMaterial({ color: new T.Color(b[6], b[6], b[6]) }), ...b.slice(0, 6)));
  scene.environment = pm.fromScene(room, .03).texture; pm.dispose();
}

/* ---------- One room ---------- */
let lv = 0, level = L[0], v = {}, els = [], d = null, room = null, parts = new Map(), who = null, hero = new T.Group(), shadow, sparks = [], bits, embers, lampMesh, screens = {}, power = .12, face = 0, aim = 0, lean = 0;

/* The trail: one flat ribbon behind the robot, drawn once per frame, with a sharp picture along it. */
const RIB = 46, ribbon = (() => {
  const g = new T.BufferGeometry(), n = RIB * 2, ix = []; for (let i = 0; i < RIB - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(n * 2), 2)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 4).fill(1), 4)); g.setIndex(ix);
  const m = new T.Mesh(g, new T.MeshBasicMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, vertexColors: true, fog: false })); m.frustumCulled = false; m.visible = false; m.renderOrder = 3; scene.add(m); return m;
})();
let ribPts = [], ribLen = 0, trail = 'none'; const ribArt = {};
function trailArt(k) {
  if (ribArt[k]) return ribArt[k]; const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'), fill = (y0, y1, l) => { const q = g.createLinearGradient(0, y0, 0, y1); l.forEach(([a, b]) => q.addColorStop(a, b)); g.fillStyle = q; g.fillRect(0, 0, 512, 256); };
  if (k === 'spark') fill(0, 256, [[0, 'rgba(255,210,63,0)'], [.3, 'rgba(255,210,63,.55)'], [.5, '#fffbe0'], [.7, 'rgba(255,210,63,.55)'], [1, 'rgba(255,210,63,0)']]);
  else if (k === 'fire') { [['#ff3b1f', 118, 34], ['#ff8a1f', 84, 26], ['#ffe04d', 46, 16]].forEach(([q, h, w], n) => { g.fillStyle = q; g.beginPath(); for (let x = 0; x <= 512; x += 4) g.lineTo(x, 128 - h + w * Math.sin(x / 512 * Math.PI * (4 + n * 2)) * .6); for (let x = 512; x >= 0; x -= 4) g.lineTo(x, 128 + h - w * Math.sin(x / 512 * Math.PI * (6 - n * 2) + 1) * .6); g.fill(); }); }
  else if (k === 'code') { fill(0, 256, [[0, 'rgba(5,40,30,.0)'], [.12, 'rgba(5,46,34,.85)'], [.88, 'rgba(5,46,34,.85)'], [1, 'rgba(5,40,30,0)']]); g.fillStyle = '#3dffa2'; g.font = '800 84px Consolas, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; [['1', 0, '{', 1], [0, 1, '}', ';']].forEach((r, y) => r.forEach((s, x) => { g.save(); g.translate(64 + x * 128, 76 + y * 104); g.rotate(-Math.PI / 2); g.fillText(s, 0, 0); g.restore(); })); }
  else if (k === 'rainbow') ['#ff4d5e', '#ff9f38', '#ffe14d', '#4ddc7a', '#45b6ff', '#a06bff'].forEach((q, i) => { g.fillStyle = q; g.fillRect(0, 8 + i * 40, 512, 41); });
  else { fill(0, 256, [[0, 'rgba(90,40,220,0)'], [.2, 'rgba(96,52,230,.9)'], [.5, '#ff7ae0'], [.8, 'rgba(60,90,255,.9)'], [1, 'rgba(60,90,255,0)']]); g.fillStyle = '#fff'; [[50, 90, 26], [150, 160, 16], [230, 70, 14], [300, 150, 30], [400, 96, 18], [470, 170, 14]].forEach(([x, y, r]) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, q = i % 2 ? r * .42 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); }); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; t.anisotropy = 8; t.userData.keep = true; return ribArt[k] = t;
}
function wear(k) { trail = k; if (k !== 'none') { ribbon.material.map = trailArt(k); ribbon.material.needsUpdate = true; } ribPts = []; ribbon.visible = false; }
function moveTrail(dt) {
  const on = trail !== 'none' && (mode === 'play' || mode === 'film' || mode === 'done') && !d.dead; if (!on) { ribPts = []; ribbon.visible = false; return; }
  const h = ribPts[0], far = h ? Math.hypot(d.x - h.x, d.y - h.y, d.z - h.z) : 0; if (far > 4) ribPts = [];
  if (!ribPts.length || far > .13) { ribLen += far > 4 ? 0 : far; ribPts.unshift({ x: d.x, y: d.y, z: d.z, u: ribLen, life: 1 }); if (ribPts.length > RIB - 1) ribPts.pop(); }
  ribPts.forEach(q => { q.life -= dt * 1.15; }); while (ribPts.length && ribPts[ribPts.length - 1].life <= 0) ribPts.pop();
  ribbon.visible = ribPts.length > 1; if (!ribbon.visible) return;
  const P = ribbon.geometry.attributes.position, U = ribbon.geometry.attributes.uv, K = ribbon.geometry.attributes.color, l = [{ x: d.x, y: d.y, z: d.z, u: ribLen + Math.hypot(d.x - ribPts[0].x, d.z - ribPts[0].z), life: 1 }, ...ribPts];
  let sx = 1, sz = 0; for (let i = 0; i < RIB; i++) { const q = l[Math.min(i, l.length - 1)], a = l[Math.max(0, Math.min(i, l.length - 1) - 1)], b = l[Math.min(i + 1, l.length - 1)], dx = a.x - b.x, dz = a.z - b.z, r = Math.hypot(dx, dz); if (r > .02) { sx = dz / r; sz = -dx / r; }
    const life = i < l.length ? Math.max(0, q.life) : 0, w = .12 + .34 * Math.sqrt(life), y = q.y + .14 + (1 - life) * .12; P.setXYZ(i * 2, q.x + sx * w, y, -(q.z + sz * w)); P.setXYZ(i * 2 + 1, q.x - sx * w, y, -(q.z - sz * w)); const u = q.u * .42; U.setXY(i * 2, u, 1); U.setXY(i * 2 + 1, u, 0); K.setW(i * 2, life * .95); K.setW(i * 2 + 1, life * .95); }
  P.needsUpdate = U.needsUpdate = K.needsUpdate = true;
}
const buddy = new T.Group(); let virus = null, squash = 1, squashV = 0, dustT = 0, lastEvent = 0;
{ // Unison, the flying friend.
  const pale = new Solid(plain({ color: '#eef4ff', roughness: .25, metalness: .2 })), eye = new T.MeshBasicMaterial({ color: '#6ff3ff' });
  mesh(buddy, G.ball, pale, 0, 0, 0, .62, .56, .58); mesh(buddy, G.ball, mats.dark, 0, .01, .13, .48, .34, .4); buddy.userData.eyes = [-.1, .1].map(x => mesh(buddy, G.low, eye, x, .03, .32, .09, .15, .05));
  buddy.userData.ring = mesh(buddy, G.ring, mats.gold, 0, -.02, 0, .42); buddy.userData.ring.rotation.x = Math.PI / 2; mesh(buddy, G.tube, mats.dark, 0, .34, 0, .03, .18, .03); mesh(buddy, G.low, mats.gold, 0, .45, 0, .1);
  scene.add(buddy);
}
function makeVirus() {
  const g = new T.Group(), skin = new Solid(plain({ color: '#5a0f3c', emissive: '#7a0a35', roughness: .4, metalness: .3 })); mesh(g, G.ball, skin, 0, 0, 0, 5);
  g.userData.spikes = new T.Group(); g.add(g.userData.spikes); for (let i = 0; i < 22; i++) { const y = 1 - (i + .5) / 11, r = Math.sqrt(1 - y * y), a = i * 2.4, q = mesh(g.userData.spikes, G.cone, i % 2 ? skin : mats.bad, Math.cos(a) * r * 2.7, y * 2.7, Math.sin(a) * r * 2.7, .8, 1.5, .8); q.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), P3.set(Math.cos(a) * r, y, Math.sin(a) * r)); }
  g.userData.eyes = [-1, 1].map(x => { const e = new T.Group(); e.position.set(x * .85, .5, 2.05); mesh(e, G.ball, mats.eye, 0, 0, 0, 1.15, 1, .7); mesh(e, G.low, new T.MeshBasicMaterial({ color: '#14020c' }), 0, 0, .3, .4); const b = mesh(e, G.box, mats.dark, 0, .55, .2, 1.4, .3, .5); b.rotation.z = x * .4; g.add(e); return e; });
  g.userData.mouth = mesh(g, G.ball, new T.MeshBasicMaterial({ color: '#14020c' }), 0, -.95, 2.05, 1.9, .5, .7); return g;
}
const X = cast({ Solid, mats, G, mesh, soft, C });
const FILMS = films({ Solid, mats, G, mesh, soft, X, LIT, makeVirus, simplify, env: () => scene.environment, canvas, sound, SCRIPT });
let movie = null, foe = null, strike = null, wallCode = null, town = null, radioAt = 0;
// How each chapter looks: walls, floor, dark parts, air, light from below, sparks in the air, and three colours of the liquid (none: a starry void).
const WORLDS = [
  { wall: '#26304f', floor: '#39456b', dark: '#151b30', air: '#1a2752', under: '#ff5a1e', ember: '#ff9a4a', hot: [[.05, .006, .008], [.5, .05, .01], [1, .42, .06]], signs: '10' },
  { wall: '#1c4048', floor: '#3a5a62', dark: '#0f252c', air: '#0f3a3c', under: '#4dff7a', ember: '#a6ff5a', hot: [[.0, .035, .02], [.02, .3, .08], [.5, 1, .12]], signs: '#"' },
  { wall: '#3a2668', floor: '#54418a', dark: '#1f1338', air: '#2c1a5c', under: '#5a2bd0', ember: '#b79bff', signs: '?{' },
  { wall: '#5c3826', floor: '#5b5560', dark: '#2b1a12', air: '#4a2a16', under: '#ffb52e', ember: '#ffd98a', hot: [[.07, .025, .0], [.6, .24, .01], [1, .88, .3]], signs: '+%' },
  { wall: '#5d74ad', floor: '#62759f', dark: '#22335f', air: '#2a5a9c', under: '#4cb8ff', ember: '#c6f6ff', hot: [[.01, .03, .16], [.05, .2, .8], [.65, .97, 1]], signs: '01' },
  { wall: '#451638', floor: '#573058', dark: '#1f0719', air: '#4a0f3a', under: '#ff2f7a', ember: '#ff7ab8', hot: [[.06, .0, .03], [.36, .0, .16], [1, .2, .55]], signs: 'x!' }
];
let look0 = WORLDS[0]; const dress = W => ['wall', 'floor', 'dark'].forEach(k => mats[k].color.set(W[k]));
const lamps = [], M4 = new T.Matrix4(), Q0 = new T.Quaternion(), P3 = new T.Vector3(), S3 = new T.Vector3();
const SIGN = { 'OPEN SESAME': 'افتح يا سمسم', EVEN: 'زوجي', '10 m': '10 أمتار', 'x 5': '5 مرات', 'power 3': 'القوة 3', '1st': 'الأول', '2nd': 'الثاني', '3rd': 'الثالث', '4th': 'الرابع', '5 rows x 3': '5 صفوف × 3', '{ BUG }': 'خلل', OUT: 'الخروج' };
const signAr = t => arabic() ? SIGN[t] || (/^ROOM /.test(t) ? 'الغرفة ' + t.slice(5) : '') : '';
const textTex = (lines, color, w, h) => {
  const c = document.createElement('canvas'), ar = signAr(lines); c.width = w || 1024; c.height = h || 384; const g = c.getContext('2d');
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.shadowColor = color; g.shadowBlur = 40;
  const put = (s, y, k) => { g.font = `800 ${Math.min(240, c.width / Math.max(3, s.length) * 1.5) * k}px "Baloo Bhaijaan 2", system-ui, sans-serif`; g.fillText(s, c.width / 2, y); g.fillText(s, c.width / 2, y); };
  if (ar) { put(lines, c.height * .28, .72); put(ar, c.height * .74, .72); } else put(lines, c.height / 2, 1);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
};
const label = (p, text, color, x, y, z, w) => mesh(p, new T.PlaneGeometry(1, .375), new T.MeshBasicMaterial({ map: textTex(text, color), transparent: true, depthWrite: false, fog: false }), x, y, z, w, w, 1);
const shaftTex = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d'), a = g.createRadialGradient(32, 32, 0, 32, 32, 32); a.addColorStop(0, 'rgba(255,255,255,1)'); a.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = a; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();

// The picture of one piece. Sizes that depend on the code are animated in frame().
function draw(e) {
  const g = new T.Group(); let o = { g, e };
  if (e.t === 'plat') {
    const m = e.code ? mats.code : e.fall ? mats.fall : e.belt ? mats.belt : e.move ? mats.move : mats.floor, r = e.code ? mats.codeRim : e.fall ? mats.fallRim : e.move ? mats.moveRim : mats.rim;
    mesh(g, G.box, m, 0, -.5, 0, 1); o.rim = mesh(g, G.box, r, 0, 0, 0, 1); o.scaled = true; if (e.w < 4.2 && e.d < 4.2 && e.id !== 'lift') { o.cap = X.decal(g, e.label); o.cap.position.y = .02 / e.h; }
    if (e.belt) { o.arrows = []; for (let i = 0; i < e.d / 1.6; i++) { const a = mesh(room, G.cone, mats.fallRim, 0, 0, 0, .9, .5, .06); a.rotation.x = Math.PI / 2; o.arrows.push(a); } }
  } else if (e.t === 'gate') {
    const half = level.half || 7, inner = 2.3;
    if (e.exit && level.city) { o.skip = true; room.add(g); return o; }
    if (e.exit) {
      // The frame stays; the two leaves slide apart.
      [-1, 1].forEach(s => { mesh(g, G.box, mats.wall, s * (inner + (half - inner) / 2 + .2), 0, 0, half - inner + .4, 26, .7); mesh(g, G.box, mats.dark, s * (inner + .14), -2.4, .1, .34, 5.2, .9); });
      mesh(g, G.box, mats.wall, 0, 6.5, 0, inner * 2 + .1, 13, .7); mesh(g, G.box, mats.wall, 0, -9.1, 0, half * 2, 8, .7); mesh(g, G.box, mats.dark, 0, .15, .1, inner * 2 + .7, .36, .9);
      o.leaves = [-1, 1].map(s => { const q = new T.Group(); g.add(q); mesh(q, G.box, mats.door, s * inner / 2, -2.5, 0, inner, 5, .34); [-3.8, -2.6, -1.4].forEach(y => mesh(q, G.box, mats.dark, s * inner / 2, y, .2, inner * .7, .2, .1)); return q; });
      o.light = [mesh(g, G.box, mats.bad, 0, .55, .4, 2.6, .14, .1), mesh(g, G.box, mats.bad, -inner - .14, -2.4, .58, .1, 4.8, .08), mesh(g, G.box, mats.bad, inner + .14, -2.4, .58, .1, 4.8, .08)];
      X.bake(g, o.light); o.leaves.forEach(q => X.bake(q));
      o.no = label(g, String(lv === MYS ? 'EXIT' : lv + 2 > L.length ? 'OUT' : 'ROOM ' + (lv + 2)), '#ffffff', 0, 1.6, .5, 4.4);
    } else {
      const f = new T.MeshBasicMaterial({ color: '#ff2f5e', transparent: true, opacity: .3, side: T.DoubleSide, depthWrite: false });
      o.field = mesh(g, G.box, f, 0, -2.5, 0, half * 2, 5, .1); o.bars = [-4.6, -3.4, -2.2, -1, 0].map(y => mesh(g, G.box, mats.bad, 0, y, 0, half * 2, .08, .14));
      [-3.2, 3.2].forEach(x => mesh(g, G.box, mats.dark, x, -2.5, 0, .4, 5.4, .5));
      if (e.stop) { [...g.children].forEach(q => { q.position.y -= 4; }); o.tag = label(g, '{ BUG }', '#ffd0da', 0, -5.9, .2, 3.4); }
    }
  } else if (e.t === 'trap') { Object.assign(o, X.trap(e, g));
  } else if (e.t === 'laser') {
    const n = e.wall ? (soft ? 4 : 6) : 1; o.beams = [];
    for (let i = 0; i < n; i++) { const y = e.wall ? .35 + i * .68 : .1; const a = mesh(g, G.tube, mats.beam, 0, y, 0, .09, e.w, .09), b = mesh(g, G.tube, mats.halo, 0, y, 0, .34, e.w, .34); a.rotation.z = b.rotation.z = Math.PI / 2; o.beams.push(a, b); }
    [-1, 1].forEach(s => mesh(g, G.box, mats.dark, s * (e.w / 2 + .1), e.wall ? 2 : -.1, 0, .4, e.wall ? 4.4 : 1, .5));
    o.eyes = [-1, 1].map(s => mesh(g, G.low, mats.bad, s * (e.w / 2 + .1), e.wall ? 4.35 : .55, 0, .3));
  } else if (e.t === 'drone') {
    o.spin = new T.Group(); g.add(o.spin); mesh(o.spin, G.low, mats.dark, 0, .45, 0, .8); mesh(g, G.low, mats.bad, 0, .5, .3, .34);
    for (let i = 0; i < 6; i++) { const q = mesh(o.spin, G.cone, mats.bad, Math.sin(i * 1.047) * .5, .45, Math.cos(i * 1.047) * .5, .2, .42, .2); q.rotation.set(Math.PI / 2, 0, -i * 1.047, 'YXZ'); q.rotation.y = i * 1.047; q.rotation.z = 0; } X.bake(o.spin);
  } else if (e.t === 'bug') {
    mesh(g, G.ball, mats.bug, 0, .36, 0, 1.05, .74, 1.1); mesh(g, G.box, mats.dark, 0, .5, 0, .05, .52, 1.02);
    [-1, 1].forEach(s => { mesh(g, G.low, mats.eye, s * .2, .46, .46, .22); const a = mesh(g, G.tube, mats.dark, s * .16, .86, .36, .05, .42, .05); a.rotation.z = -s * .5; });
    o.legs = []; [-1, 1].forEach(s => [-.3, 0, .3].forEach(z => { const a = mesh(g, G.box, mats.dark, s * .52, .15, z, .4, .08, .1); a.rotation.z = s * -.5; o.legs.push(a); })); X.bake(g, o.legs);
  } else if (e.t === 'coin') { mesh(g, G.bolt, mats.gold, 0, 0, 0, .95); const s = new T.Sprite(new T.SpriteMaterial({ map: shaftTex, color: '#ffc93c', transparent: true, opacity: .32, depthWrite: false, blending: T.AdditiveBlending })); s.scale.setScalar(1.8); g.add(s); }
  else if (e.t === 'key') { const m = new Solid({ color: e.color, emissive: e.color, emissiveIntensity: .8, metalness: .4, roughness: .3 }), r = mesh(g, G.ring, m, 0, .3, 0, .26); r.scale.z = .8; mesh(g, G.box, m, 0, -.2, 0, .12, .62, .12); mesh(g, G.box, m, .14, -.42, 0, .2, .1, .12); mesh(g, G.box, m, .12, -.24, 0, .16, .1, .12); }
  else if (e.t === 'pad') { mesh(g, G.tube, mats.dark, 0, .04, 0, 2.2, .1, 2.2); o.disc = mesh(g, G.tube, new T.MeshBasicMaterial({ color: '#ff2f5e' }), 0, .1, 0, 1.7, .06, 1.7); o.ring = mesh(g, G.ring, o.disc.material, 0, .3, 0, .9); o.ring.rotation.x = Math.PI / 2; }
  else if (e.t === 'check') { mesh(g, G.box, mats.dark, 0, .02, 0, 5, .05, 1.1); o.strip = mesh(g, G.box, new T.MeshBasicMaterial({ color: '#4a5678' }), 0, .05, 0, 4.7, .03, .24); }
  else if (e.t === 'sign') { const s = label(g, e.text, level.a, 0, 0, 0, 4.2); o.float = s; }
  else if (e.t === 'term') {
    mesh(g, G.box, mats.dark, 0, .5, 0, .9, 1, .5); mesh(g, G.box, mats.metal, 0, .04, 0, 1.3, .1, .9);
    const h = new T.Group(); h.position.set(0, 1.62, 0); h.rotation.x = -.16; g.add(h); mesh(h, G.box, mats.dark, 0, 0, 0, 2, 1.3, .16);
    const cv = document.createElement('canvas'); cv.width = 768; cv.height = 480; cv.getContext('2d').scale(2, 2); const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace;
    mesh(h, new T.PlaneGeometry(1.84, 1.15), new T.MeshBasicMaterial({ map: tex }), 0, 0, .09); o.cv = cv; o.tex = tex;
    o.mark = mesh(g, G.cone, mats.bad, 0, 3, 0, .5, .6, .5); o.mark.rotation.x = Math.PI; X.bake(g, [o.mark]);
  }
  room.add(g); return o;
}
function paintScreen(o, k) {
  const term = level.terms[k], ok = term.ok(v), c = o.cv.getContext('2d'); if (o.state === ok) return; o.state = ok;
  c.fillStyle = ok ? '#04251a' : '#2a0612'; c.fillRect(0, 0, 384, 240); c.fillStyle = ok ? '#3dffa2' : '#ff5a7d'; c.font = '700 54px ui-monospace, Consolas, monospace'; c.textAlign = 'center'; c.fillText(ok ? 'FIXED' : 'ERROR', 192, arabic() ? 66 : 92); if (arabic()) { c.font = '700 40px "Baloo Bhaijaan 2", sans-serif'; c.fillText(ok ? 'تم الإصلاح' : 'خطأ', 192, 112); }
  for (let i = 0; i < 4; i++) { c.globalAlpha = .55; c.fillRect(60, 128 + i * 24, 90 + (i * 67) % 170, 10); } c.globalAlpha = 1; o.tex.needsUpdate = true; o.mark.material = ok ? mats.good : mats.bad;
}
function free(g) { g.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && !Object.values(G).includes(o.geometry)) o.geometry.dispose(); const m = o.material; if (m && !Object.values(mats).includes(m) && m !== lavaMat) { if (m.map && m.map !== shaftTex && !m.map.userData.keep) m.map.dispose(); m.dispose(); } }); }

function open(n) {
  ui.classList.remove('near'); lv = n; level = n < 0 ? C.PROLOGUE : n === MYS ? riddle : L[n]; foe = strike = wallCode = town = null; radioAt = 0; v = JSON.parse(JSON.stringify(level.v)); els = C.build(level, v); d = C.start(level, { hard: n >= 0 && load().hard, seed: 1 + Math.floor(Math.random() * 900) });
  if (room) { scene.remove(room); free(room); } room = new T.Group(); scene.add(room); parts.clear();
  const half = level.half || 7, H = (level.ceil || 11) + 1, len = level.len, a = new T.Color(level.a);
  mats.rim.color.copy(a); glow.color.copy(a); ['floor', 'wall', 'door', 'belt'].forEach(k => mats[k].userData.glow.copy(a)); mats.code.userData.glow.set('#7dffcf'); mats.fall.userData.glow.set('#ff9a3a'); mats.move.userData.glow.set('#ffe14d');
  const chapter = n < 0 ? 0 : n === MYS ? riddle.seed % 6 : Math.floor(n / 5); look0 = WORLDS[chapter]; const W = look0;
  dress(W); if (W.hot) ['cA', 'cB', 'cC'].forEach((k, i) => lavaMat.uniforms[k].value.set(...W.hot[i]));
  lavaMat.uniforms.hot.value = !W.hot || level.city ? 0 : 1; sky.groundColor.set(W.under);
  lampMesh = null; lamps.length = 0;
  if (level.city) { town = X.city(len); room.add(town.g); } else {
  // Shell: walls with ribs and pipes, and rows of ceiling lamps that wake up with the power.
  [-1, 1].forEach(s => { mesh(room, G.box, mats.wall, s * (half + .55), H / 2 - 3, -len / 2, .6, H + 8, len + 14); mesh(room, G.tube, mats.metal, s * (half - .02), 6.2, -len / 2, .34, len + 12, .34).rotation.x = Math.PI / 2; mesh(room, G.tube, mats.dark, s * (half - .05), 7.1, -len / 2, .6, len + 12, .6).rotation.x = Math.PI / 2; });
  mesh(room, G.box, mats.wall, 0, H + .3, -len / 2, half * 2 + 1.6, .6, len + 14); mesh(room, G.box, mats.wall, 0, H / 2 - 3, 4.4, half * 2 + 1, H + 8, .6);
  const n2 = Math.ceil(len / 7) + 1, ribs = new T.InstancedMesh(G.box, mats.dark, n2 * 3), strips = new T.InstancedMesh(G.box, new T.MeshBasicMaterial({ color: '#fff' }), n2 * 3); lampMesh = strips; lamps.length = 0;
  for (let i = 0; i < n2; i++) {
    const z = 2 - i * 7;
    [-1, 1].forEach((s, k) => { ribs.setMatrixAt(i * 3 + k, M4.compose(P3.set(s * (half + .1), H / 2 - 3, z), Q0, S3.set(.6, H + 8, .9))); strips.setMatrixAt(i * 3 + k, M4.compose(P3.set(s * (half - .24), 3.2, z), Q0, S3.set(.1, 3.4, .22))); });
    ribs.setMatrixAt(i * 3 + 2, M4.compose(P3.set(0, H - .1, z), Q0, S3.set(half * 2, .5, .9))); strips.setMatrixAt(i * 3 + 2, M4.compose(P3.set(0, H - .42, z), Q0, S3.set(half * .9, .14, .34)));
    for (let k = 0; k < 3; k++) { lamps.push({ z: -z, on: 0, r: Math.random() }); strips.setColorAt(i * 3 + k, new T.Color('#111')); }
  }
  room.add(ribs, strips); wallCode = X.world(chapter, half, n2, H, level.a, level.b); room.add(wallCode.g);
  }
  const pool = mesh(room, new T.PlaneGeometry(level.city ? 90 : half * 2 + 1, len + (level.city ? 90 : 14)), lavaMat, 0, -1.7, -len / 2); pool.rotation.x = -Math.PI / 2; parts.set('lava', { pool });
  // Embers rising from the lava.
  const N = soft ? 60 : 220, p = new Float32Array(N * 3); for (let i = 0; i < N; i++) { p[i * 3] = (Math.random() - .5) * half * 2; p[i * 3 + 1] = Math.random() * 9 - 1.6; p[i * 3 + 2] = -Math.random() * (len + 4); }
  embers = new T.Points(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(p, 3)), new T.PointsMaterial({ map: shaftTex, color: W.ember, size: .2, transparent: true, opacity: .8, depthWrite: false, blending: T.AdditiveBlending })); embers.frustumCulled = false; room.add(embers);
  // Ones and zeros float up with them.
  { const q = new Float32Array(36 * 3); for (let i = 0; i < 36; i++) { q[i * 3] = (i % 2 ? 1 : -1) * (half - .4 - Math.random() * 2.6); q[i * 3 + 1] = Math.random() * 8 - 1; q[i * 3 + 2] = -Math.random() * len; } [0, 1].forEach(k => { const g = new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(q.slice(k * 54, k * 54 + 54), 3)), m = new T.Points(g, new T.PointsMaterial({ map: X.glyph(W.signs[k], '#ffffff'), color: k ? level.a : level.b, size: .75, transparent: true, opacity: .55, depthWrite: false })); m.frustumCulled = false; room.add(m); }); }
  bits = new T.InstancedMesh(G.box, new T.MeshBasicMaterial({ color: '#fff' }), 90); bits.frustumCulled = false; for (let i = 0; i < 90; i++) { bits.setMatrixAt(i, M4.makeScale(0, 0, 0)); bits.setColorAt(i, a); } room.add(bits); sparks = []; virus = null; if (level.rise || level.city) { virus = makeVirus(); room.add(virus); }
  if (level.boss) { foe = X.guardian(level.boss.k, level.a, level.b); room.add(foe.g); if (level.boss.copies) { foe.twins = [0, 1].map(() => { const o = X.guardian(level.boss.k, level.a, level.b); room.add(o.g); return o; }); foe.tags = [0, 1, 2].map(() => { const q = new T.Sprite(new T.SpriteMaterial({ transparent: true, depthWrite: false, depthTest: false, fog: false })); q.scale.set(3.4, 1.7, 1); q.renderOrder = 9; q.visible = false; room.add(q); return q; }); } strike = X.attacks(room, level.b); if (level.boss.chase) { const m = X.screen(5).clone(); m.wrapS = m.wrapT = T.RepeatWrapping; m.repeat.set(3, 2.4); m.needsUpdate = true; foe.wall = mesh(room, new T.PlaneGeometry(half * 2, H + 2), new T.MeshBasicMaterial({ map: m, color: '#ff6a86', transparent: true, opacity: .5, depthWrite: false, side: T.DoubleSide, fog: false }), 0, H / 2 - 1, 20); } }
  // Small things first and the big surfaces behind them last, so hidden pixels are never painted.
  room.children.forEach(o => { if (o.isMesh && !o.material.transparent) o.renderOrder = o === pool ? 3 : o.isInstancedMesh ? 1 : 2; }); if (wallCode) wallCode.g.children.forEach(o => { o.renderOrder = 1; });
  power = C.fixed(level, v) ? 1 : .12; face = aim = Math.PI; sync(true); mood();
}
// Matches the pictures with the pieces the code describes now.
function sync(first) {
  els = C.build(level, v); const ids = new Set(els.map(e => e.id));
  els.forEach(e => { let o = parts.get(e.id); if (!o) { o = draw(e); o.k = first ? 1 : 0; o.w = e.w; o.d = first ? e.d : .1; o.y = e.y; o.z = first ? e.z : e.z - e.d / 2; parts.set(e.id, o); } o.e = e; o.gone = false; if (e.t === 'term') paintScreen(o, e.id); });
  parts.forEach((o, id) => { if (id !== 'lava' && !ids.has(id)) o.gone = true; });
}
function burst(x, y, z, n, color) { if (calm()) n = Math.ceil(n / 4); const c = new T.Color(color); while (n--) { if (sparks.length >= 90) sparks.shift(); const a = Math.random() * 6.28, s = 1.5 + Math.random() * 4.5; sparks.push({ x, y, z, vx: Math.cos(a) * s, vy: 2 + Math.random() * 5, vz: Math.sin(a) * s, life: 1, c, s: .08 + Math.random() * .12 }); } }

/* ---------- Every frame ---------- */
let mode = 'title', film = null, shake = 0, clock = 0, left = 0, deadFor = 0, last = 0, slowN = 0, camPos = new T.Vector3(0, 4, 8), look = new T.Vector3(), seenLift = 0;
const inp = { x: 0, z: 0, jump: false }, keys = {}, stick = { id: null, x: 0, y: 0 };
function read() {
  let x = (keys.right ? 1 : 0) - (keys.left ? 1 : 0) + stick.x, z = (keys.up ? 1 : 0) - (keys.down ? 1 : 0) - stick.y; let j = keys.jump || touchJump, dash = keys.dash || touchDash;
  const p = navigator.getGamepads && [...navigator.getGamepads()].find(q => q); if (p) { if (Math.abs(p.axes[0]) > .2) x += p.axes[0]; if (Math.abs(p.axes[1]) > .2) z -= p.axes[1]; j = j || p.buttons[0].pressed; dash = dash || p.buttons[1].pressed; if (p.buttons[2].pressed && mode === 'play') useTerm(); }
  inp.x = clamp(x, -1, 1); inp.z = clamp(z, -1, 1); inp.jump = !!j; inp.dash = !!dash;
}
let touchJump = false, touchDash = false, floorAt = 0, overAt = 0, farAt = 0, lostSparks = 0;
/* ---------- Voices, music and effects: three switches, always in reach ---------- */
const SW = { talk: ['Voices', 'الأصوات', '<path d="M4 4h16v11H10l-5 5v-5H4z"/>'], music: ['Music', 'الموسيقى', '<path d="M9 4l11-2v13a3 3 0 1 1-2-2.8V7L11 8.300v9.200a3 3 0 1 1-2-2.800z"/>'], fx: ['Effects', 'المؤثرات', '<path d="M3 9v6h4l6 5V4L7 9zM16 8a5 5 0 0 1 0 8M18 5a9 9 0 0 1 0 14" stroke="currentColor" stroke-width="2"/>'] };
const muted = () => { try { return localStorage.getItem('tlp-mute') === '1'; } catch (e) { return false; } };
const quietMusic = () => !!window.TLP_VOL && TLP_VOL.get().music < 1;
const isOn = k => !muted() && flag('tlp-escape-' + k) && !(k === 'music' && quietMusic());
TLP_MUSIC.rule(() => flag('tlp-escape-music')); // this game has its own music switch, so a site-wide "music off" does not silence it
const loud = () => isOn('music') ? Math.round(TLP_VOL.get().music) : 0;
const switches = words => Object.keys(SW).map(k => `<button type="button" class="esb" ${k === 'music' ? 'data-vol' : 'data-sw'}="${k}" title="${SW[k][arabic() ? 1 : 0]}" aria-label="${SW[k][arabic() ? 1 : 0]}" aria-pressed="${isOn(k)}"><svg viewBox="0 0 24 24" aria-hidden="true">${SW[k][2]}</svg>${words ? two(SW[k]) : ''}</button>`).join('') + `<div class="evol" dir="ltr" hidden><button type="button" class="esb" data-sw="music" title="${arabic() ? 'كتم' : 'Mute'}" aria-label="${arabic() ? 'كتم الموسيقى' : 'Mute the music'}" aria-pressed="${isOn('music')}"><svg viewBox="0 0 24 24" aria-hidden="true">${SW.music[2]}</svg></button><input type="range" min="0" max="100" value="${loud()}" aria-label="${arabic() ? 'مستوى الموسيقى' : 'Music volume'}"><b>${loud()}</b></div>`;
const showSw = () => { ui.querySelectorAll('[data-sw],[data-vol]').forEach(x => x.setAttribute('aria-pressed', isOn(x.dataset.sw || x.dataset.vol))); ui.querySelectorAll('.evol').forEach(e => { $('input', e).value = loud(); $('b', e).textContent = loud(); }); };
// The music button opens a small box: louder, softer or off.
ui.addEventListener('input', e => {
  if (!e.target.closest('.evol')) return; const n = +e.target.value; if (n && muted()) { try { localStorage.setItem('tlp-mute', '0'); } catch (x) {} }
  const was = isOn('music'); flag('tlp-escape-music', n > 0); if (n) TLP_VOL.set('music', n); if (n && !was) TLP_MUSIC.start(); else if (!n) TLP_MUSIC.stop(); TLP_MUSIC.setVolume(); showSw();
});
ui.addEventListener('change', e => { if (mode === 'play' && e.target.closest('.evol')) e.target.blur(); });
addEventListener('pointerdown', e => { if (mode === 'play' && !e.target.closest('.esw')) ui.querySelectorAll('.evol').forEach(x => { x.hidden = true; }); });
ui.addEventListener('click', e => {
  const v = e.target.closest('[data-vol]'); if (v) { const x = $('.evol', v.parentNode); x.hidden = !x.hidden; v.blur(); return; }
  const b = e.target.closest('[data-sw]'); if (!b) return; const k = b.dataset.sw, on = !isOn(k);
  if (on && muted()) { try { localStorage.setItem('tlp-mute', '0'); } catch (x) {} }
  flag('tlp-escape-' + k, on); if (k === 'music') { if (on && TLP_VOL.get().music < 20) TLP_VOL.set('music', 60); if (on) TLP_MUSIC.start(); else TLP_MUSIC.stop(); TLP_MUSIC.setVolume(); }
  if (k === 'talk' && !on) hush(); showSw(); b.blur(); sound('tap');
  if (mode === 'play') toast([`${SW[k][0]} ${on ? 'on' : 'off'}`, `${SW[k][1]}: ${on ? 'تعمل' : 'متوقفة'}`], 1200);
});
// Said out loud and shown in a bubble: by Unison, or by the guardian itself. The story film always has its voices.
const talks = () => level.city || flag('tlp-escape-talk');
function tell(t, ms, by) {
  chirp(t, ms || Math.max(2600, t[0].length * 75), by); if (talks() && (by ? talkQ.length < 2 : !talking || clock > talking)) radio([0, by || 'u', t[0], t[1], 1]);
}
const heard = {};
/* ---------- Hearts, and the robot's last fall ---------- */
function lowHeart() { if (chirped.low) return; chirped.low = 1; tell(pick(SCRIPT.low).slice(2)); }
function again() {
  hud(); if (level.boss) return toast(['Back in the fight!', 'عدت إلى القتال!']); if (level.city) return toast(['Try again!', 'حاول مرة أخرى!']);
  if (d.hearts === 1) lowHeart();
  const n = d.hearts; toast(lostSparks ? [`${n} ${n === 1 ? 'heart' : 'hearts'} left. Everything since the checkpoint is back in its place.`, `القلوب المتبقية: ${n}. كل ما جمعته بعد نقطة الحفظ عاد إلى مكانه.`] : [`${n} ${n === 1 ? 'heart' : 'hearts'} left`, `القلوب المتبقية: ${n}`], 2800);
}
// Out of hearts: the robot tumbles down, sparks fly, and the camera comes close.
function fell() {
  farAt = Math.max(1, Math.min(99, Math.round(d.z / level.len * 100)));
  deadFor = calm() ? 1 : 2.5; overAt = clock; shake = 1; d.vx = d.vz = 0; lastEvent = clock;
  if (d.cause === 'lava' || floorAt === null) { [d.x, floorAt, d.z] = d.save; d.y = floorAt + 2.2; }
  talkQ = []; if (talks()) { if (level.boss) radio([0, level.id, ...SCRIPT.boss[level.id][3], 1]); radio([...pick(SCRIPT.down), 1]); }
}
function lose() {
  setMode('over'); show('#eToast', false); show('#eSay', false);
  const far = farAt, b = d.boss;
  const near = b ? b.hp === 1 ? ['So close! Only one more hit was left!', 'كنت قريباً جداً! بقيت ضربة واحدة فقط!'] : [`${b.hp} hits left to beat it. You know its moves now!`, `بقيت ${b.hp} ضربات لهزيمته. أنت تعرف حركاته الآن!`] : far > 70 ? [`${far}% done. The exit was right there!`, `${far}%. كان المخرج أمامك!`] : [`You made it ${far}% of the way.`, `قطعت ${far}% من الطريق.`];
  panelUp('over', `<div class="ew" role="dialog" aria-modal="true"><div class="ehe" aria-hidden="true"><i>♥</i><i>♥</i><i>♥</i></div>${two(['Robot down!', 'سقط الروبوت!'], 'h2')}${two(near, 'p')}<div class="efar"><u style="width:${b ? Math.round((3 - b.hp) / 3 * 100) : far}%"></u></div>
    <div class="ecb"><button type="button" class="eb2" data-go="map">${two(['Map', 'الخريطة'])}</button><button type="button" class="go" data-first data-go="again">↻ ${two(['Try again', 'حاول مجدداً'])}</button></div></div>`);
}
const SAY = { bossopen: 'power', bosshit: 'squash', bossdead: 'power', bossmove: 'type', dash: 'pad', jump: 'jump', land: 'land', coin: 'coin', key: 'ok', squash: 'squash', pad: 'pad', check: 'ok', die: 'hurt', ouch: 'hurt', crack: 'type', rise: 'error' };
// In a fight only one computer is awake at a time.
const awake = e => e.ph == null || d.boss.mode === 'guard' && e.ph === 3 - d.boss.hp;
function events() {
  d.ev.splice(0).forEach(k => {
    if (SAY[k]) sound(SAY[k]); if (k !== 'crack') lastEvent = clock;
    if (k === 'jump' || k === 'pad') squashV = 5; if (k === 'land') squashV = -5;
    if (k === 'dash') { burst(d.x, d.y + .6, -d.z, 14, '#ffffff'); squashV = -3; }
    if (k === 'bossundo') { const T0 = level.terms['abc'[3 - d.boss.hp]]; for (const s in T0.slots) v[s] = level.v[s]; sync(); sound('error'); shake = .5; toast(['Too slow! It wrote the wrong code back.', 'بطيء جداً! لقد أعاد الكود الخاطئ.'], 3200); tell(LINES.bossundo[0]); hud(); return; }
    if (/^boss/.test(k) && k !== 'bossmove') { const p = C.bossAt(level, d); hud(); shake = k === 'bossopen' ? .4 : .8;
      if (k === 'bossopen') { const c = level.boss.copies; toast(c ? [`Three viruses! The real one: ${c[3 - d.boss.hp].rule}`, `ثلاثة فيروسات! الحقيقي: ‎${c[3 - d.boss.hp].rule}`] : ['Shield down! Jump on its head, or dash into it!', 'سقط الدرع! اقفز على رأسه أو اندفع نحوه!'], c ? 1900 : 3000); burst(p.x, 2.5, -p.z, 30, level.b); }
      else { foe.hurt = 1; tell(SCRIPT.boss[level.id][k === 'bossdead' ? 4 : 3 - d.boss.hp], 0, level.id); try { TLP_MUSIC.speed(k === 'bossdead' ? 1 : 1 + (3 - d.boss.hp) * .05); } catch (e) {} burst(d.x, d.y + 1, -d.z, 40, '#ffd23f'); if (who) who.act('cheer'); if (k === 'bossdead') { burst(d.x, 2, -d.z - 2, 40, level.a); toast(['GUARDIAN DEFEATED! The exit is open.', 'هُزم الحارس! المخرج مفتوح.'], 3600); } else if (level.boss.chase) toast(d.boss.hp === 2 ? ['Its armour cracks! Two more computers. Run!', 'درعه يتشقق! بقي حاسوبان. اركض!'] : ['One more computer! Do not look back!', 'بقي حاسوب واحد! لا تنظر خلفك!'], 2600); else toast(d.boss.hp === 2 ? ['HIT! Two more. A new computer woke up.', 'إصابة! بقي اثنتان. استيقظ حاسوب جديد.'] : ['HIT! One more. Now it is angry.', 'إصابة! بقيت واحدة. إنه غاضب الآن.'], 3000); } }
    if (k === 'coin') burst(d.x, d.y + 1, -d.z, 12, '#ffd23f');
    if (k === 'key') { burst(d.x, d.y + 1, -d.z, 18, '#ffffff'); }
    if (k === 'squash') { burst(d.x, d.y, -d.z, 22, '#b45cff'); shake = .25; tell(pick(LINES.squash)); }
    if (k === 'land') burst(d.x, d.y, -d.z, 5, '#8fa3d8');
    if (k === 'pad') burst(d.x, d.y, -d.z, 16, level.a);
    if (k === 'check') { burst(d.x, d.y, -d.z, 14, '#3dffa2'); if (d.t > 1.5) toast(['Checkpoint! Your sparks are safe.', 'نقطة حفظ! شراراتك بأمان.']); }
    if (k === 'rise') { toast(['The lava is rising. Climb!', 'الحمم ترتفع. تسلّق!']); shake = .6; }
    if (k === 'die') { burst(d.x, d.y + .6, -d.z, 34, level.a); shake = .5; deadFor = .75; if (d.over) fell(); else died(); }
    if (k === 'ouch' && d.cause === 'bossfake') { show('#eToast', false); tell(LINES.bossfake[0]); C.copies(level, d).forEach(c => burst(c.x, 1.5, -c.z, 16, level.b)); }
    if (k === 'ouch' && (d.cause === 'bossecho' || d.cause === 'bosswall')) once(d.cause, LINES[d.cause][0]);
    if (k === 'ouch') { burst(d.x, d.y + .8, -d.z, 20, '#ff3f6e'); shake = .5; squashV = -6; ui.classList.remove('hit'); void ui.offsetWidth; ui.classList.add('hit'); if (d.hp > 0 && d.hp <= 25) lowHeart(); }
    if (k === 'done') finish();
    hud();
  });
}
function step(dt) {
  if (mode === 'play') {
    read();
    if (d.dead) { deadFor -= dt; if (deadFor <= 0 && d.over) lose(); else if (deadFor <= 0) { lostSparks = Object.keys(d.got).length; C.respawn(d); lostSparks -= Object.keys(d.got).length; camPos.set(d.x * .5, d.y + 5, -d.z + 9); again(); } if (d.over && d.y > floorAt) d.y = Math.max(floorAt, d.y - dt * 9); if (d.over && level.boss && clock - overAt < 1) d.z -= dt * 4; }
    else { left = Math.min(.1, left + dt); while (left >= 1 / 120) { C.step(level, els, v, d, inp, 1 / 120); left -= 1 / 120; } events(); }
  } else if (mode === 'film') { film.t += dt; if (film.t > film.for) { const f = film; if (f.end) f.for = Infinity; else film = null; f.then(); } }
}
function frame(now) {
  requestAnimationFrame(frame);
  { const m = document.getElementById('avMenu'); if (m && !m.hidden) { last = now; return; } } // the Character Studio is open: leave the time to its picture
  if (document.hidden) { last = now; return; }
  const raw = (now - last) / 1000, dt = Math.min(.05, raw); last = now; clock += dt; uni.time.value = clock;
  // A device that keeps missing frames gets fewer pixels, down to a limit that still looks clean.
  if (raw < 1 && (slowN = Math.max(0, slowN + (raw > (soft ? .045 : .03) ? 1 : -1))) > (soft ? 24 : 70) && quality > FLOOR && mode !== 'title') { quality = Math.max(FLOOR, quality * .85); slowN = 0; size(); }
  if (movie) { cinema(Math.min(.15, raw)); return; }
  step(dt);
  const t = d.t, busy = mode === 'play', ok = C.fixed(level, v), want = mode === 'title' ? .72 : ok ? 1 : .12 + .3 * Object.keys(level.terms).filter(k => level.terms[k].ok(v)).length / Object.keys(level.terms).length;
  power = lerp(power, want, Math.min(1, dt * 1.6)); uni.power.value = power;
  const flick = power < .5 && !calm() ? (Math.sin(clock * 23) * Math.sin(clock * 7.3) > .82 ? .4 : 1) : 1;
  sky.intensity = lerp(1, 3.6, power); sun.intensity = lerp(.2, 3.2, power); scene.environmentIntensity = lerp(.32, 1.1, power); if (soft) { LIT.sky.value.copy(sky.color).multiplyScalar(lerp(.55, 1.15, power)); LIT.low.value.copy(sky.groundColor).multiplyScalar(lerp(.2, .62, power)); LIT.sun.value.setScalar(lerp(.4, 1.05, power)); LIT.torch.value = lerp(1.5, .7, power); } torch.intensity = lerp(30, 16, power); scene.fog.far = level.city ? 95 : lerp(54, 88, power); scene.fog.near = level.city ? 30 : lerp(14, 26, power);
  scene.fog.color.set('#05070f').lerp(tint, power); scene.background.copy(scene.fog.color); lavaMat.uniforms.far.value.copy(scene.fog.color);

  if (foe && foe.wall) { const w = d.boss.wall, near = w != null && mode === 'play' && d.z - w < 7; foe.wall.visible = w != null; if (w != null) { foe.wall.position.z = -w; foe.wall.material.map.offset.y = clock * .5; foe.wall.material.opacity = w > d.z - 9 ? .3 : .55; } ui.classList.toggle('near', near); }
  if (foe && foe.twins) {
    const all = C.copies(level, d), fake = all && all.filter(c => !c.real), key = all ? all.map(c => c.n).join() : ''; foe.twins.forEach((o, i) => { if (fake) X.moveGuardian(o, level, d, clock + i, dt, fake[i]); o.g.visible = !!fake; });
    foe.tags.forEach((q, i) => { q.visible = !!all; if (!all) return; if (foe.key !== key) { if (q.material.map) q.material.map.dispose(); q.material.map = textTex(String(all[i].n), '#ffffff', 256, 128); q.material.needsUpdate = true; } q.position.set(all[i].x, all[i].y + .15, -all[i].z + 2); }); foe.key = key;
  }
  if (foe) { X.moveGuardian(foe, level, d, clock, dt); strike(C.haz(level, d), dt, clock); }
  if (town) town.move(d.z, dt, clock);
  if (wallCode) { if (wallCode.move) wallCode.move(calm() ? 0 : clock, d); wallCode.scr.material.map.offset.y = wallCode.k === 1 ? Math.floor(clock * 1.6) / 8 : wallCode.k === 5 && Math.sin(clock * 7) > .93 ? clock * 3 : -clock * .035; wallCode.scr.material.color.set('#ff6f86').lerp(white, power).multiplyScalar(.5 + power * .4); }
  const falling = film && film.end ? film.t : 0;
  parts.forEach((o, id) => {
    if (o.skip) return;
    if (id === 'lava') { o.pool.position.y = C.lavaY(level, d) - .1; return; }
    const e = o.e, g = o.g, p = C.at(e, t, d);
    if (o.scaled) {
      o.k = lerp(o.k, o.gone ? 0 : 1, Math.min(1, dt * 7)); if (o.gone && o.k < .02) { room.remove(g); parts.delete(id); return; }
      const f = Math.min(1, dt * 5); if (e.code) { o.d = lerp(o.d, e.d, f); o.z = lerp(o.z, e.z, f); o.y = e.move ? p.y : lerp(o.y, p.y, f); } else { o.d = e.d; o.z = p.z; o.y = p.y; }
      const wob = e.fall && d.fall[id] != null && t - d.fall[id] < .6 ? Math.sin(clock * 60) * .05 : 0, w = e.w * o.k;
      g.position.set(p.x + wob, o.y, -(e.move && e.move.ax === 'z' ? p.z : o.z)); g.scale.set(w, e.h, o.d * Math.max(.05, o.k));
      o.rim.scale.set(1 + .14 / Math.max(.2, w), .1 / e.h, 1 + .14 / Math.max(.2, o.d)); o.rim.position.y = -.09 / e.h;
      if (o.cap) { const s = Math.min(w, o.d) * .72; o.cap.scale.set(s / Math.max(.1, w), s / Math.max(.1, o.d), 1); }
      if (falling && e.z > level.len - 14) g.position.y -= 7 * falling * falling;
      if (o.arrows) o.arrows.forEach((a, i) => { const L2 = e.d, z = ((i * 1.6 - clock * 1.6) % L2 + L2) % L2; a.position.set(p.x, p.y + .03, -(e.z - e.d / 2 + z)); a.rotation.x = Math.PI / 2; });
      return;
    }
    g.position.set(p.x, p.y, -p.z); if (soft && !e.exit) { const near = mode === 'film' || p.z < d.z + 38 && p.z > d.z - 10; if (g.userData.near !== near) { g.userData.near = near; g.traverse(q => { q.layers.mask = near ? 1 : 0; }); } }
    if (e.t === 'gate') {
      const is = C.isOpen(e, level, v, d); o.k = lerp(o.k === 1 && !o.set ? 0 : o.k, is ? 1 : 0, Math.min(1, dt * 3.4)); o.set = true;
      if (e.exit) { o.leaves.forEach((q, i) => { q.position.x = (i ? 1 : -1) * o.k * 2.2; }); o.light.forEach(m => { m.material = is ? mats.good : mats.bad; }); }
      else { const s = Math.max(.001, 1 - o.k); o.field.material.opacity = (.2 + Math.sin(clock * 5) * .06) * s; o.field.visible = o.k < .95; if (o.tag) o.tag.visible = o.k < .3; o.bars.forEach(b => { b.visible = o.k < .95; b.scale.x = (level.half || 7) * 2 * s; }); }
    } else if (o.trap) { X.moveTrap(o, e, d, dt); if (e.k === 'press') o.move.visible = e.z > d.z - 1.6; }
    else if (e.t === 'laser') { const on = C.lit(e, t, d); o.beams.forEach((b, i) => { b.visible = on; if (i % 2) b.scale.x = b.scale.z = .3 + Math.sin(clock * 40 + i) * .05; }); o.eyes.forEach(m => { m.material = on ? mats.bad : mats.good; }); }
    else if (e.t === 'drone') { o.spin.rotation.y = clock * 5; g.position.y += Math.sin(clock * 4 + e.z) * .08; }
    else if (e.t === 'bug') { const got = d.got[e.id]; o.k = got ? Math.max(0, o.k - dt * 5) : 1; g.visible = o.k > 0; g.scale.set(1 + (1 - o.k) * .6, Math.max(.05, o.k), 1 + (1 - o.k) * .6); const c = Math.cos(Math.PI * 2 * (t / e.move.per + e.move.ph)); g.rotation.y = e.move.ax === 'x' ? (c > 0 ? 1.2 : -1.2) : c > 0 ? Math.PI : 0; o.legs.forEach((l, i) => { l.rotation.x = Math.sin(clock * 22 + i * 2) * .5; }); }
    else if (e.t === 'coin' || e.t === 'key') { g.visible = !d.got[e.id]; g.rotation.y = clock * 2.4; g.position.y += Math.sin(clock * 2.6 + e.z) * .12; }
    else if (e.t === 'pad') { const live = e.power > 0; o.disc.material.color.set(live ? (ok ? '#3dffa2' : '#ffd23f') : '#ff2f5e'); const u = live ? (clock * 1.4) % 1 : 0; o.ring.position.y = .2 + u * 1.6; o.ring.scale.setScalar(.9 * (1 - u * .5)); o.ring.visible = live; }
    else if (e.t === 'check') o.strip.material.color.set(d.savedId === e.id ? '#3dffa2' : '#4a5678');
    else if (e.t === 'term') { o.mark.position.y = 3 + Math.sin(clock * 3.4) * .16; o.mark.rotation.y = clock * 2; o.mark.visible = !o.state && awake(e); }
    else if (o.float) o.float.position.y = Math.sin(clock * 1.6) * .1;
  });
  // Lamps wake up one after another, starting at the player.
  if (lampMesh) { const c = tmpC; lamps.forEach((q, i) => { const far = Math.abs(q.z - d.z); q.on = lerp(q.on, ok && clock - woke > far * .035 ? 1 : q.r > .86 ? .22 * flick : .03, Math.min(1, dt * 9)); c.set(level.a).lerp(white, q.on * .55).multiplyScalar(.05 + q.on * .95); lampMesh.setColorAt(i, c); }); lampMesh.instanceColor.needsUpdate = true; }

  /* The player's avatar */
  const run = Math.hypot(d.vx, d.vz), moving = busy && !d.dead && run > .5;
  if (moving && Math.hypot(inp.x, inp.z) > .1) aim = Math.atan2(inp.x, -inp.z);
  // Always the short way round, never faster than half a turn in a quarter second, and finished even if the key is let go.
  if (busy && !d.dead) { const q = Math.atan2(Math.sin(aim - face), Math.cos(aim - face)), most = dt * 13; face += Math.max(-most, Math.min(most, q * Math.min(1, dt * 11))); }
  hero.position.set(d.x, d.y - 8 * falling * falling, -d.z); if (falling && who) hero.rotation.z = falling * 1.4; else hero.rotation.z = 0; hero.rotation.y = mode === 'title' ? -.25 + (calm() ? 0 : Math.sin(clock * .7) * .22) : face; showStage(dt); lean = lerp(lean, moving && d.on ? .13 : d.on ? 0 : -.08, Math.min(1, dt * 10)); hero.children[0] && (hero.children[0].rotation.x = lean);
  const down = d.over ? clock - overAt : -1, gone = d.dead && !d.over ? Math.max(0, deadFor / .75) : 1; squashV += (-(squash - 1) * 190 - squashV * 13) * dt; squash = clamp(squash + squashV * dt, .6, 1.4); { const s = .47 * gone * gone, q = calm() ? 1 : squash; hero.scale.set(s * (2 - q), s * q, s * (2 - q)); }
  if (trail === 'none' && moving && d.on && (dustT -= dt) < 0) { dustT = .16; burst(d.x, d.y + .05, -d.z, 1, '#9fb2e0'); }
  if (t < d.dash && !d.dead) burst(d.x, d.y + .5, -d.z, 2, level.a);
  if (mode === 'title') hero.position.y += .156;
  friends(dt, t); if (down >= 0) { // stagger, topple over backwards, bounce once, lie still
    const u = clamp((down - .45) / .55, 0, 1), hop = down > 1 && down < 1.4 ? Math.sin((down - 1) / .4 * Math.PI) * .16 : 0, tip = u * u * 1.5 - hop; hero.position.y += u * .2 + hop;
    if (hero.children[0]) { hero.children[0].rotation.x = -tip; hero.children[0].rotation.z = u ? 0 : Math.sin(down * 26) * .16; }
    if (!calm() && down < 2.4 && Math.random() < dt * 9) burst(d.x, d.y + .6, -d.z, 5, Math.random() < .5 ? '#ffd23f' : '#ff3f6e'); if (down - dt < 1 && down >= 1) { shake = .7; sound('land'); burst(d.x, d.y + .2, -d.z, 26, '#9fb2e0'); }
  } else if (hero.children[0]) hero.children[0].rotation.z = 0;
  hero.visible = gone > .02 && !(level.boss && t < d.safe && !d.dead && !calm() && Math.floor(clock * 9) % 2) && !(mode === 'film' && film && film.fly && film.t < film.for * .55);
  if (who) who.update(clock * .75, calm() || down > .45 ? 0 : dt, canvas, moving || (busy && !d.on && d.air > .06), true);
  uni.me.value.set(d.x, d.y, -d.z); torch.position.set(d.x + .6, d.y + 3.4, -d.z + 1.8); glow.position.set(d.x * .4, d.y + 4, -d.z - 9); glow.intensity = lerp(16, 34, power) * flick; sun.target.position.set(d.x, 0, -d.z - 6); sun.position.set(d.x - 4, 12, -d.z + 5);
  // The shadow on the ground shows where a jump will land.
  let under = null; els.forEach(e => { if (e.t !== 'plat') return; const p = C.at(e, t, d); if (Math.abs(d.x - p.x) < e.w / 2 && Math.abs(d.z - p.z) < e.d / 2 && p.y <= d.y + .1 && (under === null || p.y > under)) under = p.y; });
  if (!d.dead) floorAt = under; shadow.visible = under !== null && !d.dead; if (shadow.visible) { shadow.position.set(d.x, under + .03, -d.z); const near = mode === 'done', s = near ? .78 : clamp(1.25 - (d.y - under) * .09, .6, 1.25); shadow.scale.set(s, s, 1); shadow.material.opacity = near ? .3 : .62; }

  sparks = sparks.filter(q => (q.life -= dt * 1.5) > 0); for (let i = 0; i < 90; i++) { const q = sparks[i]; if (q) { q.vy -= 14 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; bits.setMatrixAt(i, M4.compose(P3.set(q.x, q.y, q.z), Q0, S3.setScalar(q.s * q.life * 1.6))); bits.setColorAt(i, q.c); } else bits.setMatrixAt(i, M4.makeScale(0, 0, 0)); } bits.instanceMatrix.needsUpdate = true; if (bits.instanceColor) bits.instanceColor.needsUpdate = true;
  if (!calm()) { const a = embers.geometry.attributes.position; for (let i = 0; i < a.count; i++) { let y = a.getY(i) + dt * (.5 + i % 5 * .18); if (y > 9) y = -1.6; a.setY(i, y); a.setX(i, a.getX(i) + Math.sin(clock + i) * dt * .2); } a.needsUpdate = true; }

  /* Camera: behind the player; it flies to whatever the code changed. */
  const tall = innerHeight > innerWidth; let k = Math.min(1, dt * 5);
  if (mode === 'title') { P3.set(tall ? .3 : -.5, d.y + 1.3, -d.z + (tall ? 4.4 : 3.6)); S3.set(tall ? 0 : -1.15, d.y + (tall ? -.35 : .85), -d.z); }
  else if (film && film.fly) { // A look at the whole room, from the exit back to the player.
    const u = clamp(film.t / film.for, 0, 1), q = u * u * (3 - 2 * u), back = tall ? 9.4 : 7.6, y = C.LEVELS.length && els[els.length - 1].y - 5;
    P3.set(Math.sin(q * 3.14) * 2.2, lerp(y + 5.4, tall ? 5 : 4.1, q), lerp(-level.len + 13, Math.min(3.7, back), q)); S3.set(0, lerp(y + 2, .9, q), lerp(-level.len, -4.6, q)); k = 1; camPos.copy(P3); look.copy(S3);
  } else if (mode === 'done') { const side = tall ? 0 : 1.5; P3.set(d.x - .3, d.y + 1.6, -d.z - (tall ? 5.4 : 4.1)); S3.set(d.x - side, d.y + (tall ? -1.15 : .8), -d.z); k = Math.min(1, dt * 3.4); if (!calm() && Math.random() < dt * 5) burst(d.x + (Math.random() - .5) * 4, d.y + 2.6, -d.z + (Math.random() - .5) * 2, 7, ['#ffc93c', '#43e0a0', '#a78bfa', '#ff6b8b', '#4cc9ff'][Math.floor(Math.random() * 5)]); }
  else if (d.over) { const a = level.boss ? .35 - Math.min(.3, down * .05) : down * .22 + .5, w = tall ? 5.2 : 4.2; P3.set(d.x + Math.sin(a) * w, d.y + 1.9, -d.z + Math.cos(a) * w); S3.set(d.x, d.y + (mode === 'over' ? tall ? -.9 : -.75 : .5), -d.z); k = Math.min(1, dt * 3); }
  else if (film && !film.end) { const a = film.at, w = 7 + Math.min(9, a[2] - d.z) * .2; P3.set(a[0] * .5 + 3.4, a[1] + 4.6, -a[2] + w + 4); S3.set(a[0], a[1], -a[2]); k = Math.min(1, dt * 2.6); }
  else if (film && film.end) { P3.set(d.x, d.y + 7, -d.z + 6); S3.set(d.x, d.y - film.t * 5, -d.z - 1); }
  else if (level.boss) { const b = C.bossAt(level, d), back = tall ? 10.5 : 8.4, near = Math.max(0, back - d.z - 3.8); // near the back wall there is no room behind the robot, so look down more
    P3.set(d.x * .7, d.y + (tall ? 7 : 5) - near * .2, -d.z + back); S3.set(d.x * .6 + b.x * .18, (tall ? .3 : 2.2) - near * .5, -d.z - (tall ? 5 : 6.5)); }
  else { const back = tall ? 9.4 : 7.6; P3.set(d.x * .72, d.y + (tall ? 5 : 4.1), -d.z + back); S3.set(d.x * .8, d.y + .9, -d.z - 4.6); }
  { const f = (innerWidth < innerHeight ? 70 : 56) + (t < d.dash ? 9 : 0); if (Math.abs(cam.fov - f) > .1) { cam.fov = lerp(cam.fov, f, Math.min(1, dt * 9)); cam.updateProjectionMatrix(); } }
  if (!d.dead || film || d.over) { camPos.x = lerp(camPos.x, P3.x, k); camPos.y = lerp(camPos.y, P3.y, film ? k : Math.min(1, dt * 3.6)); camPos.z = lerp(camPos.z, P3.z, film || d.over ? k : Math.min(1, dt * 9)); look.lerp(S3, film ? k : Math.min(1, dt * 8)); }
  if (mode === 'done') face = Math.PI;
  if (camPos.z > 3.8) camPos.z = 3.8;
  shake = Math.max(0, shake - dt); const sh = calm() ? 0 : shake * .35; cam.position.set(camPos.x + Math.sin(clock * 71) * sh, camPos.y + Math.sin(clock * 83) * sh, camPos.z); cam.lookAt(look);
  if (busy) tick(); if (!$('#eIntro').hidden && (mode !== 'play' && !(film && film.fly) || d.t > 2.4 || d.z > 9)) show('#eIntro', false);
  gl.render(scene, cam);
}
/* ---------- Unison and the virus ---------- */
const pick = a => a[Math.floor(Math.random() * a.length)];
// Short built-in lines, free and instant. The AI is asked only when the player asks.
const LINES = SCRIPT.chat, nth = (l, i) => l[i % l.length];
let chirpT = 0, chirped = {}, falls = {}, virusSaid = false;
function chirp(t, ms, by) { const e = $('#eSay'); e.classList.toggle('foe', !!by); e.innerHTML = two(t); e.hidden = false; e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); chirpT = clock + (ms || 2600) / 1000; }
// Unison waits while somebody else is talking; the reason to speak is still there a moment later.
const once = (k, t) => { const e = $('#eSay'); if (talking > clock || !e.hidden && e.classList.contains('foe')) return; if (!chirped[k]) { chirped[k] = 1; tell(t); } };
// The second time the same thing stops the player, Unison says how to beat it.
function died() { const k = d.cause; falls[k] = (falls[k] || 0) + 1; if (LINES[k] && falls[k] >= (k === 'lava' ? 2 : 1)) { const l = LINES[k][(falls[k] - 1) % LINES[k].length]; setTimeout(() => { if (mode === 'play') tell(l); }, 900); } }
const seenAt = new T.Vector3();
function friends(dt, t) { buddy.visible = true;
  const near = els.find(e => e.t === 'term' && awake(e) && !level.terms[e.id].ok(v) && Math.hypot(e.x - d.x, e.z - d.z) < 9 && Math.abs(e.y - d.y) < 2), out = C.isOpen(els[els.length - 1], level, v, d);
  if (mode === 'title') P3.set(d.x + .8, d.y + 1.35, -d.z - .7); else if (mode === 'done') P3.set(d.x + .8, d.y + 1.35, -d.z + .7); else if (near) P3.set(near.x - 1.3, near.y + 2.3, -near.z + .5); else P3.set(d.x + 1.15, d.y + 1.75, -d.z - (out ? 1.4 : .2));
  P3.y += Math.sin(clock * 2.6) * .12; buddy.scale.setScalar(mode === 'title' || mode === 'done' ? .62 : .85); if (buddy.position.distanceTo(P3) > 25) buddy.position.copy(P3); buddy.position.lerp(P3, Math.min(1, dt * 5)); buddy.rotation.y = lerp(buddy.rotation.y, mode === 'title' ? -.2 : mode === 'done' ? Math.PI : near ? .3 : Math.sin(clock * .7) * .5, Math.min(1, dt * 4)); buddy.rotation.z = Math.sin(clock * 1.7) * .1;
  const u = buddy.userData; u.ring.rotation.z = clock * 2; const wink = clock % 3.4 < .12 ? .15 : 1; u.eyes.forEach(e => { e.scale.y = .15 * wink; });
  if (mode === 'play') {
    if (near && !level.boss) once('t' + near.id, nth(LINES.term, lv + near.id.charCodeAt(0))); if (level.boss && d.boss.mode === 'guard' && d.t > 1) once('g' + d.boss.hp, LINES.guard[3 - d.boss.hp]); if (out && !level.rise && !level.city && (!level.boss || d.boss.mode === 'dead')) once('open', nth(LINES.open, lv === MYS ? riddle.seed : lv));
  }
  // Speech bubble, held above Unison.
  const b = $('#eSay'); if (!b.hidden) { if (clock > chirpT || mode !== 'play' && mode !== 'done') b.hidden = true; else { if (mode === 'done') seenAt.copy(hero.position).y += 1.75; else if (b.classList.contains('foe') && foe) { seenAt.copy(foe.g.position); seenAt.y += 3.4; } else { seenAt.copy(buddy.position); seenAt.y += .55; } seenAt.project(cam); const w = b.offsetWidth / 2 + 8; b.style.transform = `translate(${clamp((seenAt.x + 1) / 2 * innerWidth, w, innerWidth - w).toFixed(1)}px, ${clamp((1 - seenAt.y) / 2 * innerHeight, 150, innerHeight - 40).toFixed(1)}px) translate(-50%, -100%)`; } }
  moveTrail(dt);
  // The virus sits in the lava of the last room and rises with it.
  if (virus && level.city) { const q = virus.userData, w = Math.sin(clock * .7), z = Math.min(level.len + 16, d.z + 30 + Math.sin(clock * .5) * 4); virus.position.lerp(P3.set(w * 9, 11 + Math.sin(clock * 1.3) * 2, -z), Math.min(1, dt * 2)); virus.scale.setScalar(1.15); virus.rotation.y = Math.atan2(d.x - virus.position.x, -d.z - virus.position.z); q.spikes.rotation.y = clock * .8; q.mouth.scale.y = .5 + Math.abs(Math.sin(clock * 6)) * .9; buddy.visible = d.z > 79 || mode !== 'play'; }
  else if (virus) { const q = virus.userData, beaten = v.act === 'delete' && mode === 'done', rage = d.rise != null; virus.position.set(4.9 + Math.sin(clock * .8) * .5, C.lavaY(level, d) + (rage ? 1.2 : .2) + Math.sin(clock * 1.3) * .5, -(rage ? Math.max(74, d.z + 9) : 78)); virus.scale.setScalar(lerp(virus.scale.x, beaten ? .01 : rage ? 1 : .85, Math.min(1, dt * 3))); virus.rotation.y = Math.atan2(d.x - virus.position.x, -d.z - virus.position.z); q.spikes.rotation.y = clock * .6; q.mouth.scale.y = .5 + Math.abs(Math.sin(clock * (rage ? 7 : 2))) * .7;
    if (rage && !virusSaid) { virusSaid = true; shake = 1; toast(['VIRUS: You will never delete me!', 'الفيروس: لن تحذفني أبداً!'], 2600); } }
}

let woke = 0; const tint = new T.Color(), tmpC = new T.Color(), white = new T.Color('#fff');
// The start screen shows the player's robot on a small lit stage, and now and then it waves or dances.
const stage = new T.Group(); let stageAt = 1.2, stageN = 0;
{
  const add = (g, c, o) => new T.Mesh(g, new T.MeshBasicMaterial({ color: c, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, ...o }));
  const base = new T.Mesh(new T.CylinderGeometry(1.15, 1.3, .2, 48), mats.dark), rim = new T.Mesh(new T.TorusGeometry(1.17, .035, 10, 72), new T.MeshBasicMaterial({ color: '#5fe3ff' })), top = new T.Mesh(new T.CircleGeometry(1.1, 48), new T.MeshBasicMaterial({ color: '#2b3f9c' }));
  base.position.y = .1; rim.position.y = .2; rim.rotation.x = top.rotation.x = -Math.PI / 2; top.position.y = .203;
  const dash = add(new T.RingGeometry(.86, .96, 6, 1), '#ffc93c', { opacity: .8 }), halo = add(new T.PlaneGeometry(5.4, 5.4), '#4a7dff', { map: shaftTex, opacity: .75 }), ring = add(new T.RingGeometry(1.5, 1.54, 80), '#5fe3ff', { opacity: .55 }), ring2 = add(new T.RingGeometry(1.68, 1.76, 80, 1, 0, 4.4), '#ffc93c', { opacity: .6 });
  dash.rotation.x = -Math.PI / 2; dash.position.y = .21; halo.position.set(0, 1.1, -1.6); ring.position.set(0, 1.1, -1.4); ring2.position.set(0, 1.1, -1.38);
  stage.add(base, top, rim, dash, halo, ring, ring2); stage.userData = { dash, ring2, halo }; stage.scale.setScalar(.78); stage.visible = false; scene.add(stage);
}
function showStage(dt) {
  const on = mode === 'title'; stage.visible = on; if (!on) return; const u = stage.userData; stage.position.set(d.x, d.y, -d.z); stage.rotation.y = -.12;
  if (calm()) return; u.dash.rotation.z += dt * .5; u.ring2.rotation.z -= dt * .7; u.halo.material.opacity = .65 + Math.sin(clock * 1.8) * .12;
  if (clock > stageAt && who) { stageAt = clock + 5.5; who.act(['wave', 'cheer', 'dance', 'jump'][stageN++ % 4]); }
}
function mood() { tint.set(level.a).multiplyScalar(.2).add(tmpC.set(look0.air)); }

/* ---------- On screen: heads up display, computers and menus ---------- */
ui.innerHTML = `<div class="eh" id="eh" hidden><button type="button" class="eb" id="ePause" aria-label="Pause"><svg viewBox="0 0 24 24"><path d="M7 5h3v14H7zM14 5h3v14h-3z"/></svg></button><div class="er" id="eRoom"></div><div class="estat"><span id="eHearts" class="ehs" role="img" hidden></span><span id="eWait" hidden></span><span id="eCoins"></span><span id="eTime"></span></div></div><div class="egoal" id="eGoal" hidden></div><div class="esw" id="eSw" hidden></div>
<button type="button" class="eask" id="eAsk" hidden></button><div class="esay" id="eSay" role="status" hidden></div><div class="ebar" id="eBoss" hidden></div><div class="efilm" id="eTitle" hidden></div><div class="erad" id="eRadio" role="status" aria-live="polite" hidden></div><button type="button" class="eb2 eskip" id="eSkip" hidden></button><div class="et" id="eToast" role="status" aria-live="polite" hidden></div><div class="ei" id="eIntro" hidden></div>
<div class="etouch" id="eTouch" hidden><div class="estick" id="eStick"><i></i></div><button type="button" class="edash" id="eDash" aria-label="Dash"><svg viewBox="0 0 24 24"><path d="M3 5l8 7-8 7zM12 5l9 7-9 7z"/></svg></button><button type="button" class="ejump" id="eJump" aria-label="Jump"><svg viewBox="0 0 24 24"><path d="M12 4 4 13h5v7h6v-7h5z"/></svg></button></div>
<button type="button" class="euse" id="eUse" hidden></button><div class="ep" id="ePanel" hidden></div><div class="efade" id="eFade"></div>`;
const show = (id, on) => { const e = $(id); if (e.hidden === on) e.hidden = !on; };
let toastT = 0, coinsAll = 0;
function toast(t, ms) { const e = $('#eToast'); e.innerHTML = two(t); e.hidden = false; e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); clearTimeout(toastT); toastT = setTimeout(() => { e.hidden = true; }, ms || 2200); }
function hud() {
  $('#eRoom').innerHTML = `${lv < 0 ? '' : `<b>${lv === MYS ? '?' : lv + 1}</b>`}${two(level.name)}${d.k > 1 ? '<span class="ehard" title="Hard mode">🔥</span>' : ''}`; show('#eBoss', !!level.boss); const he = $('#eHearts'); show('#eHearts', !level.boss && !level.city); he.setAttribute('aria-label', d.hearts + ' / ' + (d.k > 1 ? 2 : 3)); he.innerHTML = (d.k > 1 ? [0, 1] : [0, 1, 2]).map(i => `<i class="${i < d.hearts ? 'on' : ''}">♥</i>`).join('');
  if (level.boss) { const e = $('#eBoss'); if (e.dataset.of !== level.id) { e.dataset.of = level.id; e.innerHTML = `<div class="ehp hp1">${two(['You', 'أنت'], 'b')}<div class="ebr" role="img"><u></u></div></div><div class="ehp hp2">${two(level.name, 'b')}<div class="ebr" role="img"><u></u></div></div>`; } [['.hp1', d.hp], ['.hp2', Math.round(d.boss.hp / 3 * 100)]].forEach(([q, n]) => { const w = $(q + ' .ebr', e); w.setAttribute('aria-label', n + '%'); $('u', w).style.width = n + '%'; }); e.classList.toggle('low', d.hp <= 25); }
   const s = C.stars(level, d); $('#eCoins').textContent = `⚡ ${s.coins}/${s.all}`;
  const w = $('#eWait'); w.hidden = !level.wait || !!level.boss && d.boss.wall == null; if (!w.hidden) w.textContent = level.boss ? `🧱 ${Math.max(0, Math.round(d.z - d.boss.wall))} m` : level.wait[0] === 'keys' ? `🔑 ${Object.keys(d.keys).length}/2` : `🐞 ${d.bugsLeft}`;
}
// What to do right now, always on screen. Unison and the AI use the same line.
function goal() {
  const ids = Object.keys(level.terms), done = ids.filter(k => level.terms[k].ok(v)).length, b = d.boss;
  if (level.city) return ['Run to the tower', 'اركض إلى البرج'];
  if (b && b.mode === 'open' && level.boss.copies) { const q = level.boss.copies[3 - b.hp].rule; return [`Jump on the real one: ${q}`, `اقفز على الحقيقي: ‎${q}`]; }
  if (b && b.mode === 'open' && level.boss.undo) { const s = Math.ceil(level.boss.undo - d.t + b.t); return s > 5 ? ['Hit it before it writes the code back', 'اضربه قبل أن يعيد الكود الخاطئ'] : [`Hurry! It writes the code back in ${Math.max(1, s)}`, `أسرع! سيعيد الكود الخاطئ بعد ${Math.max(1, s)}`]; }
  if (b && b.mode === 'guard' && level.boss.chase) return [`Run! Fix computer ${done + 1} of 3 before the wall comes`, `اركض! أصلح الحاسوب ${done + 1} من 3 قبل وصول الجدار`];
  if (b && b.mode === 'open') return ['Now! Jump on it or dash into it', 'الآن! اقفز عليه أو اندفع نحوه'];
  if (b && b.mode !== 'dead') return ['Dodge, and fix the computer with the red arrow', 'تفادَ، وأصلح الحاسوب ذا السهم الأحمر'];
  if (!b && done < ids.length) return ids.length > 1 ? [`Find and fix computer ${done + 1} of ${ids.length}`, `جد وأصلح الحاسوب ${done + 1} من ${ids.length}`] : ['Find and fix the computer', 'جد الحاسوب وأصلحه'];
  if (!b && level.wait && !C.isOpen(els[els.length - 1], level, v, d)) return level.wait[0] === 'keys' ? ['Collect both keys', 'اجمع المفتاحين'] : [`Jump on the bugs: ${d.bugsLeft} left`, `اقفز على الحشرات: بقي ${d.bugsLeft}`];
  return ['Run to the exit door', 'اركض إلى باب الخروج'];
}
let secs = -1, goalWas = '';
function tick() {
  const s = Math.floor(d.t); if (d.boss && d.boss.wall != null) $('#eWait').textContent = `🧱 ${Math.max(0, Math.round(d.z - d.boss.wall))} m`; if (s !== secs) { secs = s; $('#eTime').textContent = `${s} s`; }
  { const g = goal(); if (g[0] !== goalWas) { goalWas = g[0]; const e = $('#eGoal'); e.innerHTML = '<i>➤</i>' + two(g); e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); } }
  if (level.tips) while (tipAt < level.tips.length && d.z > level.tips[tipAt][0]) { const q = level.tips[tipAt++]; toast(touch ? [q[3], q[4]] : [q[1], q[2]], 4200); }
  if (d.z > 1.2 || d.t > 4) show('#eIntro', false); // the room's title never covers a moving robot
  const n = C.nearTerm(els, d), can = !!n && !level.terms[n.id].ok(v) && !d.dead; show('#eUse', can);
  // The exit explains itself when the code is right but something is still missing.
  if (level.city) while (radioAt < SCRIPT.radio.length && d.z > SCRIPT.radio[radioAt][0]) radio(SCRIPT.radio[radioAt++]);
  { const s = els.find(q => q.stop && !q.open && d.z > q.z - 1.3 && d.z < q.z); if (s && Math.abs(inp.z) > .3 && clock - seenLift > 5) { seenLift = clock; toast(['A bug blocks the way. Fix the computer to open it.', 'خلل يسد الطريق. أصلح الحاسوب لتفتحه.'], 2800); } }
  if (!level.city && d.z > level.len - 2.4 && !C.isOpen(els[els.length - 1], level, v, d) && clock - seenLift > 4) { seenLift = clock; toast(!C.fixed(level, v) && !level.boss ? ['Locked. Find the computer and fix the code.', 'مغلق. ابحث عن الحاسوب وأصلح الكود.'] : level.boss ? ['The guardian holds this door. Beat it first.', 'الحارس يمسك هذا الباب. اهزمه أولاً.'] : level.wait[0] === 'keys' ? ['The code is right. Now bring both keys.', 'الكود صحيح. الآن أحضر المفتاحين.'] : ['The code is right, but some bugs are left. Go back and jump on them.', 'الكود صحيح، لكن بقيت حشرات. ارجع واقفز فوقها.'], 3200); }
}
const WHO = { l: ['Dr. Lena Voss', 'د. لينا فوس', '#ffd23f'], u: ['Unison', 'Unison', '#6ff3ff'], v: ['VIRUS', 'الفيروس', '#ff3f6e'], s: ['Nexus City', 'مدينة نيكسس', '#b9c6ff'] };
let radioT = 0;
// One line at a time: a new line waits until the one before it is finished, so no word is ever cut off.
const arabic = () => !!(window.TLP_ARABIC && TLP_ARABIC.isActive());
let talkQ = [], talking = 0;
const ready = list => { try { TLP_VOICE.prepare(list.map(r => [r[1], r[arabic() ? 3 : 2]])); } catch (e) {} };
function hush() { talkQ = []; talking = 0; clearTimeout(radioT); show('#eRadio', false); try { TLP_VOICE.stop(); } catch (e) {} }
function radio(r) { talkQ.push(r); if (!talking || clock > talking) nextLine(); }
function nextLine() {
  const r = talkQ.shift(); if (!r) { talking = 0; return; } talking = clock + 17; if (!r[4]) caption(r);
  const done = () => { talking = 0; if (talkQ.length) nextLine(); else radioT = setTimeout(() => show('#eRadio', false), 1100); };
  try { TLP_VOICE.story(r[1], r[arabic() ? 3 : 2], done); } catch (e) { done(); }
}
function caption(r) {
  show('#eIntro', false);
  const w = WHO[r[1]], e = $('#eRadio'); e.style.setProperty('--c', w[2]); e.innerHTML = two(w, 'b') + two([r[2], r[3]], 'p'); e.hidden = false; e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); clearTimeout(radioT); if (r[1] === 'v') shake = .7;
}
function useTerm() { const n = C.nearTerm(els, d); if (n && mode === 'play' && !d.dead && !level.terms[n.id].ok(v)) terminal(n.id); }
function setMode(m) { const was = mode; mode = m; if ((m === 'film' || m === 'movie') && document.activeElement) document.activeElement.blur(); // a key must never press a button that is already gone
  if (soft && (m === 'title') !== (was === 'title')) size(); body.dataset.esc = m; stick.x = stick.y = 0; touchJump = touchDash = false; show('#eAsk', m === 'play' && lv >= 0); show('#eSkip', m === 'movie' || lv < 0 && (m === 'play' || m === 'film')); for (const k in keys) keys[k] = false; d.vx = d.vz = 0; show('#eh', m === 'play' || m === 'film'); show('#eGoal', m === 'play'); if (m === 'play') { $('#eSw').innerHTML = switches(); $('#eSw').classList.toggle('story', !!level.city); } show('#eSw', m === 'play'); show('#eTouch', touch && m === 'play'); if (m !== 'play') show('#eUse', false); if (m === 'play') { show('#ePanel', false); canvas.focus({ preventScroll: true }); } }
function panelUp(cls, html) { const p = $('#ePanel'); p.className = 'ep ' + cls; p.innerHTML = html; p.hidden = false; p.scrollTop = 0; const f = $('[data-first]', p); if (f) f.focus({ preventScroll: true }); return p; }

let lastRun = '';
const askForm = () => `<form class="eai" id="eAi"><span class="eface" aria-hidden="true"><i></i><i></i></span><input id="eAiQ" dir="${arabic() ? 'rtl' : 'auto'}" maxlength="160" autocomplete="off" aria-label="Ask Unison" placeholder="${arabic() ? 'اسأل Unison أي سؤال بالعربية' : 'Ask Unison anything about this'}"><button type="submit" class="eb2">${two(['Ask AI', 'اسأل الـ AI'])}</button></form><div class="eans" id="eAns" aria-live="polite" hidden></div>`;
const FAIL = { unclear: ['My answer would spoil it! Here is a hint instead:', 'إجابتي ستكشف الحل! إليك تلميحاً بدلاً منها:'], limit: ['My AI brain has used all its questions for today. Here is my own hint:', 'انتهت أسئلة الذكاء الاصطناعي لليوم. هذا تلميحي أنا:'], topic: ['Sorry, I can’t answer that kind of question. I only help you with this game. Ask me about the room, the dangers or the code!', 'عذراً، لا أستطيع الإجابة عن هذا النوع من الأسئلة. أساعدك فقط في هذه اللعبة. اسألني عن الغرفة أو المخاطر أو الكود!'] };
function wireAsk(id, values) {
  const f = $('#eAi'), a = $('#eAns');
  f.onsubmit = async e => {
    e.preventDefault(); if (f.classList.contains('wait')) return; const term = id && level.terms[id], q = $('#eAiQ').value; sound('tap');
    f.classList.add('wait'); a.hidden = false; a.innerHTML = two(['Unison is thinking…', 'Unison يفكّر…']);
    const spot = !id && els.filter(x => /laser|drone|bug|plat|trap|gate|coin|pad|key/.test(x.t) && x.z > d.z && x.z < d.z + 14).map(x => ({ laser: x.per ? 'a laser that switches on and off' : 'a low laser to jump over', drone: 'a moving drone', bug: 'a bug to jump on', trap: { floor: 'spikes', wall: 'spears from the wall', press: 'giant hammers' }[x.k], gate: x.stop && !x.open ? 'a red BUG wall' : '', coin: 'sparks', pad: 'jump pads', key: 'a key', plat: x.fall ? 'tiles that fall after a step' : x.move ? 'a moving platform' : '' })[x.t]).filter((x, i, l) => x && l.indexOf(x) === i).join(', ');
    let path = ''; try { path = ({ g16: 'Grades 1 to 6', g710: 'Grades 7 to 10', g1112: 'Grades 11 to 12', adult: 'College or adult' })[TLP_AUTH.getActiveLearner().assigned_path || localStorage.getItem('tlp-path')]; } catch (x) {}
    const near = Object.keys(level.terms).find(k => !level.terms[k].ok(v)), t2 = term || (near && level.terms[near]);
    const way = AI.way(q), g = goal(), one = t2 && !level.boss;
    const r = way ? { say: way === 'play' ? (touch ? ['Left stick: run. Big button: jump, hold it to jump higher. Small button: dash. Stand at a computer and tap “Use the computer”.', 'العصا اليسرى: اركض. الزر الكبير: اقفز، واضغط مطولاً لتقفز أعلى. الزر الصغير: اندفع. قف عند الحاسوب واضغط “استخدم الحاسوب”.'] : ['Arrow keys or W A S D: run. Space: jump, hold it to jump higher. F: dash. Stand at a computer and press E to fix it.', 'الأسهم أو WASD: اركض. المسافة: اقفز، واضغط مطولاً لتقفز أعلى. F: اندفع. قف عند الحاسوب واضغط E لإصلاحه.']).map((x, i) => x + (i ? ' الآن: ' : ' Now: ') + g[i] + '.')
      : id ? ['Tap a glowing part and change it, then press Run. ' + term.hint[0][0], 'اضغط على جزء مضيء وغيّره، ثم شغّل الكود. ' + term.hint[0][1]] : [g[0] + '.' + (one ? ' Keep running forward. It has a red arrow above it.' : '') + (level.boss ? '' : ' Watch out for the lava!'), g[1] + '.' + (one ? ' استمر بالركض للأمام. فوقه سهم أحمر.' : '') + (level.boss ? '' : ' انتبه للحمم!')] } : await AI.ask({ room: level.name[0], goal: level.intro[0], term: t2, v: id ? values() : v, result: lastRun, question: q, place: level.boss ? 'fighting a guardian robot: dodge its attacks, repair the computer to drop its shield, then jump on it or dash into it' : spot ? 'running in the room; ahead: ' + spot : '', path }, b => Promise.race([TLP_AUTH.askRoboUnison(b), new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 20000))]));
    if (!f.isConnected) return; f.classList.remove('wait');
    const ask2 = /[\u0600-\u06ff]/.test(q); // an Arabic question gets the Arabic answer, on the English page too
    if (r.say) { hush(); if (ask2 && r.say[1]) a.innerHTML = `<span lang="ar" dir="rtl">${esc(r.say[1])}</span>`; else a.innerHTML = two(r.say); try { TLP_VOICE.speak((ask2 || window.TLP_ARABIC && TLP_ARABIC.isActive()) && r.say[1] || r.say[0]); } catch (x) {} }
    else { const own = t2 ? t2.hint[0] : LINES.lava[1]; a.innerHTML = two(FAIL[r.fail] || ['I cannot reach my AI brain right now. Here is my own hint:', 'لا أستطيع الوصول إلى الذكاء الاصطناعي الآن. هذا تلميحي أنا:']) + (r.fail === 'topic' ? '' : ' ' + two(own, 'b')); }
  };
}
const QUICK = [['What do I do now?', 'ماذا أفعل الآن؟'], ['How do I play?', 'كيف ألعب؟'], ['Give me a hint', 'أعطني تلميحاً']];
function question() {
  if (mode !== 'play' || d.dead) return; setMode('ask'); sound('open');
  panelUp('ask', `<div class="ec" role="dialog" aria-modal="true" aria-label="Unison"><div class="ech"><b>Unison</b><button type="button" class="ex" data-go="resume" aria-label="Close">×</button></div>${two(['Stuck? Curious? Ask me about this room or its code.', 'عالق؟ فضولي؟ اسألني عن هذه الغرفة أو الكود.'], 'p').replace('<p>', '<p class="ecs">')}<p class="enow">➤ ${two(goal())}</p><div class="equick">${QUICK.map((q, i) => `<button type="button" class="eb2" data-quick="${i}">${two(q)}</button>`).join('')}</div>${askForm()}<div class="ecb"><button type="button" class="go" data-go="resume">${two(['Back to the game', 'العودة إلى اللعبة'])}</button></div></div>`);
  wireAsk(null); $('#ePanel').querySelectorAll('[data-quick]').forEach(b => { b.onclick = () => { $('#eAiQ').value = QUICK[b.dataset.quick][window.TLP_ARABIC && TLP_ARABIC.isActive() ? 1 : 0]; $('#eAi').requestSubmit(); }; }); if (!touch) $('#eAiQ').focus();
}
function terminal(id) {
  const term = level.terms[id], val = JSON.parse(JSON.stringify(v)); let sel = term.order ? null : Object.keys(term.slots)[0], hints = 0;
  setMode('code'); sound('open');
  const p = panelUp('code', `<div class="ec" role="dialog" aria-modal="true" aria-label="Computer"><div class="ech"><i></i><i></i><i></i><b>facility.code</b><button type="button" class="ex" id="ecX" aria-label="Close">×</button></div>
    <p class="ecs">${two(term.order ? ['Tap two lines to swap them.', 'اضغط على سطرين لتبديلهما.'] : ['One of these is wrong. Tap a glowing part and change it.', 'هناك خطأ. اضغط على جزء مضيء وغيّره.'])}</p><div class="ecl" id="ecL" dir="ltr"></div><div class="ect" id="ecT" dir="ltr"></div><div class="echint" id="ecH" aria-live="polite" hidden></div>${askForm()}
    <div class="ecb"><button type="button" class="eb2" id="ecHint">💡 ${two(['Hint', 'تلميح'])}</button><button type="button" class="go" id="ecRun">▶ ${two(['Run the code', 'شغّل الكود'])}</button></div></div>`);
  const says = (level.gloss || WORDS.LINES[level.id] || {})[id] || [], gloss = t => t ? `<i class="ar egl" lang="ar" dir="rtl">${esc(t)}</i>` : '';
  const paint = () => {
    const lines = term.order ? val.order.map((k, i) => `<button type="button" class="ecr${sel === i ? ' on' : ''}" data-i="${i}"><small>${i + 1}</small>${esc(term.order[k])}${gloss(says[k])}</button>`)
      : term.code.map((l, i) => `<div class="ecr"><small>${i + 1}</small>${l.map(x => x.s ? `<button type="button" class="slot${sel === x.s ? ' on' : ''}" data-s="${x.s}" aria-label="Change ${esc(val[x.s])}">${esc(val[x.s])}</button>` : `<span>${esc(x).replace(/\b(if|else|repeat|times|function|when|for|in|rows)\b/g, '<em>$1</em>')}</span>`).join('')}</div>${gloss(says[i])}`);
    $('#ecL').innerHTML = lines.join('');
    if (!term.order) { const s = term.slots[sel]; $('#ecT').innerHTML = s.num ? `<button type="button" data-d="-1" aria-label="Less">−</button><b>${esc(val[sel])}</b><button type="button" data-d="1" aria-label="More">+</button>` : s.pick.map((o, i) => `<button type="button" data-o="${i}" class="${o === val[sel] ? 'on' : ''}">${esc(o)}${gloss(WORDS.word(o))}</button>`).join(''); }
  };
  paint(); $('#ecT').hidden = !!term.order; wireAsk(id, () => val);
  p.onclick = e => {
    const b = e.target.closest('button'); if (!b || b.type === 'submit') return;
    if (b.dataset.s) { sel = b.dataset.s; sound('tap'); paint(); $(`[data-s="${sel}"]`, p).focus(); }
    else if (b.dataset.i) { const i = +b.dataset.i; if (sel === null) sel = i; else { [val.order[sel], val.order[i]] = [val.order[i], val.order[sel]]; sel = null; } sound('tap'); paint(); $(`[data-i="${i}"]`, p).focus(); }
    else if (b.dataset.d) { const n = term.slots[sel].num, k = b.dataset.d; val[sel] = clamp(val[sel] + n[2] * k, n[0], n[1]); sound('type'); paint(); $(`[data-d="${k}"]`, p).focus(); }
    else if (b.dataset.o) { const k = b.dataset.o; val[sel] = term.slots[sel].pick[k]; sound('type'); paint(); $(`[data-o="${k}"]`, p).focus(); }
    else if (b.id === 'ecX') { sound('close'); setMode('play'); }
    else if (b.id === 'ecHint') { const h = $('#ecH'); h.hidden = false; h.innerHTML = two(hints++ % 2 ? level.learn.slice(2) : term.hint[0]); sound('tap'); }
    else if (b.id === 'ecRun') run(id, val);
  };
  $('#ecRun').focus({ preventScroll: true });
}
// Runs the changed code: the room changes in front of the player, right or wrong.
function run(id, val) {
  const term = level.terms[id]; Object.assign(v, val); if (!talking) hush(); lastRun = term.ok(val) ? '' : term.say(val)[0]; setMode('film'); show('#ePanel', false); const ok = term.ok(v);
  woke = clock + .5; sync(); shake = .2; sound(ok ? 'power' : 'error'); if (who) who.act(ok ? 'cheer' : 'shake');
  if (!ok) toast(term.say(v), 3400); else toast(C.fixed(level, v) ? ['Fixed! The power is back.', 'تم الإصلاح! عادت الطاقة.'] : ['Fixed! Keep going.', 'تم الإصلاح! تابع.'], 2600);
  if (ok) burst(d.x, d.y + 1, -d.z, 30, '#3dffa2');
  film = { t: 0, for: ok ? 2.6 : 2.9, at: term.look, then: () => { if (ok) { setMode('play'); hud(); } else terminal(id); } };
}

/* ---------- Films ---------- */
// A real 3D scene with its own camera. then: what happens when it ends or is skipped.
function watch(name, then) {
  left0 = true;
  $('#eFade').innerHTML = name === 'intro' ? two(['Nexus City, tonight…', 'مدينة نيكسس، هذه الليلة…'], 'b') : ''; // read while the first picture is being built
  fade(() => {
    hush(); stopFilm(); show('#ePanel', false); show('#eIntro', false); show('#eToast', false); show('#eRadio', false); show('#eBoss', false); show('#eSay', false);
    dress(WORLDS[0]); movie = { ...FILMS[name](touch), t: 0, said: 0, then }; ready(movie.lines); gl.shadowMap.enabled = !soft; gl.shadowMap.type = T.PCFSoftShadowMap; setMode('movie'); show('#eTitle', false); SONG.play({ intro: 'city', how: 'room1' }[name] || 'ending');
  });
}
// The whole opening: what happened, how to play, then the playable escape.
const story = () => watch('intro', () => watch('how', () => play(-1)));
function stopFilm() { if (!movie) return; dress(look0); free(movie.scene); movie = null; gl.shadowMap.enabled = false; show('#eTitle', false); }
function cinema(dt) {
  const m = movie, wait = talking > clock && m.said < m.lines.length && m.t + dt >= m.lines[m.said][0]; if (!wait) m.t += dt; // the picture waits for the voice, never the other way round
  if (mode === 'pause') m.t -= dt; const c = m.cam, tall = innerHeight > innerWidth; if (Math.abs(c.aspect - innerWidth / innerHeight) > .001) { c.aspect = innerWidth / innerHeight; c.updateProjectionMatrix(); }
  if (mode === 'movie') { while (m.said < m.lines.length && m.t >= m.lines[m.said][0]) radio(m.lines[m.said++]); if (m.title && m.t >= m.title[0]) { const e = $('#eTitle'); e.innerHTML = two(m.title[1], 'b'); e.hidden = false; m.title = null; } if (m.cards && m.cards.length && m.t >= m.cards[0][0]) { const q = m.cards.shift()[1], e = $('#eTitle'); e.innerHTML = `<div class="ehow">${q.html ? `<div dir="ltr">${q.html}</div>` : ''}${two(q.text, 'b')}</div>`; e.hidden = false; } if (m.t >= m.length) endFilm(); }
  if (movie !== m) return; m.update(Math.min(m.t, m.length), dt, clock, calm(), tall); gl.render(m.scene, c);
}
function endFilm() { if (!movie || !movie.then) return; const f = movie.then; Object.assign(movie, { then: null, t: movie.length, said: movie.lines.length, title: null, cards: null }); hush(); f(); } // a skipped film shows its last picture
// Every room repairs one part of the facility.
const PARTS = [['Door locks', 'أقفال الأبواب'], ['Bridge motors', 'محركات الجسور'], ['Stair builder', 'باني السلالم'], ['Laser guards', 'حراس الليزر'], ['Power, floor 1', 'كهرباء الطابق 1'], ['The lift', 'المصعد'], ['Bug alarm', 'إنذار الحشرات'], ['Spike control', 'التحكم بالأشواك'], ['Conveyor belts', 'السيور'], ['Power, floor 2', 'كهرباء الطابق 2'], ['Gravity', 'الجاذبية'], ['Launch pads', 'منصات الإطلاق'], ['Bridge switches', 'مفاتيح الجسور'], ['Voice locks', 'الأقفال الصوتية'], ['Power, floor 3', 'كهرباء الطابق 3'], ['Tile printer', 'طابعة البلاط'], ['Key reader', 'قارئ المفاتيح'], ['Crushers', 'المكابس'], ['Tile counter', 'عدّاد البلاط'], ['Power, floor 4', 'كهرباء الطابق 4'], ['The clock', 'الساعة'], ['Number panel', 'لوحة الأرقام'], ['Tower blocks', 'كتل البرج'], ['Main program', 'البرنامج الرئيسي'], ['The core', 'النواة'], ['Choice makers', 'صانعو القرار'], ['Timers', 'المؤقتات'], ['Tool library', 'مكتبة الأدوات'], ['The secret map', 'الخريطة السرية'], ['Everything!', 'كل شيء!']];
function finish() {
  if (level.city) { // The floor breaks, and the game begins.
    const p = load(); p.story = true; keep(p); shake = 2; sound('die'); setMode('film'); show('#eRadio', false); toast(['The floor is breaking!', 'الأرضية تنكسر!'], 1500); film = { end: true, t: 0, for: 1.9, then: () => play(0) }; return;
  }
  if (lv === MYS) return solved();
  const s = C.stars(level, d), p = load(), old = p.stars[lv] || 0, gain = Math.max(0, s.n - old);
  p.stars[lv] = Math.max(old, s.n); const time = Math.round(s.time * 10) / 10, record = !p.best[lv] || time < p.best[lv]; const was = p.best[lv], before = total({ stars: p.stars.map((x, i) => i === lv ? old : x) }), stars = total(p), fresh = TRAILS.filter(q => q[1] > before && q[1] <= stars).pop(), soon = TRAILS.find(q => q[1] > stars); if (fresh) { p.trail = fresh[0]; wear(fresh[0]); } if (record) { p.best[lv] = time; } const flame = d.k > 1 && !p.fire[level.id]; if (flame) p.fire[level.id] = 1; keep(p);
  // Sparks are paid once for each new star, so replaying a room cannot be used to collect them again.
  const pay = gain * 20 + (flame ? 40 : 0); let paid = 0; if (pay) try { paid = TLP_ECONOMY.earnAmount(pay); TLP_ECONOMY.earn(pay, 'facility room ' + (lv + 1), true); } catch (e) { paid = 0; }
  const end = lv + 1 >= L.length, now = load().stars.filter(Boolean).length; if (end) watch('ending', win); else win();
  function win() {
  sound('ok'); if (who) who.act('dance'); setMode('done'); show('#eTitle', false); show('#eToast', false); talkQ = []; if (SCRIPT.win[lv]) { if (!movie) chirp(SCRIPT.win[lv].slice(2), 9000); if (talks()) radio([...SCRIPT.win[lv], 1]); }
  const row = (on, t) => `<li class="${on ? 'on' : ''}">★ ${two(t)}</li>`;
  panelUp('win', `<div class="ew" role="dialog" aria-modal="true"><div class="ewst" aria-label="${s.n} of 3 stars">${[0, 1, 2].map(i => `<i class="${i < s.n ? 'on' : ''}" style="--i:${i}">★</i>`).join('')}</div>
    ${two(end ? ['You found the Lost Protocol!', 'لقد وجدت البروتوكول المفقود!'] : level.boss ? ['Guardian defeated!', 'هُزم الحارس!'] : [`Room ${lv + 1} finished!`, `انتهت الغرفة ${lv + 1}!`], 'h2')}
    ${end ? two(['You fixed the code, freed the robots and escaped.', 'أصلحت الكود، وحررت الروبوتات، وهربت.'], 'p') : ''}
    ${level.boss && !end ? `<p class="ewc" style="--pic:url(${new URL(`assets/art/chapters/${(lv + 1) / 5 + 1}.webp`, document.baseURI)})"><small>🔓 ${two(['New chapter', 'فصل جديد'])}</small>${two(ACTS[(lv + 1) / 5], 'b')}</p>` : ''}
    ${flame ? `<p class="ewt new" style="--c:#ff9a3a">🔥 ${two(['Beaten in Hard mode! +40 ⚡', 'تغلبت عليها في الوضع الصعب! ‎+40 ⚡'])}</p>` : ''}
    ${was ? `<p class="ewr ${record ? 'up' : ''}">⏱ ${two(record ? [`New best time! ${(was - time).toFixed(1)} s faster!`, `أفضل وقت جديد! أسرع بـ ${(was - time).toFixed(1)} ث!`] : [`Your best time: ${was.toFixed(1)} s`, `أفضل وقت لك: ${was.toFixed(1)} ث`])}</p>` : ''}
    ${fresh ? `<p class="ewt new" style="--c:${fresh[4]}">🎁 ${two([`New trail: ${fresh[2]}! It is on now.`, `أثر جديد: ${fresh[3]}! تم تفعيله.`])}</p>` : soon ? `<p class="ewt" style="--c:${soon[4]}">${two([`${soon[1] - stars} more ★ for the ${soon[2]} trail`, `${soon[1] - stars} ★ أخرى لأثر ${soon[3]}`])}<i><u style="width:${Math.round(stars / soon[1] * 100)}%"></u></i></p>` : ''}
    <div class="efix"><span>🔧 ${two(['Repaired', 'تم إصلاح'])}: ${two(PARTS[lv], 'b')}</span><i><u style="width:${now / L.length * 100}%"></u></i><small>${two([`${now} of ${L.length} parts of the facility work again`, `${now} من ${L.length} من أجزاء المنشأة تعمل من جديد`])}</small></div>
    <ul>${row(1, ['Escaped', 'خرجت من الغرفة'])}${row(s.coins === s.all, [`All sparks: ${s.coins} of ${s.all}`, `كل الشرارات: ${s.coins} من ${s.all}`])}${row(s.time <= s.par, [`Time: ${s.time.toFixed(1)} s, target ${s.par} s`, `الوقت: ${s.time.toFixed(1)} ث، الهدف ${s.par} ث`])}</ul>
    <div class="ewl"><small>${two(['What you just used', 'ما استخدمته الآن'])}</small>${two(level.learn.slice(0, 2), 'b')}${two(level.learn.slice(2), 'p')}</div><p class="ewp">${paid ? `+${paid} ⚡ ` : ''}</p>
    <div class="ecb"><button type="button" class="eb2" data-go="again">${two(['Play again', 'العب مجدداً'])}</button><button type="button" class="eb2" data-go="map">${two(['Map', 'الخريطة'])}</button>${end ? '' : `<button type="button" class="go" data-first data-go="next">${two(level.boss ? ['Next chapter', 'الفصل التالي'] : ['Next room', 'الغرفة التالية'])} ▶</button>`}</div></div>`);
  }
}
// The mystery room is over: the first one of the day pays, and another one is ready at once.
function solved() {
  const s = C.stars(level, d), p = load(), first = p.day !== String(today()); let paid = 0; p.solved++; if (first) p.day = String(today()); keep(p);
  if (first) try { paid = TLP_ECONOMY.earnAmount(100); TLP_ECONOMY.earn(100, 'daily mystery room', true); } catch (e) { paid = 0; }
  sound('ok'); if (who) who.act('dance'); setMode('done'); show('#eToast', false); talkQ = []; tell(SCRIPT.mystery);
  panelUp('win', `<div class="ew" role="dialog" aria-modal="true"><div class="ewst" aria-label="${s.n} of 3 stars">${[0, 1, 2].map(i => `<i class="${i < s.n ? 'on' : ''}" style="--i:${i}">★</i>`).join('')}</div>${two(['Mystery solved!', 'حُل اللغز!'], 'h2')}
    ${paid ? `<p class="ewt new" style="--c:#ffd23f">🎁 ${two([`Today’s bonus: +${paid} ⚡`, `مكافأة اليوم: ‎+${paid} ⚡`])}</p>` : ''}<p class="ewr">${two([`Mystery rooms solved: ${p.solved}`, `الغرف الغامضة التي حللتها: ${p.solved}`])}</p>
    <div class="ewl"><small>${two(['What you just used', 'ما استخدمته الآن'])}</small>${two(level.learn.slice(0, 2), 'b')}${two(level.learn.slice(2), 'p')}</div>
    <div class="ecb"><button type="button" class="eb2" data-go="map">${two(['Map', 'الخريطة'])}</button><button type="button" class="go" data-first data-go="${MYS}">${two(['Another new room', 'غرفة جديدة أخرى'])} ▶</button></div></div>`);
}
const fade = fn => { const f = $('#eFade'); f.classList.add('on'); setTimeout(() => { fn(); setTimeout(() => { f.classList.remove('on'); setTimeout(() => { f.innerHTML = ''; }, 400); }, 60); }, calm() ? 0 : 260); };
let left0 = false; // true once the player has left the first screen
let introT = 0, tipT = 0, tipAt = 0;
const ACTS = [['Wake up', 'الاستيقاظ'], ['Data and danger', 'بيانات وخطر'], ['Secrets', 'أسرار'], ['The machine', 'الآلة'], ['The core', 'النواة'], ['The virus nest', 'عش الفيروس']];
function play(n) {
  left0 = true; if (n === MYS) riddle = C.mystery(load().day === String(today()) ? 1 + Math.floor(Math.random() * 1e6) : today());
  const lvl = n < 0 ? C.PROLOGUE : n === MYS ? riddle : L[n];
  fade(() => {
    talkQ = []; if (!talking) hush(); // a line that has started may finish while the next room opens
    ready(n < 0 ? SCRIPT.radio : [...SCRIPT.win.slice(n, n + 1), ...SCRIPT.down, ...SCRIPT.low, ...(SCRIPT.boss[lvl.id] || []).map(q => [0, lvl.id, ...q]), ...[SCRIPT.room[lvl.id], ...Object.keys(LINES).flatMap(k => k === 'open' ? [nth(LINES.open, n === MYS ? riddle.seed : Math.max(0, n))] : LINES[k])].filter(Boolean).map(q => [0, 'u', ...q])]); show('#eBoss', false); film = null; stopFilm();
    open(n); show('#eToast', false); chirped = {}; falls = {}; lastRun = ''; tipAt = 0; virusSaid = false; lastEvent = clock; buddy.position.set(2, 5, -6); camPos.set(0, 6, 3.6); look.set(0, 1, -6); hud(); if (calm()) setMode('play'); else { setMode('film'); show('#ePanel', false); film = { fly: true, t: 0, for: 2.7, then: () => setMode('play') }; } sound('open'); TLP_MUSIC.start(); SONG.play(lv < 0 ? 'city' : level.song || level.id); if (L[n + 1]) setTimeout(() => { if (lv === n) SONG.prepare(L[n + 1].id); }, 9000);
    const hi = level.boss ? SCRIPT.boss[level.id][0] : SCRIPT.room[level.id], say = hi || level.intro; if (hi && talks() && !heard[level.id]) { heard[level.id] = 1; radio([0, level.boss ? level.id : 'u', ...hi, 1]); }
    const i = $('#eIntro'); i.innerHTML = `<small>${two(n < 0 ? ['The story', 'القصة'] : level.boss ? ['GUARDIAN', 'حارس'] : n === MYS ? ['New every time', 'جديدة كل مرة'] : n % 5 ? [`Room ${n + 1} of ${L.length}`, `الغرفة ${n + 1} من ${L.length}`] : [`CHAPTER ${n / 5 + 1}: ${ACTS[n / 5][0]}`, `الفصل ${n / 5 + 1}: ${ACTS[n / 5][1]}`])}</small>${two(level.name, 'h2')}${two(say, 'p')}`; i.hidden = false; clearTimeout(introT); introT = setTimeout(() => { i.hidden = true; }, 7000);
    clearTimeout(tipT); if (n === 0) tipT = setTimeout(() => { if (lv === n && mode === 'play') toast(touch ? ['Left: move. Big button: jump. Small button: dash.', 'اليسار: تحرّك. الزر الكبير: اقفز. الزر الصغير: اندفع.'] : ['Arrow keys to move, Space to jump, F to dash, Q to ask Unison. You have 3 hearts!', 'الأسهم للحركة، المسافة للقفز، F للاندفاع، Q لسؤال Unison. لديك 3 قلوب!'], 5600); }, 7200);
  });
}
// A new player goes into the story at once. Everybody else gets the map, where Continue opens the room they have reached.
const known = p => !!(total(p) || p.story);
// An admin can open every room, to show the game to others. The switch above the map shows the locks a player sees.
const admin = () => { try { return TLP_AUTH.isCurrentUserAdmin(); } catch (e) { return false; } }; let asPlayer = false;
function title() {
  stopFilm(); SONG.play('title');
  setMode('title'); show('#eIntro', false); show('#eToast', false); const p = load(), next = nextRoom(p), stars = total(p), now = String(today());
  const name = `<h1>Escape the <em>Facility</em><i class="ar" lang="ar" dir="rtl">اهرب من المنشأة</i></h1>`;
  const free = admin() && !asPlayer;
  if (!known(p) && !admin()) return panelUp('title', `<div class="eT cover">${name}${two(['The city went dark. You are the last robot awake.', 'أظلمت المدينة. وأنت آخر روبوت مستيقظ.'], 'p')}<div class="ecb"><button type="button" class="go big" data-first data-go="-1">▶ ${two(['Start the story', 'ابدأ القصة'])}</button></div><p class="ewv">🔊 ${two(['Best with sound', 'الأفضل مع الصوت'])}</p></div>`);
  const node = (q, i) => { const s = p.stars[i] || 0, on = free || i <= next || s, here = i === next && !s; return `<li class="${q.boss ? 'foe ' : ''}${s ? 'done ' : ''}${here ? 'here' : ''}" style="--c:${q.a}"><button type="button" data-go="${i}" ${on ? '' : 'disabled'}><b>${on ? q.boss ? '👾' : i + 1 : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 10V8a6 6 0 0 1 12 0v2h1.500v11h-15V10zm3 0h6V8a3 3 0 0 0-6 0z"/></svg>'}</b>${p.fire[q.id] ? '<span class="efl" title="Beaten in Hard mode">🔥</span>' : ''}${here ? `<span class="eyou">${two(['You are here', 'أنت هنا'])}</span><span class="ebot" aria-hidden="true"></span>` : ''}<span class="enm">${two(q.name)}</span><small aria-label="${s} of 3 stars">${'★'.repeat(s)}<u>${'★'.repeat(3 - s)}</u></small></button></li>`; };
  const soon = TRAILS.find(q => q[1] > stars);
  panelUp('title', `<div class="eT"><a class="eback" href="index.html">← ${two(['The Lost Protocol', 'البروتوكول المفقود'])}</a>${name}
    <div class="ecb"><button type="button" class="go big" data-first data-go="${next}">▶ <span>${two(['Continue', 'تابع'])}<small>${two([`Room ${next + 1}: ${L[next].name[0]}`, `الغرفة ${next + 1}: ${L[next].name[1]}`])}</small></span></button><button type="button" class="eb2" data-go="-1">🎬 ${two(['Story', 'القصة'])}</button><button type="button" class="eb2" data-go="how">🎮 ${two(['How to play', 'كيف ألعب'])}</button>${free || p.stars[L.length - 1] ? `<button type="button" class="eb2" data-go="end">🌅 ${two(['Ending', 'النهاية'])}</button>` : ''}<button type="button" class="eb2" id="eAv">${two(['Change my avatar', 'غيّر شخصيتي'])}</button></div>
    <div class="emx"><button type="button" class="emy" data-go="${MYS}"><b aria-hidden="true">?</b><span>${two(['Mystery Room', 'الغرفة الغامضة'], 'strong')}${two(['A new room every time you enter', 'غرفة جديدة كل مرة تدخل'])}<em>${two(p.day === now ? [`Solved: ${p.solved}. Next bonus tomorrow`, `حللت: ${p.solved}. المكافأة التالية غداً`] : ['Today’s bonus: +100 ⚡', 'مكافأة اليوم: ‎+100 ⚡'])}</em></span></button>
    <div class="edf" role="group" aria-label="Difficulty">${[['Normal', 'عادي', '3 hearts', '3 قلوب'], ['🔥 Hard', '🔥 صعب', 'Faster traps, 2 hearts, +40 ⚡ a room', 'فخاخ أسرع، قلبان، ‎+40 ⚡ لكل غرفة']].map((q, i) => `<button type="button" data-hard="${i}" aria-pressed="${p.hard === !!i}">${two([q[0], q[1]], 'strong')}${two([q[2], q[3]])}</button>`).join('')}</div></div>
    ${soft ? two(['Your graphics card is switched off in this browser. For the sharpest, smoothest game: open the browser settings, search for “graphics acceleration”, turn it on, then restart the browser.', 'كرت الشاشة متوقف في هذا المتصفح. لأوضح وأسرع لعبة: افتح إعدادات المتصفح، ابحث عن “تسريع الرسومات”، فعّله، ثم أعد تشغيل المتصفح.'], 'p class="esoft"').replace('</p class="esoft">', '</p>') : ''}
    ${admin() ? `<div class="edf eadm" role="group" aria-label="Admin view">${[['Admin view', 'عرض المشرف', 'Every room is open', 'كل الغرف مفتوحة'], ['Player view', 'عرض اللاعب', 'Rooms open one by one', 'تُفتح الغرف واحدة تلو الأخرى']].map((q, i) => `<button type="button" data-view="${i}" aria-pressed="${asPlayer === !!i}">${two([q[0], q[1]], 'strong')}${two([q[2], q[3]])}</button>`).join('')}</div>` : ''}<div class="em"><div class="emh">${two(['Facility map', 'خريطة المنشأة'], 'h2')}<span>★ ${stars} / ${L.length * 3}</span></div>${ACTS.map((t, k) => { const five = p.stars.slice(k * 5, k * 5 + 5), got = five.reduce((a, b) => a + (b || 0), 0); const shut = !free && next < k * 5 && !got, on = five.findIndex(s => !s), bits = ['M50 42C100 42 100 94 150 94', 'M150 94C200 94 200 42 250 42', 'M250 42C300 42 300 94 350 94', 'M350 94C400 94 400 50 450 50'];
      return `<section class="${shut ? 'shut' : ''}${got && on < 0 ? ' full' : ''}" style="--z:${L[k * 5].a};--pic:url(${new URL(`assets/art/chapters/${k + 1}.webp`, document.baseURI)})"><h3><i>${k + 1}</i>${two(t)}<span>${shut ? `🔒 ${two([`Beat ${L[k * 5 - 1].name[0]} to open`, `اهزم ${L[k * 5 - 1].name[1]} لفتحه`])}` : `★ ${got} / 15`}</span></h3><div class="epa"><svg viewBox="0 0 500 140" preserveAspectRatio="none" aria-hidden="true">${bits.map(q => `<path d="${q}"/>`).join('')}${bits.slice(0, on < 0 ? 4 : on).map(q => `<path class="on" d="${q}"/>`).join('')}</svg><ol>${L.slice(k * 5, k * 5 + 5).map((q, m) => node(q, k * 5 + m)).join('')}</ol></div></section>`; }).join('')}</div>
    <div class="etr"><div class="emh">${two(['Your trail', 'أثرك'], 'h2')}<span>${soon ? two([`${soon[1] - stars} more ★ for ${soon[2]}`, `${soon[1] - stars} ★ أخرى لأثر ${soon[3]}`]) : ''}</span></div><div class="etl" role="group" aria-label="Trail">${TRAILS.map(q => { const on = stars >= q[1]; return `<button type="button" data-trail="${q[0]}" aria-pressed="${p.trail === q[0]}" ${on ? '' : 'disabled'} style="--c:${q[4]}"><span class="etp"><i class="t-${q[0]}"></i><b></b></span>${two([q[2], q[3]])}${on ? '' : `<small>★ ${Math.min(stars, q[1])} / ${q[1]}</small>`}</button>`; }).join('')}</div></div><small class="ewv" id="eVer"></small></div>`);
  if (window.caches) caches.keys().then(k => { const v = (k.join().match(/ui-v(\d+)/g) || []).pop(), e = $('#eVer'); if (v && e) e.textContent = 'Version ' + v.slice(4); }).catch(() => {});
}
function pause() {
  if (mode !== 'play') return; setMode('pause'); sound('open');
  panelUp('pause', `<div class="ew" role="dialog" aria-modal="true">${two(['Paused', 'متوقف'], 'h2')}<div class="ecol"><button type="button" class="go" data-first data-go="resume">${two(['Keep playing', 'تابع اللعب'])}</button><button type="button" class="eb2" data-go="again">${two(['Restart this room', 'أعد الغرفة'])}</button><button type="button" class="eb2" data-go="map">${two(['Menu and levels', 'القائمة والمراحل'])}</button><div class="eswr">${switches(true)}</div><a class="eb2" href="index.html">${two(['Leave the facility', 'غادر المنشأة'])}</a></div></div>`);
}
$('#ePanel').addEventListener('click', e => {
  const tr = e.target.closest('[data-trail]'); if (tr) { const p = load(); p.trail = tr.dataset.trail; keep(p); wear(p.trail); sound('coin'); $('#ePanel').querySelectorAll('[data-trail]').forEach(x => x.setAttribute('aria-pressed', x === tr)); return; }
  const vw = e.target.closest('[data-view]'); if (vw) { const y = $('#ePanel').scrollTop; asPlayer = vw.dataset.view === '1'; sound('coin'); title(); $('#ePanel').scrollTop = y; const f = $('#ePanel').querySelector(`[data-view="${+asPlayer}"]`); if (f) f.focus({ preventScroll: true }); return; }
  const hd = e.target.closest('[data-hard]'); if (hd) { const p = load(); p.hard = hd.dataset.hard === '1'; keep(p); sound('coin'); $('#ePanel').querySelectorAll('[data-hard]').forEach(x => x.setAttribute('aria-pressed', x === hd)); return; }
  const b = e.target.closest('[data-go], #eAv'); if (!b || mode === 'code') return; const g = b.dataset.go;
  if (b.id === 'eAv') { try { TLP_AVATAR.open(); } catch (x) {} return; }
  if (g === 'resume') { sound('close'); setMode('play'); } else if (g === 'again') play(lv); else if (g === 'next') play(lv + 1); else if (g === 'map') fade(() => { open(lv === MYS ? nextRoom(load()) : clamp(lv, 0, L.length - 1)); title(); }); else if (g === '-1') story(); else if (g === 'how') watch('how', () => fade(title)); else if (g === 'end') watch('ending', () => fade(() => { open(L.length - 1); title(); })); else play(+g);
});

/* ---------- Controls ---------- */
const KEY = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'jump', KeyF: 'dash' };
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; const typing = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
  if (e.code === 'Escape') { if (mode === 'play') pause(); else if (mode === 'pause' || mode === 'code' || mode === 'ask') setMode('play'); return; }
  if (mode === 'film' && film && film.fly) { e.preventDefault(); film.t = film.for; return; }
  if (mode !== 'play' || typing) return;
  if (KEY[e.code]) { keys[KEY[e.code]] = true; e.preventDefault(); } else if (e.code === 'KeyE' || e.code === 'Enter') { e.preventDefault(); useTerm(); } else if (e.code === 'KeyQ') { e.preventDefault(); question(); } else if (e.code === 'KeyR' && !e.repeat) { d.dead = true; deadFor = .3; }
});
addEventListener('keyup', e => { if (KEY[e.code]) keys[KEY[e.code]] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; if (mode === 'play') pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
$('#ePause').onclick = pause; $('#eAsk').innerHTML = `<span class="eface" aria-hidden="true"><i></i><i></i></span>${two(['Ask AI', 'اسأل الـ AI'])}`; $('#eAsk').onclick = question; $('#eSkip').innerHTML = `${two(['Skip', 'تخطي'])} ▶▶`; $('#eSkip').onclick = () => { if (movie) return endFilm(); const p = load(); p.story = true; keep(p); play(0); };
canvas.addEventListener('pointerdown', () => { if (mode === 'film' && film && film.fly) film.t = film.for; }); $('#eUse').innerHTML = `${touch ? '' : '<kbd>E</kbd>'} ${two(['Use the computer', 'استخدم الحاسوب'])}`; $('#eUse').onclick = useTerm;
const st = $('#eStick'), knob = $('i', st), R = 52;
const drag = e => { const r = st.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / R, y = (e.clientY - r.top - r.height / 2) / R; const n = Math.hypot(x, y); if (n > 1) { x /= n; y /= n; } stick.x = Math.abs(x) < .14 ? 0 : x; stick.y = Math.abs(y) < .14 ? 0 : y; knob.style.transform = `translate(${x * R}px, ${y * R}px)`; };
st.addEventListener('pointerdown', e => { stick.id = e.pointerId; try { st.setPointerCapture(e.pointerId); } catch (x) {} drag(e); });
st.addEventListener('pointermove', e => { if (e.pointerId === stick.id) drag(e); });
['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => st.addEventListener(n, () => { stick.id = null; stick.x = stick.y = 0; knob.style.transform = ''; }));
const jb = $('#eJump'); jb.addEventListener('pointerdown', e => { e.preventDefault(); touchJump = true; }); ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => jb.addEventListener(n, () => { touchJump = false; }));
const db = $('#eDash'); db.addEventListener('pointerdown', e => { e.preventDefault(); touchDash = true; }); ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => db.addEventListener(n, () => { touchDash = false; }));
$('#esc').addEventListener('contextmenu', e => e.preventDefault());

/* ---------- Start ---------- */
if (!gl) panelUp('title', `<div class="eT">${two(['This game needs 3D graphics', 'هذه اللعبة تحتاج رسومات ثلاثية الأبعاد'], 'h1')}${two(['Turn on graphics acceleration in your browser settings, then restart it.', 'فعّل تسريع الرسومات من إعدادات المتصفح ثم أعد تشغيله.'], 'p')}<a class="go" href="webgame.html">${two(['Play the coding missions', 'العب مهمات البرمجة'])}</a></div>`);
else {
  gl.outputColorSpace = T.SRGBColorSpace; gl.debug.checkShaderErrors = false; size(); studio();
  shadow = new T.Mesh(new T.PlaneGeometry(1.1, 1.1), new T.MeshBasicMaterial({ map: shaftTex, color: '#000', transparent: true, opacity: .62, depthWrite: false })); shadow.rotation.x = -Math.PI / 2; scene.add(shadow, hero);
  const dress = () => { TLP_3D.coarse = soft; try { if (!who) { who = TLP_3D.makeCharacter(); const g = new T.Group(); g.add(who.root); hero.add(g); } else who.build(); simplify(who.root); } catch (e) { console.warn('Avatar skipped:', e); } TLP_3D.coarse = false; };
  dress(); document.addEventListener('tlp-avatar-change', dress); addEventListener('tlp-auth-ready', () => { dress(); if (mode === 'title') title(); });
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (mode === 'play') pause(); }); canvas.addEventListener('webglcontextrestored', () => { studio(); size(); });
  const p = load(); wear(p.trail); open(nextRoom(p)); title(); requestAnimationFrame(t => { last = t; requestAnimationFrame(frame); });
  // The first visit goes straight into the story if the browser already allows sound; otherwise it waits for one press.
  if (/[?&]story\b/.test(location.search) || !known(p) && !/[?&]levels\b/.test(location.search)) try { const a = new AudioContext(); Promise.race([a.resume().then(() => true), new Promise(f => setTimeout(f, 900))]).then(ok => { a.close(); if (ok && mode === 'title' && !left0 && !admin()) { left0 = true; TLP_MUSIC.start(); story(); } }); } catch (e) {}
}
// For the browser tests; the public site does not have it.
if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.TLP_ESCAPE_VIEW = { state: () => ({ mode, lv, d, v, els, level, quality, soft }), sharp(q) { quality = q; size(); }, gl, scene, play, watch, wear, film: () => movie, put(o) { Object.assign(d, o); }, run, inp, question, info: () => ({ ...gl.info.memory }) };
