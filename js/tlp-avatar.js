/*
 * Module: SVG Robot Avatar Builder and Unlocks
 * Constructs layered SVG robot portraits with customizable palettes, hats,
 * visors, speech plates, and animations. Checks star, streak, and boss
 * unlock requirements and persists changes via the save_avatar RPC.
 */

(function () {
  'use strict';
  var A = function () { return window.TLP_AUTH; };






  function uCh(n) { return function (s) { return s.ch >= n; }; }
  function uStars(n) { return function (s) { return s.stars >= n; }; }
  function uStreak(n) { return function (s) { return s.streak >= n; }; }
  function uBadges(n) { return function (s) { return s.badges >= n; }; }
  function uBoss() { return function (s) { return s.bosses >= 1; }; }
  function uBoss3() { return function (s) { return s.bosses >= 3; }; }
  function uAll() { return function (s) { return s.ch >= 30; }; }
  var NONE = function () { return true; };




  var REWARD = function () { return false; };
  var BODIES = [
    { id: 'gold', name: 'Gold circuit', col: '#fbbf24', pal: ['#fbbf24', '#fde68a', '#fff7ed'], req: NONE, prem: true, hint: 'Premium look. Included with Premium.' },
    { id: 'ember', name: 'Ember core', col: '#f97316', pal: ['#f97316', '#fdba74', '#fef3c7'], req: NONE, prem: true, hint: 'Premium look. Included with Premium.' },
    { id: 'blue',   name: 'Protocol blue', col: '#35c9e8', pal: ['#35c9e8', '#67e8f9', '#fde047'], req: NONE, hint: 'Starter colour set.' },
    { id: 'mint',   name: 'Mint',          col: '#5eead4', pal: ['#5eead4', '#99f6e4', '#fef08a'], req: uCh(2), hint: 'Clear 2 chapters.' },
    { id: 'amber',  name: 'Amber',         col: '#fbbf24', pal: ['#fbbf24', '#fcd34d', '#fff1a8'], req: uStars(10), hint: 'Earn 10 stars.' },
    { id: 'rose',   name: 'Rose',          col: '#fb7185', pal: ['#fb7185', '#fda4af', '#fecdd3'], req: uCh(6), hint: 'Clear 6 chapters.' },
    { id: 'violet', name: 'Violet',        col: '#a78bfa', pal: ['#a78bfa', '#c4b5fd', '#f0abfc'], req: uStreak(3), hint: 'Keep a 3-day streak.' },
    { id: 'moss',   name: 'Moss',          col: '#4ade80', pal: ['#4ade80', '#86efac', '#bef264'], req: uBadges(2), hint: 'Earn 2 guardian badges.' },
    { id: 'ember',  name: 'Ember',         col: '#fb923c', pal: ['#fb923c', '#fdba74', '#fef08a'], req: uBoss(), hint: 'Defeat a guardian.' },
    { id: 'gold',   name: 'Gold',          col: '#facc15', pal: ['#facc15', '#fde047', '#fff7ae'], req: uBoss3(), hint: 'Defeat 3 guardians.' },
    { id: 'void',   name: 'Void',          col: '#334155', pal: ['#334155', '#64748b', '#a78bfa'], req: uAll(), hint: 'Clear all 30 chapters.' },
    { id: 'candy',  name: 'Candy',         col: '#f9a8d4', pal: ['#f9a8d4', '#fbcfe8', '#c4b5fd'], req: uStreak(5), hint: 'Keep a 5-day streak.' },
    { id: 'ocean',  name: 'Deep ocean',    col: '#0ea5e9', pal: ['#0ea5e9', '#38bdf8', '#a5f3fc'], req: uStars(30), hint: 'Earn 30 stars.' },
    { id: 'tide',   name: 'Tidal teal',    col: '#06b6d4', pal: ['#06b6d4', '#22d3ee', '#a7f3d0'], req: uCh(12), hint: 'Clear 12 chapters.' },
    { id: 'pink',   name: 'Blush pink',    col: '#f472b6', pal: ['#f472b6', '#f9a8d4', '#fbcfe8'], req: uStars(18), hint: 'Earn 18 stars.' },
    { id: 'slate',  name: 'Slate grey',    col: '#64748b', pal: ['#64748b', '#94a3b8', '#67e8f9'], req: uBadges(5), hint: 'Earn 5 guardian badges.' },
    { id: 'lagoon', name: 'Lagoon',        col: '#0ea5e9', pal: ['#0ea5e9', '#2dd4bf', '#a7f3d0'], req: REWARD, hint: 'Win from the Lucky Wheel or buy in the Shop.' },
    { id: 'solar',  name: 'Solar flare',   col: '#fb923c', pal: ['#fb923c', '#facc15', '#fff1a8'], req: REWARD, hint: 'Win from the Lucky Wheel or buy in the Shop.' },
    { id: 'aurora', name: 'Aurora',        col: '#22d3ee', pal: ['#22d3ee', '#a78bfa', '#f0abfc'], req: REWARD, hint: 'Win from the Lucky Wheel or buy in the Shop.' },
    { id: 'berry',  name: 'Berry voltage', col: '#c084fc', pal: ['#c084fc', '#f472b6', '#fda4af'], req: REWARD, hint: 'Win from the Lucky Wheel or buy in the Shop.' },
    { id: 'midnight', name: 'Midnight',    col: '#334155', pal: ['#334155', '#818cf8', '#fde047'], req: REWARD, hint: 'Win from the Lucky Wheel or buy in the Shop.' },
    { id: 'matcha', name: 'Matcha',        col: '#4ade80', pal: ['#4ade80', '#bef264', '#fef08a'], req: REWARD, hint: 'Win from the Lucky Wheel or buy in the Shop.' },
    { id: 'coral',  name: 'Coral sun',     col: '#fb7185', pal: ['#fb7185', '#fdba74', '#fde68a'], req: REWARD, hint: 'Win from the Lucky Wheel or buy in the Shop.' },
    { id: 'chrome', name: 'Chrome signal', col: '#94a3b8', pal: ['#94a3b8', '#e2e8f0', '#67e8f9'], req: REWARD, hint: 'Win from the Lucky Wheel or buy in the Shop.' }
  ];
  var HATS = [
    { id: 'starhalo', name: 'Starlight halo', req: NONE, prem: true, hint: 'Premium look. Included with Premium.' },
    { id: 'neonvisor', name: 'Neon visor', req: NONE, prem: true, hint: 'Premium look. Included with Premium.' },
    { id: 'none',     name: 'Bare antenna', req: NONE, hint: 'Classic R-067 look.' },
    { id: 'cap',      name: 'Cadet cap',    req: uCh(1), hint: 'Clear your first chapter.' },
    { id: 'phones',   name: 'Headphones',   req: uCh(8), hint: 'Clear 8 chapters.' },
    { id: 'prop',     name: 'Propeller',    req: uStars(15), hint: 'Earn 15 stars.' },
    { id: 'wizard',   name: 'Wizard hat',   req: uCh(15), hint: 'Clear 15 chapters.' },
    { id: 'crown',    name: 'Crown',        req: uBoss(), hint: 'Defeat a guardian. Rare.', rare: true },
    { id: 'halo',     name: 'Halo',         req: uStreak(7), hint: 'Keep a 7-day streak. Rare.', rare: true },
    { id: 'visor',    name: 'Data visor',   req: uAll(), hint: 'Clear all 30 chapters. Rare.', rare: true },
    { id: 'band',     name: 'Headband',     req: uCh(12), hint: 'Clear 12 chapters.' },
    { id: 'bow',      name: 'Bow tie',      req: uBadges(2), hint: 'Earn 2 guardian badges.' },
    { id: 'horns',    name: 'Devil horns',  req: uBoss3(), hint: 'Defeat 3 guardians. Rare.', rare: true },
    { id: 'tophat',   name: 'Top hat',      req: uCh(6), hint: 'Clear 6 chapters.' },
    { id: 'beanie',   name: 'Beanie',       req: uStreak(3), hint: 'Keep a 3-day streak.' },
    { id: 'bucket',   name: 'Bucket hat',   req: uStars(10), hint: 'Earn 10 stars.' },
    { id: 'flower',   name: 'Flower',       req: uStreak(2), hint: 'Keep a 2-day streak.' },
    { id: 'antenna',  name: 'Antenna band', req: uCh(20), hint: 'Clear 20 chapters.' },
    { id: 'sprout',   name: 'Syntax sprout', req: REWARD, hint: 'Buy in the Shop or win from the Lucky Wheel.' },
    { id: 'bulb',     name: 'Idea bulb',     req: REWARD, hint: 'Buy in the Shop or win from the Lucky Wheel.' },
    { id: 'cloud',    name: 'Data cloud',    req: REWARD, hint: 'Buy in the Shop or win from the Lucky Wheel.' },
    { id: 'planet',   name: 'Pocket planet', req: REWARD, hint: 'Buy in the Shop or win from the Lucky Wheel.' },
    { id: 'laurel',   name: 'Laurel',       req: uAll(), hint: 'Clear all 30 chapters. Rare.', rare: true }
  ];

  var GEAR = [
    { id: 'none',    name: 'No outfit',   req: NONE, hint: 'Au naturel.' },
    { id: 'scarf',   name: 'Scarf',       req: uCh(2), hint: 'Clear 2 chapters.' },
    { id: 'bandana', name: 'Bandana',     req: uCh(4), hint: 'Clear 4 chapters.' },
    { id: 'hoodie',  name: 'Hoodie',      req: uStars(8), hint: 'Earn 8 stars.' },
    { id: 'vest',    name: 'Vest',        req: uCh(8), hint: 'Clear 8 chapters.' },
    { id: 'cape',    name: 'Cape',        req: uBoss(), hint: 'Defeat a guardian. Rare.', rare: true },
    { id: 'backpack',name: 'Backpack',    req: uCh(12), hint: 'Clear 12 chapters.' },
    { id: 'overalls',name: 'Overalls',    req: uStreak(4), hint: 'Keep a 4-day streak.' },
    { id: 'jersey',  name: 'Jersey',      req: uBadges(2), hint: 'Earn 2 guardian badges.' },
    { id: 'apron',   name: 'Apron',       req: uCh(16), hint: 'Clear 16 chapters.' },
    { id: 'keys',    name: 'Keyboard armour', req: REWARD, hint: 'Buy in the Shop or win from the Lucky Wheel.' },
    { id: 'circuit', name: 'Circuit suit',  req: REWARD, hint: 'Buy in the Shop or win from the Lucky Wheel.' },
    { id: 'galaxy',  name: 'Galaxy cloak',  req: REWARD, hint: 'Buy in the Shop or win from the Lucky Wheel.' },
    { id: 'wings',   name: 'Bracket wings', req: REWARD, hint: 'Buy in the Shop or win from the Lucky Wheel.' },
    { id: 'tux',     name: 'Tuxedo',      req: uAll(), hint: 'Clear all 30 chapters. Rare.', rare: true }
  ];

  var PETS = [
    { id: 'none',   name: 'No pet',    req: NONE, hint: 'Solo mode.' },
    { id: 'kitten', name: 'Kitten',    req: uCh(1), hint: 'Clear your first chapter.' },
    { id: 'puppy',  name: 'Puppy',     req: uCh(3), hint: 'Clear 3 chapters.' },
    { id: 'bunny',  name: 'Bunny pal', req: uStreak(2), hint: 'Keep a 2-day streak.' },
    { id: 'fox',    name: 'Fox kit',   req: uStars(12), hint: 'Earn 12 stars.' },
    { id: 'duck',   name: 'Duck',      req: uCh(7), hint: 'Clear 7 chapters.' },
    { id: 'slime',  name: 'Slime',     req: uBadges(1), hint: 'Earn a guardian badge.' },
    { id: 'ghost',  name: 'Ghost',     req: uBoss(), hint: 'Defeat a guardian. Rare.', rare: true },
    { id: 'mini',   name: 'Pocket bot', req: REWARD, hint: 'Buy in the Shop or win from the Lucky Wheel.' },
    { id: 'cube',   name: 'Cubelet',   req: REWARD, hint: 'Buy in the Shop or win from the Lucky Wheel.' },
    { id: 'semi',   name: 'Semi',      req: REWARD, hint: 'Buy in the Shop or win from the Lucky Wheel.' },
    { id: 'bug',    name: 'Tame bug',  req: REWARD, hint: 'Buy in the Shop or win from the Lucky Wheel.' },
    { id: 'comet',  name: 'Comet pup', req: REWARD, hint: 'Buy in the Shop or win from the Lucky Wheel.' },
    { id: 'robot',  name: 'Mini-bot',  req: uBoss3(), hint: 'Defeat 3 guardians. Rare.', rare: true }
  ];
  var FACES = [
    { id: 'std',   name: 'Standard',   req: NONE, hint: 'The classic R-067 eyes.' },
    { id: 'happy', name: 'Happy',      req: uCh(1), hint: 'Clear your first chapter.' },
    { id: 'wink',  name: 'Wink',       req: uCh(4), hint: 'Clear 4 chapters.' },
    { id: 'cool',  name: 'Cool shades',req: uCh(7), hint: 'Clear 7 chapters.' },
    { id: 'star',  name: 'Star eyes',  req: uStars(20), hint: 'Earn 20 stars.' },
    { id: 'mono',  name: 'Mono visor', req: uBoss(), hint: 'Defeat a guardian.' },
    { id: 'sleepy',name: 'Sleepy',     req: uStreak(2), hint: 'Keep a 2-day streak.' },
    { id: 'angry', name: 'Focused',    req: uCh(10), hint: 'Clear 10 chapters.' },
    { id: 'heart', name: 'Heart eyes', req: uStreak(4), hint: 'Keep a 4-day streak.' }
  ];
  var SPEECH = [
    { id: '',       name: 'Silent',    req: NONE, hint: 'No bubble.' },
    { id: 'BEEP',   name: 'BEEP',      req: NONE, hint: 'Classic robot greeting.' },
    { id: '0101',   name: '0101',      req: uCh(3), hint: 'Clear 3 chapters.' },
    { id: 'Hi!',    name: 'Hi!',       req: uCh(5), hint: 'Clear 5 chapters.' },
    { id: 'LOL',    name: 'LOL',       req: uStreak(3), hint: 'Keep a 3-day streak.' },
    { id: 'GG',     name: 'GG',        req: uBadges(3), hint: 'Earn 3 guardian badges.' },
    { id: 'R-067',  name: 'R-067',     req: uBoss3(), hint: 'Defeat 3 guardians.' },
    { id: '010010', name: '010010',    req: uAll(), hint: 'Clear all 30 chapters. Rare.', rare: true },
    { id: 'Wow!',   name: 'Wow!',      req: uStars(25), hint: 'Earn 25 stars.' },
    { id: '42',     name: '42',        req: uCh(20), hint: 'Clear 20 chapters.' },
    { id: 'ZZZ',    name: 'ZZZ',       req: uStreak(6), hint: 'Keep a 6-day streak.' }
  ];
  var ANIMS = [
    { id: 'idle',   name: 'Idle sway',     req: NONE, hint: 'A gentle hover.' },
    { id: 'wiggle', name: 'Happy bounce',  req: NONE, hint: 'New starter feel.' },
    { id: 'spin',   name: 'Spin',          req: uCh(5), hint: 'Clear 5 chapters.' },
    { id: 'pulse',  name: 'Power pulse',   req: uCh(10), hint: 'Clear 10 chapters.' },
    { id: 'float',  name: 'Float up',      req: uBoss(), hint: 'Defeat a guardian.' },
    { id: 'blink',  name: 'Blink fast',    req: uStreak(5), hint: 'Keep a 5-day streak.' },
    { id: 'dance',  name: 'Victory dance', req: uBadges(4), hint: 'Earn 4 guardian badges. Rare.', rare: true },
    { id: 'sway',   name: 'Slow sway',     req: uCh(3), hint: 'Clear 3 chapters.' },
    { id: 'zoom',   name: 'Zoom pulse',    req: uCh(18), hint: 'Clear 18 chapters.' },
    { id: 'rocket', name: 'Rocket zoom',   req: uBoss3(), hint: 'Defeat 3 guardians. Rare.', rare: true },
    { id: 'hop',    name: 'Happy hop',     req: uCh(4), hint: 'Clear 4 chapters.' },
    { id: 'wave',   name: 'Tail wave',     req: uStars(15), hint: 'Earn 15 stars.' },
    { id: 'bubble', name: 'Bubble pop',    req: uStreak(3), hint: 'Keep a 3-day streak.' },
    { id: 'laser',  name: 'Laser eyes',    req: uCh(12), hint: 'Clear 12 chapters.' },
    { id: 'glitch', name: 'Signal glitch', req: uBoss(), hint: 'Defeat a guardian. Rare.', rare: true },
    { id: 'moon',   name: 'Moon float',    req: uStreak(7), hint: 'Keep a 7-day streak. Rare.', rare: true },
    { id: 'fire',   name: 'Afterburner',   req: uAll(), hint: 'Clear all 30 chapters. Rare.', rare: true },
    { id: 'bop',    name: 'Boppin',        req: uCh(2), hint: 'Clear 2 chapters.' }
  ];
  var ANIMALS = [
    { id: 'robot',   name: 'R-067 bot',  req: NONE, hint: 'The classic robot.' },
    { id: 'loopi',   name: 'Loopi',   req: NONE, hint: 'Nexus Crew. Yours from the first day.' },
    { id: 'varra',   name: 'Varra',   req: uCh(3), hint: 'Nexus Crew. Clear 3 chapters or buy in the Shop.' },
    { id: 'forka',   name: 'Forka',   req: uCh(6), hint: 'Nexus Crew. Clear 6 chapters or buy in the Shop.' },
    { id: 'stakk',   name: 'Stakk',   req: uStars(18), hint: 'Nexus Crew. Earn 18 stars or buy in the Shop.' },
    { id: 'snag',    name: 'Snag',    req: uStreak(5), hint: 'Nexus Crew. Keep a 5-day streak or buy in the Shop.' },
    { id: 'octabit', name: 'Octabit', req: uBadges(2), hint: 'Nexus Crew. Earn 2 guardian badges or buy in the Shop.', rare: true },
    { id: 'nullo',   name: 'Nullo',   req: uBoss3(), hint: 'Nexus Crew. Defeat 3 guardians or buy in the Shop.', rare: true },
    { id: 'kernox',  name: 'Kernox',  req: uAll(), hint: 'Nexus Crew. Clear all 30 chapters or buy in the Shop.', rare: true },
    { id: 'axolotl', name: 'Axolotl',    req: NONE, hint: 'A smiling salamander. Starter friend.' },
    { id: 'cat',     name: 'Cat',        req: uCh(1), hint: 'Clear your first chapter.' },
    { id: 'dog',     name: 'Dog',        req: uCh(3), hint: 'Clear 3 chapters.' },
    { id: 'fox',     name: 'Fox',        req: uStars(10), hint: 'Earn 10 stars.' },
    { id: 'panda',   name: 'Panda',      req: uCh(6), hint: 'Clear 6 chapters.' },
    { id: 'bunny',   name: 'Bunny',      req: uStreak(3), hint: 'Keep a 3-day streak.' },
    { id: 'horse',   name: 'Horse',      req: uCh(10), hint: 'Clear 10 chapters.' },
    { id: 'tiger',   name: 'Tiger',      req: uBoss(), hint: 'Defeat a guardian. Rare.', rare: true },
    { id: 'giraffe', name: 'Alien',       req: uStreak(5), hint: 'Keep a 5-day streak.' },
    { id: 'dragon',  name: 'Dragon',     req: uBoss3(), hint: 'Defeat 3 guardians. Rare.', rare: true }
  ];
  var GROUPS = [
    { key: 'animal', title: 'Species',   items: ANIMALS },
    { key: 'b',      title: 'Colour sets', items: BODIES },
    { key: 'gear',   title: 'Outfit',    items: GEAR },
    { key: 'hat',    title: 'Hat',       items: HATS },
    { key: 'face',   title: 'Face',      items: FACES },
    { key: 'speech', title: 'Speech',    items: SPEECH },
    { key: 'pet',    title: 'Pet',       items: PETS },
    { key: 'anim',   title: 'Animation', items: ANIMS }
  ];
  // Locate a block object and its parent list in the script tree by ID.
  function find(group, id) {
    var g = GROUPS.filter(function (x) { return x.key === group; })[0];
    if (!g) return null;
    return g.items.filter(function (i) { return i.id === id; })[0] || null;
  }





  function todayProg() {
    var ch = 0, stars = 0, bosses = 0, scope = '', found = false;
    try {
      var auth = A(), user = auth && auth.currentUser ? auth.currentUser.id : 'guest';
      scope = 'tlp-v2@' + user + '@' + learnerId() + '@';
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (!k || k.indexOf(scope) !== 0 || !/@prog$/.test(k)) continue;
        found = true;
        var prog = JSON.parse(localStorage.getItem(k) || '{}');
        Object.keys(prog).forEach(function (key) {
          var n = Number(prog[key]) || 0;
          if (n >= 1) { ch++; stars += Math.min(3, n); }
        });
      }
      if (!found) {
        var legacy = JSON.parse(localStorage.getItem('tlp-prog') || '{}');
        Object.keys(legacy).forEach(function (key) {
          var n = Number(legacy[key]) || 0;
          if (n >= 1) { ch++; stars += Math.min(3, n); }
        });
      }
      for (var j = 0; j < localStorage.length; j++) {
        var bk = localStorage.key(j);
        if (found ? (!bk || bk.indexOf(scope) !== 0 || !/@badges$/.test(bk)) : bk !== 'tlp-badges') continue;
        try { bosses += (JSON.parse(localStorage.getItem(bk) || '[]') || []).length; } catch (e) {}
      }
    } catch (e) {}
    var streak = 0;
    try {
      if (window.TLP_STREAK && TLP_STREAK.days) streak = TLP_STREAK.days();
      else streak = Number(localStorage.getItem('tlp-streak') || 0) || 0;
    } catch (e) {}
    return { ch: ch, stars: stars, streak: streak, badges: bosses, bosses: bosses };
  }




  var adminMode = false, viewAsPlayer = false;
  function isAdmin() {
    try { return !!(A() && A().isCurrentUserAdmin && A().isCurrentUserAdmin()); } catch (e) { return false; }
  }
  // Checks whether an avatar cosmetic item is unlocked for the learner.
  function unlocked(item, stats, group) {
    if (adminMode && !viewAsPlayer) return true;
    // Premium looks are cosmetic only: they never change scores or rankings.
    if (item.prem) return !!(window.TLP_PLAN && TLP_PLAN.hasPremium());

    try {
      if (group && window.TLP_ECONOMY && TLP_ECONOMY.owns && TLP_ECONOMY.owns('av:' + group + ':' + item.id)) return true;
    } catch (e) {}
    return item.req(stats);
  }
  // Return the human readable unlock hint for a locked cosmetic item.
  function hintFor(item, stats, group) {
    if (adminMode && !viewAsPlayer) return 'Unlocked for administrators.';
    if (unlocked(item, stats, group)) return 'Unlocked — equip it below.';
    return 'Locked — ' + item.hint;
  }

  var cfg = { animal: 'robot', b: 'blue', gear: 'none', hat: 'none', face: 'std', speech: '', pet: 'none', anim: 'idle', pal: null, look: {}, updatedAt: 0 };
  var loaded = false, loadedLearner = '', lookT = null, saveSeq = 0, syncNoticeAt = 0;
  // Returns the active non guest learner ID for social and chat features.
  function learnerId() {
    try { var l = A() && A().getActiveLearner ? A().getActiveLearner() : null; return l && l.id || 'default'; } catch (e) { return 'default'; }
  }
  // Build the localStorage key for storing a learner avatar configuration.
  function avatarKey(id) { return 'tlp-avatar:' + id; }
  // Read the saved avatar object from localStorage safely.
  function localAvatar(id) {
    var raw = null;
    try { raw = localStorage.getItem(avatarKey(id)); } catch (e) {}
    if (raw) return JSON.parse(raw);
    try {
      raw = localStorage.getItem('tlp-avatar');
      var owner = localStorage.getItem('tlp-avatar-owner');
      if (raw && (!owner || owner === id)) {
        localStorage.setItem(avatarKey(id), raw);
        localStorage.setItem('tlp-avatar-owner', id);
        return JSON.parse(raw);
      }
    } catch (e) {}
    return null;
  }
  function avatarTime(value) {
    var at = Number(value);
    return Number.isFinite(at) ? Math.max(0, at) : 0;
  }
  function mergeAvatar(local, cloud) {
    var localAt = avatarTime(local && local.updatedAt), cloudAt = avatarTime(cloud && cloud.updatedAt);
    var localNewer = localAt > cloudAt;
    var localLook = local && local.look && typeof local.look === 'object' && !Array.isArray(local.look) ? local.look : {};
    var cloudLook = cloud && cloud.look && typeof cloud.look === 'object' && !Array.isArray(cloud.look) ? cloud.look : {};
    var out = Object.assign({}, local || {}, cloud || {});
    out.look = Object.assign({}, localLook, cloudLook);
    if (localNewer) {
      out = Object.assign({}, cloud || {}, local || {});
      out.look = Object.assign({}, cloudLook, localLook);
    }
    var localEconAt = avatarTime(localLook.econ && localLook.econ.updatedAt), cloudEconAt = avatarTime(cloudLook.econ && cloudLook.econ.updatedAt);
    if (localEconAt !== cloudEconAt) {
      var walletLook = cloudEconAt > localEconAt ? cloudLook : localLook;
      out.look.econ = walletLook.econ;
      if (Object.prototype.hasOwnProperty.call(walletLook, 'title')) out.look.title = walletLook.title;
      else delete out.look.title;
    }
    out.updatedAt = Math.max(localAt, cloudAt);
    if (!localNewer && !validPalette(out.pal) && cloud && validPalette(cloud.pal)) out.pal = cloud.pal.slice();
    return out;
  }

  // Normalizes an avatar configuration object with safe defaults.
  function normalize(c) {
    c = c || {};
    var out = {};
    GROUPS.forEach(function (g) {
      var it = find(g.key, c[g.key]);
      out[g.key] = it ? it.id : g.items[0].id;
    });


    out.pal = validPalette(c.pal) ? c.pal.slice() : null;
    out.look = (c.look && typeof c.look === 'object' && !Array.isArray(c.look)) ? c.look : {};
    out.updatedAt = avatarTime(c.updatedAt);
    return out;
  }
  // Loads state from localStorage and merges any synced cloud data.
  function load() {
    var id = learnerId();
    if (loaded && loadedLearner === id) return;
    loaded = true;
    loadedLearner = id;
    clearTimeout(lookT);
    cfg = { animal: 'robot', b: 'blue', gear: 'none', hat: 'none', face: 'std', speech: '', pet: 'none', anim: 'idle', pal: null, look: {}, updatedAt: 0 };
    var local = null;
    try { local = localAvatar(id); } catch (e) {}
    var l = null;
    try { l = A() && A().getActiveLearner ? A().getActiveLearner() : null; } catch (e) {}
    var av = l && (l.avatar || l.avatar_config);
    cfg = normalize(mergeAvatar(local, av && typeof av === 'object' ? av : null));
    try { localStorage.setItem(avatarKey(id), JSON.stringify(cfg)); } catch (e) {}
  }
  // Saves the avatar configuration locally and syncs it via Supabase RPC.
  function save() {
    load();
    var id = loadedLearner;
    cfg.updatedAt = Math.max(Date.now(), avatarTime(cfg.updatedAt) + 1);
    var request = ++saveSeq;
    try {
      localStorage.setItem(avatarKey(id), JSON.stringify(cfg));
      var owner = localStorage.getItem('tlp-avatar-owner');
      if (!owner || owner === 'default' || owner === id) localStorage.setItem('tlp-avatar-owner', id);
    } catch (e) {}
    try { document.dispatchEvent(new CustomEvent('tlp-avatar-change')); } catch (e) {}
    var label = document.querySelector('.av-save-state');
    var l = null;
    try { l = A() && A().getActiveLearner ? A().getActiveLearner() : null; } catch (e) {}
    if (!l || l.id !== id || id === 'default' || !A() || !A().supabase || !A().isCloudConfigured || !A().isCloudConfigured()) {
      if (label) label.textContent = 'SAVED ON THIS DEVICE';
      return;
    }
    var payload = JSON.parse(JSON.stringify(cfg));
    if (label) label.textContent = 'SYNCING…';
    A().saveAvatar(id, payload).then(function (saved) {
      if (learnerId() !== id || request !== saveSeq) return;
      var synced = saved && typeof saved === 'object' ? saved : payload;
      cfg.updatedAt = avatarTime(synced.updatedAt) || cfg.updatedAt;
      try { localStorage.setItem(avatarKey(id), JSON.stringify(cfg)); } catch (e) {}
      try { l.avatar = synced; } catch (e) {}
      try { document.dispatchEvent(new CustomEvent('tlp-avatar-change')); } catch (e) {}
      if (label) label.textContent = 'AUTO-SAVED';
    }).catch(function () {
      if (learnerId() !== id || request !== saveSeq) return;
      if (label) label.textContent = 'SYNC PAUSED';
      var now = Date.now();
      if (modal && !modal.hidden && now - syncNoticeAt > 30000) {
        syncNoticeAt = now;
        showToast('Your look is saved on this device, but it could not sync. Try again when you are online.');
      }
    });
  }
  // Display a temporary notification banner above the workspace.
  function showToast(text) {
    var m = document.getElementById('avToast');
    if (!m) {
      m = document.createElement('div'); m.id = 'avToast'; m.className = 'av-toast';
      document.body.appendChild(m);
    }
    m.textContent = text;
    m.classList.add('on');
    clearTimeout(m._t);
    m._t = setTimeout(function () { m.classList.remove('on'); }, 4200);
  }
  // Apply a newly unlocked or purchased avatar option and refresh mounted previews.
  function equip(group, id) {
    var it = find(group, id);
    if (!it) return;
    var st = todayProg();
    if (!unlocked(it, st, group)) { toastLock(it, st, group); return; }
    cfg[group] = id;


    if (group === 'b' && it.pal) cfg.pal = it.pal.slice();
    // Crew members arrive in their own colours; the player can recolour them after.
    if (group === 'animal' && CREW[id]) cfg.pal = CREW[id].pal.slice();
    save(); renderOpen();
    if (window.TLP_COMMON && TLP_COMMON.snd) TLP_COMMON.snd('tick');
  }
  function toastLock(item, st, group) {
    showToast(item.name + ' is locked. ' + hintFor(item, st, group));
  }





  function bodyOf(cfg) { return find('b', cfg.b) || BODIES[0]; }
  function validPalette(p) {
    return Array.isArray(p) && p.length === 3 && p.every(function (x) { return /^#[0-9a-fA-F]{6}$/.test(x); });
  }
  function paletteOf(c) {
    if (validPalette(c.pal)) return c.pal;
    var b = bodyOf(c);
    if (validPalette(b.pal)) return b.pal;
    var col = b.col || '#fbbf24';
    return [col, shade(col, 30), shade(col, -30)];
  }
  function hatOf(cfg) { return find('hat', cfg.hat) || HATS[0]; }
  function faceOf(cfg) { return find('face', cfg.face) || FACES[0]; }
  function speechOf(cfg) { return find('speech', cfg.speech == null ? '' : cfg.speech) || SPEECH[0]; }
  function animOf(cfg) { return find('anim', cfg.anim) || ANIMS[0]; }
  function animalOf(cfg) { return find('animal', cfg.animal) || ANIMALS[0]; }
  function gearOf(cfg) { return find('gear', cfg.gear) || GEAR[0]; }
  function petOf(cfg) { return find('pet', cfg.pet) || PETS[0]; }









  var TORSO = {
    robot:   { cx: 32, cy: 50, sx: 0.65, sy: 0.82 },
    axolotl: { cx: 32, cy: 50, sx: 1.12, sy: 0.92 },
    cat:     { cx: 32, cy: 51, sx: 0.90, sy: 0.9 },
    dog:     { cx: 32, cy: 51, sx: 0.90, sy: 0.9 },
    fox:     { cx: 32, cy: 51, sx: 0.90, sy: 0.9 },
    panda:   { cx: 32, cy: 51, sx: 0.94, sy: 0.9 },
    bunny:   { cx: 32, cy: 52, sx: 0.86, sy: 0.88 },
    horse:   { cx: 32, cy: 52, sx: 0.94, sy: 0.9 },
    tiger:   { cx: 32, cy: 51, sx: 0.92, sy: 0.9 },
    giraffe: { cx: 32, cy: 54, sx: 0.90, sy: 0.68 },
    dragon:  { cx: 32, cy: 52, sx: 0.94, sy: 0.9 }
  };
  var HAT_FIT = {
    robot:   { ty: 20, s: 1.00 },
    axolotl: { ty: 18, s: 0.95 },
    cat:     { ty: 18, s: 0.95 },
    dog:     { ty: 20, s: 0.95 },
    fox:     { ty: 19, s: 0.95 },
    panda:   { ty: 20, s: 0.95 },
    bunny:   { ty: 20, s: 0.9 },
    horse:   { ty: 20, s: 0.9 },
    tiger:   { ty: 18, s: 0.95 },
    giraffe: { ty: 16, s: 0.62 },
    dragon:  { ty: 19, s: 0.95 }
  };
  /* ---- The Nexus Crew ----
   * Original characters made for this game. Each one is a programming idea
   * turned into a creature, and its 3D model is CREW in js/tlp-3d.js.
   * idea and line are shown in the shop. p: palette, l: outline attributes. */
  var CREW = {
    loopi: { idea: 'Loops', line: 'Runs in circles on purpose. Always knows when to stop.', fit: [15, 0.7], pal: ['#ff8a5c', '#ffd36a', '#7c4dff'],
      head: function (c, c2, c3, l) {
        return '<circle cx="32" cy="32" r="21" fill="none" stroke="' + shade(c2, -60) + '" stroke-width="7.6" stroke-dasharray="112 20" transform="rotate(-50 32 32)"/>' +
          '<circle cx="32" cy="32" r="21" fill="none" stroke="' + c2 + '" stroke-width="5" stroke-dasharray="112 20" transform="rotate(-50 32 32)"/>' +
          '<path d="M35.5 9.3 L28.4 18.4 L24.8 4.9 Z" fill="' + c3 + '" ' + l + '/><circle cx="32" cy="33" r="16.4" fill="' + c + '" ' + l + '/>';
      } },
    varra: { idea: 'Variables', line: 'Keeps one value safe in the jar and swaps it when you ask.', fit: [14, 0.68], pal: ['#35c9e8', '#a5f3fc', '#fb7185'],
      head: function (c, c2, c3, l) {
        return '<rect x="12.5" y="14" width="39" height="36" rx="11" fill="' + c2 + '" fill-opacity=".38" ' + l + '/>' +
          '<path d="M14.5 25 q8.5 -5 17.5 0 t17.5 0 v13.5 q0 9.5 -9.5 9.5 h-16 q-9.5 0 -9.5 -9.5z" fill="' + c + '"/><path d="M14.5 25 q8.5 -5 17.5 0 t17.5 0" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1.5"/>' +
          '<rect x="17" y="8.5" width="30" height="7" rx="3" fill="' + c3 + '" ' + l + '/><rect x="29" y="16.5" width="6" height="6" rx="1.4" fill="' + c3 + '" transform="rotate(14 32 19)"/>' +
          '<path d="M17.5 21 v18" stroke="#fff" stroke-opacity=".7" stroke-width="2.2" stroke-linecap="round"/>';
      } },
    forka: { idea: 'If and else', line: 'Two paths, one head. Asks the question before it moves.', fit: [17, 0.55], pal: ['#8b5cf6', '#f9a8d4', '#facc15'],
      head: function (c, c2, c3, l) {
        return '<path d="M27 17 Q25 9 14 9" fill="none" stroke="' + c + '" stroke-width="4.6" stroke-linecap="round"/><path d="M37 17 Q39 9 50 9" fill="none" stroke="' + c2 + '" stroke-width="4.6" stroke-linecap="round"/>' +
          '<circle cx="12" cy="9" r="5" fill="' + c3 + '" ' + l + '/><path d="M52 3 L58 9 L52 15 L46 9 Z" fill="' + c3 + '" ' + l + '/>' +
          '<path d="M28 13.6 Q32 10.6 36 13.6 L55 29.5 Q58 33 55 36.5 L36 50.6 Q32 53.4 28 50.6 L9 36.5 Q6 33 9 29.5 Z" fill="' + c + '" ' + l + '/>' +
          '<path d="M32 12.4 Q34 12.2 36 13.6 L55 29.5 Q58 33 55 36.5 L36 50.6 Q34 52 32 52 Z" fill="' + c2 + '"/><path d="M32 13 V22 M32 46 V51" stroke="' + shade(c, -46) + '" stroke-opacity=".5" stroke-width="1.4" stroke-dasharray="2 2"/>';
      } },
    stakk: { idea: 'Lists and stacks', line: 'Last block on, first block off. Never loses its head.', fit: [14, 0.66], pal: ['#34d399', '#fde68a', '#38bdf8'],
      head: function (c, c2, c3, l) {
        return '<rect x="12" y="37" width="38" height="13.5" rx="5" fill="' + c2 + '" ' + l + '/><rect x="14.5" y="22.5" width="38" height="15.5" rx="5" fill="' + c + '" ' + l + '/>' +
          '<rect x="16" y="8.5" width="29" height="12" rx="5" fill="' + c3 + '" transform="rotate(-6 30 14)" ' + l + '/>' +
          '<path d="M17 26 h7 M15 41 h6" stroke="#fff" stroke-opacity=".5" stroke-width="1.8" stroke-linecap="round"/><g fill="' + shade(c3, -60) + '" opacity=".55"><circle cx="24" cy="15" r="1.4"/><circle cx="29" cy="14.5" r="1.4"/><circle cx="34" cy="14" r="1.4"/></g>';
      } },
    snag: { idea: 'Debugging', line: 'Sees every bug through that lens. Then makes friends with it.', fit: [18, 0.85], pal: ['#a3e635', '#ecfccb', '#f97316'],
      head: function (c, c2, c3, l) {
        return '<path d="M24 18 Q10 17 9 5 Q23 4 27 17 Z" fill="' + c3 + '" ' + l + '/><path d="M40 18 Q51 15 53 6 Q41 5 37 17 Z" fill="' + c3 + '" ' + l + '/>' +
          '<path d="M32 16 C46 16 52 24 52 34 C52 45 43 50 32 50 C21 50 12 45 12 34 C12 24 18 16 32 16 Z" fill="' + c + '" ' + l + '/><path d="M15 40 Q32 54 49 40 Q46 50 32 50 Q18 50 15 40 Z" fill="' + c2 + '"/>' +
          '<path d="M19 20.5 l3 3 M22 19 l-3 4.6 M25.5 17.6 l1.6 4" stroke="' + shade(c, -60) + '" stroke-width="1.5" stroke-linecap="round"/>';
      } },
    octabit: { idea: 'Binary', line: 'Eight arms, eight bits. Counts to 255 while you blink.', fit: [17, 0.8], pal: ['#ec4899', '#fbcfe8', '#22d3ee'],
      head: function (c, c2, c3, l) {
        return '<path d="M11 36 C9 18 20 12 32 12 C44 12 55 18 53 36 C53 41 50 43 47.5 43 Q44 48 40 44.5 Q36 49 32 45 Q28 49 24 44.5 Q20 48 16.5 43 C14 43 11 41 11 36 Z" fill="' + c + '" ' + l + '/>' +
          '<circle cx="20" cy="20" r="2.6" fill="' + c2 + '"/><circle cx="44" cy="19" r="2" fill="' + c2 + '"/><circle cx="38" cy="15.5" r="1.4" fill="' + c2 + '"/>';
      } },
    nullo: { idea: 'Empty values', line: 'Is it here? Is it not? Nullo is what a box holds before you fill it.', fit: [17, 0.8], pal: ['#4338ca', '#a78bfa', '#f0abfc'], dark: true,
      head: function (c, c2, c3, l) {
        return '<path d="M32 9 C46 9 53 20 53 33 C53 45 44 51 32 51 C20 51 11 45 11 33 C11 20 20 9 32 9 Z" fill="' + c + '" ' + l + '/><ellipse cx="32" cy="33.5" rx="16.5" ry="13.5" fill="#070b18" stroke="' + c2 + '" stroke-width="1.8"/>' +
          '<g fill="' + c2 + '"><rect x="45" y="8" width="5" height="5"/><rect x="52" y="13" width="4" height="4"/><rect x="51" y="4" width="3.4" height="3.4"/><rect x="57.5" y="7.5" width="2.6" height="2.6"/></g><rect x="40" y="5" width="3" height="3" fill="' + c3 + '"/>';
      } },
    kernox: { idea: 'The kernel', line: 'Grown from the oldest crystal in the network. Everything runs on it.', fit: [14, 0.7], pal: ['#22d3ee', '#c4b5fd', '#fde047'],
      head: function (c, c2, c3, l) {
        return '<path d="M15 24 L6 9 L24 17 Z" fill="' + c2 + '" ' + l + '/><path d="M49 24 L59 11 L40 17 Z" fill="' + c2 + '" ' + l + '/><path d="M25 17 L29 2 L37 17 Z" fill="' + c3 + '" ' + l + '/><path d="M12 38 L3 32 L13 29 Z M52 38 L61 32 L51 29 Z" fill="' + c3 + '" ' + l + '/>' +
          '<path d="M22 14 L42 14 L54 28 L49 44 L32 52 L15 44 L10 28 Z" fill="' + c + '" ' + l + '/><path d="M22 14 L42 14 L36 22 L28 22 Z" fill="#fff" opacity=".35"/><path d="M42 14 L54 28 L44 30 L36 22 Z" fill="' + c2 + '" opacity=".55"/><path d="M54 28 L49 44 L41 42 L44 30 Z M15 44 L32 52 L49 44 L41 42 L32 46 L23 42 Z" fill="' + shade(c, -50) + '" opacity=".45"/>';
      } }
  };
  function crewBody(id, c, c2, c3) {
    var l = 'stroke="' + shade(c, -46) + '" stroke-width="1.4" stroke-linejoin="round"', i, x, s = '';
    var feet = '<ellipse cx="25" cy="60.5" rx="5.2" ry="2.7" fill="' + c3 + '" ' + l + '/><ellipse cx="39" cy="60.5" rx="5.2" ry="2.7" fill="' + c3 + '" ' + l + '/>';
    var arms = '<circle cx="17.5" cy="52" r="3.2" fill="' + c2 + '" ' + l + '/><circle cx="46.5" cy="52" r="3.2" fill="' + c2 + '" ' + l + '/>';
    if (id === 'octabit') {
      // The lit arms spell 01000001, the letter A in binary.
      for (i = 0; i < 8; i++) { x = 13 + i * 5.43; s += '<path d="M' + (20 + i * 3.4) + ' 45 Q' + x + ' 50 ' + x + ' 58" stroke="' + (i % 2 ? c : c2) + '" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="' + x + '" cy="59.5" r="2.3" fill="' + (i === 1 || i === 7 ? '#fff7ae' : '#1b2338') + '" stroke="' + c3 + '" stroke-width="1"/>'; }
      return s;
    }
    if (id === 'nullo') return '<path d="M19 44 L45 44 L48 54 L43 52 L41 59 L36 54 L32 62 L28 54 L23 59 L21 52 L16 54 Z" fill="' + c + '" ' + l + '/><rect x="21" y="60" width="2.6" height="2.6" fill="' + c2 + '"/><rect x="40" y="60.5" width="2.2" height="2.2" fill="' + c3 + '"/>' + arms;
    if (id === 'kernox') return feet + '<path d="M20 45 L44 45 L48 53 L39 61 L25 61 L16 53 Z" fill="' + c + '" ' + l + '/><path d="M32 48 L37 53 L32 59 L27 53 Z" fill="' + c3 + '"/><path d="M15 46 L9 52 L16 56 Z M49 46 L55 52 L48 56 Z" fill="' + c2 + '" ' + l + '/>';
    if (id === 'stakk') return feet + '<rect x="20" y="46" width="24" height="7" rx="3" fill="' + c + '" ' + l + '/><rect x="18" y="52.5" width="28" height="7.5" rx="3" fill="' + c3 + '" ' + l + '/>' + arms;
    s = feet + '<ellipse cx="32" cy="52.5" rx="13" ry="8.8" fill="' + c + '" ' + l + '/>' + arms;
    if (id === 'forka') s += '<path d="M32 44 h9 q4 3 4 8.5 q0 5 -5 8.3 h-8z" fill="' + c2 + '"/>';
    else if (id === 'snag') s += '<path d="M21 50 q11 5 22 0 M20 55 q12 5 24 0" stroke="' + c2 + '" stroke-width="2.2" fill="none"/>';
    else s += '<ellipse cx="32" cy="55" rx="7.5" ry="4.5" fill="' + c2 + '" opacity=".6"/>';
    return s;
  }

  function gearTransform(fit) {
    fit = fit || TORSO.robot;
    return 'translate(' + fit.cx + ' ' + fit.cy + ') scale(' + fit.sx + ' ' + fit.sy + ') translate(-32 -48)';
  }
  function hatTransform(fit) {
    fit = fit || HAT_FIT.robot;
    return 'translate(32 ' + fit.ty + ') scale(' + fit.s + ') translate(-32 -20)';
  }


  function lum(hex) {
    var n = parseInt((hex || '#000000').slice(1), 16);
    if (isNaN(n)) return 0.5;
    return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  }
  function clothColor(hex) {
    return lum(hex) > 0.55 ? shade(hex, -68) : shade(hex, 88);
  }



  function animalEyes(fid) {
    var ink = '#0b1220';
    if (fid === 'happy') return '<path d="M22 30 q3 -4 6 0 M36 30 q3 -4 6 0" stroke="' + ink + '" stroke-width="2.4" fill="none" stroke-linecap="round"/>';
    if (fid === 'wink') return '<circle cx="25" cy="30" r="3" fill="' + ink + '"/><path d="M37 30 q3 -4 6 0" stroke="' + ink + '" stroke-width="2.4" fill="none" stroke-linecap="round"/>';
    if (fid === 'cool') return '<rect x="17" y="24" width="30" height="10" rx="5" fill="' + ink + '"/><rect x="20" y="26" width="10" height="3" rx="1.5" fill="#67e8f9" opacity=".8"/>';
    if (fid === 'star') return '<path d="M23.5 24 l1.8 3.6 4 .6 -2.9 2.8 .7 4 -3.6-1.9 -3.6 1.9 .7-4 -2.9-2.8 4-.6z" fill="#fde047"/><path d="M40.5 24 l1.8 3.6 4 .6 -2.9 2.8 .7 4 -3.6-1.9 -3.6 1.9 .7-4 -2.9-2.8 4-.6z" fill="#fde047"/>';
    if (fid === 'mono') return '<rect x="18" y="25" width="28" height="9" rx="4" fill="' + ink + '"/><rect x="21" y="27" width="9" height="2.5" rx="1" fill="#67e8f9" opacity=".8"/>';
    if (fid === 'sleepy') return '<path d="M22 31 q3 3 6 0 M36 31 q3 3 6 0" stroke="' + ink + '" stroke-width="2.2" fill="none" stroke-linecap="round"/>';
    if (fid === 'angry') return '<path d="M20 25 l8 3 M44 25 l-8 3" stroke="' + ink + '" stroke-width="2.2" stroke-linecap="round"/><circle cx="25" cy="31" r="2.6" fill="' + ink + '"/><circle cx="39" cy="31" r="2.6" fill="' + ink + '"/>';
    if (fid === 'heart') return '<path d="M25 35 C21 32 16.5 29 16.5 25.2 C16.5 21.8 19.6 20 22.5 21.3 C23.6 21.8 24.4 22.6 25 23.7 C25.6 22.6 26.4 21.8 27.5 21.3 C30.4 20 33.5 21.8 33.5 25.2 C33.5 29 29 32 25 35Z" fill="#fb7185"/><path d="M25 35 C21 32 16.5 29 16.5 25.2 C16.5 21.8 19.6 20 22.5 21.3 C23.6 21.8 24.4 22.6 25 23.7 C25.6 22.6 26.4 21.8 27.5 21.3 C30.4 20 33.5 21.8 33.5 25.2 C33.5 29 29 32 25 35Z" transform="translate(14 0)" fill="#fb7185"/>';
    return '<circle cx="25" cy="30" r="3.2" fill="' + ink + '"/><circle cx="39" cy="30" r="3.2" fill="' + ink + '"/>' +
      '<circle cx="26.1" cy="28.9" r="1" fill="#fff" opacity=".85"/><circle cx="40.1" cy="28.9" r="1" fill="#fff" opacity=".85"/>';
  }
  function animalNose() { return '<ellipse cx="32" cy="38" rx="4.3" ry="2.8" fill="#0b1220" opacity=".55"/>'; }





  function animalHead(id, col, col2, col3) {
    col2 = col2 || shade(col, 30); col3 = col3 || shade(col, -30);


    var gloss = '<ellipse cx="25" cy="23" rx="8" ry="3.6" fill="#fff" opacity=".25"/>';
    var outline = 'stroke="' + shade(col, -46) + '" stroke-opacity=".72" stroke-width="1.8" stroke-linejoin="round"';
    if (CREW[id]) return CREW[id].head(col, col2, col3, outline) + (CREW[id].dark ? '' : gloss);
    switch (id) {
      case 'axolotl': return '<ellipse cx="32" cy="36" rx="21" ry="15.5" fill="' + col + '" ' + outline + '/><ellipse cx="32" cy="41" rx="13" ry="8" fill="' + col2 + '" opacity=".45"/><path d="M11 30 q-8 -2 -10 -9 M10 36 q-10 0 -12 6 M10 42 q-8 2 -9 9 M53 30 q8 -2 10 -9 M54 36 q10 0 12 6 M54 42 q8 2 9 9" stroke="' + col3 + '" stroke-width="3.6" fill="none" stroke-linecap="round"/>' + gloss;
      case 'cat': return '<path d="M16 25 Q11 6 27 17 Q32 21 32 25 Z M48 25 Q53 6 37 17 Q32 21 32 25 Z" fill="' + col + '" ' + outline + '/><path d="M18 21 Q15 11 24 18 M46 21 Q49 11 40 18" fill="none" stroke="' + col2 + '" stroke-width="2.2" stroke-linecap="round"/><circle cx="32" cy="34" r="18" fill="' + col + '" ' + outline + '/><ellipse cx="32" cy="40" rx="11" ry="7" fill="' + col2 + '" opacity=".38"/>' + gloss;
      case 'dog': return '<path d="M13 25 Q5 12 14 9 Q24 11 21 27 Z M51 25 Q59 12 50 9 Q40 11 43 27 Z" fill="' + col3 + '" ' + outline + '/><ellipse cx="32" cy="34" rx="18" ry="17.5" fill="' + col + '" ' + outline + '/><ellipse cx="32" cy="40" rx="11.5" ry="7.5" fill="' + col2 + '" opacity=".42"/>' + gloss;
      case 'fox': return '<path d="M16 24 L11 7 L28 17 Z M48 24 L53 7 L36 17 Z" fill="' + col + '" ' + outline + '/><path d="M18 21 L14.5 11 L25.5 18 Z M46 21 L49.5 11 L38.5 18 Z" fill="' + col3 + '"/><circle cx="32" cy="34" r="16" fill="' + col + '" ' + outline + '/><path d="M21 41 q11 10 22 0 q-5 11 -11 11 q-6 0 -11 -11z" fill="' + col2 + '"/>' + gloss;
      case 'panda': return '<circle cx="16" cy="18" r="8.5" fill="' + col3 + '" ' + outline + '/><circle cx="48" cy="18" r="8.5" fill="' + col3 + '" ' + outline + '/><ellipse cx="32" cy="34" rx="18.5" ry="17.5" fill="' + col + '" ' + outline + '/><ellipse cx="24" cy="31" rx="5.8" ry="7" fill="' + col3 + '" transform="rotate(-16 24 31)"/><ellipse cx="40" cy="31" rx="5.8" ry="7" fill="' + col3 + '" transform="rotate(16 40 31)"/><ellipse cx="32" cy="41" rx="10" ry="6" fill="' + col2 + '" opacity=".38"/>' + gloss;
      case 'bunny': return '<ellipse cx="22" cy="11" rx="6.2" ry="10.5" fill="' + col + '" ' + outline + '/><ellipse cx="42" cy="11" rx="6.2" ry="10.5" fill="' + col + '" ' + outline + '/><ellipse cx="22" cy="11" rx="3.3" ry="7.4" fill="' + col2 + '"/><ellipse cx="42" cy="11" rx="3.3" ry="7.4" fill="' + col2 + '"/><ellipse cx="32" cy="35" rx="17" ry="16" fill="' + col + '" ' + outline + '/><ellipse cx="32" cy="40" rx="9.5" ry="6" fill="' + col2 + '" opacity=".42"/>' + gloss;
      case 'horse': return '<path d="M18 21 q-4 -13 7 -15 q6 5 4 14 Z M46 21 q4 -13 -7 -15 q-6 5 -4 14 Z" fill="' + col3 + '"/><ellipse cx="32" cy="34" rx="16.8" ry="15.5" fill="' + col + '" ' + outline + '/><path d="M24 21 q8 -6 16 0 l-2 7 q-6 -4 -12 0z" fill="' + col3 + '"/><ellipse cx="32" cy="41" rx="9.5" ry="6.2" fill="' + col2 + '" opacity=".28"/>' + gloss;
      case 'tiger': return '<path d="M16 24 L12 9 L27 17 Z M48 24 L52 9 L37 17 Z" fill="' + col + '" ' + outline + '/><path d="M18 21 L14.5 12 L25 18 Z M46 21 L49.5 12 L39 18 Z" fill="' + col2 + '"/><circle cx="32" cy="34" r="16.2" fill="' + col + '" ' + outline + '/><path d="M23 21 l4 4 M30 18 l3 5 M41 18 l-3 5 M45 22 l-4 3 M20 27 l5 1 M44 27 l-5 1" stroke="' + col3 + '" stroke-width="2" stroke-linecap="round" fill="none"/>' + gloss;
      case 'giraffe': return '<rect x="27.5" y="31" width="9" height="23" rx="4.5" fill="' + col + '" ' + outline + '/><path d="M20 18 q-5 -5 -10 -3 M30 15 q0 -6 5 -6 M40 16 q5 -4 10 -2" stroke="' + col3 + '" stroke-width="3" fill="none" stroke-linecap="round"/><ellipse cx="32" cy="25" rx="14.5" ry="12" fill="' + col + '" ' + outline + '/><ellipse cx="32" cy="29" rx="8.5" ry="5" fill="' + col2 + '" opacity=".62"/><circle cx="26" cy="19" r="3" fill="' + col3 + '"/><circle cx="38" cy="17" r="3" fill="' + col3 + '"/><circle cx="44" cy="22" r="2.4" fill="' + col3 + '"/><circle cx="20" cy="24" r="2.4" fill="' + col3 + '"/><ellipse cx="28" cy="22" rx="4.5" ry="2" fill="#fff" opacity=".12"/>';
      case 'dragon': return '<path d="M15 21 L7 5 L23 14 Z M49 21 L57 5 L41 14 Z" fill="' + col + '" ' + outline + '/><path d="M17 17 L12 8 L23 14 Z M47 17 L52 8 L41 14 Z" fill="' + col2 + '"/><ellipse cx="32" cy="34" rx="17" ry="15" fill="' + col + '" ' + outline + '/><path d="M22 23 q5 4 10 0 M32 21 q5 4 10 0" stroke="' + col3 + '" stroke-width="2.1" fill="none"/><path d="M19 38 q13 8 26 0" stroke="' + col2 + '" stroke-opacity=".35" stroke-width="2" fill="none"/>' + gloss;
      default: return '';
    }
  }


  function animalFace(id, fid, col2, col3) {
    var ink = '#0b1220', f = animalEyes(fid);
    if (CREW[id]) {
      if (CREW[id].dark) return '<g class="av-eye-lights">' + eyes(fid) + '</g>' + (fid === 'angry' || fid === 'sleepy' ? '' : '<path d="M28 40 q4 3 8 0" stroke="#bff3ff" stroke-width="1.8" fill="none" stroke-linecap="round"/>');
      return '<ellipse cx="19.5" cy="37" rx="3.2" ry="2" fill="#fb8da7" opacity=".6"/><ellipse cx="44.5" cy="37" rx="3.2" ry="2" fill="#fb8da7" opacity=".6"/><g class="av-eye-lights">' + f + '</g>' +
        '<path d="M27.5 38.5 q4.5 4.5 9 0" stroke="' + ink + '" stroke-width="2" fill="none" stroke-linecap="round"/>' +
        (id === 'snag' ? '<path d="M46 37.5 L54 46" stroke="' + shade(col3, -50) + '" stroke-width="3.6" stroke-linecap="round"/><circle cx="39" cy="30" r="8.6" fill="#dff6ff" fill-opacity=".25" stroke="#ffc93c" stroke-width="2.6"/><path d="M34 26.5 q2 -3 5 -3" stroke="#fff" stroke-width="1.5" fill="none" stroke-linecap="round"/>' : '');
    }


    f = '<ellipse cx="19.5" cy="37" rx="3.2" ry="2.1" fill="#fb8da7" opacity=".58"/><ellipse cx="44.5" cy="37" rx="3.2" ry="2.1" fill="#fb8da7" opacity=".58"/><g class="av-eye-lights">' + f + '</g>';
    if (id === 'dog') f += '<ellipse cx="32" cy="41" rx="8" ry="6" fill="' + col2 + '"/>';
    if (id === 'panda') f += '<ellipse cx="32" cy="40" rx="5.5" ry="4" fill="' + col3 + '"/>';
    if (id === 'bunny') f += '<path d="M29 43 h6 l-3 4.5z" fill="' + col3 + '"/>';
    if (id === 'horse') f += '<ellipse cx="32" cy="42" rx="10" ry="6" fill="' + col2 + '"/>';
    if (id === 'cat') f += '<path d="M32 42 q0 4 -5 4 M32 42 q0 4 5 4" stroke="' + ink + '" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M8 32 h10 M9 37 l9 -2 M56 32 h-10 M55 37 l-9 -2" stroke="' + col3 + '" stroke-width="1.4" stroke-linecap="round"/>';
    if (id === 'tiger') f += '<path d="M24 46 q8 5 16 0" stroke="' + col3 + '" stroke-width="2" stroke-linecap="round" fill="none"/>';
    if (id === 'dragon') f += '<path d="M26 41 q6 5 12 0" stroke="' + ink + '" stroke-width="2.2" fill="none" stroke-linecap="round"/>';
    if (id !== 'cat' && id !== 'dragon') f += '<path d="M28 42 q4 3 8 0" stroke="' + ink + '" stroke-width="1.5" fill="none" stroke-linecap="round" opacity=".75"/>';
    if (id !== 'dragon') f += animalNose();
    return id === 'giraffe' ? '<g transform="translate(0 -6)">' + f + '</g>' : f;
  }

  function animalArt(id, fid, col, col2, col3) {
    return animalHead(id, col, col2, col3) + animalFace(id, fid, col2, col3);
  }




  function animalBody(id, col, col2, col3) {
    col2 = col2 || shade(col, 30); col3 = col3 || shade(col, -30);
    if (CREW[id]) return crewBody(id, col, col2, col3);
    var leg = function (x, y, w, h, f) { var lc = f || col3; return '<rect x="' + x + '" y="' + (y || 55) + '" width="' + (w || 5) + '" height="' + (h || 8) + '" rx="2.4" fill="' + lc + '" stroke="' + shade(lc, -34) + '" stroke-width="1.1"/>'; };
    switch (id) {
      case 'axolotl': return '<ellipse cx="32" cy="50" rx="19" ry="11" fill="' + col + '"/><ellipse cx="32" cy="53" rx="11" ry="6" fill="' + col2 + '"/>' + leg(19, 54, 6, 8) + leg(26, 55, 6, 7) + leg(37, 55, 6, 7) + leg(44, 54, 6, 8) + '<path d="M13 47 q-9 2 -10 9" stroke="' + col3 + '" stroke-width="3.4" fill="none" stroke-linecap="round"/>';
      case 'cat': return '<path d="M45 46 q11 -2 9 -15" stroke="' + col3 + '" stroke-width="3.6" fill="none" stroke-linecap="round"/><ellipse cx="32" cy="51" rx="14" ry="10" fill="' + col + '"/><ellipse cx="32" cy="54" rx="8" ry="5" fill="' + col2 + '"/>' + leg(22, 56, 4.6, 7) + leg(28.5, 56, 4.6, 7) + leg(36.5, 56, 4.6, 7) + leg(42.5, 56, 4.6, 7);
      case 'dog': return '<path d="M46 47 q7 1 7 -7" stroke="' + col3 + '" stroke-width="3" fill="none" stroke-linecap="round"/><ellipse cx="32" cy="51" rx="14" ry="10" fill="' + col + '"/><ellipse cx="32" cy="54" rx="8" ry="5" fill="' + col2 + '"/>' + leg(22, 56, 4.6, 7) + leg(28.5, 56, 4.6, 7) + leg(36.5, 56, 4.6, 7) + leg(42.5, 56, 4.6, 7);
      case 'fox': return '<path d="M44 53 q15 5 12 -9 q-2 -7 -10 -6 q7 3 6 8 q-1 5 -8 7z" fill="' + col3 + '"/><ellipse cx="32" cy="51" rx="14" ry="10" fill="' + col + '"/><ellipse cx="32" cy="54" rx="8" ry="5" fill="' + col2 + '"/>' + leg(22, 56, 4.6, 7) + leg(28.5, 56, 4.6, 7) + leg(36.5, 56, 4.6, 7) + leg(42.5, 56, 4.6, 7);
      case 'panda': return '<path d="M15 51 q-6 1 -6 -6" stroke="' + col3 + '" stroke-width="3" fill="none" stroke-linecap="round"/><ellipse cx="32" cy="51" rx="15" ry="10" fill="' + col + '"/><ellipse cx="24" cy="49" rx="5" ry="7" fill="' + col3 + '" transform="rotate(-14 24 49)"/><ellipse cx="40" cy="49" rx="5" ry="7" fill="' + col3 + '" transform="rotate(14 40 49)"/>' + leg(23, 56, 5, 7, col) + leg(29, 56, 5, 7, col) + leg(37, 56, 5, 7, col) + leg(43, 56, 5, 7, col);
      case 'bunny': return '<ellipse cx="18" cy="50" rx="4" ry="4" fill="' + col2 + '"/><ellipse cx="32" cy="52" rx="13" ry="10" fill="' + col + '"/><ellipse cx="25" cy="60" rx="5.5" ry="3" fill="' + col2 + '"/><ellipse cx="39" cy="60" rx="5.5" ry="3" fill="' + col2 + '"/>' + leg(24, 57, 4, 6, col) + leg(37, 57, 4, 6, col);
      case 'horse': return '<path d="M18 52 q-7 5 -5 12" stroke="' + col3 + '" stroke-width="2.6" fill="none" stroke-linecap="round"/><ellipse cx="32" cy="52" rx="15" ry="10" fill="' + col + '"/><path d="M24 44 q8 -5 16 0 l-1.5 6 q-6.5 -4 -13 0z" fill="' + col3 + '"/>' + leg(22, 57, 3.6, 6, col) + leg(28.5, 57, 3.6, 6, col) + leg(36.5, 57, 3.6, 6, col) + leg(43, 57, 3.6, 6, col);
      case 'tiger': return '<path d="M45 49 q10 -3 9 -14" stroke="' + col3 + '" stroke-width="3.4" fill="none" stroke-linecap="round"/><ellipse cx="32" cy="51" rx="15" ry="10" fill="' + col + '"/><path d="M22 46 l7 3 M30 44 l6 3 M40 44 l-6 3 M45 47 l-6 2" stroke="' + col3 + '" stroke-width="2" stroke-linecap="round"/>' + leg(23, 56, 4.6, 7) + leg(29.5, 56, 4.6, 7) + leg(37.5, 56, 4.6, 7) + leg(43.5, 56, 4.6, 7);
      case 'giraffe': return '<path d="M17 55 q-5 3 -4 10" stroke="' + col3 + '" stroke-width="2.4" fill="none" stroke-linecap="round"/><circle cx="18" cy="53" r="2" fill="' + col3 + '"/><ellipse cx="32" cy="56" rx="14" ry="8" fill="' + col + '"/><ellipse cx="26" cy="54" rx="3.4" ry="2.2" fill="' + col3 + '"/><ellipse cx="36" cy="57" rx="3" ry="2" fill="' + col3 + '"/><ellipse cx="31" cy="60" rx="2.6" ry="1.8" fill="' + col3 + '"/>' + leg(23, 59, 3.4, 4, col) + leg(29, 59, 3.4, 4, col) + leg(37, 59, 3.4, 4, col) + leg(43, 59, 3.4, 4, col);
      case 'dragon': return '<path d="M14 44 q-8 -2 -9 -10 q7 -2 11 3z" fill="' + col2 + '"/><path d="M50 44 q8 -2 9 -10 q-7 -2 -11 3z" fill="' + col2 + '"/><path d="M45 55 q13 3 11 -7 q-3 -6 -9 -4 q6 2 5 6 q-1 4 -7 5z" fill="' + col3 + '"/><ellipse cx="32" cy="52" rx="15" ry="10" fill="' + col + '"/><ellipse cx="32" cy="55" rx="9" ry="5" fill="' + col2 + '"/><path d="M27 55 v4 M32 56 v4 M37 55 v4" stroke="' + col3 + '" stroke-width="1.6"/>' + leg(23, 57, 4.6, 6) + leg(37, 57, 4.6, 6);
      default: return '';
    }
  }




  function gearSvg(gid, col, fit) {
    if (!gid || gid === 'none') return '';
    col = col || '#35c9e8';
    var cloth = clothColor(col), dk = shade(cloth, -44), lt = shade(cloth, 44);
    var s = '';
    switch (gid) {
      case 'scarf':
        s = '<path d="M18 39 q14 -7 28 0 l1 7 q-15 6 -30 0z" fill="#dc2626" stroke="#991b1b" stroke-width="1.3"/>' +
            '<path d="M18 39 q14 -7 28 0 l.8 2.4 q-14.8 -6 -29.6 0z" fill="#fca5a5" opacity=".75"/>' +
            '<path d="M27 46 l-3 10 5.5 -2 2 6 4 -6 5.5 2 -3 -10z" fill="#b91c1c" stroke="#7f1d1d" stroke-width="1"/>' +
            '<path d="M27 46 q5 3 10 0" stroke="' + lt + '" stroke-width="1.4" fill="none" opacity=".8"/>';
        break;
      case 'wings':
        s = '<path d="M15 41 q-7 -4 -7 3 q0 5 -5 5 q5 0 5 5 q0 7 7 4" stroke="' + dk + '" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M49 41 q7 -4 7 3 q0 5 5 5 q-5 0 -5 5 q0 7 -7 4" stroke="' + dk + '" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' +
            '<path d="M15 41 q-7 -4 -7 3 q0 5 -5 5 q5 0 5 5 q0 7 7 4 M49 41 q7 -4 7 3 q0 5 5 5 q-5 0 -5 5 q0 7 -7 4" stroke="#7df9ff" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>';
        break;
      case 'circuit':
        s = '<path d="M18 40 q14 -7 28 0 l2 16 q-16 6 -32 0z" fill="#0b2a2a" stroke="#0f766e" stroke-width="1.4"/><path d="M32 41 v6 l-6 4 v6 M32 47 l6 4 v6 M21 43 v8 h-3 M43 43 v8 h3" stroke="#34f5c5" stroke-width="1.5" fill="none"/>' +
            '<g fill="#fff7ae"><circle cx="32" cy="47" r="2.4"/><circle cx="26" cy="57" r="1.5"/><circle cx="38" cy="57" r="1.5"/><circle cx="21" cy="43" r="1.3"/><circle cx="43" cy="43" r="1.3"/></g>';
        break;
      case 'galaxy':
        s = '<path d="M14 39 q18 -9 36 0 l5 19 q-23 7 -46 0z" fill="#1e1250" stroke="#0f0a2e" stroke-width="1.4"/><path d="M12 54 q14 -10 24 -4 t18 -4 l1 12 q-23 7 -46 0z" fill="#7c3aed" opacity=".65"/><path d="M15 57 q16 -8 38 -3" stroke="#f472b6" stroke-width="2.4" fill="none" opacity=".8"/>' +
            '<g fill="#fff"><circle cx="20" cy="45" r="1"/><circle cx="29" cy="42" r=".8"/><circle cx="38" cy="47" r="1.2"/><circle cx="45" cy="43" r=".8"/><circle cx="25" cy="51" r=".8"/></g><circle cx="32" cy="40" r="2.6" fill="#ffd36a"/>';
        break;
      case 'keys':
        s = '<path d="M18 40 q14 -6 28 0 l1.5 16 q-15.5 5 -31 0z" fill="#334155" stroke="#0f172a" stroke-width="1.4"/><g fill="#f8fafc" stroke="#94a3b8" stroke-width=".7"><rect x="20" y="42" width="6" height="5.4" rx="1.3"/><rect x="29" y="42" width="6" height="5.4" rx="1.3"/><rect x="38" y="42" width="6" height="5.4" rx="1.3"/><rect x="20" y="50" width="6" height="5.4" rx="1.3" fill="#fb7185"/><rect x="28.5" y="50" width="15.5" height="5.4" rx="1.3" fill="#67e8f9"/></g>';
        break;
      case 'bandana':
        s = '<path d="M17 38 q15 -8 30 0 l-2 10 q-13 5 -26 0z" fill="#ea580c" stroke="#9a3412" stroke-width="1.3"/>' +
            '<path d="M17 38 q15 -8 30 0 l1 2.6 q-16 -7.5 -32 0z" fill="#fdba74" opacity=".75"/>' +
            '<circle cx="47" cy="43" r="3.2" fill="' + cloth + '" stroke="' + dk + '" stroke-width="1"/>' +
            '<circle cx="47" cy="43" r="1.4" fill="' + lt + '"/>';
        break;
      case 'hoodie':
        s = '<path d="M18 39 q14 -8 28 0 l2 17 q-16 6 -32 0z" fill="' + cloth + '" stroke="' + dk + '" stroke-width="1.4"/>' +
            '<path d="M18 39 q14 -8 28 0 l.9 3 q-14.9 -7 -29.8 0z" fill="' + lt + '" opacity=".6"/>' +
            '<path d="M25 42 l-3 3 4.5 3.5 3 -3.5z M39 42 l3 3 -4.5 3.5 -3 -3.5z" fill="' + dk + '" opacity=".85"/>' +
            '<path d="M27 48 h10 v3.5 q-5 3 -10 0z" fill="' + dk + '" opacity=".35"/>' +
            '<path d="M22 56 q10 3.5 20 0" stroke="' + dk + '" stroke-width="1.5" fill="none" opacity=".7"/>';
        break;
      case 'vest':
        s = '<path d="M21 40 h22 l2 16 h-26z" fill="' + cloth + '" stroke="' + dk + '" stroke-width="1.4"/>' +
            '<path d="M21 40 h22 l1 3.5 h-24z" fill="' + lt + '" opacity=".6"/>' +
            '<path d="M26 40 l3.5 5 3 -5 M38 40 l-3.5 5 -3 -5" fill="none" stroke="' + dk + '" stroke-width="1.7"/>' +
            '<path d="M27.5 40 v16 M36.5 40 v16" stroke="' + dk + '" stroke-width="1.6" opacity=".65"/>' +
            '<circle cx="30" cy="47" r="1.4" fill="' + lt + '"/><circle cx="30" cy="52" r="1.4" fill="' + lt + '"/>';
        break;
      case 'cape':
        s = '<path d="M14 39 q18 -9 36 0 l4 20 q-22 6 -44 0z" fill="#6d28d9" stroke="#4c1d95" stroke-width="1.4"/>' +
            '<path d="M14 39 q18 -9 36 0 l1.2 3 q-19.2 -8.5 -38.4 0z" fill="#a78bfa" opacity=".6"/>' +
            '<path d="M25 43 q7 4 14 0" stroke="' + cloth + '" stroke-width="1.6" fill="none" opacity=".85"/>' +
            '<circle cx="25" cy="42" r="2.4" fill="' + lt + '" stroke="' + dk + '" stroke-width="1"/>' +
            '<circle cx="39" cy="42" r="2.4" fill="' + lt + '" stroke="' + dk + '" stroke-width="1"/>';
        break;
      case 'backpack':
        s = '<rect x="43" y="40" width="14" height="16" rx="4" fill="#92400e" stroke="#78350f" stroke-width="1.4"/>' +
            '<path d="M46 40 q0 -7 4 -7 q4 0 4 7" stroke="#78350f" stroke-width="2" fill="none"/>' +
            '<rect x="46" y="45" width="8" height="6" rx="2" fill="' + cloth + '" stroke="' + dk + '" stroke-width="1"/>' +
            '<circle cx="50" cy="48" r="1.3" fill="' + lt + '"/>' +
            '<path d="M44.5 53 h11" stroke="#b45309" stroke-width="1.2" opacity=".8"/>';
        break;
      case 'overalls':
        s = '<path d="M22 44 h20 l2 14 h-24z" fill="#2563eb" stroke="#1e3a8a" stroke-width="1.4"/>' +
            '<path d="M26 44 l-2 -7 h7 l1.5 7 M38 44 l2 -7 h-7 l-1.5 7" stroke="#1d4ed8" stroke-width="2.6" fill="none"/>' +
            '<rect x="26" y="48" width="12" height="8" rx="2" fill="#1e3a8a"/>' +
            '<circle cx="29" cy="52" r="1.3" fill="#93c5fd"/><circle cx="35" cy="52" r="1.3" fill="#93c5fd"/>' +
            '<path d="M23 57 h18" stroke="' + lt + '" stroke-width="1.2" opacity=".6"/>';
        break;
      case 'jersey':
        s = '<path d="M19 39 q13 -7 26 0 l3 16 q-16 6 -32 0z" fill="#dc2626" stroke="#991b1b" stroke-width="1.4"/>' +
            '<path d="M19 39 q13 -7 26 0 l1 3 q-14 -6.5 -28 0z" fill="#fca5a5" opacity=".65"/>' +
            '<path d="M22 55 q10 3 20 0" stroke="' + lt + '" stroke-width="1.5" fill="none" opacity=".7"/>' +
            '<text x="32" y="50" text-anchor="middle" font-size="10" font-weight="800" fill="#fff" font-family="sans-serif" stroke="#7f1d1d" stroke-width=".6" paint-order="stroke">7</text>';
        break;
      case 'apron':
        s = '<path d="M24 41 h16 l2 16 h-20z" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.4"/>' +
            '<path d="M24 41 h16 l.8 2.8 h-17.6z" fill="#e2e8f0" opacity=".85"/>' +
            '<path d="M27.5 40 v5 M36.5 40 v5" stroke="#94a3b8" stroke-width="2.2" stroke-linecap="round"/>' +
            '<path d="M27 50 h10 v4 h-10z" fill="' + lt + '" opacity=".8" stroke="' + dk + '" stroke-width="1"/>' +
            '<path d="M27 51.5 h10" stroke="' + dk + '" stroke-width="1" opacity=".5"/>';
        break;
      case 'tux':
        s = '<path d="M19 39 q13 -7 26 0 l2 17 q-15 6 -30 0z" fill="#1f2937" stroke="#111827" stroke-width="1.4"/>' +
            '<path d="M19 39 q13 -7 26 0 l1 3 q-14 -6.5 -28 0z" fill="#4b5563" opacity=".7"/>' +
            '<path d="M32 41 l-4.5 6.5 4.5 8 4.5 -8z" fill="#fff"/>' +
            '<path d="M27.5 41 l-3.5 4.5 M36.5 41 l3.5 4.5" stroke="#fff" stroke-width="2.2"/>' +
            '<path d="M32 43 l-3 -2 v4z M32 43 l3 -2 v4z" fill="' + cloth + '"/><circle cx="32" cy="43" r="1.3" fill="' + lt + '"/>';
        break;
      default: return '';
    }
    return '<g transform="' + gearTransform(fit) + '">' + s + '</g>';
  }


  function petSvg(pid) {
    var ink = '#0b1220', pet = '';
    switch (pid) {
      case 'bug':
        pet = '<path d="M6 5 Q4 1 1 1 M14 5 Q16 1 19 1" stroke="' + ink + '" stroke-width="1.3" fill="none" stroke-linecap="round"/><path d="M2 11 h-3 M2 16 h-3 M18 11 h3 M18 16 h3" stroke="' + ink + '" stroke-width="1.4" stroke-linecap="round"/><ellipse cx="10" cy="13" rx="9" ry="7.6" fill="#a3e635" stroke="#4d7c0f" stroke-width="1"/><path d="M10 9 v11" stroke="#4d7c0f" stroke-width="1"/><circle cx="4.5" cy="15" r="1.4" fill="#4d7c0f"/><circle cx="15.5" cy="15" r="1.4" fill="#4d7c0f"/><circle cx="6.5" cy="8" r="3" fill="#fff"/><circle cx="13.5" cy="8" r="3" fill="#fff"/><circle cx="7" cy="8.3" r="1.4" fill="' + ink + '"/><circle cx="13" cy="8.3" r="1.4" fill="' + ink + '"/>';
        break;
      case 'semi':
        pet = '<path d="M12.5 13 q6 1 4 6 q-2 4 -8 4 q3 -2 2.5 -4z" fill="#f472b6"/><circle cx="10" cy="15" r="5.4" fill="#f472b6"/><circle cx="10" cy="4.5" r="5" fill="#fb7185"/><circle cx="8.2" cy="4" r="1.1" fill="' + ink + '"/><circle cx="11.8" cy="4" r="1.1" fill="' + ink + '"/><path d="M8.8 6.3 q1.2 1.2 2.4 0" stroke="' + ink + '" stroke-width=".9" fill="none" stroke-linecap="round"/>';
        break;
      case 'cube':
        pet = '<path d="M10 1 L19 6 V16 L10 21 L1 16 V6 Z" fill="#38bdf8"/><path d="M10 1 L19 6 L10 11 L1 6 Z" fill="#bae6fd"/><path d="M19 6 V16 L10 21 V11 Z" fill="#0284c7"/><circle cx="4" cy="12" r="1.3" fill="' + ink + '"/><circle cx="7.5" cy="14" r="1.3" fill="' + ink + '"/>';
        break;
      case 'comet':
        pet = '<path d="M-3 0 Q4 4 7 9 M-4 7 Q2 9 5 13 M4 -2 Q9 3 11 7" stroke="#fb923c" stroke-width="2.4" fill="none" stroke-linecap="round"/><circle cx="12" cy="14" r="7.5" fill="#fde047" stroke="#f59e0b" stroke-width="1"/><circle cx="9.8" cy="13" r="1.3" fill="' + ink + '"/><circle cx="14.2" cy="13" r="1.3" fill="' + ink + '"/><path d="M10.5 16 q1.5 1.5 3 0" stroke="' + ink + '" stroke-width="1" fill="none" stroke-linecap="round"/>';
        break;
      case 'kitten':
        pet = '<path d="M4 7 L2 0 L8 4 Z M16 7 L18 0 L12 4 Z" fill="#f59e0b"/><circle cx="10" cy="12" r="9" fill="#fbbf24"/><ellipse cx="10" cy="14" rx="4.5" ry="3" fill="#fde68a"/><circle cx="7" cy="11" r="1.4" fill="' + ink + '"/><circle cx="13" cy="11" r="1.4" fill="' + ink + '"/><path d="M9 14 q1 1.5 2 0" stroke="' + ink + '" stroke-width="1" fill="none" stroke-linecap="round"/>';
        break;
      case 'puppy':
        pet = '<path d="M3 8 q-4 -6 1 -8 q3 3 2 8 Z M17 8 q4 -6 -1 -8 q-3 3 -2 8 Z" fill="#92400e"/><circle cx="10" cy="13" r="9" fill="#d97706"/><ellipse cx="10" cy="16" rx="3.2" ry="2.5" fill="#fef3c7"/><circle cx="7" cy="12" r="1.4" fill="' + ink + '"/><circle cx="13" cy="12" r="1.4" fill="' + ink + '"/>';
        break;
      case 'bunny':
        pet = '<ellipse cx="7" cy="4" rx="2" ry="6" fill="#f9a8d4"/><ellipse cx="13" cy="4" rx="2" ry="6" fill="#f9a8d4"/><ellipse cx="7" cy="4" rx=".9" ry="4" fill="#fbcfe8"/><ellipse cx="13" cy="4" rx=".9" ry="4" fill="#fbcfe8"/><circle cx="10" cy="13" r="8" fill="#fdf2f8"/><circle cx="7" cy="12" r="1.3" fill="' + ink + '"/><circle cx="13" cy="12" r="1.3" fill="' + ink + '"/><path d="M9.4 15 h1.2 l-.6 1z" fill="#fb7185"/>';
        break;
      case 'fox':
        pet = '<path d="M4 6 L2 0 L8 4 Z M16 6 L18 0 L12 4 Z" fill="#ea580c"/><circle cx="10" cy="13" r="8" fill="#f97316"/><path d="M6 16 q4 4 8 0 q-2 4 -4 4 q-2 0 -4 -4z" fill="#fed7aa"/><circle cx="7" cy="12" r="1.3" fill="' + ink + '"/><circle cx="13" cy="12" r="1.3" fill="' + ink + '"/>';
        break;
      case 'duck':
        pet = '<ellipse cx="10" cy="14" rx="8" ry="7" fill="#facc15"/><circle cx="14" cy="8" r="5" fill="#fde047"/><path d="M18 8 l4 1 -4 2z" fill="#f97316" stroke="#ea580c" stroke-width=".8"/><circle cx="15" cy="7" r="1.2" fill="' + ink + '"/>';
        break;
      case 'slime':
        pet = '<path d="M4 18 q0 -12 8 -12 q8 0 8 12 q-4 4 -8 4 q-4 0 -8 -4z" fill="#34d399"/><circle cx="8" cy="11" r="1.6" fill="' + ink + '"/><circle cx="14" cy="11" r="1.6" fill="' + ink + '"/><circle cx="5" cy="8" r="1.4" fill="#a7f3d0" opacity=".85"/>';
        break;
      case 'ghost':
        pet = '<path d="M4 4 h14 v10 q0 6 -7 6 q-7 0 -7 -6z" fill="#e2e8f0"/><circle cx="8" cy="9" r="1.8" fill="' + ink + '"/><circle cx="14" cy="9" r="1.8" fill="' + ink + '"/><path d="M7 14 q3 3 6 0" stroke="' + ink + '" stroke-width="1.2" fill="none" stroke-linecap="round"/>';
        break;
      case 'mini':
        pet = '<rect x="4" y="7" width="13" height="11" rx="3" fill="#e2e8f0" stroke="#64748b" stroke-width="1"/><rect x="6" y="9" width="4" height="3" rx="1" fill="#22d3ee"/><rect x="12" y="9" width="3" height="3" rx="1" fill="#a78bfa"/><path d="M7 18 v2 M14 18 v2" stroke="#64748b" stroke-width="1.4"/><line x1="10.5" y1="7" x2="10.5" y2="3" stroke="#64748b" stroke-width="1.2"/><circle cx="10.5" cy="2.5" r="1.3" fill="#facc15"/>';
        break;
      case 'robot':
        pet = '<rect x="4" y="6" width="14" height="12" rx="3" fill="#94a3b8" stroke="#64748b" stroke-width="1"/><rect x="7" y="9" width="4" height="4" rx="1" fill="#67e8f9"/><rect x="13" y="9" width="4" height="4" rx="1" fill="#67e8f9"/><line x1="11" y1="6" x2="11" y2="2" stroke="#64748b" stroke-width="1.6"/><circle cx="11" cy="2" r="1.6" fill="#f472b6"/>';
        break;
      default: return '';
    }
    return '<g transform="translate(43 49) scale(.5)"><ellipse cx="10" cy="20" rx="7" ry="1.6" fill="' + ink + '" opacity=".14"/>' + pet + '</g>';
  }

  function animalAvatar(c, an, h, f, s, bubble, px) {
    var b = bodyOf(c) || BODIES[0];
    var pal = paletteOf(c);
    var col = pal[0], col2 = pal[1], col3 = pal[2];
    return '<svg class="av-svg av-animal-svg" viewBox="0 0 64 64" width="' + (px || 40) + '" height="' + (px || 40) + '" aria-hidden="true" focusable="false">' +
      '<ellipse cx="32" cy="62" rx="17" ry="2.1" fill="#020617" opacity=".22"/>' +
      animalBody(an.id, col, col2, col3) +
      animalHead(an.id, col, col2, col3) +
      gearSvg(gearOf(c).id, col, TORSO[an.id] || TORSO.cat) +
      animalFace(an.id, f.id, col2, col3) +
      hatSvg(h.id, CREW[an.id] ? { ty: CREW[an.id].fit[0], s: CREW[an.id].fit[1] } : HAT_FIT[an.id]) +
      petSvg(petOf(c).id) + bubble + '</svg>';
  }

  function shade(hex, amt) {
    var n = parseInt(hex.slice(1), 16);
    var r = Math.max(0, Math.min(255, (n >> 16) + amt)), g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt)), b = Math.max(0, Math.min(255, (n & 255) + amt));
    return '#' + ((r << 16) | (g << 8) | b).toString(16).padStart(6, '0');
  }

  function eyes(fid) {
    var glow = '#bff3ff', screen = '#07111f';
    if (fid === 'happy') return '<path d="M22 30 q3 -4 6 0 M36 30 q3 -4 6 0" stroke="' + glow + '" stroke-width="2.4" fill="none" stroke-linecap="round"/>';
    if (fid === 'wink') return '<rect x="20" y="27" width="7" height="7" rx="2" fill="' + glow + '"/><path d="M37 31 q3 -4 6 0" stroke="' + glow + '" stroke-width="2.4" fill="none" stroke-linecap="round"/>';
    if (fid === 'cool') return '<rect x="17" y="24" width="30" height="10" rx="5" fill="' + glow + '"/><rect x="20" y="27" width="10" height="4" rx="2" fill="' + screen + '"/><rect x="34" y="27" width="10" height="4" rx="2" fill="' + screen + '"/>';
    if (fid === 'star') return '<path d="M23.5 24 l1.8 3.6 4 .6 -2.9 2.8 .7 4 -3.6-1.9 -3.6 1.9 .7-4 -2.9-2.8 4-.6z" fill="#fde047"/><path d="M40.5 24 l1.8 3.6 4 .6 -2.9 2.8 .7 4 -3.6-1.9 -3.6 1.9 .7-4 -2.9-2.8 4-.6z" fill="#fde047"/>';
    if (fid === 'mono') return '<rect x="18" y="25" width="28" height="8" rx="4" fill="' + glow + '"/><rect x="21" y="27" width="22" height="4" rx="2" fill="' + screen + '"/>';
    if (fid === 'sleepy') return '<rect x="20" y="29" width="7" height="3" rx="1.5" fill="' + glow + '"/><rect x="37" y="29" width="7" height="3" rx="1.5" fill="' + glow + '"/><path d="M27 36 h10" stroke="' + glow + '" stroke-width="2" stroke-linecap="round"/>';
    if (fid === 'angry') return '<path d="M19 24 l8 3 M45 24 l-8 3" stroke="' + glow + '" stroke-width="2.4" stroke-linecap="round"/><rect x="21" y="28" width="6" height="7" rx="2" fill="' + glow + '"/><rect x="37" y="28" width="6" height="7" rx="2" fill="' + glow + '"/><path d="M27 37 q5 -3 10 0" stroke="' + glow + '" stroke-width="2" fill="none" stroke-linecap="round"/>';
    if (fid === 'heart') return '<path d="M25 35 C21 32 16.5 29 16.5 25.2 C16.5 21.8 19.6 20 22.5 21.3 C23.6 21.8 24.4 22.6 25 23.7 C25.6 22.6 26.4 21.8 27.5 21.3 C30.4 20 33.5 21.8 33.5 25.2 C33.5 29 29 32 25 35Z" fill="#fb7185"/><path d="M25 35 C21 32 16.5 29 16.5 25.2 C16.5 21.8 19.6 20 22.5 21.3 C23.6 21.8 24.4 22.6 25 23.7 C25.6 22.6 26.4 21.8 27.5 21.3 C30.4 20 33.5 21.8 33.5 25.2 C33.5 29 29 32 25 35Z" transform="translate(14 0)" fill="#fb7185"/>';
    return '<rect x="20" y="26" width="7" height="9" rx="2" fill="' + glow + '"/><rect x="37" y="26" width="7" height="9" rx="2" fill="' + glow + '"/><rect x="22" y="28" width="2" height="3" rx="1" fill="#fff"/><rect x="39" y="28" width="2" height="3" rx="1" fill="#fff"/>';
  }



  function hatSvg(hid, fit) {
    var hat = '';
    switch (hid) {
      case 'cloud':
        hat = '<path d="M22 14 a6 6 0 0 1 2 -9 a8 8 0 0 1 14 -1 a6 6 0 0 1 5 10z" fill="#e0f2fe" stroke="#7dd3fc" stroke-width="1.3"/><path d="M25 17 v3 M32 17 v4 M39 17 v3" stroke="#38bdf8" stroke-width="2" stroke-linecap="round" stroke-dasharray="1.5 2"/>';
        break;
      case 'planet':
        hat = '<circle cx="32" cy="9" r="7" fill="#fb923c" stroke="#c2410c" stroke-width="1.2"/><path d="M26 7 q6 3 12 0 M26 11 q6 3 12 0" stroke="#fdba74" stroke-width="1.5" fill="none"/><path d="M25 11.5 Q16 16 20 16.5 Q30 16 42 8 Q48 3 44 3 Q42 3 39 5" fill="none" stroke="#c4b5fd" stroke-width="2.4" stroke-linecap="round"/>';
        break;
      case 'bulb':
        hat = '<circle cx="32" cy="8" r="7.5" fill="#fef08a" stroke="#eab308" stroke-width="1.3"/><path d="M29 9 l1.5 -2 l1.5 2 l1.5 -2 l1.5 2 M32 9 v5" stroke="#ca8a04" stroke-width="1.2" fill="none"/><rect x="28.5" y="14.5" width="7" height="6" rx="1.5" fill="#94a3b8" stroke="#475569" stroke-width="1"/><path d="M20 8 h-3 M44 8 h3 M23 0 l-2 -2 M41 0 l2 -2" stroke="#fde047" stroke-width="1.8" stroke-linecap="round"/>';
        break;
      case 'sprout':
        hat = '<path d="M32 21 Q31 14 32 9" stroke="#15803d" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M32 11 Q20 12 19 2 Q31 1 32 11 Z" fill="#4ade80" stroke="#15803d" stroke-width="1.2"/><path d="M32 9 Q34 -1 45 2 Q44 11 32 9 Z" fill="#86efac" stroke="#15803d" stroke-width="1.2"/>';
        break;
      case 'cap':
        hat = '<path d="M16 20 q16 -12 32 0 l0 4 -32 0z" fill="#ef4444" stroke="#b91c1c" stroke-width="1.3"/>' +
              '<rect x="44" y="20" width="10" height="4" rx="2" fill="#b91c1c"/><circle cx="32" cy="9" r="1.8" fill="#fca5a5"/>';
        break;
      case 'phones':
        hat = '<path d="M14 22 q0 -9 18 -9 q18 0 18 9" stroke="#a78bfa" stroke-width="4" fill="none" stroke-linecap="round"/>' +
              '<rect x="11" y="18" width="7" height="12" rx="3" fill="#7c3aed"/><rect x="46" y="18" width="7" height="12" rx="3" fill="#7c3aed"/>' +
              '<rect x="12.5" y="20" width="1.6" height="7" rx=".8" fill="#ddd6fe" opacity=".8"/>';
        break;
      case 'prop':
        hat = '<rect x="29" y="4" width="6" height="15" rx="2" fill="#94a3b8"/><ellipse cx="32" cy="5" rx="11" ry="3" fill="#f472b6"/>' +
              '<circle cx="32" cy="5" r="2.2" fill="#be185d"/>';
        break;
      case 'wizard':
        hat = '<path d="M14 22 L32 2 L50 22 Z" fill="#312e81"/><path d="M32 2 L38 22 h-6z" fill="#4338ca" opacity=".65"/>' +
              '<rect x="12" y="20" width="40" height="5" rx="2.5" fill="#4338ca"/><circle cx="32" cy="3" r="2.4" fill="#fde047"/>';
        break;
      case 'crown':
        hat = '<path d="M18 18 L18 8 L24 13 L32 5 L40 13 L46 8 L46 18 Z" fill="#facc15" stroke="#b45309" stroke-width="1.4" stroke-linejoin="round"/>' +
              '<circle cx="32" cy="14" r="2" fill="#ef4444"/><circle cx="21" cy="15" r="1.5" fill="#67e8f9"/><circle cx="43" cy="15" r="1.5" fill="#67e8f9"/>';
        break;
      case 'halo':
        hat = '<ellipse cx="32" cy="8" rx="12" ry="4" fill="none" stroke="#fde047" stroke-width="4" opacity=".35"/>' +
              '<ellipse cx="32" cy="8" rx="12" ry="4" fill="none" stroke="#fde047" stroke-width="2.4"/>';
        break;
      case 'visor':
        hat = '<rect x="15" y="16" width="34" height="9" rx="4" fill="#0ea5e9" stroke="#0369a1" stroke-width="1.2"/>' +
              '<rect x="18" y="18" width="12" height="3" rx="1.5" fill="#e0f2fe" opacity=".9"/>';
        break;
      case 'band':
        hat = '<path d="M15 18 q17 -10 34 0 l0 6 -34 0z" fill="#f97316" stroke="#ea580c" stroke-width="1.2"/>' +
              '<path d="M47 19 l9 2 -7 3 2 -3z" fill="#ea580c"/>';
        break;
      case 'bow':
        hat = '<path d="M32 12 l-9 -5 v10z M32 12 l9 -5 v10z" fill="#f472b6" stroke="#db2777" stroke-width="1.2"/>' +
              '<circle cx="32" cy="12" r="3.4" fill="#db2777"/>';
        break;
      case 'horns':
        hat = '<path d="M18 14 q-4 -8 4 -10 q2 6 2 10z M46 14 q4 -8 -4 -10 q-2 6 -2 10z" fill="#dc2626" stroke="#991b1b" stroke-width="1.2"/>';
        break;
      case 'tophat':
        hat = '<path d="M20 21 V8 q0 -2 2 -2 h20 q2 0 2 2 v13z" fill="#1f2937" stroke="#111827" stroke-width="1.2"/>' +
              '<rect x="20" y="16" width="24" height="4" fill="#dc2626"/><rect x="15" y="20" width="34" height="5" rx="2.5" fill="#111827"/>';
        break;
      case 'beanie':
        hat = '<path d="M16 22 q0 -15 16 -15 q16 0 16 15z" fill="#0ea5e9" stroke="#0369a1" stroke-width="1.2"/>' +
              '<rect x="14" y="19" width="36" height="6" rx="3" fill="#0284c7"/><circle cx="32" cy="5" r="3" fill="#f8fafc"/>';
        break;
      case 'bucket':
        hat = '<path d="M19 21 q0 -13 13 -13 q13 0 13 13z" fill="#fbbf24" stroke="#d97706" stroke-width="1.2"/>' +
              '<ellipse cx="32" cy="21" rx="22" ry="4.5" fill="#f59e0b" stroke="#b45309" stroke-width="1.2"/>';
        break;
      case 'flower':
        hat = '<g transform="translate(43 12)"><ellipse cx="0" cy="-6" rx="3.4" ry="5" fill="#fb7185"/><ellipse cx="0" cy="6" rx="3.4" ry="5" fill="#fb7185"/>' +
              '<ellipse cx="-6" cy="0" rx="5" ry="3.4" fill="#fb7185"/><ellipse cx="6" cy="0" rx="5" ry="3.4" fill="#fb7185"/><circle cx="0" cy="0" r="3" fill="#fde047"/></g>';
        break;
      case 'antenna':
        hat = '<path d="M15 19 q17 -8 34 0 l0 4 -34 0z" fill="#22d3ee" stroke="#0891b2" stroke-width="1.2"/>' +
              '<line x1="23" y1="19" x2="19" y2="8" stroke="#64748b" stroke-width="1.6"/><circle cx="19" cy="7" r="2.4" fill="#f472b6"/>' +
              '<line x1="41" y1="19" x2="45" y2="8" stroke="#64748b" stroke-width="1.6"/><circle cx="45" cy="7" r="2.4" fill="#fde047"/>';
        break;
      case 'laurel':
        hat = '<path d="M20 24 q-8 -9 -3 -17 M44 24 q8 -9 3 -17" stroke="#16a34a" stroke-width="2" fill="none" stroke-linecap="round"/>' +
              '<ellipse cx="16" cy="9" rx="2.4" ry="4" fill="#4ade80" transform="rotate(-35 16 9)"/><ellipse cx="14" cy="15" rx="2.4" ry="4" fill="#4ade80" transform="rotate(-55 14 15)"/>' +
              '<ellipse cx="48" cy="9" rx="2.4" ry="4" fill="#4ade80" transform="rotate(35 48 9)"/><ellipse cx="50" cy="15" rx="2.4" ry="4" fill="#4ade80" transform="rotate(55 50 15)"/>';
        break;
      default: return '';
    }
    return '<g transform="' + hatTransform(fit) + '">' + hat + '</g>';
  }
  var svgSeq = 0;
  // Build the full inline SVG robot or animal avatar portrait string.
  function svg(cfgIn, px) {
    var c = normalize(cfgIn || cfg);
    var b = bodyOf(c), h = hatOf(c), f = faceOf(c), s = speechOf(c), an = animalOf(c);


    var pc = paletteOf(c);
    var bc = pc[0];
    var bubbleW = Math.min(31, Math.max(22, s.id.length * 4.7 + 7));
    var bubbleX = 62 - bubbleW;
    var bubble = s.id ? '<g class="av-bubble"><path d="M' + (bubbleX + bubbleW - 9) + ' 14 l3 4 3 -4" fill="#0b1220"/><rect x="' + bubbleX + '" y="2" width="' + bubbleW + '" height="12" rx="6" fill="#0b1220" stroke="' + bc + '" stroke-width="1.4"/><text x="' + (bubbleX + bubbleW / 2) + '" y="11" text-anchor="middle" font-size="' + (s.id.length > 5 ? 6.8 : 7.4) + '" font-family="monospace" fill="#e2f3ff">' + esc(s.id) + '</text></g>' : '';
    if (an.id !== 'robot') return animalAvatar(c, an, h, f, s, bubble, px);
    var rc2 = pc[1], rc3 = pc[2];


    var gid = 'avg' + (++svgSeq);
    var chassis = '<ellipse cx="32" cy="61" rx="17" ry="2.3" fill="#020617" opacity=".32"/>' +
      '<path d="M20 43 L12 48 L14 53 L23 50 M44 43 L52 48 L50 53 L41 50" fill="none" stroke="' + shade(bc, -34) + '" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<circle cx="13" cy="49" r="3.2" fill="' + rc2 + '" stroke="' + shade(bc, -42) + '" stroke-width="1.4"/><circle cx="51" cy="49" r="3.2" fill="' + rc2 + '" stroke="' + shade(bc, -42) + '" stroke-width="1.4"/>' +
      '<path d="M24 53 v5 q0 2 2 2 h3 q2 0 2 -2 v-5 M33 53 v5 q0 2 2 2 h3 q2 0 2 -2 v-5" fill="' + shade(bc, -18) + '" stroke="' + shade(bc, -42) + '" stroke-width="1.2"/>' +
      '<path d="M22 42 Q32 37 42 42 L45 56 Q32 61 19 56 Z" fill="url(#' + gid + 'shell)" stroke="' + shade(bc, -32) + '" stroke-width="1.5"/>' +
      '<path d="M24 46 Q32 43 40 46 L40 53 Q32 56 24 53 Z" fill="' + shade(bc, -20) + '" opacity=".72"/>' +
      '<rect x="27" y="2" width="10" height="9" rx="4" fill="' + shade(bc, -28) + '" stroke="' + shade(bc, -42) + '" stroke-width="1"/>' +
      '<path d="M32 10 V5" stroke="' + rc2 + '" stroke-width="2" stroke-linecap="round"/><circle cx="32" cy="4" r="3.5" fill="' + rc3 + '" stroke="#fff" stroke-opacity=".55" stroke-width="1" class="av-tip"/>' +
      '<rect x="10" y="18" width="6" height="13" rx="3" fill="' + shade(bc, -32) + '" stroke="' + shade(bc, -44) + '" stroke-width="1"/><rect x="48" y="18" width="6" height="13" rx="3" fill="' + shade(bc, -32) + '" stroke="' + shade(bc, -44) + '" stroke-width="1"/>' +
      '<rect x="13" y="9" width="38" height="34" rx="13" fill="url(#' + gid + 'shell)" stroke="' + shade(bc, -34) + '" stroke-width="1.8"/>' +
      '<path d="M19 13 Q32 7 45 13" fill="none" stroke="#fff" stroke-opacity=".52" stroke-width="1.6" stroke-linecap="round"/>' +
      '<path d="M16 34 Q18 41 25 42 M48 34 Q46 41 39 42" fill="none" stroke="' + rc2 + '" stroke-opacity=".48" stroke-width="1.2"/>' +
      '<circle cx="17.5" cy="14" r="1" fill="#fff" opacity=".72"/><circle cx="46.5" cy="14" r="1" fill="#fff" opacity=".72"/>';


    var front = '<rect x="16" y="19" width="32" height="21" rx="8" fill="#07111f" stroke="' + rc2 + '" stroke-opacity=".68" stroke-width="1.3"/>' +
      '<path d="M20 21 H44" stroke="#fff" stroke-opacity=".16" stroke-width="1.2" stroke-linecap="round"/>' +
      '<g class="av-eye-lights">' + eyes(f.id) + '</g>' +
      '<path d="M25 42 H39" stroke="' + shade(bc, -42) + '" stroke-width="1.5" stroke-linecap="round"/>' +
      '<circle cx="32" cy="50" r="5.4" fill="' + shade(bc, -38) + '" stroke="' + shade(bc, -48) + '" stroke-width="1"/><circle cx="32" cy="50" r="3.3" fill="url(#' + gid + 'core)" class="av-core"/><circle cx="31" cy="49" r=".9" fill="#fff" opacity=".9"/>' +
      '<path d="M25 56 Q32 58 39 56" fill="none" stroke="' + rc2 + '" stroke-opacity=".7" stroke-width="1"/>';
    return '<svg class="av-svg" viewBox="0 0 64 64" width="' + (px || 40) + '" height="' + (px || 40) + '" aria-hidden="true" focusable="false">' +
      chassis + gearSvg(gearOf(c).id, bc, TORSO.robot) + front +
      hatSvg(h.id, HAT_FIT.robot) + petSvg(petOf(c).id) + bubble +
      '<defs><linearGradient id="' + gid + 'shell" x1="0" y1="0" x2=".8" y2="1"><stop offset="0" stop-color="' + shade(bc, 36) + '"/><stop offset=".48" stop-color="' + bc + '"/><stop offset="1" stop-color="' + shade(bc, -42) + '"/></linearGradient>' +
      '<radialGradient id="' + gid + 'core" cx="32%" cy="25%"><stop offset="0" stop-color="#fff"/><stop offset=".36" stop-color="' + rc2 + '"/><stop offset="1" stop-color="' + shade(rc2, -40) + '"/></radialGradient></defs>' +
      '</svg>';
  }
  // Escapes HTML special characters to prevent XSS in rendered templates.
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function animClass(cfgIn, fxEnabled) {
  var c = normalize(cfgIn || cfg);
  if (fxEnabled === false && c.anim !== 'idle') return 'av-idle';
  return 'av-' + animOf(c).id;
}



  // Render a compact inline SVG avatar badge suitable for headers and leaderboards.
  function mini(cfgIn, px) {
    var c = normalize(cfgIn || {});
    var fx = true;
    try { fx = !(document.documentElement.classList.contains('reduce-fx') || (window.TLP_COMMON && TLP_COMMON.FX.get())); } catch (e) {}
    return '<span class="av-mini ' + animClass(c, fx) + '" aria-hidden="true">' + svg(c, px || 26) + '</span>';
  }




  var modal = null, activeGroup = 'animal', modalOpener = null, bodyOverflow = '';
  var big3d = null, big3dKey = '';
  function closeModal() {
    if (big3d) { big3d.release(); big3d = null; }
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    document.body.style.overflow = bodyOverflow;
    if (modalOpener && document.documentElement.contains(modalOpener)) modalOpener.focus();
  }
  function trapModalFocus(e) {
    if (!modal || modal.hidden || e.key !== 'Tab') return;
    var focusable = Array.prototype.filter.call(modal.querySelectorAll('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'), function (el) { return el.getClientRects().length > 0; });
    if (!focusable.length) return;
    var first = focusable[0], last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  // Create the avatar customization modal DOM on first open.
  function ensureModal() {
    if (modal) return modal;
    modal = document.createElement('div');
    modal.id = 'avMenu'; modal.className = 'tlpm'; modal.hidden = true;
    modal.innerHTML = '<div class="tlpm-pan av-pan" role="dialog" aria-modal="true" aria-labelledby="avT">' +
      '<button class="tlpm-x" type="button" id="avX" aria-label="Close"><i class="ic ic-close"></i></button>' +
      '<div class="av-studio-head"><div><span class="av-studio-kicker">CHARACTER STUDIO</span><h2 id="avT">Customize your character</h2><p class="s">Make the explorer yours. Preview a style, then choose an unlocked item to wear.</p></div><span class="av-save-state" role="status" aria-live="polite"><i></i> AUTO-SAVED</span></div>' +
      '<div class="av-stage"><div class="av-big" id="avBig"></div><div class="av-meta" id="avMeta"></div></div>' +
      '<div id="avGroups"></div>' +
      '<div class="tlpm-row" id="avAdminRow" hidden>' +
      '<button class="tlpm-btn" id="avPlayerView" type="button" aria-pressed="false">View as player</button>' +
      '<span class="av-admnote">Admin: everything is unlocked. Toggle to check the player experience.</span></div>' +
      '<div class="tlpm-row"><button class="tlpm-btn pri" id="avDone" type="button">Done</button></div>' +
      '</div>';
    document.body.appendChild(modal);
    modal.addEventListener('click', function (e) { if (e.target === modal) closeModal(); });
    modal.addEventListener('keydown', trapModalFocus);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !modal.hidden) { e.preventDefault(); closeModal(); } });
    modal.querySelector('#avX').onclick = closeModal;
    modal.querySelector('#avDone').onclick = closeModal;
    modal.querySelector('#avPlayerView').onclick = function () {
      viewAsPlayer = !viewAsPlayer;
      this.setAttribute('aria-pressed', String(viewAsPlayer));
      this.textContent = viewAsPlayer ? 'Back to admin view' : 'View as player';
      renderOpen();
    };
    return modal;
  }
  // The 3D gave up on a slow computer: show the flat picture.
  document.addEventListener('tlp-flat', function () { big3dKey = ''; renderOpen(); });
  // Render category tabs, preview canvas, and unlock cards inside the avatar modal.
  function renderOpen() {
    if (!modal || modal.hidden) return;
    var st = todayProg();
    var big = modal.querySelector('#avBig');
    // The explorer is drawn in 3D; it is redrawn only when its look changes, and the flat picture is the fallback.
    var key3 = JSON.stringify([cfg.animal, cfg.b, cfg.pal, cfg.gear, cfg.hat, cfg.face, cfg.pet, cfg.anim]);
    if (!(big3d && big3dKey === key3 && big.contains(big3d.view.canvas))) {
      if (big3d) { big3d.release(); big3d = null; }
      big.innerHTML = '';
      try { if (window.TLP_3D && TLP_3D.preview) { big3d = TLP_3D.preview(big, cfg, 1.25); big3dKey = key3; big.classList.add('has-3d'); } } catch (e) { big3d = null; }
      if (!big3d) { big.classList.remove('has-3d'); big.innerHTML = '<span class="av-anim ' + animClass() + '" aria-hidden="true">' + svg(cfg, 154) + '</span>'; }
    }
    var meta = modal.querySelector('#avMeta');
    var learner = A() && A().getActiveLearner && A().getActiveLearner(), name = learner && learner.name || 'Player';
    var loadout = GROUPS.map(function (g) { var item = find(g.key, cfg[g.key]); return '<span><i>' + esc(g.title) + '</i><b>' + esc(item ? item.name : 'Default') + '</b></span>'; }).join('');
    meta.innerHTML = '<span class="av-studio-kicker">YOUR EXPLORER</span><b class="av-player-name">' + esc(animalOf(cfg).name) + '</b><span class="av-player-by">Designed by ' + esc(name) + '</span>' +
      (window.TLP_ECONOMY && TLP_ECONOMY.titleHtml ? TLP_ECONOMY.titleHtml() : '') +
      '<div class="av-loadout">' + loadout + '</div><small class="av-progression">' + st.ch + ' chapters cleared <span>·</span> ' + st.stars + ' stars <span>·</span> ' + st.streak + '-day streak</small>';
    modal.querySelector('#avT').textContent = animalOf(cfg).name + ' studio';
    var wrap = modal.querySelector('#avGroups');
    var currentGroup = GROUPS.filter(function (g) { return g.key === activeGroup; })[0] || GROUPS[0];
    activeGroup = currentGroup.key;
    var tabs = '<nav class="av-nav" role="tablist" aria-label="Character customization">' + GROUPS.map(function (g) {
      var equipped = find(g.key, cfg[g.key]), on = g.key === activeGroup;
      return '<button type="button" role="tab" class="av-tab' + (on ? ' on' : '') + '" id="av-tab-' + g.key + '" data-av-tab="' + g.key + '" aria-controls="avPanel" aria-selected="' + on + '" tabindex="' + (on ? '0' : '-1') + '"><span>' + esc(g.title) + '</span><small>' + esc(equipped ? equipped.name : '') + '</small></button>';
    }).join('') + '</nav>';
    var panel = '<section class="av-group" id="avPanel" role="tabpanel" aria-labelledby="av-tab-' + activeGroup + '"><div class="av-group-head"><div><span class="av-studio-kicker">CUSTOMIZE</span><h3>' + esc(currentGroup.title) + '</h3></div><span class="av-item-count">' + currentGroup.items.length + (currentGroup.key === 'b' ? ' sets' : ' styles') + '</span></div>' +
      (currentGroup.key === 'b' ? '<p class="av-palette-note">Each set has three matching colours for the body, markings and glowing details. Unlock more in the Shop or Lucky Wheel.</p>' : '') +
      '<div class="av-grid">' + currentGroup.items.map(function (it) {
      var on = cfg[currentGroup.key] === it.id, ok = unlocked(it, st, currentGroup.key);
      var swatches = currentGroup.key === 'b' && it.pal ? '<span class="av-swatches" aria-label="Three-colour set">' + it.pal.map(function (c) { return '<i style="--sw:' + c + '"></i>'; }).join('') + '</span>' : '';
      return '<button type="button" class="av-item' + (on ? ' on' : '') + (ok ? '' : ' locked') + '" data-g="' + currentGroup.key + '" data-id="' + it.id + '"' +
        ' aria-pressed="' + on + '" aria-label="' + esc(it.name + '. ' + (on ? 'Equipped' : ok ? 'Unlocked' : 'Locked. ' + hintFor(it, st, currentGroup.key))) + '"' +
        (ok ? '' : ' aria-disabled="true"') + ' title="' + esc(hintFor(it, st, currentGroup.key)) + '">' +
        '<span class="av-prev' + (currentGroup.key === 'anim' ? ' av-' + it.id : '') + '">' + svg(pickCfg(currentGroup.key, it.id), 42) + '</span>' +
        '<b>' + esc(it.name) + '</b>' + swatches +
        (on ? '<span class="av-equipped">EQUIPPED</span>' : '') +
        (ok ? '' : '<i class="av-lock" aria-hidden="true">&#128274;</i><small class="av-need">' + esc(it.hint) + '</small>') +
        '</button>';
    }).join('') + '</div></section>';
    wrap.innerHTML = tabs + panel;
    wrap.querySelectorAll('[data-av-tab]').forEach(function (button) {
      button.onclick = function () { activeGroup = button.dataset.avTab; renderOpen(); var tab = wrap.querySelector('[data-av-tab="' + activeGroup + '"]'); if (tab) tab.focus(); };
    });
    wrap.onkeydown = function (e) {
      var tab = e.target.closest('[data-av-tab]');
      if (!tab || ['ArrowLeft', 'ArrowRight', 'Home', 'End'].indexOf(e.key) < 0) return;
      e.preventDefault();
      var index = GROUPS.findIndex(function (g) { return g.key === tab.dataset.avTab; });
      if (e.key === 'Home') index = 0;
      else if (e.key === 'End') index = GROUPS.length - 1;
      else index = (index + (e.key === 'ArrowRight' ? 1 : -1) + GROUPS.length) % GROUPS.length;
      activeGroup = GROUPS[index].key;
      renderOpen();
      var next = wrap.querySelector('[data-av-tab="' + activeGroup + '"]');
      if (next) next.focus();
    };
    wrap.querySelectorAll('.av-item').forEach(function (b) {
      b.onclick = function () { equip(b.dataset.g, b.dataset.id); var item = wrap.querySelector('.av-item[data-id="' + b.dataset.id + '"]'); if (item) item.focus(); };
    });
    var admRow = modal.querySelector('#avAdminRow');
    admRow.hidden = !isAdmin();
    try { if (window.TLP_ECONOMY && TLP_ECONOMY.renderAvatarExtras) TLP_ECONOMY.renderAvatarExtras(); } catch (e) {}
  }
  function pickCfg(group, id) {
    var c = {};
    GROUPS.forEach(function (g) { c[g.key] = cfg[g.key]; });
    c.pal = validPalette(cfg.pal) ? cfg.pal.slice() : null;
    c.look = cfg.look || {};
    c[group] = id;
    if (group === 'b') {
      var body = bodyOf(c);
      if (validPalette(body.pal)) c.pal = body.pal.slice();
    }
    return c;
  }


  var tutKey = 'tlp-avatar-tut';
  function maybeTutorial() {
    try {
      if (localStorage.getItem(tutKey)) return;
      localStorage.setItem(tutKey, '1');
    } catch (e) { return; }
    setTimeout(function () {
      if (modal && !modal.hidden) return;
      open();
      var t = document.createElement('div');
      t.className = 'av-tut';
      t.innerHTML = '<b>Your explorer, your style</b><p>Choose a three-colour set, hat, face, speech bubble and idle animation. Anything with a ' +
        '<span class="av-lock">&#128274;</span> unlocks as you play — hover or tap it to see what it needs. ' +
        (isAdmin() ? 'As admin you can preview the locked look with “View as player”.' : '') + '</p>' +
        '<button class="btn sm" type="button">Got it</button>';
      modal.querySelector('.tlpm-pan').appendChild(t);
      t.querySelector('button').onclick = function () { t.remove(); modal.querySelector('#avX').focus(); };
    }, 600);
  }

  // Open the avatar customization modal and bind focus trapping.
  function open() {
    ensureModal();
    load();
    adminMode = isAdmin();
    if (modal.hidden) {
      modalOpener = document.activeElement;
      bodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    modal.hidden = false;
    renderOpen();
    modal.querySelector('#avX').focus();
    maybeTutorial();
  }




  // Render the equipped avatar SVG into a specified DOM container.
  function mount(el) {
    if (!el || el.querySelector('.av-btn')) return el && el.querySelector('.av-btn');
    load();
    var btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'av-btn'; btn.title = 'Customize your avatar';
    btn.setAttribute('aria-label', 'Customize your avatar');
    btn.innerHTML = '<span class="av-dot ' + animClass() + '">' + svg(cfg, 30) + '</span>';
    btn.onclick = open;
    el.appendChild(btn);
    return btn;
  }

  function refreshMounted() {
    document.querySelectorAll('.av-btn .av-dot').forEach(function (d) {
      d.className = 'av-dot ' + animClass();
      d.innerHTML = svg(cfg, 30);
    });
  }
  // Keep every open tab in sync when the avatar changes in another one.
  window.addEventListener('storage', function (e) {
    if (!e.key || e.key.indexOf('tlp-avatar') !== 0) return;
    loaded = false;
    load();
    refreshMounted();
    try { document.dispatchEvent(new CustomEvent('tlp-avatar-change')); } catch (x) {}
  });
  var _origEquip = equip;
  equip = function (g, id) { _origEquip(g, id); refreshMounted(); };



  function autoMount() {
    var slots = document.querySelectorAll('#avSlot:not(.av-done)');
    slots.forEach(function (el) { el.classList.add('av-done'); mount(el); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', autoMount);
  else autoMount();

  window.addEventListener('tlp-auth-ready', function () {
    load();
    refreshMounted();
    renderOpen();
    try { document.dispatchEvent(new CustomEvent('tlp-avatar-change')); } catch (e) {}
  });
  // Expose the module public API on window.
  window.TLP_AVATAR = {
    mount: mount, open: open, mini: mini, svg: svg, crew: CREW,
    petSvg: petSvg,
    isUnlocked: function (group, id) {
      load();
      var g = GROUPS.filter(function (x) { return x.key === group; })[0];
      var item = g && g.items.filter(function (x) { return x.id === id; })[0];
      if (!item) return false;
      try { return !!unlocked(item, todayProg(), group); } catch (e) { return false; }
    },


    setLook: function (o) {
      load();
      cfg.look = Object.assign({}, cfg.look || {}, o || {});
      cfg.updatedAt = Math.max(Date.now(), avatarTime(cfg.updatedAt) + 1);
      saveSeq++;
      try { localStorage.setItem(avatarKey(loadedLearner), JSON.stringify(cfg)); } catch (e) {}
      clearTimeout(lookT);
      lookT = setTimeout(save, 700);
    },
    stats: todayProg,
    catalog: { animals: ANIMALS, bodies: BODIES, gear: GEAR, hats: HATS, faces: FACES, speech: SPEECH, anims: ANIMS, pets: PETS },
    palette: function (id) { var b = find('b', id); return b && validPalette(b.pal) ? b.pal.slice() : null; },
    has: function (group, id) { return !!find(group, id); },
    get: function () { load(); return normalize(cfg); },

    set: function (group, id) { load(); equip(group, id); },
    render: function () { refreshMounted(); renderOpen(); },
    animClass: function (cfgIn, fxEnabled) { load(); return animClass(cfgIn, fxEnabled); },
    fxEnabled: function(){return !(document.documentElement.classList.contains('reduce-fx') || (window.TLP && TLP.FX.get()))},
    setAdminMode: function (on) { adminMode = !!on; },
    isAdminView: function () { return adminMode && !viewAsPlayer; },
    viewAsPlayer: function () { return viewAsPlayer; },
    refresh: refreshMounted
  };
})();
