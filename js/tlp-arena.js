/*
 * Module: Live arena rules
 * Shared by the players' match page and the admin's live games tab. It checks
 * every message that arrives from another device, keeps the score, and turns a
 * match into the small state that the 3D arena in tlp-3d.js draws.
 * tlp-3d.js sets TLP_ARENA.mount once WebGL works; without it the cards stay flat.
 */
var TLP_ARENA = (() => {
  'use strict';
  const RULES = { duel: { rounds: 3, ms: 120000, lives: 3 }, coop: { rounds: 3, ms: 150000, lives: 4 } };
  const PHASES = ['lobby', 'count', 'play', 'between', 'over'], FX = ['fog', 'mirror', 'budget'], WHY = ['left', 'lives', 'admin', 'done'];
  const KEY = /^\d-[\w-]{1,24}$/, ID = /^[\w-]{1,24}$/;

  /* ---- Checks: nothing from another device is used before it passes here ---- */
  const num = (v, lo, hi) => { v = Number(v); return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : lo; };
  const int = (v, lo, hi) => Math.round(num(v, lo, hi));
  const text = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
  const id = v => typeof v === 'string' && ID.test(v) ? v : '';
  const roundKey = v => typeof v === 'string' && KEY.test(v) ? v : '';
  const map = (o, f) => { const out = {}; if (o && typeof o === 'object') Object.keys(o).filter(roundKey).slice(0, 12).forEach(k => { out[k] = f(o[k]); }); return out; };

  // The part of an avatar that is needed to draw it.
  function look(c) {
    if (!c || typeof c !== 'object') return null;
    const pal = Array.isArray(c.pal) && c.pal.length === 3 && c.pal.every(x => /^#[0-9a-f]{6}$/i.test(x)) ? c.pal.slice() : null;
    return { animal: id(c.animal) || 'robot', b: id(c.b) || 'blue', pal, gear: id(c.gear) || 'none', hat: id(c.hat) || 'none', pet: id(c.pet) || 'none' };
  }
  function player(p) {
    if (!p || !id(p.id)) return null;
    return {
      t: 'p', id: p.id, role: p.role === 'host' ? 'host' : 'guest', name: text(p.name, 24) || 'Player', ready: int(p.ready, 0, 9999),
      res: map(p.res, r => r && r.out ? { pts: 0, out: true } : { pts: int(r && r.pts, 0, 2000), g: int(r && r.g, 0, 2), n: int(r && r.n, 0, 99), left: int(r && r.left, 0, 999) }),
      miss: map(p.miss, n => int(n, 0, 99)), at: roundKey(p.at), pos: int(p.pos, 0, 8), n: int(p.n, 0, 99), run: !!p.run, voice: !!p.voice, look: look(p.look),
      lines: (Array.isArray(p.lines) ? p.lines : []).slice(0, 40).filter(Array.isArray).map(l => [int(l[0], 0, 9), id(l[1]), text(l[2], 60)])
    };
  }
  function match(m) {
    if (!m || !['duel', 'coop'].includes(m.kind) || !PHASES.includes(m.phase) || !Array.isArray(m.seeds) || m.seeds.length !== 3 || !m.seeds.every(id)) return null;
    return {
      t: 'm', kind: m.kind, cup: m.kind === 'duel' && !!m.cup, game: int(m.game, 1, 9999), phase: m.phase, round: int(m.round, 0, 2), seeds: m.seeds.slice(), left: int(m.left, 0, 3600000),
      frozen: !!m.frozen, paused: !!m.paused, hb: map(m.hb, n => int(n, 0, 99)), dbl: map(m.dbl, n => n ? 1 : 0), fx: map(m.fx, f => Array.isArray(f) ? FX.filter(x => f.includes(x)) : []),
      lost: int(m.lost, 0, 9), cut: roundKey(m.cut), why: WHY.includes(m.why) ? m.why : '', guestId: id(m.guestId)
    };
  }

  /* ---- Score and hearts ---- */
  const key = (M, i) => i + '-' + M.seeds[i];
  const sum = (o, M) => M.seeds.reduce((n, s, i) => n + ((o || {})[key(M, i)] || 0), 0);
  const total = f => (p, M) => !p ? 0 : M.seeds.reduce((n, s, i) => { const k = key(M, i), r = (p.res || {})[k]; return n + (r && r[f] || 0) * (M.dbl[k] ? 2 : 1); }, 0);
  // Goblet Football is a duel scored in goals (M.cup): one for a solved puzzle, two when
  // it uses the fewest blocks. Points only decide when the goals are level.
  const pts = total('pts'), goals = total('g'), rank = (p, M) => pts(p, M) + (M.cup ? goals(p, M) * 1e5 : 0);
  // Co-op shares one set of hearts for the whole match; a duel gives each player new ones every round.
  function lives(M, all, p) {
    const k = key(M, M.round), max = RULES[M.kind].lives;
    if (M.kind === 'coop') return Math.max(0, max + sum(M.hb, M) - all.reduce((n, x) => n + sum(x && x.miss, M), 0) - M.lost);
    return Math.max(0, max + (M.hb[k] || 0) - ((p && p.miss || {})[k] || 0));
  }

  /* ---- What the arena shows ---- */
  const clock = ms => { const s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  function screen(M, score, ms) {
    const n = Math.ceil(ms / 1000);
    if (M.paused) return 'II';
    if (M.frozen) return '...';
    if (M.phase === 'lobby') return M.kind === 'coop' ? '+' : 'VS';
    if (M.phase === 'count') return n > 3 ? (M.round + 1) + ' / ' + M.seeds.length : n > 0 ? String(n) : 'GO';
    if (M.phase === 'play') return clock(ms);
    return M.kind === 'coop' ? '★ ' + (score[0] + score[1]) : score.join(' : ');
  }
  // all: the two players, left and right. ms: time left. here: whether each one is connected.
  // win: 0 or 1 = that player, 2 = both, -2 = nobody, -1 = no result.
  function state(M, all, ms, here) {
    const k = key(M, M.round), score = all.map(p => (M.cup ? goals : pts)(p, M)), [a, b] = all.map(p => rank(p, M)), over = M.phase === 'over';
    const played = over && (M.why === 'done' || M.why === 'lives');
    const win = !played ? -1 : M.kind === 'coop' ? (M.why === 'lives' ? -2 : 2) : a === b ? 2 : a > b ? 0 : 1;
    return {
      phase: M.phase, kind: M.kind, cup: !!M.cup, round: M.round, screen: screen(M, score, ms), win,
      players: all.map((p, i) => {
        if (!p) return null;
        const r = p.res[k], board = p.at === k && !over && M.phase !== 'lobby';
        return { name: p.name, look: p.look, here: !here || here[i], ready: p.ready >= M.game + (over ? 1 : 0), pos: board ? p.pos : 0, run: board && p.run, miss: p.miss[k] || 0, done: r ? (r.out ? 'out' : 'solved') : '', pts: pts(p, M), goals: goals(p, M) };
      })
    };
  }
  // One character action per player for what changed between two states.
  function events(a, b) {
    return b.players.map((p, i) => {
      const q = a && a.players[i];
      if (!p || !p.here) return '';
      if (!q || !q.here) return 'wave';
      if (b.phase === 'over' && a.phase !== 'over') return b.win === -1 ? 'nod' : b.win === 2 || b.win === i ? 'cheer' : 'sad';
      if (b.phase === 'count' && (a.phase !== 'count' || a.round !== b.round)) return 'jump';
      if (a.round !== b.round) return '';
      if (p.done !== q.done) return p.done === 'solved' ? 'cheer' : p.done ? 'sad' : '';
      if (p.miss > q.miss) return 'shake';
      if (p.run && !q.run) return 'point';
      return p.ready && !q.ready ? 'jump' : '';
    });
  }
  return { RULES, look, player, match, key, pts, goals, rank, lives, state, events, clock, mount: null };
})();
if (typeof module !== 'undefined') module.exports = TLP_ARENA;
