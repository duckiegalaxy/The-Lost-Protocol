/*
 * Page: Robo Goblet
 * Every screen of the rescue competition: menu, team, robots and program, map
 * generator, briefing, arena with live scoreboard, statistics, replay,
 * championship and rankings. The rules live in js/goblet-core.js. A match is
 * worked out in full before it is shown, so the arena and the replay are the
 * same recording and a challenge link only has to carry the two programs.
 */
(function () {
  'use strict';
  const G = TLP_GOBLET, S = TLP_SEEDED, box = document.getElementById('gb'), $ = (s, r) => (r || box).querySelector(s);
  const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const arabic = () => !!(window.TLP_ARABIC && TLP_ARABIC.isActive());
  // Every text is written in both languages here; CSS shows the Arabic line when Arabic is on.
  const X = (en, ar) => '<span>' + en + '</span><span class="ar" lang="ar" dir="rtl">' + ar + '</span>';
  const O = p => p[0] + (arabic() ? ' — ' + p[1] : '');

  /* ---- Words ---- */
  const LEVEL = [['Small zone', 'منطقة صغيرة'], ['City block', 'حي سكني'], ['Mega disaster', 'كارثة كبرى']];
  const BOT = {
    scout: ['Scout Robot', 'روبوت الاستكشاف', 'Fast and sees far. Carries one victim.', 'سريع ويرى بعيداً. يحمل ضحية واحدة.'],
    rescue: ['Rescue Robot', 'روبوت الإنقاذ', 'Treats victims twice as fast and carries two. Can save critical victims.', 'يسعف الضحايا بضعف السرعة ويحمل اثنتين. ينقذ الحالات الحرجة.'],
    support: ['Support Robot', 'روبوت الدعم', 'Charges teammates next to it. Can save critical victims.', 'يشحن زملاءه القريبين منه. ينقذ الحالات الحرجة.'],
    heavy: ['Heavy Robot', 'الروبوت الثقيل', 'Slow but tough. The only one that clears debris.', 'بطيء لكنه قوي. الوحيد الذي يزيل الأنقاض.']
  };
  const COND = {
    always: ['always', 'دائماً'], full: ['robot is full', 'الروبوت ممتلئ'], carry: ['carrying a victim', 'يحمل ضحية'], seen: ['a victim is known', 'يعرف مكان ضحية'], bat30: ['battery < 30%', 'البطارية أقل من 30%'], bat50: ['battery < 50%', 'البطارية أقل من 50%'],
    hurt: ['health < 50%', 'السلامة أقل من 50%'], danger: ['danger is next to me', 'الخطر بجانبي'], late: ['last quarter of time', 'الربع الأخير من الوقت'], scout: ['I am a Scout', 'أنا روبوت استكشاف'], rescue: ['I am a Rescue robot', 'أنا روبوت إنقاذ'], support: ['I am a Support robot', 'أنا روبوت دعم'], heavy: ['I am a Heavy robot', 'أنا روبوت ثقيل']
  };
  const ACT = {
    rescue: ['rescue the nearest victim', 'أنقذ أقرب ضحية'], best: ['rescue the most valuable victim', 'أنقذ الضحية الأعلى نقاطاً'], deliver: ['deliver to a safe zone', 'سلّم في منطقة آمنة'], explore: ['explore the unknown', 'استكشف المجهول'], charge: ['go and charge', 'اذهب للشحن'],
    shield: ['get a shield at a checkpoint', 'خذ درعاً من نقطة التفتيش'], help: ['stay near a weak teammate', 'ابقَ قرب زميل ضعيف البطارية'], clear: ['clear debris', 'أزل الأنقاض'], extract: ['go to extraction', 'اذهب إلى نقطة الإخلاء'], lost: ['out of action', 'خارج الخدمة']
  };
  const MOD = {
    earthquake: ['Earthquake', 'زلزال', 'Some corridors will close', 'ستُغلق بعض الممرات'], darkness: ['Darkness', 'ظلام', 'Robots see less', 'مدى رؤية أقصر'], flood: ['Flood', 'فيضان', 'Tiles become dangerous in waves', 'خانات تصبح خطرة على دفعات'], comms: ['Communication Failure', 'انقطاع الاتصال', 'Robots lose contact at times', 'يفقد الروبوت الاتصال أحياناً'],
    power: ['Power Shortage', 'نقص الطاقة', 'Batteries hold 30% less', 'سعة البطارية أقل 30%'], collapsed: ['Collapsed Building', 'مبنى منهار', 'Twice the debris', 'ضعف الأنقاض'], toxic: ['Toxic Zone', 'منطقة سامة', 'Enter with a shield', 'ادخلها بدرع'], aftershock: ['Aftershock', 'هزة ارتدادية', 'The map changes again late', 'تتغير الخريطة مجدداً قرب النهاية']
  };
  const GOAL = { save4: ['Save at least 4 victims', 'أنقذ 4 ضحايا على الأقل'], explore: ['Explore 80% of the zone', 'استكشف 80% من المنطقة'], mystery: ['Enter the Mystery Room before half time', 'ادخل الغرفة الغامضة قبل منتصف الوقت'], home: ['Bring every robot home', 'أعد كل الروبوتات سالمة'] };
  const CAT = { rescue: ['Victim rescues', 'إنقاذ الضحايا'], explore: ['Exploration', 'الاستكشاف'], nav: ['Smart navigation', 'الملاحة الذكية'], special: ['Special missions', 'المهمات الخاصة'], survive: ['Robot survival', 'سلامة الروبوتات'], extract: ['Final extraction', 'الإخلاء النهائي'] };
  const VIC = { green: ['green', 'خضراء'], yellow: ['yellow', 'صفراء'], red: ['red', 'حمراء'], critical: ['critical', 'حرجة'], golden: ['golden', 'ذهبية'] };
  const EVENT = { warning: ['Warning: an area is becoming dangerous', 'تحذير: منطقة على وشك أن تصبح خطرة'], blocked: ['A corridor is blocked', 'أُغلق ممر'], bridge: ['A bridge is out of service', 'جسر خارج الخدمة'], unsafe: ['A safe room is now hazardous', 'غرفة آمنة أصبحت خطرة'], victim: ['A new victim was reported', 'بلاغ عن ضحية جديدة'], earthquake: ['Earthquake! Corridors closed', 'زلزال! أُغلقت ممرات'], flood: ['The water is rising', 'المياه ترتفع'], aftershock: ['Aftershock! The map changed', 'هزة ارتدادية! تغيرت الخريطة'] };
  const HOLDS = { victims: ['more victims', 'ضحايا آخرون'], supplies: ['a charging station', 'محطة شحن'], obstacle: ['a trapped victim behind danger', 'ضحية محاصرة وسط الخطر'], radar: ['a radar that reveals the area', 'رادار يكشف المنطقة'], critical: ['a critical victim', 'ضحية في حالة حرجة'] };

  /* ---- Saved data ---- */
  const KEY = 'tlp-goblet', START = { name: '', robots: ['scout', 'rescue'], route: 'short', rules: [['seen', 'rescue'], ['carry', 'deliver']] };
  const fresh = () => ({ team: G.cleanTeam(START), elo: {}, stats: { played: 0, won: 0, saved: 0, best: 0, streak: 0, cups: 0 }, replays: [], daily: {}, cup: null });
  function load() {
    let d = null; try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    const f = fresh(); if (!d || typeof d !== 'object') return f;
    const num = v => Number.isFinite(v) ? Math.max(0, Math.round(v)) : 0;
    if (d.team) f.team = G.cleanTeam(d.team);
    G.RIVALS.forEach(r => { if (d.elo && Number.isFinite(d.elo[r.name])) f.elo[r.name] = num(d.elo[r.name]); }); if (d.elo && Number.isFinite(d.elo.you)) f.elo.you = num(d.elo.you);
    Object.keys(f.stats).forEach(k => { f.stats[k] = num(d.stats && d.stats[k]); });
    if (Array.isArray(d.replays)) f.replays = d.replays.slice(0, 12).map(r => ({ m: G.cleanMatch(r && r.m), mine: r && r.mine === 'blue' ? 'blue' : 'red', a: num(r && r.a), b: num(r && r.b), d: String(r && r.d || '').slice(0, 10) }));
    if (d.daily && typeof d.daily === 'object') f.daily = { day: String(d.daily.day || '').slice(0, 10), best: num(d.daily.best), paid: String(d.daily.paid || '').slice(0, 10), cup: String(d.daily.cup || '').slice(0, 10) };
    if (d.cup && Array.isArray(d.cup.teams) && d.cup.teams.length === 8 && d.cup.teams.every(n => n === 'you' || G.RIVALS.some(r => r.name === n)) && Array.isArray(d.cup.rounds)) f.cup = { id: String(d.cup.id).slice(0, 12), teams: d.cup.teams, rounds: d.cup.rounds.slice(0, 3).map(r => (Array.isArray(r) ? r : []).slice(0, 4).map(g => ({ w: d.cup.teams.includes(g && g.w) ? g.w : 'you', s: [num(g && g.s && g.s[0]), num(g && g.s && g.s[1])] }))) };
    return f;
  }
  const D = load(), save = () => { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) {} };
  if (D.team.name === 'Team') { let n = ''; try { n = localStorage.getItem('tlp-name') || ''; } catch (e) {} D.team.name = G.cleanTeam({ name: n || 'Player' }).name; }
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const nonce = () => S.randomSeed() + S.randomSeed();
  const pack = o => { const b = new TextEncoder().encode(JSON.stringify(o)); return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unpack = s => { try { return s.length > 4000 ? null : JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))); } catch (e) { return null; } };

  // What is being set up. `foe` is a rival's name, a full team, or null until player two is ready.
  let P = null, A = null, page = '';
  const setup = (mode, more) => Object.assign({ mode, level: 1, side: 'red', foe: 'Nullo', nonce: nonce(), who: 0, two: null, key: false }, more);
  const editing = () => P && P.who ? P.two : D.team;

  /* ---- Frame ---- */
  const btn = (act, en, ar, cls, more) => '<button type="button" class="gb-btn ' + (cls || '') + '" data-do="' + act + '"' + (more || '') + '>' + X(en, ar) + '</button>';
  function show(name, html) {
    stop(); page = name; box.dataset.page = name; box.innerHTML = html;
    if (name !== 'menu') { const h = $('h1,h2'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } scrollTo(0, 0); }
  }
  const STEPS = [['Team', 'الفريق'], ['Robots', 'الروبوتات'], ['Briefing', 'الإحاطة'], ['Arena', 'الساحة'], ['Results', 'النتائج']];
  const steps = k => '<ol class="gb-steps">' + STEPS.map((s, i) => '<li' + (i === k ? ' aria-current="step"' : i < k ? ' class="done"' : '') + '>' + X(s[0], s[1]) + '</li>').join('') + '</ol>';
  const head = (k, en, ar, sub) => '<div class="gb-head">' + btn('menu', '← Menu', '→ القائمة', 'flat') + (k === null ? '' : steps(k)) + '</div><h2>' + X(en, ar) + '</h2>' + (sub ? '<p class="gb-sub">' + X(sub[0], sub[1]) + '</p>' : '');

  /* ---- Main menu ---- */
  function menu() {
    P = null; const day = D.daily.day === today() ? D.daily.best : 0;
    const card = (act, cls, en, ar, den, dar) => '<button type="button" class="gb-mode ' + cls + '" data-do="' + act + '"><b>' + X(en, ar) + '</b><small>' + X(den, dar) + '</small></button>';
    show('menu', '<section class="gb-hero"><canvas id="gbDemo" aria-hidden="true"></canvas><div class="gb-title"><h1>ROBO GOBLET</h1><p class="gb-tag">' + X('The Ultimate Rescue Challenge', 'التحدي الأكبر للإنقاذ') + '</p><p>' + X('Every maze is a new disaster. Every second matters. Only the smartest robots win.', 'كل متاهة كارثة جديدة، وكل ثانية مهمة، والفوز لأذكى الروبوتات.') + '</p><div class="gb-row">' + btn('quick', 'Start competition', 'ابدأ المنافسة', 'go') + btn('how', 'How it works', 'كيف تعمل؟') + '</div></div></section>' +
      '<section class="gb-modes">' +
      card('cup', 'cup', 'Championship', 'البطولة', D.cup && D.cup.rounds.length < 3 && alive() ? 'Your knockout run is waiting. Continue.' : '8 crews, 3 knockout rounds, 1 goblet.', D.cup && D.cup.rounds.length < 3 && alive() ? 'مشوارك في البطولة ينتظرك. تابع.' : '8 فرق، 3 أدوار إقصائية، وكأس واحدة.') +
      card('daily', 'daily', 'Daily disaster', 'كارثة اليوم', day ? 'Your best today: ' + day + '. Can you beat it?' : 'One map for everyone, new every day.', day ? 'أفضل نتيجة لك اليوم: ' + day + '. هل تتجاوزها؟' : 'خريطة واحدة للجميع، تتجدد كل يوم.') +
      card('friend', 'friend', 'Challenge a friend', 'تحدَّ صديقاً', 'Send your team in a link. No account needed.', 'أرسل فريقك في رابط. لا حاجة إلى حساب.') +
      card('two', 'two', 'Two players, one device', 'لاعبان على جهاز واحد', 'Program in turns, then watch together.', 'برمِجا بالتناوب ثم شاهدا معاً.') +
      card('maps', 'maps', 'Map generator', 'مولّد الخرائط', 'Create any disaster from a seed and practise on it.', 'أنشئ أي كارثة من رقم seed وتدرّب عليها.') +
      card('ranks', 'ranks', 'Rankings and records', 'الترتيب والأرقام القياسية', 'Team ratings, your statistics and replays.', 'تصنيف الفرق وإحصائياتك وإعادات المباريات.') +
      '<a class="gb-mode ball" href="webgame.html?go=cup"><b>' + X('Goblet Football', 'كرة قدم Goblet') + '</b><small>' + X('The football duel: solve puzzles, score goals.', 'مبارزة كرة القدم: حل الألغاز وسجّل الأهداف.') + '</small></a></section>');
    demo();
  }
  const HOW = [
    ['You are the programmer', 'أنت المبرمج', 'You do not steer the robots. You write their program, an if / else if list, and they run it alone.', 'أنت لا تقود الروبوتات، بل تكتب برنامجها: قائمة if / else if، وهي تنفذه وحدها.'],
    ['One map, two copies', 'خريطة واحدة ونسختان', 'Both teams get the same maze, victims, dangers, events and time. Only the starting corner differs.', 'يحصل الفريقان على المتاهة والضحايا والمخاطر والأحداث والوقت نفسها. يختلف ركن البداية فقط.'],
    ['Nobody knows the map', 'لا أحد يعرف الخريطة', 'It is generated only after both programs are locked, so nobody can practise on it.', 'تُنشأ بعد تثبيت البرنامجين فقط، فلا يستطيع أحد التدرب عليها.'],
    ['1,000 points, not just speed', '1000 نقطة، وليس السرعة فقط', 'Rescues 400, exploration 150, navigation 100, special missions 150, survival 100, extraction 100. The last two pay in full once you save 4 victims.', 'الإنقاذ 400، والاستكشاف 150، والملاحة 100، والمهمات الخاصة 150، والسلامة 100، والإخلاء 100. وتحصل على آخر اثنتين كاملتين عند إنقاذ 4 ضحايا.'],
    ['Rescue streak', 'سلسلة الإنقاذ', 'Rescues in a row are worth ×1.2, ×1.4, then ×1.6. Losing a robot that carries a victim resets it.', 'الإنقاذ المتتالي يضاعف النقاط: ×1.2 ثم ×1.4 ثم ×1.6. فقدان روبوت يحمل ضحية يعيدها إلى البداية.'],
    ['Golden victim', 'الضحية الذهبية', 'Worth 100. Solve the code challenge in the briefing to open the vault.', 'قيمتها 100 نقطة. حل تحدي الكود في الإحاطة لفتح الخزنة.']
  ];
  const how = () => show('how', head(null, 'How it works', 'كيف تعمل؟') + '<div class="gb-how">' + HOW.map(h => '<article><h3>' + X(h[0], h[1]) + '</h3><p>' + X(h[2], h[3]) + '</p></article>').join('') + '</div><h3>' + X('Victims', 'الضحايا') + '</h3><ul class="gb-vics">' + Object.keys(VIC).map(k => '<li class="v-' + k + '"><i></i><b>' + G.VICTIMS[k].p + '</b>' + X(VIC[k][0], VIC[k][1]) + '</li>').join('') + '</ul><div class="gb-row">' + btn('quick', 'Start competition', 'ابدأ المنافسة', 'go') + '</div>');

  /* ---- Team selection ---- */
  function teamScreen() {
    const second = P.who === 1, t = editing(), foes = P.mode === 'match' || P.mode === 'practice';
    show('team', head(0, second ? 'Player two, choose your team' : 'Choose your team', second ? 'اللاعب الثاني، اختر فريقك' : 'اختر فريقك') +
      '<div class="gb-cols"><section class="gb-panel"><label class="gb-field">' + X('Team name', 'اسم الفريق') + '<input id="gbName" maxlength="16" autocomplete="off" value="' + esc(t.name) + '"></label>' +
      (second || P.locked ? '' : '<fieldset class="gb-pick"><legend>' + X('Your colour and corner', 'لونك وركن بدايتك') + '</legend>' + [['red', '🔴 Team Red', 'الفريق الأحمر'], ['blue', '🔵 Team Blue', 'الفريق الأزرق']].map(s => '<button type="button" class="gb-opt ' + s[0] + '" data-do="side" data-v="' + s[0] + '" aria-pressed="' + (P.side === s[0]) + '">' + X(s[1], s[2]) + '</button>').join('') + '</fieldset>') +
      (second || P.locked || P.mode === 'cup' || P.mode === 'daily' ? '' : '<fieldset class="gb-pick"><legend>' + X('Difficulty', 'مستوى الصعوبة') + '</legend>' + LEVEL.map((l, i) => '<button type="button" class="gb-opt" data-do="level" data-v="' + i + '" aria-pressed="' + (P.level === i) + '">' + X(l[0], l[1]) + '</button>').join('') + '</fieldset>') + '</section>' +
      (foes ? '<section class="gb-panel"><h3>' + X('Choose a rival crew', 'اختر فريقاً منافساً') + '</h3><div class="gb-foes">' + G.RIVALS.map((r, i) => '<button type="button" class="gb-foe" data-do="foe" data-v="' + r.name + '" aria-pressed="' + (P.foe === r.name) + '"><b>' + r.name + '</b><small>' + '★'.repeat(1 + Math.floor(i / 2)) + '<span class="off">' + '★'.repeat(3 - Math.floor(i / 2)) + '</span></small><small>' + r.robots.length + ' 🤖</small></button>').join('') + '</div><p class="gb-note">' + X('Rivals run ordinary programs, made from the same rules you can use.', 'الفرق المنافسة تعمل ببرامج عادية من القواعد نفسها المتاحة لك.') + '</p></section>' :
        '<section class="gb-panel"><h3>' + X('Opponent', 'المنافس') + '</h3><p class="gb-vs">' + (P.mode === 'link' ? '<b>' + esc(P.foe.name) + '</b>' : P.mode === 'friend' ? X('Your friend, by link', 'صديقك، عبر رابط') : P.mode === 'two' ? X(second ? esc(D.team.name) : 'Player two', second ? esc(D.team.name) : 'اللاعب الثاني') : '<b>' + P.foe + '</b>') + '</p></section>') +
      '</div><div class="gb-row end">' + btn('robots', 'Next: robots', 'التالي: الروبوتات', 'go') + '</div>');
  }

  /* ---- Robot configuration and program ---- */
  const sel = (name, k, now, list) => '<select data-set="' + name + '" data-k="' + k + '" aria-label="' + ({ robot: 'Robot', cond: 'Condition', act: 'Action' }[name]) + ' ' + (k + 1) + '">' + Object.keys(list).filter(x => x !== 'lost').map(x => '<option value="' + x + '"' + (x === now ? ' selected' : '') + '>' + O(list[x]) + '</option>').join('') + '</select>';
  function robotScreen(focus) {
    const t = editing();
    const slot = k => { const type = t.robots[k]; return '<div class="gb-slot"><div class="gb-face ' + (type || 'none') + '" aria-hidden="true"></div>' + (type ? sel('robot', k, type, BOT) + '<p>' + X(BOT[type][2], BOT[type][3]) + '</p>' + (t.robots.length > 1 ? '<button type="button" class="gb-x" data-do="unbot" data-v="' + k + '" aria-label="Remove robot ' + (k + 1) + '">×</button>' : '') : btn('addbot', '+ Add robot', '+ أضف روبوت', 'flat')) + '</div>'; };
    show('robots', head(1, 'Program your robots', 'برمِج روبوتاتك', ['Each robot reads this list from the top and does the first line that is true.', 'يقرأ كل روبوت هذه القائمة من الأعلى، وينفذ أول سطر يتحقق شرطه.']) +
      '<div class="gb-slots">' + [0, 1, 2].slice(0, Math.min(3, t.robots.length + 1)).map(slot).join('') + '</div>' +
      '<section class="gb-panel gb-prog"><h3>' + X('Program', 'البرنامج') + '</h3><ol>' + t.rules.map((r, k) => '<li data-k="' + k + '"><code>' + (k ? 'else if' : 'if') + '</code>' + sel('cond', k, r[0], COND) + '<code>:</code>' + sel('act', k, r[1], ACT) + '<span class="gb-move"><button type="button" data-do="up" data-v="' + k + '" aria-label="Move line ' + (k + 1) + ' up"' + (k ? '' : ' disabled') + '>↑</button><button type="button" data-do="down" data-v="' + k + '" aria-label="Move line ' + (k + 1) + ' down"' + (k < t.rules.length - 1 ? '' : ' disabled') + '>↓</button><button type="button" data-do="del" data-v="' + k + '" aria-label="Delete line ' + (k + 1) + '">×</button></span></li>').join('') + '<li class="fixed"><code>' + (t.rules.length ? 'else' : 'always') + '</code><code>:</code>' + X('explore the unknown', 'استكشف المجهول') + '</li></ol><div class="gb-row">' + (t.rules.length < 8 ? btn('add', '+ Add a line', '+ أضف سطراً') : '') + btn('test', 'Test on practice maps', 'جرّب على خرائط تدريب') + '</div><p id="gbTest" class="gb-note" role="status"></p></section>' +
      '<fieldset class="gb-pick gb-panel"><legend>' + X('Route', 'المسار') + '</legend>' + [['safe', 'Safe: walk around danger', 'آمن: ابتعد عن الخطر'], ['short', 'Short: go straight through', 'قصير: اعبر مباشرة']].map(r => '<button type="button" class="gb-opt" data-do="route" data-v="' + r[0] + '" aria-pressed="' + (t.route === r[0]) + '">' + X(r[1], r[2]) + '</button>').join('') + '</fieldset>' +
      '<div class="gb-row end">' + (P.mode === 'edit' ? btn('menu', 'Save', 'حفظ', 'go') : btn('team', 'Back', 'رجوع', 'flat') + btn('brief', 'Next: briefing', 'التالي: الإحاطة', 'go')) + '</div>');
    if (focus) { const f = $(focus); if (f) f.focus(); }
  }
  // The average of five hidden maps says more about a program than one lucky run.
  function test() {
    const t = Object.assign(G.cleanTeam(editing()), { key: false }), n = nonce(), runs = [0, 1, 2, 3, 4].map(k => G.simulate(G.generate(n + k, P.level), t, k % 2)), avg = f => Math.round(runs.reduce((s, r) => s + f(r), 0) / 5);
    const tip = tips(runs[0]).concat(...runs.slice(1).map(tips))[0];
    $('#gbTest').innerHTML = '<b>' + X('Average of 5 random maps: ' + avg(r => r.total) + ' points, ' + avg(r => r.stats.saved) + ' victims saved.', 'متوسط 5 خرائط عشوائية: ' + avg(r => r.total) + ' نقطة، والضحايا الذين أُنقذوا: ' + avg(r => r.stats.saved) + '.') + '</b>' + (tip ? '<br>' + X(tip[0], tip[1]) : '');
  }
  // Advice from what really happened in the run.
  function tips(run) {
    const r = run.team.rules, out = [], lost = w => run.bots.some(b => b.dead === w), has = a => r.some(x => x[1] === a);
    if (lost('battery') && !has('charge')) out.push(['A robot ran out of battery. Try: if battery < 30%, go and charge. Put it near the top.', 'نفدت بطارية روبوت. جرّب: إذا كانت البطارية أقل من 30% فاذهب للشحن، وضع السطر قرب الأعلى.']);
    if (lost('damage') && run.team.route === 'short') out.push(['Danger destroyed a robot. Try the Safe route.', 'دمّر الخطر أحد الروبوتات. جرّب المسار الآمن.']);
    if (!run.stats.home && !has('extract')) out.push(['No robot came home. Try: if last quarter of time, go to extraction.', 'لم يعد أي روبوت. جرّب: إذا بدأ الربع الأخير من الوقت فاذهب إلى نقطة الإخلاء.']);
    if (!run.team.robots.some(x => x === 'rescue' || x === 'support')) out.push(['Only Rescue and Support robots can save critical victims.', 'روبوتات الإنقاذ والدعم وحدها تنقذ الحالات الحرجة.']);
    if (run.team.robots.length < 3) out.push(['You have a free place in the team. Add another robot.', 'لديك مكان فارغ في الفريق. أضف روبوتاً آخر.']);
    if (run.team.robots.includes('rescue') && !r.some(x => x[0] === 'full')) out.push(['A Rescue robot carries two. Try: if robot is full, deliver. Put it above the rescue line.', 'يحمل روبوت الإنقاذ ضحيتين. جرّب: إذا امتلأ الروبوت فسلّم، وضع السطر فوق سطر الإنقاذ.']);
    if (run.stats.saved < 3) out.push(['Few victims were saved. Check that rescue and deliver are both in the program.', 'أُنقذ عدد قليل من الضحايا. تأكد من وجود الإنقاذ والتسليم في البرنامج.']);
    return out;
  }

  /* ---- Mission briefing ---- */
  function brief() {
    const q = G.quiz(P.nonce + (P.who ? 'B' : '')); P.quiz = q;
    show('brief', head(2, 'Mission briefing', 'إحاطة المهمة') + '<div class="gb-cols"><section class="gb-panel"><h3>' + X('The Unknown Disaster Protocol', 'بروتوكول الكارثة المجهولة') + '</h3><ul class="gb-unknown">' + [['The environment', 'البيئة'], ['The disaster', 'الكارثة'], ['The mission', 'المهمة']].map(x => '<li><b>???</b>' + X(x[0], x[1]) + '</li>').join('') + '</ul><p>' + (P.mode === 'daily' ? X('The same map for every player today.', 'الخريطة نفسها لكل اللاعبين اليوم.') : P.seed ? X('Practice on seed ' + esc(P.seed) + '.', 'تدريب على seed رقم ' + esc(P.seed) + '.') : X('This map does not exist yet. It is generated from both programs when you are ready.', 'هذه الخريطة غير موجودة بعد. ستُنشأ من البرنامجين عندما تكون جاهزاً.')) + '</p></section>' +
      '<section class="gb-panel"><h3>⭐ ' + X('Golden challenge', 'التحدي الذهبي') + '</h3><p>' + X('What does this program print? The right answer opens the golden vault: 100 points for the robots that reach it.', 'ماذا يطبع هذا البرنامج؟ الإجابة الصحيحة تفتح الخزنة الذهبية: 100 نقطة لمن يصل إليها.') + '</p><pre dir="ltr"><code>' + esc(q.code) + '</code></pre><div class="gb-quiz">' + q.options.map((o, i) => '<button type="button" class="gb-opt" data-do="quiz" data-v="' + i + '">' + o + '</button>').join('') + '</div><p id="gbQuiz" role="status"></p></section></div><div class="gb-row end">' + btn('robots', 'Back', 'رجوع', 'flat') + btn('ready', 'I am ready', 'أنا جاهز', 'go') + '</div>');
  }
  function answer(b) {
    const q = P.quiz; if (P.done) return; P.done = true; P.key = +b.dataset.v === q.answer;
    box.querySelectorAll('.gb-quiz button').forEach((x, i) => { x.disabled = true; if (i === q.answer) x.classList.add('ok'); else if (x === b) x.classList.add('no'); });
    $('#gbQuiz').innerHTML = P.key ? X('Correct! The vault is open for your team.', 'صحيح! الخزنة مفتوحة لفريقك.') : X('Not this time. Your robots will leave the golden victim to others.', 'ليس هذه المرة. لن تتمكن روبوتاتك من فتح الخزنة.');
  }
  // Both programs are now fixed, so the map can be made.
  function ready() {
    const mine = Object.assign(G.cleanTeam(editing()), { key: P.key });
    if (P.mode === 'two' && !P.who) { P.first = mine; P.who = 1; P.done = P.key = false; P.two = G.cleanTeam(Object.assign({}, START, { name: 'Player 2' })); return teamScreen(); }
    if (P.mode === 'friend') return sendLink({ v: 1, n: P.nonce, l: P.level, s: P.side, t: mine }, '#c=');
    const me = P.who ? P.first : mine, other = P.who ? mine : typeof P.foe === 'string' ? G.rival(P.foe, P.nonce) : P.foe;
    const red = P.side === 'red' ? me : other, blue = P.side === 'red' ? other : me;
    const match = { seed: P.seed || (P.mode === 'daily' ? 'DAY-' + today() : G.lockSeed(P.nonce, P.level, red, blue)), level: P.level, red, blue };
    let R; try { R = G.play(match); } catch (e) { $('.gb-row.end').insertAdjacentHTML('beforebegin', '<p role="alert">' + X('This seed gives no fair map. Choose another one.', 'لا توجد خريطة عادلة لهذا الرقم. اختر رقماً آخر.') + '</p>'); return; }
    P.result = R; record(R); reveal(R);
  }
  const stages = m => [
    [m.algo, 'Maze: ' + m.n + ' × ' + m.n, 'المتاهة: ' + m.n + ' × ' + m.n], ['Rooms', 'Rooms, corridors and ' + m.links.length + ' shortcuts', 'غرف وممرات واختصارات: ' + m.links.length], ['Objects', 'Victims: ' + m.victims.length + ', plus dangers and stations', 'الضحايا: ' + m.victims.length + '، مع المخاطر والمحطات'],
    ['Check', 'Everyone reachable. Balance of the two corners: ' + m.fair + '%. Try ' + m.tries + '.', 'الجميع يمكن الوصول إليهم. توازن الركنين: ' + m.fair + '%. المحاولة ' + m.tries + '.'], ['Lock', 'Seed ' + esc(m.seed) + ', hash ' + m.hash, 'seed رقم ' + esc(m.seed) + '، وبصمة ' + m.hash]];
  const conditions = m => '<ul class="gb-mods">' + m.mods.map(k => '<li><b>' + X(MOD[k][0], MOD[k][1]) + '</b><small>' + X(MOD[k][2], MOD[k][3]) + '</small></li>').join('') + '</ul><p class="gb-goal"><b>' + X('Mission', 'المهمة') + '</b> ' + X(GOAL[m.goal][0] + ' (+50)', GOAL[m.goal][1] + ' (+50)') + '</p>';
  function reveal(R) {
    show('reveal', head(2, 'Disaster detected', 'رُصدت كارثة') + '<div class="gb-cols"><section class="gb-panel"><ol class="gb-stages">' + stages(R.map).map((s, i) => '<li style="--i:' + i + '"><code>' + s[0] + '</code>' + X(s[1], s[2]) + '</li>').join('') + '</ol></section><section class="gb-panel late">' + conditions(R.map) + '</section></div><div class="gb-row end">' + btn('watch', 'Start the rescue', 'ابدأ الإنقاذ', 'go') + '</div>');
  }

  /* ---- Arena, live scoreboard and replay ---- */
  const name = r => esc(r.team.name);
  function arena(R, replay) {
    const m = R.map;
    show(replay ? 'replay' : 'arena', head(replay ? 4 : 3, replay ? 'Replay' : 'Competition arena', replay ? 'الإعادة' : 'ساحة المنافسة') +
      '<div class="gb-live"><div class="gb-score"><div class="red"><b>' + name(R.red) + '</b><output id="sR">0</output></div><div class="gb-clock"><output id="gbTime">0:00</output><small id="gbPhase"></small></div><div class="blue"><b>' + name(R.blue) + '</b><output id="sB">0</output></div></div>' +
      '<div class="gb-stage"><canvas id="gbStage" role="img" aria-label="Both teams on identical maps"></canvas><p id="gbAlert" role="status"></p></div>' +
      '<div class="gb-ctl"><button type="button" data-do="pause" aria-label="Pause or play">❚❚</button>' + [1, 2, 4].map(s => '<button type="button" data-do="speed" data-v="' + s + '" aria-pressed="' + (s === 1) + '">' + s + '×</button>').join('') + '<input id="gbSeek" type="range" min="0" max="' + m.end + '" value="0" aria-label="Time"' + (replay ? '' : ' hidden') + '>' + (replay ? btn('result', 'Statistics', 'الإحصائيات') : btn('result', 'Skip to the result', 'انتقل إلى النتيجة')) + '</div>' +
      '<div class="gb-cats">' + Object.keys(CAT).map(k => '<div data-c="' + k + '"><span class="l">0</span><i class="red"><u></u></i><b>' + X(CAT[k][0], CAT[k][1]) + '</b><i class="blue"><u></u></i><span class="r">0</span></div>').join('') + '</div>' +
      '<div class="gb-cols">' + [R.red, R.blue].map((r, k) => '<section class="gb-crew ' + (k ? 'blue' : 'red') + '"><h3>' + name(r) + '</h3>' + r.bots.map(b => '<div class="gb-bot" data-b="' + b.id + '"><b>' + X(BOT[b.type][0], BOT[b.type][1]) + '</b><span class="act"></span><small>' + X('Battery', 'البطارية') + '<span class="m bat"><u></u></span></small><small>' + X('Health', 'السلامة') + '<span class="m hp"><u></u></span></small></div>').join('') + '<ol class="gb-log" aria-label="Decisions"></ol></section>').join('') + '</div></div>');
    play(R, $('#gbStage'), { replay });
  }
  const line = l => {
    const v = l.v, who = l.r >= 0 ? '#' + (l.r + 1) + ' ' : '';
    const w = {
      rule: () => [(v[0] ? 'line ' + v[0] + ': ' : '') + ACT[v[2]][0], (v[0] ? 'السطر ' + v[0] + ': ' : '') + ACT[v[2]][1]], found: () => ['found a ' + VIC[v][0] + ' victim', 'وجد ضحية ' + VIC[v][1]], pick: () => ['picked up a ' + VIC[v][0] + ' victim', 'حمل ضحية ' + VIC[v][1]],
      save: () => ['saved a ' + VIC[v[0]][0] + ' victim' + (v[1] > 1 ? ', streak ×' + v[1] : ''), 'أنقذ ضحية ' + VIC[v[0]][1] + (v[1] > 1 ? '، سلسلة ×' + v[1] : '')], hit: () => ['was damaged', 'أُصيب بضرر'], shield: () => ['has a shield', 'حصل على درع'], clear: () => ['cleared debris', 'أزال أنقاضاً'], shortcut: () => ['used a shortcut, +10', 'استخدم اختصاراً، +10'], efficient: () => ['took an efficient way, +10', 'سلك طريقاً فعالاً، +10'],
      secret: () => ['opened the Mystery Room: ' + HOLDS[v][0], 'فتح الغرفة الغامضة: ' + HOLDS[v][1]], online: () => ['is back in contact', 'عاد إلى الاتصال'], offline: () => ['lost contact', 'فقد الاتصال'], lost: () => [v === 'battery' ? 'ran out of battery' : 'was destroyed', v === 'battery' ? 'نفدت بطاريته' : 'دُمّر'], fail: () => ['dropped the victim, streak lost', 'أسقط الضحية وانقطعت السلسلة'], home: () => ['returned safely, +15', 'عاد سالماً، +15'], goal: () => ['Mission complete, +50', 'اكتملت المهمة، +50']
    }[l.k]();
    return X(who + w[0], who + w[1]);
  };
  const LOUD = ['save', 'secret', 'lost', 'fail', 'goal'];

  function stop() { if (A) { cancelAnimationFrame(A.raf); removeEventListener('resize', A.size); if (A.view) A.view.drop(); A = null; } }
  let mod = null;
  async function play(R, canvas, opt) {
    const me = A = { R, t: opt.at || 0, speed: 1, on: true, last: 0, tick: -1, view: null, canvas, opt, size: () => me.view && me.view.size() };
    addEventListener('resize', me.size);
    try { mod = mod || await import('./goblet-3d.js?v=2'); if (A !== me) return; me.view = mod.mount(canvas); }
    catch (e) {
      if (A !== me) return;
      // A canvas that has tried WebGL cannot switch to a flat drawing.
      const c = canvas.cloneNode(); canvas.replaceWith(c); me.view = flat(c);
    }
    me.view.load(R);
    const frame = now => {
      if (A !== me) return;
      me.raf = requestAnimationFrame(frame);
      const dt = Math.min(100, now - (me.last || now)); me.last = now;
      // Ten ticks a second: a match takes about a minute.
      if (me.on && !document.hidden) me.t = Math.min(R.map.end, me.t + dt / 100 * me.speed);
      if (opt.demo && me.t >= R.map.end) me.t = 0;
      try { me.view.draw(me.t, now); }
      catch (e) {
        // The 3D picture failed mid-match (its graphics context dropped): switch to the flat drawing and keep the match going.
        if (A !== me) return;
        try { me.view.drop(); } catch (x) {}
        const c = me.canvas.cloneNode(); me.canvas.replaceWith(c); me.canvas = c; me.view = flat(c); me.view.load(R);
      }
      if (!opt.demo && Math.floor(me.t) !== me.tick) { me.tick = Math.floor(me.t); board(R, me.tick); }
      if (!opt.demo && !opt.replay && me.t >= R.map.end) { me.wait = me.wait || now; if (now - me.wait > 1800) results(R); }
    };
    me.raf = requestAnimationFrame(frame);
  }
  const clock = (m, t) => { const s = Math.ceil((m.end - t) / 5); return (s / 60 | 0) + ':' + String(s % 60).padStart(2, '0'); };
  function board(R, t) {
    const m = R.map, sum = r => r.line[t].reduce((a, b) => a + b, 0), late = t > m.end * .75;
    $('#sR').textContent = sum(R.red); $('#sB').textContent = sum(R.blue); $('#gbTime').textContent = clock(m, t); const seek = $('#gbSeek'); if (document.activeElement !== seek || A.on) seek.value = t;
    box.dataset.late = late; const ph = $('#gbPhase'), want = t >= m.end ? 'end' : late ? 'late' : 'run';
    if (ph.dataset.p !== want) { ph.dataset.p = want; ph.innerHTML = { end: X('Finished', 'انتهت'), late: X('Final extraction!', 'الإخلاء النهائي!'), run: X('Rescue', 'الإنقاذ') }[want]; }
    Object.keys(CAT).forEach((k, i) => { const d = $('[data-c=' + k + ']'), a = R.red.line[t][i], b = R.blue.line[t][i]; $('.l', d).textContent = a; $('.r', d).textContent = b; $('.red u', d).style.width = 100 * a / G.CAPS[k] + '%'; $('.blue u', d).style.width = 100 * b / G.CAPS[k] + '%'; });
    [R.red, R.blue].forEach((r, k) => {
      const el = box.querySelectorAll('.gb-crew')[k];
      G.board(m, r, t).bots.forEach(b => { const d = $('[data-b="' + b.id + '"]', el), a = $('.act', d); if (a.dataset.a !== b.act) { a.dataset.a = b.act; a.innerHTML = X(ACT[b.act][0], ACT[b.act][1]); } d.classList.toggle('lost', b.act === 'lost'); d.classList.toggle('off', !b.on); $('.bat u', d).style.width = b.bat + '%'; $('.hp u', d).style.width = b.hp + '%'; });
      const log = r.log.filter(l => l.t <= t && (A.opt.replay || l.k !== 'rule')), last = log.slice(-(A.opt.replay ? 9 : 4)), key = log.length + ':' + t * 0; const o = $('.gb-log', el);
      if (o.dataset.k !== key) { o.dataset.k = key; o.innerHTML = last.reverse().map(l => '<li' + (LOUD.includes(l.k) ? ' class="loud ' + l.k + '"' : '') + '><time>' + clock(m, l.t) + '</time><span>' + line(l) + '</span></li>').join(''); }
    });
    const e = m.events.filter(x => x.t <= t && t < x.t + 35).pop(), al = $('#gbAlert'), id = e ? e.type + e.t : '';
    if (al.dataset.e !== id) { al.dataset.e = id; al.innerHTML = e ? '⚠ ' + X(EVENT[e.type][0], EVENT[e.type][1]) : ''; al.className = e ? 'on' : ''; }
  }

  // The flat arena, for browsers without WebGL and for the map generator.
  function flat(canvas) {
    const c = canvas.getContext('2d'), FILL = { wall: '#39425e', shut: '#ff7a1a', hazard: '#ff4a1c', warning: '#b97a10', toxic: '#4f8a22', black: '#000', ramp: '#6d5f4b', charge: '#1590ab', check: '#8f9bb5', safe: '#217f55', water: '#1668d8', debris: '#80756b', '': '#1d2439' }, VC = { green: '#37d67a', yellow: '#ffd23f', red: '#ff4d5e', critical: '#d14dff', golden: '#ffb800' };
    let R = null, w = 0, h = 0;
    const size = () => { const d = Math.min(2, devicePixelRatio || 1); w = canvas.clientWidth; h = canvas.clientHeight; canvas.width = w * d; canvas.height = h * d; c.setTransform(d, 0, 0, d, 0, 0); };
    const grid = (run, k, t, one) => {
      const m = R.map, n = m.n, tall = w < h * 1.05, s = one ? Math.min(w, h) / n : tall ? Math.min(w / n, (h - 10) / 2 / n) : Math.min((w - 10) / 2 / n, h / n), ox = one ? (w - s * n) / 2 : tall ? (w - s * n) / 2 : k ? w / 2 + 5 : w / 2 - 5 - s * n, oy = one ? (h - s * n) / 2 : tall ? (k ? h / 2 + 5 : h / 2 - 5 - s * n) : (h - s * n) / 2;
      const water = new Set(m.events.filter(e => e.type === 'flood').flatMap(e => e.tiles)), b = G.board(m, run, t), xy = i => [ox + i % n * s, oy + (i / n | 0) * s];
      for (let i = 0; i < n * n; i++) { const [x, y] = xy(i); c.globalAlpha = one || b.seen(i) ? 1 : .28; const k = b.tile(i); c.fillStyle = FILL[k === 'hazard' && water.has(i) ? 'water' : k]; c.fillRect(x, y, s - .6, s - .6); }
      c.globalAlpha = 1; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 ' + s * .7 + 'px system-ui'; c.fillStyle = '#fff';
      m.floor.forEach(i => { const g = { charge: '⚡', check: '◆', safe: 'H' }[m.kind[i]]; if (g && (one || b.seen(i))) { const [x, y] = xy(i); c.fillText(g, x + s / 2, y + s / 2); } });
      b.victims.forEach(v => { if (one ? v.state === 'later' : v.state !== 'here' || !b.seen(v.at)) return; const [x, y] = xy(v.at); c.fillStyle = VC[v.type]; c.beginPath(); c.arc(x + s / 2, y + s / 2, s * .32, 0, 7); c.fill(); });
      if (!one) b.bots.forEach((r, j) => { const [ax, ay] = xy(r.a), [bx, by] = xy(r.b), x = ax + (bx - ax) * r.k + s / 2, y = ay + (by - ay) * r.k + s / 2; c.fillStyle = r.act === 'lost' ? '#666' : k ? '#2f8dff' : '#ff4655'; c.strokeStyle = r.load ? '#fff' : '#0a0c14'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, s * .44, 0, 7); c.fill(); c.stroke(); c.fillStyle = '#fff'; c.fillText(j + 1, x, y); });
    };
    return { load(r) { R = r; size(); }, size, drop() {}, draw(t) { if (!w) size(); c.fillStyle = '#0a0c14'; c.fillRect(0, 0, w, h); t = Math.floor(t); grid(R.red, 0, t); grid(R.blue, 1, t); }, map(m) { R = { map: m }; size(); c.clearRect(0, 0, w, h); grid({ seenAt: [], clearAt: new Array(m.n * m.n).fill(G.NEVER), victims: m.victims.map(() => ({ steps: [] })), bots: [] }, 0, 0, true); } };
  }
  function demo() { play(G.play({ seed: 'MENU' + Math.floor(Math.random() * 1e6), level: 0, red: G.rival('Kernox', 1), blue: G.rival('Snag', 1) }), $('#gbDemo'), { demo: true, at: 60 }); }

  /* ---- Results and statistics ---- */
  function record(R) {
    const mine = P.side, run = R[mine], other = R[mine === 'red' ? 'blue' : 'red'], won = R.winner === mine, half = R.winner === '';
    if (P.mode === 'practice') return;
    const s = D.stats; s.played++; s.saved += run.stats.saved; s.best = Math.max(s.best, run.total); s.streak = Math.max(s.streak, run.stats.best); if (won) s.won++;
    D.replays.unshift({ m: R.match, mine, a: R.red.total, b: R.blue.total, d: today() }); D.replays.length = Math.min(12, D.replays.length);
    if (typeof P.foe === 'string' && P.mode !== 'two') rate('you', P.foe, won ? 1 : half ? .5 : 0);
    if (P.mode === 'daily') { if (D.daily.day !== today()) D.daily = { day: today(), best: 0, paid: D.daily.paid, cup: D.daily.cup }; D.daily.best = Math.max(D.daily.best, run.total); }
    if (won && D.daily.paid !== today()) { D.daily.paid = today(); P.pay = 40; }
    if (P.mode === 'cup') cupRound(R, won || (half && run.stats.seen >= other.stats.seen));
    save();
  }
  const rating = n => D.elo[n] || (n === 'you' ? 1000 : 850 + 60 * G.RIVALS.findIndex(r => r.name === n));
  function rate(a, b, got) { const x = rating(a), y = rating(b), d = Math.round(32 * (got - 1 / (1 + Math.pow(10, (y - x) / 400)))); D.elo[a] = x + d; D.elo[b] = y - d; }
  function results(R) {
    P = P || setup('replay'); const mine = P.mode === 'replay' ? '' : P.side, w = R.winner && R[R.winner], two = P.mode === 'two' || !mine, won = R.winner === mine;
    const title = !w ? X('A perfect tie!', 'تعادل تام!') : two ? X(name(w) + ' wins!', 'الفوز لـ ' + name(w) + '!') : won ? X('You win the Goblet!', 'فزت بالكأس!') : X(name(w) + ' wins this one', 'الفوز هذه المرة لـ ' + name(w));
    const row = (en, ar, f) => '<tr><th scope="row">' + X(en, ar) + '</th><td>' + f(R.red) + '</td><td>' + f(R.blue) + '</td></tr>', st = r => r.stats;
    const t = mine && P.mode !== 'two' ? tips(R[mine]).slice(0, 2) : [];
    show('result', '<div class="gb-head">' + btn('menu', '← Menu', '→ القائمة', 'flat') + steps(4) + '</div><section class="gb-final ' + (R.winner || 'tie') + '"><div class="gb-cup" aria-hidden="true">🏆</div><h2>' + title + '</h2><p class="gb-big"><b class="red">' + R.red.total + '</b><span>:</span><b class="blue">' + R.blue.total + '</b></p><p>' + name(R.red) + ' · ' + name(R.blue) + '</p></section>' +
      (t.length ? '<section class="gb-panel gb-tips"><h3>' + X('Improve your program', 'طوّر برنامجك') + '</h3><ul>' + t.map(x => '<li>' + X(x[0], x[1]) + '</li>').join('') + '</ul></section>' : '') +
      '<div class="gb-row mid">' + (P.mode === 'cup' ? btn('cupview', 'Tournament table', 'جدول البطولة', 'go') : P.mode === 'replay' ? '' : btn('again', 'Rematch on a new map', 'إعادة على خريطة جديدة', 'go')) + (mine && P.mode !== 'link' ? btn('improve', 'Change my program', 'عدّل برنامجي') : '') + btn('replay', 'Watch the replay', 'شاهد الإعادة') + btn('share', 'Copy match link', 'انسخ رابط المباراة') + '</div><p id="gbShare" class="gb-note" role="status"></p>' +
      '<div class="gb-cols"><section class="gb-panel"><h3>' + X('Scoreboard', 'لوحة النقاط') + '</h3><table><thead><tr><td></td><th scope="col">' + name(R.red) + '</th><th scope="col">' + name(R.blue) + '</th></tr></thead><tbody>' + Object.keys(CAT).map(k => row(CAT[k][0] + ' / ' + G.CAPS[k], CAT[k][1] + ' / ' + G.CAPS[k], r => r.score[k])).join('') + row('Total / 1000', 'المجموع / 1000', r => '<b>' + r.total + '</b>') + '</tbody></table></section>' +
      '<section class="gb-panel"><h3>' + X('Statistics', 'الإحصائيات') + '</h3><table><thead><tr><td></td><th scope="col">' + name(R.red) + '</th><th scope="col">' + name(R.blue) + '</th></tr></thead><tbody>' + row('Victims saved', 'ضحايا أُنقذوا', r => st(r).saved) + row('Longest streak', 'أطول سلسلة', r => st(r).best) + row('Zone explored', 'المنطقة المستكشفة', r => st(r).seen + '%') + row('Tiles walked', 'خانات قُطعت', r => st(r).moves) + row('Efficient rescues', 'عمليات إنقاذ فعالة', r => st(r).efficient) + row('Damage taken', 'الضرر', r => st(r).damage) + row('Robots home', 'روبوتات عادت', r => st(r).home + ' / ' + r.bots.length) + row('Mission', 'المهمة', r => st(r).goal ? '✓' : '✗') + '</tbody></table></section></div>' +
      '<section class="gb-panel"><h3>' + X('The disaster', 'الكارثة') + '</h3>' + conditions(R.map) + '<p class="gb-note" dir="ltr">Seed ' + esc(R.map.seed) + ' · ' + O(LEVEL[R.map.level]) + ' · Hash ' + R.map.hash + '</p></section>');
    if (P.pay) { const n = P.pay; P.pay = 0; try { TLP_ECONOMY.earn(n, 'Robo Goblet'); } catch (e) {} }
  }

  /* ---- Championship ---- */
  const pairs = c => { let l = c.teams; c.rounds.forEach(r => { l = r.map(g => g.w); }); const out = []; for (let i = 0; i < l.length; i += 2) out.push([l[i], l[i + 1]]); return out; };
  const alive = () => !D.cup || D.cup.rounds.every(r => r.some(g => g.w === 'you'));
  function newCup() {
    const id = nonce(), r = S.rngFor(id), l = G.RIVALS.map(x => x.name); l.splice(Math.floor(r() * 3), 1);
    for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
    l.splice(Math.floor(r() * 8), 0, 'you'); D.cup = { id, teams: l, rounds: [] }; save();
  }
  // The other matches of the round are played for real, just not shown.
  function cupRound(R, won) {
    const c = D.cup, k = c.rounds.length;
    c.rounds.push(pairs(c).map(([a, b], i) => {
      if (a === 'you' || b === 'you') { const mine = R[P.side].total, his = R[P.side === 'red' ? 'blue' : 'red'].total; return { w: won ? 'you' : a === 'you' ? b : a, s: a === 'you' ? [mine, his] : [his, mine] }; }
      const n = c.id + k + i, x = G.rival(a, n), y = G.rival(b, n), m = G.play({ seed: G.lockSeed(n, k, x, y), level: k, red: x, blue: y }), w = m.winner === 'blue' ? b : a; rate(a, b, w === a ? 1 : 0); return { w, s: [m.red.total, m.blue.total] };
    }));
    if (k === 2 && won) { D.stats.cups++; if (D.daily.cup !== today()) { D.daily.cup = today(); P.pay = (P.pay || 0) + 100; } }
  }
  function cup() {
    if (!D.cup) newCup();
    const c = D.cup, R = [['Quarter-finals', 'ربع النهائي'], ['Semi-finals', 'نصف النهائي'], ['Final', 'النهائي']], over = c.rounds.length === 3 || !alive(), champ = c.rounds.length === 3 && c.rounds[2][0].w;
    let l = c.teams; const nm = n => n === 'you' ? '<b>' + esc(D.team.name) + '</b>' : n || '?';
    show('cup', head(null, 'Championship', 'البطولة', ['Three knockout rounds. Zones get bigger, and every map is generated after both teams lock their programs.', 'ثلاثة أدوار إقصائية. تكبر المناطق، وتُنشأ كل خريطة بعد أن يثبّت الفريقان برنامجيهما.']) +
      (champ ? '<section class="gb-final"><div class="gb-cup">🏆</div><h2>' + (champ === 'you' ? X('You are the champion!', 'أنت البطل!') : X(champ + ' lifts the Goblet', champ + ' يرفع الكأس')) + '</h2></section>' : '') +
      '<div class="gb-bracket">' + R.map((r, k) => { const games = c.rounds[k]; const now = l; if (games) l = games.map(g => g.w); else l = new Array(now.length / 2).fill(''); let h = ''; for (let i = 0; i < now.length; i += 2) { const g = games && games[i / 2]; h += '<div class="gb-tie">' + [0, 1].map(j => '<span class="' + (g && g.w === now[i + j] ? 'win' : g ? 'out' : '') + (now[i + j] === 'you' ? ' you' : '') + '">' + nm(now[i + j]) + '<i>' + (g ? g.s[j] : '') + '</i></span>').join('') + '</div>'; } return '<section><h3>' + X(r[0], r[1]) + '</h3>' + h + '</section>'; }).join('') + '</div>' +
      '<div class="gb-row mid">' + (over ? btn('newcup', 'New championship', 'بطولة جديدة', 'go') : btn('cupplay', 'Play the next round', 'العب الدور التالي', 'go')) + btn('edit', 'Change my program', 'عدّل برنامجي') + '</div>');
  }
  function cupPlay() { const g = pairs(D.cup).find(x => x.includes('you')), k = D.cup.rounds.length; P = setup('cup', { level: k, foe: g[0] === 'you' ? g[1] : g[0], nonce: D.cup.id + 'R' + k + nonce() }); teamScreen(); }

  /* ---- Map generator ---- */
  let gen = { seed: '', level: 1 };
  function maps() {
    if (!gen.seed) gen.seed = String(100000 + Math.floor(Math.random() * 900000));
    show('maps', head(null, 'Disaster seed generator', 'مولّد الكوارث', ['The same seed always builds the same disaster. Share the number to share the map.', 'الرقم نفسه يبني الكارثة نفسها دائماً. شارك الرقم لتشارك الخريطة.']) + '<div class="gb-cols"><section class="gb-panel"><div class="gb-seed"><label class="gb-field">Seed<input id="gbSeed" maxlength="14" autocomplete="off" dir="ltr" value="' + esc(gen.seed) + '"></label>' + btn('roll', '🎲 New disaster', '🎲 كارثة جديدة', 'go') + '</div><fieldset class="gb-pick"><legend>' + X('Difficulty', 'مستوى الصعوبة') + '</legend>' + LEVEL.map((x, i) => '<button type="button" class="gb-opt" data-do="glevel" data-v="' + i + '" aria-pressed="' + (gen.level === i) + '">' + X(x[0], x[1]) + '</button>').join('') + '</fieldset><div id="gbInfo"></div></section><section class="gb-panel"><canvas id="gbMap" role="img" aria-label="Map preview"></canvas><p class="gb-key">' + [['#39425e', 'Wall', 'جدار'], ['#217f55', 'Safe zone', 'منطقة آمنة'], ['#ff4a1c', 'Danger', 'خطر'], ['#1590ab', 'Charging', 'شحن'], ['#8f9bb5', 'Checkpoint', 'نقطة تفتيش'], ['#80756b', 'Debris', 'أنقاض'], ['#6d5f4b', 'Ramp', 'منحدر']].map(k => '<span><i style="background:' + k[0] + '"></i>' + X(k[1], k[2]) + '</span>').join('') + '</p>' + btn('practice', 'Practise on this map', 'تدرّب على هذه الخريطة') + '</section></div>');
    drawMap();
  }
  function drawMap() {
    gen.seed = G.cleanMatch({ seed: gen.seed }).seed;
    let m; try { m = G.generate(gen.seed, gen.level); } catch (e) { $('#gbInfo').innerHTML = '<p>' + X('No fair map for this seed. Try another.', 'لا توجد خريطة عادلة لهذا الرقم. جرّب رقماً آخر.') + '</p>'; return; }
    $('#gbInfo').innerHTML = '<ol class="gb-stages still">' + stages(m).map(s => '<li><code>' + s[0] + '</code>' + X(s[1], s[2]) + '</li>').join('') + '</ol>' + conditions(m);
    flat($('#gbMap')).map(m);
  }

  /* ---- Rankings, records and replays ---- */
  function ranks() {
    const s = D.stats, l = ['you', ...G.RIVALS.map(r => r.name)].sort((a, b) => rating(b) - rating(a));
    show('ranks', head(null, 'Rankings and records', 'الترتيب والأرقام القياسية') + '<div class="gb-cols"><section class="gb-panel"><h3>' + X('Team rankings', 'ترتيب الفرق') + '</h3><ol class="gb-ranks">' + l.map(n => '<li' + (n === 'you' ? ' class="you"' : '') + '><span>' + (n === 'you' ? esc(D.team.name) : n) + '</span><b>' + rating(n) + '</b></li>').join('') + '</ol><p class="gb-note">' + X('Kept on this device.', 'محفوظ على هذا الجهاز.') + '</p></section><section class="gb-panel"><h3>' + X('Your records', 'أرقامك القياسية') + '</h3><dl class="gb-recs">' + [[s.played, 'Matches', 'مباريات'], [s.won, 'Wins', 'انتصارات'], [s.saved, 'Victims saved', 'ضحايا أُنقذوا'], [s.best, 'Best score', 'أفضل نتيجة'], [s.streak, 'Longest streak', 'أطول سلسلة'], [s.cups, 'Goblets', 'كؤوس']].map(x => '<div><dd>' + x[0] + '</dd><dt>' + X(x[1], x[2]) + '</dt></div>').join('') + '</dl></section></div>' +
      '<section class="gb-panel"><h3>' + X('Match replays', 'إعادات المباريات') + '</h3>' + (D.replays.length ? '<ul class="gb-old">' + D.replays.map((r, i) => '<li><span>' + r.d + '</span><b>' + esc(r.m.red.name) + ' ' + r.a + ' : ' + r.b + ' ' + esc(r.m.blue.name) + '</b>' + btn('old', 'Watch', 'شاهد', '', ' data-v="' + i + '"') + '</li>').join('') + '</ul>' : '<p>' + X('Play a match and it will appear here.', 'العب مباراة وستظهر هنا.') + '</p>') + '</section>');
  }

  /* ---- Links ---- */
  function copy(url, note) { const done = () => { note.innerHTML = X('Link copied.', 'نُسخ الرابط.'); }, no = () => { note.innerHTML = '<input readonly dir="ltr" aria-label="Link" value="' + esc(url) + '">'; $('input', note).select(); }; try { navigator.clipboard.writeText(url).then(done, no); } catch (e) { no(); } }
  function sendLink(o, k) {
    const url = location.origin + location.pathname + k + pack(o);
    show('send', head(null, 'Your challenge is ready', 'التحدي جاهز', ['Your program is locked inside this link. Your friend builds a team, and only then is the map generated.', 'برنامجك مثبّت داخل هذا الرابط. يجهّز صديقك فريقه، وعندها فقط تُنشأ الخريطة.']) + '<section class="gb-panel"><label class="gb-field">' + X('Challenge link', 'رابط التحدي') + '<input readonly dir="ltr" id="gbUrl" value="' + esc(url) + '"></label><div class="gb-row">' + btn('copy', 'Copy the link', 'انسخ الرابط', 'go') + '</div><p id="gbShare" role="status"></p><p class="gb-note">' + X('After the match, your friend can send you the match link so you can watch it too.', 'بعد المباراة يستطيع صديقك إرسال رابطها إليك لتشاهدها أيضاً.') + '</p></section>');
  }
  function fromLink() {
    const h = location.hash, kind = h.slice(0, 3); if (kind !== '#c=' && kind !== '#r=') return false;
    const o = unpack(h.slice(3)); history.replaceState(null, '', location.pathname + location.search);
    if (!o || typeof o !== 'object') { show('bad', head(null, 'This link is not complete', 'هذا الرابط غير مكتمل', ['Ask for it again.', 'اطلب الرابط مرة أخرى.'])); return true; }
    if (kind === '#r=') { try { P = setup('replay'); P.result = G.play(o); arena(P.result, true); } catch (e) { menu(); } return true; }
    P = setup('link', { nonce: String(o.n).replace(/[^A-Z0-9]/g, '').slice(0, 16), level: [0, 1, 2].includes(o.l) ? o.l : 1, side: o.s === 'red' ? 'blue' : 'red', foe: G.cleanTeam(o.t), locked: true }); teamScreen(); return true;
  }

  /* ---- Clicks ---- */
  const DO = {
    menu, how, maps, ranks, cup, test, ready, brief: () => { P.done = P.key = false; brief(); }, robots: () => robotScreen(), team: () => teamScreen(),
    quick: () => { P = setup('match'); teamScreen(); }, friend: () => { P = setup('friend'); teamScreen(); }, two: () => { P = setup('two'); teamScreen(); },
    daily: () => { P = setup('daily', { foe: G.RIVALS[S.hashStr(today()) % 5 + 3].name, nonce: today().replace(/-/g, '') }); teamScreen(); },
    practice: () => { P = setup('practice', { seed: gen.seed, level: gen.level }); teamScreen(); }, edit: () => { P = setup('edit'); robotScreen(); }, improve: () => { again(); robotScreen(); },
    side: b => { P.side = b.dataset.v; press(b); }, level: b => { P.level = +b.dataset.v; press(b); }, foe: b => { P.foe = b.dataset.v; press(b); }, route: b => { editing().route = b.dataset.v; press(b); keep(); },
    addbot: () => { editing().robots.push('rescue'); keep(); robotScreen('.gb-slot:nth-child(' + editing().robots.length + ') select'); }, unbot: b => { editing().robots.splice(+b.dataset.v, 1); keep(); robotScreen('.gb-slot select'); },
    add: () => { const r = editing().rules; r.push(r.some(x => x[0] === 'bat30') ? ['late', 'extract'] : ['bat30', 'charge']); keep(); robotScreen('.gb-prog li:nth-child(' + r.length + ') select'); }, del: b => { editing().rules.splice(+b.dataset.v, 1); keep(); robotScreen('.gb-prog [data-do=add]'); },
    up: b => move(+b.dataset.v, -1), down: b => move(+b.dataset.v, 1), quiz: answer, watch: () => arena(P.result), result: () => results(A.R), replay: () => arena(P.result, true), again: () => { again(); brief(); },
    cupview: cup, cupplay: cupPlay, newcup: () => { newCup(); cup(); },
    roll: () => { gen.seed = ''; maps(); }, glevel: b => { gen.level = +b.dataset.v; press(b); drawMap(); }, old: b => { P = setup('replay'); P.result = G.play(D.replays[+b.dataset.v].m); arena(P.result, true); },
    share: () => copy(location.origin + location.pathname + '#r=' + pack(P.result.match), $('#gbShare')), copy: () => copy($('#gbUrl').value, $('#gbShare')),
    pause: b => { A.on = !A.on; if (A.on && A.t >= A.R.map.end) A.t = 0; b.textContent = A.on ? '❚❚' : '▶'; }, speed: b => { A.speed = +b.dataset.v; press(b); }
  };
  const press = b => { b.parentNode.querySelectorAll('[aria-pressed]').forEach(x => x.setAttribute('aria-pressed', x === b)); };
  const keep = () => { if (editing() === D.team) save(); };
  function again() { const o = P; P = setup(o.mode === 'cup' || o.mode === 'link' ? 'match' : o.mode, { level: o.level, side: o.side, foe: o.foe, seed: o.seed }); if (o.mode === 'link') P.mode = 'friend'; if (o.mode === 'daily') P.nonce = o.nonce; }
  function move(k, d) { const r = editing().rules; [r[k], r[k + d]] = [r[k + d], r[k]]; keep(); robotScreen('.gb-prog li:nth-child(' + (k + d + 1) + ') .gb-move button:nth-child(' + (d < 0 ? 1 : 2) + ')'); const f = document.activeElement; if (!f || f.disabled || f === document.body) { const s = $('.gb-prog li:nth-child(' + (k + d + 1) + ') select'); if (s) s.focus(); } }
  box.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b && box.contains(b) && DO[b.dataset.do]) DO[b.dataset.do](b); });
  box.addEventListener('change', e => {
    const s = e.target, k = +s.dataset.k, t = P && editing();
    if (s.id === 'gbSeed') { gen.seed = s.value || '1'; drawMap(); s.value = gen.seed; }
    else if (s.dataset.set === 'robot') { t.robots[k] = s.value; keep(); robotScreen('.gb-slot:nth-child(' + (k + 1) + ') select'); }
    else if (s.dataset.set === 'cond') { t.rules[k][0] = s.value; keep(); } else if (s.dataset.set === 'act') { t.rules[k][1] = s.value; keep(); }
  });
  box.addEventListener('input', e => { if (e.target.id === 'gbName') { editing().name = G.cleanTeam({ name: e.target.value }).name; keep(); } else if (e.target.id === 'gbSeek') { A.t = +e.target.value; A.on = false; $('[data-do=pause]').textContent = '▶'; } });
  // The lists of the program are native menus, so they need drawing again in the other language.
  addEventListener('tlp-arabic-change', () => { if (page === 'robots') robotScreen(); });
  addEventListener('hashchange', fromLink);
  if (!fromLink()) menu();
})();
