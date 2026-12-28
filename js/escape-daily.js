/*
 * Module: Escape the Facility, the mystery room
 * Builds a new room from a number: the same number always gives the same room, so everybody has the same one on the same day.
 * Every puzzle ends in one length: the bridge must be exactly as long as the gap. js/escape-daily.test.js plays them.
 */
(function (root) {
  'use strict';
  var C = typeof module !== 'undefined' ? require('./escape-core.js') : root.TLP_ESCAPE, K = C.kit, P = K.P, F = K.F, M = K.M;
  function dice(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  // Dangers. Each starts and ends on solid floor. z: where it starts, r: the dice, s: 1 or -1. Gives the pieces and its length.
  var PARTS = [
    function (z, r, s) { var p = 2.2 + r() * .5; return [[F(z, z + 10), K.spikes(z + 3.5, { per: p, duty: .45 }), K.spikes(z + 7, { per: p, duty: .45, ph: .5 }), K.coin(2 * s, .8, z + 5.2)], 10]; },
    function (z, r, s) { var p = 2.3 + r() * .5; return [[F(z, z + 10), K.spear(z + 3, s, { per: p, duty: .5 }), K.spear(z + 6.6, -s, { per: p, duty: .5, ph: .5 }), K.coin(-2 * s, .8, z + 4.8)], 10]; },
    function (z, r, s) { return [[F(z, z + 10), K.press(z + 4, { per: 2.6 + r() * .5, duty: .4 }), K.laser(z + 7.4), K.coin(2 * s, .8, z + 6)], 10]; },
    function (z, r, s) { return [[F(z, z + 10), K.laser(z + 3.2), K.laser(z + 6.8, { per: 2 + r() * .6, duty: .5 }), K.coin(-2 * s, .8, z + 5)], 10]; },
    function (z, r, s) { return [[F(z, z + 10), K.drone(0, .35, z + 4.5, M('x', 2.4, 2.8 + r() * .6)), K.coin(2 * s, .8, z + 7)], 10]; },
    function (z, r, s) { return [[F(z, z + 10), K.bug(0, 0, z + 3.6, M('x', 2.2, 2.6 + r())), K.bug(0, 0, z + 7, M('x', 2.2, 2.6 + r(), .4)), K.coin(2 * s, .8, z + 5.4)], 10]; },
    function (z, r) { return [[P(0, 0, z + 3.2, 2.8, 2.4, { move: M('x', 1.6 + r() * .8, 3.4 + r() * .6) }), F(z + 6.4, z + 10.4), K.coin(0, 1, z + 3.2)], 10.4]; },
    function (z, r, s) { return [[P(-1.4 * s, 0, z + 2.4, 2.6, 2.4, { fall: 1 }), P(1.4 * s, 0, z + 5.8, 2.6, 2.4, { fall: 1 }), F(z + 8.2, z + 12), K.coin(1.4 * s, .9, z + 5.8)], 12]; }
  ];

  // Puzzles. g: the gap in metres, i(a, b): a whole number from a to b. len(v): the bridge that this code builds.
  // gloss: what each line does, in Arabic.
  function puzzle(kind, g, i) {
    var a, b, list, at;
    if (kind === 0) { a = i(2, 5); b = g - a + (i(0, 1) ? 2 : -1); return { learn: ['Adding', 'الجمع', 'Code can add two numbers and use the result at once.', 'الكود يجمع رقمين ويستخدم الناتج فوراً.'],
      code: [['start = ' + a], ['bridge.length = start + ', { s: 'n' }]], gloss: ['البداية تساوي ' + a + '.', 'طول الجسر = البداية + رقمك.'], slots: { n: { num: [0, 14, 1] } }, v: { n: b }, fix: { n: g - a }, len: function (v) { return a + v.n; },
      hint: ['The bridge already has its start. How much is missing to reach the number on the sign?', 'الجسر لديه بداية. كم ينقص ليصل إلى الرقم على اللافتة؟'] }; }
    if (kind === 1) return { learn: ['Loop', 'حلقة تكرار', 'Repeat runs a line many times. Each time it adds the same piece.', 'التكرار ينفّذ السطر مرات كثيرة، ويضيف القطعة نفسها كل مرة.'],
      code: [['# one tile is 2 m'], ['repeat ', { s: 'n' }, ' times:'], ['    bridge.add_tile()']], gloss: ['البلاطة الواحدة طولها 2 م.', 'كرّر هذا العدد من المرات.', 'أضف بلاطة إلى الجسر.'], slots: { n: { num: [0, 9, 1] } }, v: { n: 1 }, fix: { n: g / 2 }, len: function (v) { return v.n * 2; },
      hint: ['Each tile covers 2 m of the gap. Count in twos.', 'كل بلاطة تغطي 2 م من الفجوة. عُدّ اثنين اثنين.'] };
    if (kind === 2) return { learn: ['Multiplying', 'الضرب', 'In code the star * means multiply.', 'في الكود علامة * تعني الضرب.'],
      code: [['plank = 3'], ['bridge.length = plank * ', { s: 'n' }]], gloss: ['طول اللوح 3 م.', 'طول الجسر = اللوح × رقمك.'], slots: { n: { num: [0, 6, 1] } }, v: { n: 1 }, fix: { n: g / 3 }, len: function (v) { return v.n * 3; },
      hint: ['How many planks of 3 m fit into the gap?', 'كم لوحاً بطول 3 م يملأ الفجوة؟'] };
    if (kind === 3) { list = [g - 3, g + 2, g - 5, g + 4]; at = i(0, 3); list[at] = g; return { learn: ['List', 'قائمة', 'A list keeps many values. The first one is number 0.', 'القائمة تحفظ قيماً كثيرة. وأول قيمة رقمها 0.'],
      code: [['sizes = [' + list.join(', ') + ']'], ['bridge.length = sizes[', { s: 'n' }, ']']], gloss: ['قائمة فيها أربعة أطوال.', 'خذ من القائمة الطول الذي في هذا المكان.'], slots: { n: { num: [0, 3, 1] } }, v: { n: (at + 1) % 4 }, fix: { n: at }, len: function (v) { return list[v.n]; },
      hint: ['Find the right size in the list. Remember where computers start to count!', 'جد الطول الصحيح في القائمة. تذكّر من أين يبدأ الحاسوب العد!'] }; }
    if (kind === 4) { a = i(4, 9); b = a + i(1, 5); return { learn: ['Comparing', 'المقارنة', '< asks: is it smaller? > asks: is it bigger? == asks: is it the same?', '< تسأل: هل هو أصغر؟ > تسأل: هل هو أكبر؟ == تسأل: هل هما متساويان؟'],
      code: [['power = ' + a], ['if power ', { s: 'n' }, ' ' + b + ':'], ['    bridge.length = ' + g]], gloss: ['الطاقة تساوي ' + a + '.', 'إذا كانت هذه المقارنة صحيحة:', 'اجعل طول الجسر ' + g + '.'], slots: { n: { pick: ['>', '==', '<'] } }, v: { n: '>' }, fix: { n: '<' }, len: function (v) { return v.n === '<' ? g : 0; },
      hint: ['Read it aloud with the real numbers. Which sign makes the sentence true?', 'اقرأ السطر بصوت عالٍ مع الأرقام. أي علامة تجعل الجملة صحيحة؟'] }; }
    if (kind === 5) return { learn: ['And, or', 'و ، أو', '"and" needs both to be True. "or" needs only one.', '"and" تحتاج أن يكون الاثنان صحيحين. "or" يكفيها واحد.'],
      code: [['key = True'], ['card = False'], ['if key ', { s: 'n' }, ' card:'], ['    bridge.length = ' + g]], gloss: ['المفتاح موجود.', 'البطاقة غير موجودة.', 'إذا تحقق هذا الشرط:', 'اجعل طول الجسر ' + g + '.'], slots: { n: { pick: ['and', 'or'] } }, v: { n: 'and' }, fix: { n: 'or' }, len: function (v) { return v.n === 'or' ? g : 0; },
      hint: ['You have the key, but no card. Which word is happy with just one of them?', 'لديك المفتاح لكن لا بطاقة. أي كلمة يكفيها واحد منهما؟'] };
    if (kind === 6) { list = ['BUG', 'CODE', 'ROBOT', 'LASER'][i(0, 3)]; return { learn: ['Length of a text', 'طول النص', 'len() counts the letters of a word.', 'len() تعدّ حروف الكلمة.'],
      code: [['word = "' + list + '"'], ['bridge.length = len(word) + ', { s: 'n' }]], gloss: ['كلمة محفوظة كنص.', 'طول الجسر = عدد حروف الكلمة + رقمك.'], slots: { n: { num: [0, 12, 1] } }, v: { n: 0 }, fix: { n: g - list.length }, len: function (v) { return list.length + v.n; },
      hint: ['Count the letters of the word first. How much is still missing?', 'عُدّ حروف الكلمة أولاً. كم ينقص بعد ذلك؟'] }; }
    a = i(2, 4); return { learn: ['While loop', 'حلقة طالما', 'While repeats as long as its question is true, then it stops.', 'while تكرر طالما الشرط صحيح، ثم تتوقف.'],
      code: [['length = 0'], ['while length < ', { s: 'n' }, ':'], ['    length = length + 1'], ['bridge.length = length']], gloss: ['يبدأ الطول من 0.', 'طالما الطول أصغر من هذا الرقم:', 'زِد الطول 1.', 'اجعل طول الجسر يساوي الطول.'], slots: { n: { num: [0, 14, 1] } }, v: { n: a }, fix: { n: g }, len: function (v) { return v.n; },
      hint: ['The loop stops when length reaches this number. Where should it stop?', 'تتوقف الحلقة عندما يصل الطول إلى هذا الرقم. أين يجب أن تتوقف؟'] };
  }

  var LOOKS = [['#35d6ff', '#ff5a9d'], ['#ffb03a', '#ff4a4a'], ['#7dff8a', '#ff7a2b'], ['#c08bff', '#4cf0ff'], ['#ff7ad9', '#ffd23f'], ['#48ffd0', '#ff5a5a']];
  function mystery(seed) {
    var r = dice(seed), i = function (a, b) { return a + Math.floor(r() * (b - a + 1)); }, kind = i(0, 7), g = kind === 1 ? 2 * i(4, 6) : kind === 2 ? 3 * i(3, 4) : i(8, 13), q = puzzle(kind, g, i), look = LOOKS[i(0, LOOKS.length - 1)];
    var bag = PARTS.slice(), els = [F(-3, 6)], z = 6, n, x, gap = 0;
    for (n = 0; n < 5; n++) {
      if (n === 2) { els.push(F(z, z + 8), K.check(0, z + 1), K.term('a', 2, 0, z + 4)); gap = z + 8; z = gap + g; els.push(F(z, z + 3), K.sign(g + ' m', 0, 3.2, gap + g / 2), K.coin(0, .8, gap + g / 2)); z += 3; }
      x = bag.splice(i(0, bag.length - 1), 1)[0](z, r, r() < .5 ? 1 : -1); els.push(K.check(0, z - 1)); els = els.concat(x[0]); z += x[1];
    }
    els.push(F(z, z + 4)); z += 4;
    var ok = function (v) { return q.len(v) === g; };
    return { id: 'mystery', seed: seed, name: ['Mystery Room', 'الغرفة الغامضة'], len: Math.round(z * 10) / 10, a: look[0], b: look[1], learn: q.learn, v: q.v, song: C.LEVELS.filter(function (l) { return !l.boss; })[i(0, 19)].id,
      intro: ['A brand new room. Nobody has ever seen it before.', 'غرفة جديدة تماماً. لم يرها أحد من قبل.'], gloss: { a: q.gloss },
      make: function (v) { var e = els.map(function (p) { return Object.assign({}, p); }), l = Math.min(q.len(v), g + 2); if (l > 0) e.push(F(gap, gap + l, 0, { w: 2.4, h: .4, id: 'bridge', code: 1 })); return e; },
      terms: { a: { look: [0, 0, gap + g / 2], code: q.code, slots: q.slots, fix: q.fix, ok: ok,
        say: function (v) { var l = q.len(v); return l > g ? ['CRASH! ' + l + ' m is too long for this gap.', 'اصطدام! ' + l + ' م أطول من الفجوة.'] : l ? ['The bridge is ' + l + ' m. You would land in the lava.', 'طول الجسر ' + l + ' م. ستسقط في الحمم.'] : ['No bridge at all. The code never built it.', 'لا يوجد جسر. الكود لم يبنه.']; },
        hint: [q.hint, q.learn.slice(2)] } } };
  }
  C.mystery = mystery;
  if (typeof module !== 'undefined') module.exports = mystery;
})(this);
