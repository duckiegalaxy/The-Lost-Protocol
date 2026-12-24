/*
 * Module: Robo Goblet engine
 * Builds a disaster map from a seed and runs each team's program on its own copy
 * of it. There is no clock and no Math.random here: the same seed and the same
 * programs always give the same match, which is what makes replays, challenge
 * links and the fairness check possible. The page is js/pages/goblet.js.
 */
var TLP_GOBLET = (() => {
  'use strict';
  const S = typeof module === 'object' && typeof require === 'function' ? require('./tlp-seeded.js') : TLP_SEEDED;
  const { hashStr, rngFor } = S;
  const pick = (r, a) => a[Math.floor(r() * a.length)], randInt = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));

  /* ---- Rules of the game ---- */
  const SIZE = [13, 17, 21], TICKS = [500, 650, 800], CAPS = { rescue: 400, explore: 150, nav: 100, special: 150, survive: 100, extract: 100 };
  const VICTIMS = { green: { p: 10, t: 4 }, yellow: { p: 20, t: 7 }, red: { p: 30, t: 10 }, critical: { p: 50, t: 20 }, golden: { p: 100, t: 15 } };
  const ROBOTS = {
    scout: { step: 2, see: 5, cap: 1, bat: 100, use: .45 },
    rescue: { step: 3, see: 3, cap: 2, bat: 100, use: .55 },
    support: { step: 3, see: 3, cap: 1, bat: 120, use: .5 },
    heavy: { step: 4, see: 3, cap: 1, bat: 140, use: .7 }
  };
  const MODS = ['earthquake', 'darkness', 'flood', 'comms', 'power', 'collapsed', 'toxic', 'aftershock'];
  const CONDS = ['always', 'full', 'carry', 'seen', 'bat30', 'bat50', 'hurt', 'danger', 'late', 'scout', 'rescue', 'support', 'heavy'];
  const ACTS = ['rescue', 'best', 'deliver', 'explore', 'charge', 'shield', 'help', 'clear', 'extract'];
  const GOALS = ['save4', 'explore', 'mystery', 'home'], SECRETS = ['victims', 'supplies', 'obstacle', 'radar', 'critical'];
  const DIRS = n => [1, -1, n, -n], NEVER = 1e6;

  const shuffle = (r, a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  // Steps from `from` to every tile, walking only where open(tile) is true.
  function flood(n, from, open) {
    const d = new Int32Array(n * n).fill(-1), q = [from]; d[from] = 0;
    for (let h = 0; h < q.length; h++) for (const s of DIRS(n)) { const j = q[h] + s; if (d[j] < 0 && open(j)) { d[j] = d[q[h]] + 1; q.push(j); } }
    return d;
  }

  /* ---- Disaster Seed Generator: five stages ---- */
  function build(seed, level, attempt) {
    const r = rngFor(seed + ':' + level + ':' + attempt), n = SIZE[level], N = n * n, end = TICKS[level];
    const wall = new Uint8Array(N).fill(1), at = (x, y) => y * n + x, cells = [];
    for (let y = 1; y < n; y += 2) for (let x = 1; x < n; x += 2) cells.push(at(x, y));
    const inside = i => { const x = i % n, y = (i / n) | 0; return x > 0 && y > 0 && x < n - 1 && y < n - 1; };

    // Stage 1: the maze.
    const algo = pick(r, ['Recursive Backtracking', "Prim's Algorithm", "Kruskal's Algorithm"]);
    if (algo[0] === 'K') {
      const up = new Map(cells.map(c => [c, c])), root = c => { while (up.get(c) !== c) c = up.get(c); return c; }, edges = [];
      cells.forEach(c => { wall[c] = 0; [2, 2 * n].forEach(s => { if (up.has(c + s) && inside(c + s / 2)) edges.push([c, c + s]); }); });
      shuffle(r, edges).forEach(([a, b]) => { const x = root(a), y = root(b); if (x !== y) { up.set(x, y); wall[(a + b) / 2] = 0; } });
    } else {
      const list = [pick(r, cells)]; wall[list[0]] = 0;
      while (list.length) {
        const k = algo[0] === 'R' ? list.length - 1 : Math.floor(r() * list.length), c = list[k];
        const next = DIRS(n).filter(s => inside(c + s) && wall[c + 2 * s]);
        if (!next.length) { list.splice(k, 1); continue; }
        const s = pick(r, next); wall[c + s] = wall[c + 2 * s] = 0; list.push(c + 2 * s);
      }
    }

    // Stage 2: rooms, then extra links. The maze stays connected without the links, so events may close them.
    const room = new Uint8Array(N), rooms = [];
    for (let tries = 0; rooms.length < level + 3 && tries < 80; tries++) {
      const w = rooms.length === 1 ? 5 : 3, x = 1 + 2 * randInt(r, 0, (n - w - 2) / 2), y = 1 + 2 * randInt(r, 0, (n - 5) / 2), t = [];
      for (let b = 0; b < 3; b++) for (let a = 0; a < w; a++) t.push(at(x + a, y + b));
      const corner = i => [at(1, 1), at(n - 2, n - 2), at(1, n - 2), at(n - 2, 1)].includes(i);
      if (t.some(i => room[i] || corner(i) || DIRS(n).some(s => room[i + s]))) continue;
      rooms.push(t); t.forEach(i => { wall[i] = 0; room[i] = rooms.length; });
    }
    if (rooms.length < 3) return { err: 'rooms' };
    const links = [], link = new Uint8Array(N);
    for (let i = 0; i < N; i++) {
      if (!wall[i] || !inside(i)) continue;
      const flat = !wall[i - 1] && !wall[i + 1] && wall[i - n] && wall[i + n], tall = !wall[i - n] && !wall[i + n] && wall[i - 1] && wall[i + 1];
      if ((flat || tall) && r() < .17) links.push(i);
    }
    links.forEach(i => { wall[i] = 0; link[i] = 1; });

    // Stage 3: objects. Nothing solid may cut the maze, even after every event.
    const mods = shuffle(r, MODS.slice()).slice(0, 2 + Math.floor(r() * 2)), has = m => mods.includes(m);
    const kind = new Array(N).fill(''), used = new Uint8Array(N), corners = [[at(1, 1), at(n - 2, n - 2)], [at(1, n - 2), at(n - 2, 1)]];
    const starts = shuffle(r, pick(r, corners).slice()), mid = cells.slice().sort((a, b) => far(a) - far(b))[0];
    function far(i) { return Math.abs(i % n - (n - 1) / 2) + Math.abs(((i / n) | 0) - (n - 1) / 2) + i / 1e6; }
    const zones = [...starts, mid]; zones.forEach(i => { kind[i] = 'safe'; used[i] = 1; });
    const secret = rooms[0], solid = new Uint8Array(N); links.forEach(i => { solid[i] = 1; });
    const floor = []; for (let i = 0; i < N; i++) if (!wall[i]) floor.push(i);
    const whole = () => { const d = flood(n, starts[0], i => !wall[i] && !solid[i]); return floor.every(i => solid[i] || d[i] >= 0); };
    const d0 = flood(n, starts[0], i => !wall[i]), d1 = flood(n, starts[1], i => !wall[i]);
    const spot = ok => { const l = floor.filter(i => !used[i] && !link[i] && !secret.includes(i) && d0[i] > 2 && d1[i] > 2 && (!ok || ok(i))); if (!l.length) return -1; const i = pick(r, l); used[i] = 1; return i; };
    const put = (k, count, ok) => { for (let c = 0; c < count; c++) { const i = spot(ok); if (i >= 0) kind[i] = k; } };
    const block = (k, count) => { for (let c = 0, tries = 0; c < count && tries < 60; tries++) { const i = spot(); if (i < 0) return; solid[i] = 1; if (whole()) { kind[i] = k; c++; } else { solid[i] = 0; used[i] = 0; } } };
    const victims = [], victim = (type, i, from) => { if (i >= 0) victims.push({ id: victims.length, type, at: i, from: from || 0 }); };
    [['green', 3 + (level > 0)], ['yellow', 2 + (level > 1)], ['red', 1 + level], ['critical', 1 + (level > 1)]].forEach(([t, c]) => { for (let k = 0; k < c; k++) victim(t, spot()); });
    const dead = i => DIRS(n).filter(s => !wall[i + s]).length === 1;
    const vault = spot(i => dead(i) && !room[i] && Math.min(d0[i], d1[i]) > n / 2); victim('golden', vault < 0 ? spot() : vault);
    const surprise = pick(r, SECRETS), centre = secret[4]; secret.forEach(i => { used[i] = 1; });
    if (surprise === 'victims') { victim('yellow', secret[0]); victim('yellow', secret[8]); }
    if (surprise === 'obstacle') { victim('red', centre); [1, 7].forEach(k => { kind[secret[k]] = 'hazard'; }); }
    if (surprise === 'critical') victim('critical', centre);
    if (surprise === 'supplies') kind[centre] = 'charge';
    block('black', 2 + 2 * level); block('debris', (2 + 2 * level) * (has('collapsed') ? 2 : 1));
    put('hazard', 3 + 2 * level); put('charge', 2 + level); put('check', 2 + level); put('ramp', 4 + 3 * level);
    const blob = (size) => { const c = pick(r, floor.filter(i => d0[i] > 4 && d1[i] > 4)), d = flood(n, c, i => !wall[i]); return floor.filter(i => d[i] >= 0 && d[i] <= size); };
    if (has('toxic')) blob(3).forEach(i => { if (!kind[i]) kind[i] = 'toxic'; });
    const quiet = new Uint8Array(N); for (let k = 0; k <= level; k++) blob(2).forEach(i => { quiet[i] = 1; });

    // Events are decided here, in advance, so they reach both teams at the same moment.
    const events = [], shutAt = new Int32Array(N).fill(NEVER), harmAt = new Int32Array(N).fill(NEVER), open = shuffle(r, links.slice());
    floor.forEach(i => { if (kind[i] === 'hazard') harmAt[i] = 0; });
    const bridge = open.splice(0, 2), when = (a, b) => Math.round(end * (a + r() * (b - a)));
    const shut = (type, count, t) => { const l = open.splice(0, count); if (l.length) { l.forEach(i => { shutAt[i] = t; }); events.push({ t, type, tiles: l }); } };
    const harm = (type, l, t) => { l = l.filter(i => kind[i] !== 'safe' && kind[i] !== 'charge' && harmAt[i] === NEVER); if (!l.length) return; events.push({ t: t - 40, type: 'warning', tiles: l }, { t, type, tiles: l }); l.forEach(i => { harmAt[i] = t; }); };
    shut('blocked', 2, when(.2, .4));
    if (bridge.length) { const t = when(.4, .6); shutAt[bridge[0]] = t; events.push({ t, type: 'bridge', tiles: [bridge[0]] }); }
    harm('unsafe', rooms[1], when(.35, .55));
    const late = spot(); if (late >= 0) { const t = when(.3, .5); victim('red', late, t); events.push({ t, type: 'victim', tiles: [late] }); }
    if (has('earthquake')) shut('earthquake', 4, when(.15, .3));
    if (has('flood')) [.2, .4, .6].forEach(a => harm('flood', shuffle(r, floor.filter(i => !room[i])).slice(0, 4 + level), when(a, a + .1)));
    if (has('aftershock')) { shut('aftershock', 3, when(.6, .7)); harm('aftershock', blob(1), when(.65, .75)); }
    events.sort((a, b) => a.t - b.t);

    const map = { seed: String(seed), level, n, end, algo, mods, wall, room, link, kind, quiet, links, bridge, starts, zones, victims, events, shutAt, harmAt, secret: { tiles: secret, holds: surprise }, goal: pick(r, GOALS), floor };
    map.err = check(map);
    return map;
  }

  // Stage 4: returns the reason when a map may not be used.
  function check(m) {
    const n = m.n, shut = i => m.wall[i] || m.kind[i] === 'black' || m.kind[i] === 'debris' || m.shutAt[i] < NEVER;
    const a = flood(n, m.starts[0], i => !shut(i)), b = flood(n, m.starts[1], i => !shut(i));
    const things = [...m.victims.map(v => v.at), ...m.zones, ...m.secret.tiles, ...m.floor.filter(i => m.kind[i] === 'charge' || m.kind[i] === 'check')];
    if (things.some(i => m.wall[i])) return 'object in a wall';
    if (things.some(i => a[i] < 0 || b[i] < 0)) return 'unreachable';
    if (m.victims.length < 8 + m.level) return 'few victims';
    if (m.floor.length < n * n * .4) return 'little to explore';
    const sum = d => m.victims.reduce((s, v) => s + d[v.at], 0), x = sum(a), y = sum(b);
    m.fair = Math.round(100 * Math.min(x, y) / Math.max(x, y));
    return m.fair < 85 ? 'unfair start' : '';
  }

  // Stage 5: the hash covers everything that affects play.
  function generate(seed, level) {
    level = [0, 1, 2].includes(level) ? level : 1;
    for (let k = 0; k < 400; k++) {
      const m = build(seed, level, k);
      if (m.err) continue;
      m.tries = k + 1;
      m.hash = ('0000000' + hashStr([m.wall.join(''), m.kind.join(), m.quiet.join(''), m.starts, m.goal, m.mods, m.end, JSON.stringify([m.victims, m.events, m.secret])].join('|')).toString(16)).slice(-8).toUpperCase();
      return m;
    }
    throw new Error('No fair map for this seed');
  }

  /* ---- One team's run ---- */
  function simulate(map, team, side) {
    const { n, end, wall, kind, shutAt, harmAt } = map, N = n * n, has = m => map.mods.includes(m), ds = DIRS(n);
    const seenAt = new Int32Array(N).fill(-1), shared = new Uint8Array(N), clearAt = new Int32Array(N).fill(NEVER), log = [], score = { rescue: 0, explore: 0, nav: 0, special: 0, survive: 0, extract: 0 };
    const line = [], stats = { saved: 0, failed: 0, moves: 0, damage: 0, used: 0, shortcuts: 0, efficient: 0, best: 0, zones: 0 };
    const vs = map.victims.map(v => ({ id: v.id, type: v.type, at: v.at, from: v.from, by: -1, saved: false, found: false, steps: [] }));
    let streak = 0, secretAt = -1; const crossed = new Set(), areas = new Set(), claims = {};
    const note = (t, r, k, v) => log.push({ t, r: r ? r.id : -1, k, v });
    const add = (c, p) => { score[c] = Math.min(CAPS[c], score[c] + p); };
    const quake = (i, t) => shutAt[i] <= t, solid = (i, t) => wall[i] || kind[i] === 'black' || (kind[i] === 'debris' && clearAt[i] > t) || quake(i, t);
    const bots = team.robots.map((type, id) => {
      const s = ROBOTS[type], max = s.bat * (has('power') ? .7 : 1);
      return { id, type, s, max, see: Math.max(2, s.see - (has('darkness') ? 2 : 0)), at: map.starts[side], to: map.starts[side], wait: 0, len: 1, job: null, bat: max, hp: 100, load: [], own: new Uint8Array(N), shield: 0, dead: '', act: 'explore', rule: -1, talk: true, walked: 0, charging: false,
        f: { a: new Int16Array(end + 1), b: new Int16Array(end + 1), k: new Float32Array(end + 1), bat: new Uint8Array(end + 1), hp: new Uint8Array(end + 1), load: new Uint8Array(end + 1), act: new Uint8Array(end + 1), on: new Uint8Array(end + 1) } };
    });

    function look(r, t) {
      const d = new Map([[r.at, 0]]), q = [r.at];
      for (let h = 0; h < q.length; h++) {
        const i = q[h]; r.own[i] = 1; if (seenAt[i] < 0) seenAt[i] = t;
        const area = ((((i / n) | 0) / 3) | 0) * 10 + ((i % n / 3) | 0);
        if (!areas.has(area) && !wall[i]) { areas.add(area); add('explore', 5); }
        if (d.get(i) < r.see && !solid(i, t)) for (const s of ds) if (!d.has(i + s)) { d.set(i + s, d.get(i) + 1); q.push(i + s); }
      }
      vs.forEach(v => { if (!v.found && v.from <= t && d.has(v.at)) { v.found = true; note(t, r, 'found', v.type); } });
    }
    // Cheapest known way to every tile. A safe route walks around danger, a short one goes through.
    function ways(r, t) {
      const cost = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1), q = [r.at], inq = new Uint8Array(N); cost[r.at] = 0;
      for (let h = 0; h < q.length; h++) {
        const i = q[h]; inq[i] = 0;
        for (const s of ds) {
          const j = i + s; if (!r.own[j] || solid(j, t)) continue;
          const c = cost[i] + (kind[j] === 'ramp' ? 2 : 1) + (team.route === 'safe' && risk(r, j, t) ? 14 : 0);
          if (c < cost[j]) { cost[j] = c; prev[j] = i; if (!inq[j]) { inq[j] = 1; q.push(j); } }
        }
      }
      return { cost, prev };
    }
    const risk = (r, i, t) => harmAt[i] <= t || (kind[i] === 'toxic' && r.shield <= t);
    const canTake = (r, v, t) => v.found && !v.saved && v.by < 0 && v.from <= t && r.own[v.at] && (v.type !== 'golden' || team.key) && (v.type !== 'critical' || r.type === 'rescue' || r.type === 'support') && !(r.talk && claims['v' + v.id] !== undefined && claims['v' + v.id] !== r.id && !bots[claims['v' + v.id]].dead);
    const COND = {
      always: () => true, full: r => r.load.length >= r.s.cap, carry: r => r.load.length > 0, seen: (r, t) => r.load.length < r.s.cap && vs.some(v => canTake(r, v, t)),
      bat30: r => r.charging || r.bat < r.max * .3, bat50: r => r.charging || r.bat < r.max * .5, hurt: r => r.hp < 50, late: (r, t) => t > end * .75,
      danger: (r, t) => [r.at, ...ds.map(s => r.at + s)].some(i => risk(r, i, t))
    };
    ['scout', 'rescue', 'support', 'heavy'].forEach(k => { COND[k] = r => r.type === k; });
    const least = (l, f) => { let b = -1, c = Infinity; l.forEach(i => { const x = f(i); if (x < c) { c = x; b = i; } }); return b; };
    // Each action names a tile to reach and the job to do there, or null when it makes no sense now.
    const ACT = {
      rescue: (r, t, w) => take(r, t, w, () => 1), best: (r, t, w) => take(r, t, w, v => VICTIMS[v.type].p),
      deliver: (r, t, w) => r.load.length ? { i: least(map.zones.filter(z => r.own[z]), z => w.cost[z]), job: 'deliver' } : null,
      extract: (r, t, w) => ({ i: least(map.zones.filter(z => r.own[z]), z => w.cost[z]), job: r.load.length ? 'deliver' : 'hold' }),
      charge: (r, t, w) => r.bat < r.max * .95 ? { i: least(map.floor.filter(i => kind[i] === 'charge' && r.own[i]), i => w.cost[i]), job: 'charge' } : null,
      shield: (r, t, w) => r.shield <= t ? { i: least(map.floor.filter(i => kind[i] === 'check' && r.own[i]), i => w.cost[i]), job: 'shield' } : null,
      clear: (r, t, w) => r.type === 'heavy' ? near(map.floor.filter(i => kind[i] === 'debris' && clearAt[i] > t && r.own[i]), w, 'clear') : null,
      help: (r, t, w) => { const o = bots.filter(b => b !== r && !b.dead && b.bat < b.max * .6 && r.type === 'support').sort((a, b) => a.bat - b.bat)[0]; return o ? { i: o.at, job: 'hold' } : null; },
      explore: (r, t, w) => ({ i: least(map.floor.filter(i => r.own[i] && w.cost[i] < Infinity && ds.some(s => !r.own[i + s])), i => w.cost[i] + (r.talk && bots.some(b => b !== r && !b.dead && b.goal === i) ? 12 : 0)), job: 'look' })
    };
    function near(list, w, job) { let b = null, c = Infinity; list.forEach(i => ds.forEach(s => { if (w.cost[i + s] < c) { c = w.cost[i + s]; b = { i: i + s, job, on: i }; } })); return b; }
    function take(r, t, w, worth) {
      if (r.load.length >= r.s.cap) return null;
      const l = vs.filter(v => canTake(r, v, t) && w.cost[v.at] < Infinity);
      const v = l.sort((a, b) => (w.cost[a.at] + 4) / worth(a) - (w.cost[b.at] + 4) / worth(b) || a.id - b.id)[0];
      return v ? { i: v.at, job: 'treat', on: v.id } : null;
    }

    function decide(r, t) {
      const w = ways(r, t); let plan = null, rule = -1;
      Object.keys(claims).forEach(k => { if (claims[k] === r.id) delete claims[k]; });
      const list = team.rules.concat([['always', 'explore'], ['always', 'extract']]);
      for (let k = 0; k < list.length && !plan; k++) {
        const [c, a] = list[k];
        if (!COND[c](r, t)) continue;
        const p = ACT[a](r, t, w);
        if (p && p.i >= 0 && w.cost[p.i] < Infinity) { plan = p; rule = k; if (r.rule !== k || r.act !== a) note(t, r, 'rule', [k < team.rules.length ? k + 1 : 0, c, a]); r.act = a; r.rule = k; }
      }
      if (a_(r) !== 'charge') r.charging = false;
      r.goal = plan ? plan.i : -1;
      if (!plan) { r.wait = r.len = 5; r.job = null; return; }
      if (plan.job === 'treat') claims['v' + plan.on] = r.id;
      if (plan.i === r.at) return work(r, plan, t);
      let i = plan.i; while (w.prev[i] !== r.at) i = w.prev[i];
      r.to = i; r.len = r.wait = r.s.step * (kind[i] === 'ramp' ? 2 : 1); r.job = { job: 'move' };
      r.bat -= r.s.use * (kind[i] === 'ramp' ? 1.6 : 1); stats.moves++; r.walked++;
    }
    const a_ = r => r.act;
    function work(r, p, t) {
      const v = p.job === 'treat' && vs[p.on];
      r.job = p; r.len = r.wait = v ? Math.ceil(VICTIMS[v.type].t * (r.type === 'rescue' ? .5 : 1)) : { deliver: 2, charge: 5, shield: 3, clear: 12, look: 2, hold: 5 }[p.job];
      if (p.job === 'charge') r.charging = true;
      if (v) r.bat -= 1;
    }
    function finish(r, t) {
      const p = r.job; r.job = null; if (!p) return;
      if (p.job === 'move') {
        r.at = r.to;
        if (map.link[r.at] && !crossed.has(r.at)) { crossed.add(r.at); if (stats.shortcuts < 4) { stats.shortcuts++; add('nav', 10); note(t, r, 'shortcut'); } }
        if (risk(r, r.at, t)) { const hit = (harmAt[r.at] <= t ? 12 : 7) * (r.type === 'heavy' ? .5 : 1); r.hp -= hit; stats.damage += hit; note(t, r, 'hit', kind[r.at] === 'toxic' ? 'toxic' : 'hazard'); }
        if (secretAt < 0 && map.secret.tiles.includes(r.at)) { secretAt = t; add('special', 50); note(t, r, 'secret', map.secret.holds); if (map.secret.holds === 'radar') { const d = flood(n, r.at, i => !wall[i]); map.floor.forEach(i => { if (d[i] <= 8) [i, ...ds.map(s => i + s)].forEach(j => { r.own[j] = 1; if (seenAt[j] < 0) seenAt[j] = t; }); }); vs.forEach(v => { if (r.own[v.at] && v.from <= t) v.found = true; }); } }
      } else if (p.job === 'treat') {
        const v = vs[p.on]; if (v.by >= 0 || v.saved) return;
        v.by = r.id; r.load.push(v.id); v.steps.push({ t, s: 'up', r: r.id }); r.mark = r.walked;
        const d = flood(n, r.at, i => !solid(i, t)); r.ideal = Math.min(...map.zones.map(z => d[z] < 0 ? NEVER : d[z])); note(t, r, 'pick', v.type);
      } else if (p.job === 'deliver') {
        const alone = r.load.length === 1;
        r.load.forEach(id => {
          const v = vs[id], base = VICTIMS[v.type].p; v.saved = true; v.steps.push({ t, s: 'ok' }); streak++; stats.saved++; stats.best = Math.max(stats.best, streak);
          const x = streak > 3 ? 1.6 : streak > 2 ? 1.4 : streak > 1 ? 1.2 : 1;
          if (v.type === 'golden') add('special', base); else add('rescue', Math.round(base * x));
          note(t, r, 'save', [v.type, x]);
        });
        if (r.walked - r.mark <= r.ideal * 1.2 + 2) { stats.efficient++; add('nav', 10); if (alone) note(t, r, 'efficient'); }
        r.load = [];
      } else if (p.job === 'charge') { r.bat = Math.min(r.max, r.bat + r.max * .16); if (r.bat >= r.max * .95) r.charging = false; }
      else if (p.job === 'shield') { r.shield = t + 120; note(t, r, 'shield'); }
      else if (p.job === 'clear') { if (clearAt[p.on] > t) { clearAt[p.on] = t; r.bat -= 3; add('nav', 5); note(t, r, 'clear'); } }
    }
    function lose(r, t, why) {
      r.dead = why; note(t, r, 'lost', why);
      if (r.load.length) { streak = 0; stats.failed++; r.load.forEach(id => { const v = vs[id]; v.by = -1; v.at = r.at; v.steps.push({ t, s: 'drop', at: r.at }); }); r.load = []; note(t, r, 'fail'); }
    }

    for (let t = 0; t <= end; t++) {
      const blackout = has('comms') && t % 120 >= 70;
      bots.forEach(r => {
        if (!r.dead) {
          const talk = !map.quiet[r.at] && !blackout;
          if (talk !== r.talk) note(t, r, talk ? 'online' : 'offline');
          r.talk = talk;
          if (r.wait > 0 && --r.wait === 0) finish(r, t);
          if (r.hp <= 0) lose(r, t, 'damage');
          else if (r.wait === 0) {
            look(r, t);
            if (talk) for (let i = 0; i < N; i++) { if (r.own[i]) shared[i] = 1; else if (shared[i]) r.own[i] = 1; }
            if (t < end) decide(r, t);
          }
          r.bat -= talk ? .03 : .02;
          if (r.type === 'support') bots.forEach(o => { if (o !== r && !o.dead && r.bat > 25 && o.bat < o.max * .8 && ds.concat(0).some(s => o.at === r.at + s)) { o.bat += .5; r.bat -= .25; } });
          if (!r.dead && r.bat <= 0) { r.bat = 0; lose(r, t, 'battery'); }
        }
        const f = r.f, moving = !r.dead && r.job && r.job.job === 'move';
        f.a[t] = r.at; f.b[t] = moving ? r.to : r.at; f.k[t] = moving ? 1 - r.wait / r.len : 0;
        f.bat[t] = Math.round(100 * r.bat / r.max); f.hp[t] = Math.max(0, Math.round(r.hp)); f.load[t] = r.load.length; f.act[t] = r.dead ? 255 : ACTS.indexOf(r.act); f.on[t] = r.talk ? 1 : 0;
      });
      if (t === end) close(t);
      line.push([score.rescue, score.explore, score.nav, score.special, score.survive, score.extract]);
    }
    function close(t) {
      const back = bots.filter(r => !r.dead && map.zones.includes(r.at));
      // Coming home safely only pays in full for a crew that saved at least four people.
      const duty = Math.min(1, stats.saved / 4);
      add('extract', Math.round(duty * 100 * back.length / bots.length)); back.forEach(r => { add('nav', 15); note(t, r, 'home'); });
      add('survive', Math.round(duty * bots.reduce((s, r) => s + (r.dead ? 0 : 50 + r.hp / 2), 0) / bots.length));
      const ok = { save4: stats.saved >= 4, explore: map.floor.filter(i => seenAt[i] >= 0).length >= map.floor.length * .8, mystery: secretAt >= 0 && secretAt < end / 2, home: back.length === bots.length }[map.goal];
      if (ok) { add('special', 50); note(t, null, 'goal'); }
      stats.goal = ok; stats.home = back.length;
    }
    stats.seen = Math.round(100 * map.floor.filter(i => seenAt[i] >= 0).length / map.floor.length);
    stats.used = Math.round(bots.reduce((s, r) => s + r.f.bat.reduce((a, b, i, l) => a + (i && l[i - 1] > b ? l[i - 1] - b : 0), 0), 0)); stats.damage = Math.round(stats.damage);
    return { team, side, bots: bots.map(r => ({ id: r.id, type: r.type, dead: r.dead, f: r.f })), seenAt, clearAt, victims: vs.map(v => ({ id: v.id, type: v.type, steps: v.steps, saved: v.saved })), log, line, stats, score, total: Object.values(score).reduce((a, b) => a + b, 0) };
  }

  // What one team's board looks like at tick t. Both the 3D and the flat arena draw this.
  function board(map, run, t) {
    const warned = new Set(); map.events.forEach(e => { if (e.type === 'warning' && e.t <= t && t < e.t + 40) e.tiles.forEach(i => warned.add(i)); });
    return {
      tile: i => map.shutAt[i] <= t ? 'shut' : map.wall[i] ? 'wall' : map.kind[i] === 'debris' ? (run.clearAt[i] > t ? 'debris' : '') : map.harmAt[i] <= t ? 'hazard' : warned.has(i) ? 'warning' : map.kind[i] === 'hazard' ? '' : map.kind[i],
      seen: i => run.seenAt[i] >= 0 && run.seenAt[i] <= t,
      victims: map.victims.map((v, k) => {
        let at = v.at, state = v.from > t ? 'later' : 'here', by = -1;
        run.victims[k].steps.forEach(s => { if (s.t > t) return; if (s.s === 'up') { state = 'carried'; by = s.r; } else if (s.s === 'ok') state = 'saved'; else { state = 'here'; at = s.at; } });
        return { id: v.id, type: v.type, at, state, by };
      }),
      bots: run.bots.map(b => ({ id: b.id, type: b.type, a: b.f.a[t], b: b.f.b[t], k: b.f.k[t], bat: b.f.bat[t], hp: b.f.hp[t], load: b.f.load[t], act: b.f.act[t] === 255 ? 'lost' : ACTS[b.f.act[t]], on: !!b.f.on[t] }))
    };
  }

  /* ---- Matches ---- */
  // Everything that arrives in a link or from storage is rebuilt here, never trusted.
  function cleanTeam(t) {
    t = t && typeof t === 'object' ? t : {};
    const robots = (Array.isArray(t.robots) ? t.robots : []).filter(x => Object.prototype.hasOwnProperty.call(ROBOTS, x)).slice(0, 3);
    const rules = (Array.isArray(t.rules) ? t.rules : []).filter(x => Array.isArray(x) && CONDS.includes(x[0]) && ACTS.includes(x[1])).slice(0, 8).map(x => [x[0], x[1]]);
    return { name: String(t.name == null ? '' : t.name).replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, 16) || 'Team', robots: robots.length ? robots : ['rescue'], rules, route: t.route === 'short' ? 'short' : 'safe', key: t.key === true };
  }
  function cleanMatch(m) {
    m = m && typeof m === 'object' ? m : {};
    const seed = String(m.seed == null ? '' : m.seed).toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 14);
    return { seed: seed || '100000', level: [0, 1, 2].includes(m.level) ? m.level : 1, red: cleanTeam(m.red), blue: cleanTeam(m.blue) };
  }
  // The map of a real match does not exist until both programs are locked.
  const lockSeed = (nonce, level, red, blue) => String(100000 + hashStr(JSON.stringify([String(nonce), level, cleanTeam(red), cleanTeam(blue)])) % 900000);
  function play(match) {
    match = cleanMatch(match);
    const map = generate(match.seed, match.level), red = simulate(map, match.red, 0), blue = simulate(map, match.blue, 1);
    const d = red.total - blue.total || red.score.rescue - blue.score.rescue || red.stats.seen - blue.stats.seen;
    return { match, map, red, blue, winner: d > 0 ? 'red' : d < 0 ? 'blue' : '' };
  }

  // The golden challenge: read a short program. The answer opens the golden vault.
  function quiz(nonce) {
    const r = rngFor('quiz' + nonce), a = randInt(r, 2, 5), b = randInt(r, 2, 6), c = randInt(r, 1, 9);
    const [code, right] = pick(r, [
      () => ['total = ' + c + '\nfor i in range(' + a + '):\n    total = total + ' + b + '\nprint(total)', c + a * b],
      () => ['count = 0\nfor row in range(' + a + '):\n    for col in range(' + b + '):\n        count = count + 1\nprint(count)', a * b],
      () => ['battery = ' + (c * 10) + '\nif battery < 50:\n    battery = battery + ' + (b * 10) + '\nelse:\n    battery = battery - 10\nprint(battery)', c < 5 ? c * 10 + b * 10 : c * 10 - 10],
      () => ['a = ' + a + '\nb = a + ' + b + '\na = b\nprint(a + b)', 2 * (a + b)]
    ])();
    const set = new Set([right]); [a + b, right + b, right - 1, right + 1, right + 10, right + 2].forEach(x => { if (set.size < 4 && x >= 0) set.add(x); });
    const options = shuffle(r, [...set]);
    return { code, options, answer: options.indexOf(right) };
  }

  // Rival crews, weakest first. Their programs are ordinary programs that the player can also write.
  const RIVALS = [
    { name: 'Nullo', skill: .1, robots: ['rescue'], route: 'short', rules: [['seen', 'rescue'], ['carry', 'deliver']] },
    { name: 'Loopi', skill: .2, robots: ['scout', 'scout'], route: 'short', rules: [['carry', 'deliver'], ['seen', 'rescue']] },
    { name: 'Varra', skill: .3, robots: ['scout', 'rescue'], route: 'short', rules: [['carry', 'deliver'], ['seen', 'rescue'], ['bat30', 'charge']] },
    { name: 'Stakk', skill: .5, robots: ['rescue', 'rescue'], route: 'safe', rules: [['bat30', 'charge'], ['full', 'deliver'], ['seen', 'rescue'], ['carry', 'deliver']] },
    { name: 'Snag', skill: .5, robots: ['scout', 'rescue', 'heavy'], route: 'safe', rules: [['bat30', 'charge'], ['full', 'deliver'], ['seen', 'rescue'], ['heavy', 'clear'], ['carry', 'deliver']] },
    { name: 'Forka', skill: .7, robots: ['scout', 'rescue', 'rescue'], route: 'safe', rules: [['bat30', 'charge'], ['late', 'extract'], ['carry', 'deliver'], ['seen', 'best']] },
    { name: 'Octabit', skill: .8, robots: ['scout', 'rescue', 'support'], route: 'safe', rules: [['bat30', 'charge'], ['full', 'deliver'], ['seen', 'best'], ['carry', 'deliver'], ['support', 'help']] },
    { name: 'Kernox', skill: .95, robots: ['rescue', 'rescue', 'scout'], route: 'safe', rules: [['bat30', 'charge'], ['full', 'deliver'], ['seen', 'best'], ['carry', 'deliver'], ['hurt', 'shield']] }
  ];
  const rival = (name, nonce) => { const t = RIVALS.find(x => x.name === name) || RIVALS[0]; return Object.assign(cleanTeam(t), { key: rngFor('key' + nonce + t.name)() < t.skill }); };

  return { SIZE, TICKS, CAPS, VICTIMS, ROBOTS, MODS, CONDS, ACTS, GOALS, RIVALS, NEVER, flood, generate, check, simulate, board, play, quiz, rival, cleanTeam, cleanMatch, lockSeed };
})();
if (typeof module === 'object') module.exports = TLP_GOBLET;
