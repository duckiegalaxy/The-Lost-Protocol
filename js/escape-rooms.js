/*
 * Module: Escape the Facility, more rooms, the five guardians and the prologue
 * Adds to js/escape-core.js. Nothing is drawn here, so js/escape-core.test.js can play it all.
 */
(function (root) {
  'use strict';
  var C = typeof module !== 'undefined' ? require('./escape-core.js') : root.TLP_ESCAPE, K = C.kit;
  var P = K.P, F = K.F, M = K.M, laser = K.laser, wallLaser = K.wallLaser, drone = K.drone, bug = K.bug, coin = K.coin, check = K.check, term = K.term, gate = K.gate, sign = K.sign, spikes = K.spikes, spear = K.spear, press = K.press;

  var NEW = {
    spikes: { name: ['Spike Corridor', 'ممر الأشواك'], len: 62, a: '#ff8a4c', b: '#ff3f5e',
      intro: ['Spikes in the floor, spears in the walls. And one field that never sleeps.', 'أشواك في الأرض ورماح في الجدران. وحقل لا ينام أبداً.'],
      learn: ['True and False', 'صح وخطأ', 'A Boolean has only two values, True or False. Like a light switch.', 'القيمة المنطقية لها حالتان فقط: True أو False. مثل مفتاح الضوء.'],
      v: { nap: 'False' }, fix: { a: { nap: 'True' } },
      make: function (v) { return [F(-3, 42), spikes(5, { per: 2.4, duty: .45 }), spikes(9, { per: 2.4, duty: .45, ph: .5 }), check(0, 11.5), spear(14.5, -1, { per: 2.6, duty: .5 }), spear(18, 1, { per: 2.6, duty: .5 }), check(0, 20.5), term('a', 2, 0, 23), spikes(33, { d: 12, on: v.nap !== 'True' }),
        P(0, .4, 44.4, 2.8, 2.6, { move: M('x', 1.6, 3.6) }), F(47, 62), check(0, 48), spear(51.5, -1, { per: 2.4, duty: .5 }), spear(54, 1, { per: 2.4, duty: .5, ph: .5 }), spikes(57.5, { per: 2.2, duty: .45 }),
        coin(0, .8, 7), coin(2, .8, 14.5), coin(-2, .8, 33), coin(0, 1.4, 44.4), coin(-2, .8, 54)]; },
      terms: { a: { look: [0, 0, 33], code: [['spikes.asleep = ', { s: 'nap' }]], slots: { nap: { pick: ['False', 'True', '"maybe"'] } },
        ok: function (v) { return v.nap === 'True'; },
        say: function (v) { return v.nap === '"maybe"' ? ['Maybe? The spikes are half asleep and very grumpy.', 'ربما؟ الأشواك نصف نائمة ومزاجها سيئ.'] : ['asleep is False, so they are wide awake.', 'القيمة False، أي أنها مستيقظة تماماً.']; },
        hint: [['Is it true that you want them asleep?', 'هل صحيح أنك تريدها نائمة؟'], ['Choose True.', 'اختر True.']] } } },

    belt: { name: ['Runaway Belt', 'السير الهارب'], len: 64, a: '#ffc23a', b: '#ff6a2a',
      intro: ['This moving floor runs backwards. Run as fast as you like, you stay here.', 'هذه الأرضية تتحرك للخلف. اركض كما تشاء، ستبقى مكانك.'],
      learn: ['Negative number', 'رقم سالب', 'A minus sign turns things around. -8 goes back, 8 goes forward.', 'علامة السالب تعكس الاتجاه. ‎-8 للخلف و 8 للأمام.'],
      v: { s: -8 }, fix: { a: { s: 4 } },
      make: function (v) { return [F(-3, 8), F(10.4, 18), drone(0, .35, 14, M('x', 2.4, 3)), check(0, 11.4), check(0, 16.4), term('a', 2, 0, 17), F(18, 40, 0, { belt: v.s, code: 1, id: 'belt' }), laser(26), laser(33, { per: 2.4, duty: .5 }), F(40, 45), check(0, 41.5), F(47.6, 64), spear(52, 1, { per: 2.6, duty: .5 }), spikes(56.5, { per: 2.4, duty: .45 }), bug(0, 0, 60, M('x', 2.2, 3)),
        coin(0, 1.8, 9.2), coin(-2, .8, 22), coin(2, .8, 29.5), coin(0, 1.9, 46.3), coin(-2, .8, 54)]; },
      terms: { a: { look: [0, 0, 28], code: [['belt.speed = ', { s: 's' }]], slots: { s: { num: [-8, 12, 4] } },
        ok: function (v) { return v.s === 4 || v.s === 8; },
        say: function (v) { return v.s > 8 ? ['WHEEE! Too fast. You would fly through the wall.', 'ويييي! سريع جداً. ستطير عبر الجدار.'] : v.s === 0 ? ['Zero means it stands still, and the safety lock hates that.', 'الصفر يعني أنه متوقف، وقفل الأمان لا يحب ذلك.'] : ['The number is below zero, so it still runs backwards.', 'الرقم أقل من صفر، لذلك ما زال يتحرك للخلف.']; },
        hint: [['Which numbers are bigger than zero, but not wild?', 'أي الأرقام أكبر من الصفر لكن ليست كبيرة جداً؟'], ['Try 4.', 'جرّب 4.']] } } },

    pass: { name: ['Say the Password', 'قل كلمة السر'], len: 60, a: '#ff7ad9', b: '#8f5bff',
      intro: ['A talking door. It wants two words, joined together.', 'باب يتكلم. يريد كلمتين ملتصقتين معاً.'],
      learn: ['Text', 'نص', 'Text lives between quote marks. A plus sign glues two texts together.', 'النص يعيش بين علامتي اقتباس. وعلامة + تلصق نصين معاً.'],
      v: { x: '"PIZZA"', y: '"CHEESE"' }, fix: { a: { x: '"OPEN"', y: '"SESAME"' } },
      make: function (v) { return [F(-3, 5), P(-1.6, .6, 7.6, 2.6, 2.6, { fall: 1 }), P(1.6, 1.2, 11, 2.6, 2.6, { fall: 1 }), F(13.8, 32, 1), sign('OPEN SESAME', 0, 6.4, 24), check(1, 15), spikes(18, { y: 1, per: 2.4, duty: .45 }), check(1, 20), term('a', 2, 1, 23), gate('g1', 27, v.x + v.y === '"OPEN""SESAME"', 1), check(1, 29.5), P(0, 1.4, 34.6, 2.8, 2.6, { move: M('x', 2, 3.4) }), P(0, 1.8, 38.6, 2.8, 2.6, { move: M('x', 2, 3.4, .5) }), F(41.6, 60, 1), check(1, 43), spear(47, -1, { y: 1, per: 2.4, duty: .5 }), spear(50, 1, { y: 1, per: 2.4, duty: .5, ph: .5 }), laser(54.5, { y: 1.55 }),
        coin(-1.6, 1.5, 7.6), coin(1.6, 2.1, 11), coin(0, 2.4, 34.6), coin(0, 2.8, 38.6), coin(2, 1.8, 47)]; },
      terms: { a: { look: [0, 3, 26], code: [['password = ', { s: 'x' }, ' + ', { s: 'y' }], ['door.say(password)']], slots: { x: { pick: ['"PIZZA"', '"OPEN"', '"CLOSE"'] }, y: { pick: ['"CHEESE"', '"SESAME"', '"PLEASE"'] } },
        ok: function (v) { return v.x === '"OPEN"' && v.y === '"SESAME"'; },
        say: function (v) { return v.x === '"PIZZA"' ? ['The door is hungry now. Still shut.', 'الباب جائع الآن. وما زال مغلقاً.'] : v.y === '"PLEASE"' ? ['Very polite. The door smiles, and stays shut.', 'مهذب جداً. ابتسم الباب وبقي مغلقاً.'] : ['Wrong words. The door yawns.', 'كلمات خاطئة. الباب يتثاءب.']; },
        hint: [['Somebody wrote it high on the wall.', 'كتبها أحدهم في أعلى الجدار.'], ['"OPEN" + "SESAME"', 'اختر "OPEN" ثم "SESAME": افتح يا سمسم.']] } } },

    press: { name: ['Crusher Street', 'شارع المكابس'], len: 66, a: '#ff5c5c', b: '#ffd23f',
      intro: ['Giant hammers. Their loop says: smash while someone is below.', 'مطارق عملاقة. حلقتها تقول: اضرب طالما أحدهم بالأسفل.'],
      learn: ['While loop', 'حلقة طالما', 'While repeats as long as its question is true. Then it stops.', 'while تكرر طالما الشرط صحيح، ثم تتوقف.'],
      v: { act: 'smash()' }, fix: { a: { act: 'wait()' } },
      make: function (v) { var o = { rule: 1, near: v.act !== 'wait()', far: false };
        return [F(-3, 46), press(5, { per: 3, duty: .4 }), press(10, { per: 3, duty: .4, ph: .5 }), check(0, 14), spear(17, 1, { per: 2.6, duty: .5 }), check(0, 19.5), term('a', 2, 0, 22), press(28, o), press(33, o), press(38, o), spikes(43, { per: 2.4, duty: .45 }), P(-1.5, .5, 48.2, 2.6, 2.4, { fall: 1 }), P(1.5, 1, 51.6, 2.6, 2.4, { fall: 1 }), F(54, 66), check(0, 55), press(59, { per: 2.6, duty: .45 }), laser(62.6),
          coin(0, .8, 7.5), coin(-2, .8, 17), coin(0, .8, 35.5), coin(-1.5, 1.3, 48.2), coin(1.5, 1.8, 51.6)]; },
      terms: { a: { look: [0, 2, 33], code: [['while robot.is_under:'], ['    hammer.', { s: 'act' }]], slots: { act: { pick: ['smash()', 'wait()', 'sing()'] } },
        ok: function (v) { return v.act === 'wait()'; },
        say: function (v) { return v.act === 'sing()' ? ['LA LA BOOM! It sings while it smashes.', 'لا لا بووم! يغني وهو يضرب.'] : ['BOOM. It still smashes whoever is below.', 'بووم. ما زال يضرب من يقف أسفله.']; },
        hint: [['What should a kind hammer do while you are below it?', 'ماذا تفعل المطرقة اللطيفة عندما تكون أسفلها؟'], ['Choose wait().', 'اختر wait().']] } } },

    odd: { name: ['Odd One Out', 'الفردي والزوجي'], len: 64, a: '#6dff8a', b: '#ff4d8d', half: 8,
      intro: ['Numbered tiles. The odd ones are full of spikes.', 'بلاطات مرقمة. الفردية منها مليئة بالأشواك.'],
      learn: ['Remainder', 'باقي القسمة', '% gives what is left after dividing. Even numbers leave 0, odd numbers leave 1.', '% تعطي باقي القسمة. الأرقام الزوجية باقيها 0 والفردية 1.'],
      v: { r: 1 }, fix: { a: { r: 0 } },
      make: function (v) { var e = [F(-3, 14, 0, { w: 9 }), spikes(6, { w: 9, per: 2.4, duty: .45 }), check(0, 8.5), term('a', 3, 0, 11.5), sign('EVEN', 2, 4, 30), F(46.4, 64), check(0, 48), spear(52, -1, { per: 2.4, duty: .5 }), drone(0, .35, 55.5, M('x', 2.4, 2.8)), spikes(59.5, { per: 2.2, duty: .45 }), coin(2, .8, 22.4), coin(2, .8, 35.6), coin(2, .8, 42.2), coin(0, .8, 53.6), coin(-3, .8, 11)];
        for (var i = 1; i <= 10; i++) { var odd = i % 2, z = 15.8 + (Math.ceil(i / 2) - 1) * 6.6 + (odd ? 0 : 0);
          if (i % 2 === v.r) { e.push(P(odd ? -2.4 : 2, 0, z + 1.6, 2.8, 3.2, { id: 'tile' + i, code: 1, label: String(i) })); if (odd) e.push(spikes(z + 1.6, { x: -2.4, w: 2.8, d: 2.4, on: true })); } }
        for (i = 0; i < 4; i++) e.push(P(2, .2, 20.7 + i * 6.6, 2.2, 1.6, { move: M('y', .5, 3, i / 4) }));
        return e; },
      terms: { a: { look: [0, 0, 30], code: [['for n in 1 to 10:'], ['    if n % 2 == ', { s: 'r' }, ':'], ['        build_tile(n)']], slots: { r: { pick: [0, 1, 2] } },
        ok: function (v) { return v.r === 0; },
        say: function (v) { return v.r === 2 ? ['Nothing leaves 2 when you divide by 2. No tiles at all!', 'لا يوجد باقٍ يساوي 2 عند القسمة على 2. لا بلاطات!'] : ['Those are the odd tiles. Ouch, spikes.', 'هذه البلاطات الفردية. آخ، أشواك.']; },
        hint: [['Divide 4 by 2. How much is left?', 'اقسم 4 على 2. كم يبقى؟'], ['Even numbers leave 0.', 'الأرقام الزوجية باقيها 0.']] } } },

    time: { name: ['Too Fast', 'سريع جداً'], len: 62, a: '#5ad1ff', b: '#ffde59', ceil: 14,
      intro: ['These platforms had too much coffee. Slow them down.', 'هذه المنصات شربت قهوة كثيرة. أبطئها.'],
      learn: ['Delay', 'تأخير', 'A computer is far quicker than you. A wait tells it to take its time.', 'الحاسوب أسرع منك بكثير. أمر الانتظار يجعله يتمهل.'],
      v: { s: 1 }, fix: { a: { s: 4 } },
      make: function (v) { var m = function (x, z, ph) { return P(x, .3, z, 2.8, 2.6, { move: M('x', 3, v.s, ph), code: 1, id: 'swing' + z }); };
        return [F(-3, 16), spear(5, -1, { per: 2.4, duty: .5 }), press(9, { per: 2.6, duty: .4 }), check(0, 12), term('a', 2, 0, 14), m(0, 18.4, 0), m(0, 22.4, .25), m(0, 26.4, .5), m(0, 30.4, .75), F(33, 44, .4), check(.4, 34.5), bug(0, .4, 39, M('x', 2.2, 2.4)), P(0, 1, 46.2, 2.6, 2.4, { fall: 1 }), F(48.6, 62), check(0, 49.8), laser(53, { per: 2, duty: .5 }), spikes(56, { per: 2.2, duty: .45 }), laser(59),
          coin(2, .8, 5), coin(0, 1.2, 22.4), coin(0, 1.2, 30.4), coin(0, 1.8, 46.2), coin(2, .8, 54.6)]; },
      terms: { a: { look: [0, 0, 24], code: [['forever:'], ['    platform.go_left()'], ['    wait( ', { s: 's' }, ' seconds )'], ['    platform.go_right()']], slots: { s: { num: [1, 8, 1] } },
        ok: function (v) { return v.s >= 3 && v.s <= 5; },
        say: function (v) { return v.s > 5 ? ['Now they fell asleep on the way. Wake them up a little.', 'الآن ناموا في الطريق. أيقظهم قليلاً.'] : ['Still far too fast to stand on.', 'ما زالت سريعة جداً للوقوف عليها.']; },
        hint: [['A longer wait makes them calmer. Not too long!', 'انتظار أطول يجعلها أهدأ. لكن ليس كثيراً!'], ['About 4 seconds is good.', 'حوالي 4 ثوانٍ مناسبة.']] } } },

    bits: { name: ['Binary Bridge', 'الجسر الثنائي'], len: 62, a: '#48ffd0', b: '#ff5a5a',
      intro: ['Four switches, only 0 and 1. Together they must make the number on the wall.', 'أربعة مفاتيح، 0 و 1 فقط. معاً يجب أن تصنع الرقم على الجدار.'],
      learn: ['Binary', 'النظام الثنائي', 'Each place is worth double the one after it: 8, 4, 2, 1. Add the places that hold a 1.', 'كل خانة تساوي ضعف التي بعدها: 8، 4، 2، 1. اجمع الخانات التي فيها 1.'],
      v: { p: 0, q: 1, r: 0, s: 0 }, fix: { a: { p: 1, q: 0, r: 1, s: 1 } },
      make: function (v) { var e = [F(-3, 14), spikes(5, { per: 2.2, duty: .45 }), check(0, 8), term('a', 2, 0, 11.5), sign('= 11', 0, 5, 24), sign('8', 0, 2.2, 16.6), sign('4', -3.4, 2.2, 20.2), sign('2', 1.4, 2.2, 21), sign('1', 0, 2.2, 25.4), F(28, 38), check(0, 29.4), spear(32.5, 1, { per: 2.4, duty: .5 }), spear(35, -1, { per: 2.4, duty: .5, ph: .5 }), P(0, .6, 40.6, 2.6, 2.6, { move: M('x', 2.4, 3.2) }), P(0, 1.2, 44.6, 2.6, 2.6, { move: M('x', 2.4, 3.2, .5) }), F(47.4, 62), check(0, 48.6), press(52.5, { per: 2.6, duty: .4 }), laser(56), laser(59, { per: 2, duty: .5 }),
          coin(0, .9, 16.8), coin(1.4, .9, 21), coin(0, .9, 25.2), coin(0, 1.6, 40.6), coin(0, 2.2, 44.6)];
        if (v.p) e.push(P(0, 0, 16.8, 3, 3, { id: 'b8', code: 1, label: '8' })); if (v.q) e.push(P(-3.4, 0, 20.2, 2.6, 2.6, { id: 'b4', code: 1, label: '4' }), spikes(20.2, { x: -3.4, w: 2.6, d: 2.2, on: true })); if (v.r) e.push(P(1.4, 0, 21, 3, 3, { id: 'b2', code: 1, label: '2' })); if (v.s) e.push(P(0, 0, 25.2, 3, 3, { id: 'b1', code: 1, label: '1' })); return e; },
      terms: { a: { look: [0, 0, 21], code: [['# worth  8   4   2   1'], ['bridge = ', { s: 'p' }, ' ', { s: 'q' }, ' ', { s: 'r' }, ' ', { s: 's' }]], slots: { p: { pick: [0, 1] }, q: { pick: [0, 1] }, r: { pick: [0, 1] }, s: { pick: [0, 1] } },
        ok: function (v) { return v.p * 8 + v.q * 4 + v.r * 2 + v.s === 11; },
        say: function (v) { var n = v.p * 8 + v.q * 4 + v.r * 2 + v.s * 1; return ['Your bits make ' + n + '. The wall wants 11.', 'خاناتك تصنع ' + n + '. الجدار يريد 11.']; },
        hint: [['Start with 8. What else do you add to reach the number?', 'ابدأ بـ 8. ماذا تضيف لتصل إلى الرقم؟'], ['8 + 2 + 1, so 1 0 1 1.', '8 + 2 + 1، إذن 1 0 1 1.']] } } },

    sort: { name: ['The Messy Tower', 'البرج الفوضوي'], len: 64, a: '#b18cff', b: '#ffb13d', ceil: 17,
      intro: ['Five blocks in a messy order. Nobody can climb that.', 'خمس كتل بترتيب فوضوي. لا أحد يستطيع تسلقها.'],
      learn: ['Sorting', 'الترتيب', 'Computers love order. A sorted list is much easier to use.', 'الحواسيب تحب النظام. القائمة المرتبة أسهل بكثير.'],
      v: { o: '"messy"' }, fix: { a: { o: '"small to big"' } },
      make: function (v) { var h = v.o === '"small to big"' ? [1, 2, 3, 4, 5] : v.o === '"big to small"' ? [5, 4, 3, 2, 1] : [3, 5, 1, 4, 2], e = [F(-3, 17), spikes(4.5, { per: 2.2, duty: .45 }), spear(8.5, 1, { per: 2.4, duty: .5 }), check(0, 11.5), term('a', 2, 0, 14), F(31.2, 42, 6), check(6, 33), press(37, { y: 6, per: 2.6, duty: .4 }), P(-1.8, 6, 44.2, 2.5, 2.4, { fall: 1 }), P(1.8, 5.4, 47.6, 2.5, 2.4, { fall: 1 }), P(-1.4, 4.8, 51, 2.5, 2.4, { fall: 1 }), F(53.6, 64, 3), check(3, 54.8), laser(57.5, { y: 3.55 }), spikes(60.5, { y: 3, per: 2.2, duty: .45 }),
          coin(-2, .8, 8.5), coin(0, 4.4, 24.4), coin(-1.8, 6.8, 44.2), coin(1.8, 6.2, 47.6), coin(-1.4, 5.6, 51)];
        h.forEach(function (n, i) { e.push(P(0, n * 1.2, 18.6 + i * 2.7, 3.6, 2.4, { h: n * 1.2 + 1.2, id: 'block' + i, code: 1, label: String(n) })); }); return e; },
      terms: { a: { look: [0, 3, 24], code: [['blocks = [3, 5, 1, 4, 2]'], ['blocks.sort( ', { s: 'o' }, ' )']], slots: { o: { pick: ['"messy"', '"big to small"', '"small to big"'] } },
        ok: function (v) { return v.o === '"small to big"'; },
        say: function (v) { return v.o === '"big to small"' ? ['Tidy, but the tallest block is first. That is a wall!', 'مرتب، لكن أطول كتلة في البداية. هذا جدار!'] : ['Still messy. My eyes hurt.', 'ما زالت فوضى. عيناي تؤلمانني.']; },
        hint: [['Stairs begin with the lowest step.', 'السلالم تبدأ بأقل درجة.'], ['Sort them "small to big".', 'رتبها "small to big".']] } } }
  };

  /* ---------- The five guardians ---------- */
  // moves: one row for each phase. W wave, D two waves, L lanes, O rows, R rain. See haz() in js/escape-core.js.
  function boss(k, name, a, b, intro, learn, moves, v, fix, terms, taunt) {
    return { id: 'boss' + (k + 1), name: name, len: 34, a: a, b: b, half: 7, intro: intro, learn: learn, v: v, fix: fix, terms: terms, taunt: taunt,
      boss: { k: k, moves: moves }, open: function (d) { return d.boss.hp <= 0; }, wait: ['boss', 'زعيم'],
      make: function () { return [F(-3, 34, 0, { w: 14 }), check(0, 2), term('a', -4, 0, 9), term('b', 4, 0, 12), term('c', 0, 0, 16), coin(-5, .8, 5), coin(5, .8, 7), coin(-5, .8, 17), coin(5, .8, 19)].map(function (e) { if (e.t === 'term') e.ph = 'abc'.indexOf(e.id); return e; }); } };
  }
  var LOOK = [0, 2, 24];
  function q(code, slots, ok, say, hint) { return { look: LOOK, code: code, slots: slots, ok: ok, say: say, hint: hint }; }
  var BOSS = [
    boss(0, ['The Glitch', 'الخلل'], '#ff4fd8', '#35d6ff', ['A bug that eats code. Dodge, fix the computer, then jump on it!', 'خلل يأكل الكود. تفادَ، أصلح الحاسوب، ثم اقفز عليه!'], ['Variables, loops, if', 'متغيرات وحلقات وشروط', 'You used all three to beat a guardian.', 'استخدمت الثلاثة لهزيمة حارس.'],
      [['W', 'L', 'W'], ['L', 'W', 'R'], ['D', 'L', 'R', 'W']], { shield: 'ON', n: 1, act: 'run_away()' }, { a: { shield: 'OFF' }, b: { n: 3 }, c: { act: 'attack()' } }, {
        a: q([['glitch.shield = ', { s: 'shield' }]], { shield: { pick: ['ON', 'OFF', 'PINK'] } }, function (v) { return v.shield === 'OFF'; }, function (v) { return v.shield === 'PINK' ? ['A lovely pink shield. Still a shield.', 'درع وردي جميل. لكنه ما زال درعاً.'] : ['The shield is still ON.', 'الدرع ما زال ON.']; }, [['You cannot hit it while the shield is up.', 'لا يمكنك ضربه والدرع يعمل.'], ['Turn the shield OFF.', 'اجعل الدرع OFF.']]),
        b: q([['# the shield has 3 layers'], ['repeat ', { s: 'n' }, ' times:'], ['    break_layer()']], { n: { num: [0, 5, 1] } }, function (v) { return v.n === 3; }, function (v) { return v.n > 3 ? ['It broke the shield, and then the computer. Too many.', 'كسر الدرع ثم الحاسوب. كثير جداً.'] : ['Some layers are left.', 'بقيت بعض الطبقات.']; }, [['One repeat for each layer.', 'تكرار واحد لكل طبقة.'], ['Repeat 3 times.', 'كرر 3 مرات.']]),
        c: q([['if glitch.is_tired:'], ['    robot.', { s: 'act' }]], { act: { pick: ['run_away()', 'attack()', 'take_a_nap()'] } }, function (v) { return v.act === 'attack()'; }, function (v) { return v.act === 'take_a_nap()' ? ['Zzz. Not now!', 'ززز. ليس الآن!'] : ['It is tired, and you ran away? Go get it!', 'إنه متعب وأنت هربت؟ اذهب إليه!']; }, [['It is tired. This is your chance.', 'إنه متعب. هذه فرصتك.'], ['Choose attack().', 'اختر attack().']])
      }, ['I eat code for breakfast!', 'آكل الكود على الفطور!']),
    boss(1, ['The Hoarder', 'المكتنز'], '#ffb52e', '#ff5c39', ['It keeps everything and throws it at you. Watch the red circles!', 'يحتفظ بكل شيء ويرميه عليك. انتبه للدوائر الحمراء!'], ['Kinds of data', 'أنواع البيانات', 'Numbers, texts and lists are different kinds of data.', 'الأرقام والنصوص والقوائم أنواع مختلفة من البيانات.'],
      [['R', 'W', 'R'], ['R', 'L', 'R', 'W'], ['R', 'O', 'D', 'R']], { cost: '"ten"', size: 100, act: 'keep' }, { a: { cost: '10' }, b: { size: 0 }, c: { act: 'give_back' } }, {
        a: q([['shield.price = ', { s: 'cost' }], ['robot.pay(shield.price + 5)']], { cost: { pick: ['"ten"', '10', '"10"'] } }, function (v) { return v.cost === '10'; }, function (v) { return v.cost === '"10"' ? ['With quotes it is text. "10" + 5 confuses everyone.', 'مع علامات الاقتباس يصبح نصاً. "10" + 5 يربك الجميع.'] : ['You cannot add 5 to a word.', 'لا يمكنك جمع 5 مع كلمة.']; }, [['Real numbers do not wear quote marks.', 'الأرقام الحقيقية بلا علامات اقتباس.'], ['Use 10 without quotes.', 'استخدم 10 بدون اقتباس.']]),
        b: q([['# leave no room in the bag'], ['bag.size = ', { s: 'size' }]], { size: { num: [0, 100, 25] } }, function (v) { return v.size === 0; }, function (v) { return ['The bag still fits ' + v.size + ' shields.', 'الحقيبة ما زالت تتسع لـ ' + v.size + ' درعاً.']; }, [['Which number means nothing at all?', 'أي رقم يعني لا شيء؟'], ['Set it to 0.', 'اجعلها 0.']]),
        c: q([['for thing in bag:'], ['    ', { s: 'act' }, '(thing)']], { act: { pick: ['keep', 'give_back', 'eat'] } }, function (v) { return v.act === 'give_back'; }, function (v) { return v.act === 'eat' ? ['It ate a shield. Its tummy is now armoured.', 'أكل درعاً. أصبحت معدته مصفحة.'] : ['Keep, keep, keep. That is the problem.', 'احتفظ، احتفظ. هذه هي المشكلة.']; }, [['A hoarder must learn to share.', 'على المكتنز أن يتعلم المشاركة.'], ['Choose give_back.', 'اختر give_back.']])
      }, ['Mine! All of it is MINE!', 'ملكي! كله ملكي!']),
    boss(2, ['The Cipher', 'الشيفرة'], '#8f7bff', '#4cf0ff', ['It writes the wrong code back when you are slow. Fix, then hit it fast!', 'يعيد الكود الخاطئ إذا تأخرت. أصلح ثم اضرب بسرعة!'], ['Lists and maths', 'القوائم والحساب', 'You picked from a list, calculated, and compared.', 'اخترت من قائمة، وحسبت، وقارنت.'],
      [['O', 'W', 'L'], ['O', 'R', 'L', 'W'], ['L', 'O', 'D', 'R']], { i: 0, op: '+', cmp: '<' }, { a: { i: 2 }, b: { op: '*' }, c: { cmp: '==' } }, {
        a: q([['codes = [7, 4, 9]'], ['# the shield needs 9'], ['shield.enter( codes[', { s: 'i' }, '] )']], { i: { pick: [0, 1, 2, 3] } }, function (v) { return v.i === 2; }, function (v) { return v.i === 3 ? ['There is no codes[3]. The list ends before it.', 'لا يوجد codes[3]. القائمة تنتهي قبله.'] : ['That is ' + [7, 4][v.i] + ', not 9.', 'هذا ' + [7, 4][v.i] + ' وليس 9.']; }, [['Counting starts at 0.', 'العد يبدأ من 0.'], ['9 is at place 2.', 'الرقم 9 في الموضع 2.']]),
        b: q([['# the lock wants 12'], ['key = 4 ', { s: 'op' }, ' 3']], { op: { pick: ['+', '-', '*'] } }, function (v) { return v.op === '*'; }, function (v) { return v.op === '+' ? ['4 + 3 is 7. The lock wants 12.', '4 + 3 يساوي 7. القفل يريد 12.'] : ['4 - 3 is 1. The lock wants 12.', '4 - 3 يساوي 1. القفل يريد 12.']; }, [['Four, three times.', 'أربعة، ثلاث مرات.'], ['* means multiply: 4 * 3.', '* تعني الضرب: 4 * 3.']]),
        c: q([['if guess ', { s: 'cmp' }, ' secret:'], ['    shield.unlock()']], { cmp: { pick: ['<', '>', '=='] } }, function (v) { return v.cmp === '=='; }, function () { return ['Close is not enough. The guess must be exactly the secret.', 'القريب لا يكفي. يجب أن يطابق التخمين السر تماماً.']; }, [['Which sign asks: are they the same?', 'أي علامة تسأل: هل هما متساويان؟'], ['Use ==', 'استخدم ==']])
      }, ['You will never decode me.', 'لن تفك شيفرتي أبداً.']),
    boss(3, ['The Echo', 'الصدى'], '#3dffb0', '#ff7ad9', ['It copies every step you take, a moment later. Do not walk in circles!', 'يقلّد كل خطوة منك بعد لحظة. لا تدر في دوائر!'], ['Functions', 'الدوال', 'Define it once, then call it by name.', 'عرّفها مرة واحدة ثم نادها باسمها.'],
      [['D', 'L', 'D'], ['D', 'O', 'R', 'D'], ['D', 'L', 'D', 'O', 'R']], { vol: 100, call: 'louder()', act: 'shout()' }, { a: { vol: 0 }, b: { call: 'quiet()' }, c: { act: 'listen()' } }, {
        a: q([['function quiet():'], ['    echo.volume = ', { s: 'vol' }]], { vol: { num: [0, 100, 25] } }, function (v) { return v.vol === 0; }, function (v) { return ['Volume ' + v.vol + '. My ears! Ears! Ears!', 'الصوت ' + v.vol + '. أذناي! أذناي!']; }, [['A quiet function should make no sound at all.', 'دالة الهدوء لا يجب أن تصدر أي صوت.'], ['Set the volume to 0.', 'اجعل الصوت 0.']]),
        b: q([['function quiet():'], ['    echo.volume = 0'], [''], ['when fight starts:'], ['    ', { s: 'call' }]], { call: { pick: ['louder()', 'quiet()', 'quiet'] } }, function (v) { return v.call === 'quiet()'; }, function (v) { return v.call === 'quiet' ? ['You said its name, but () is what makes it run.', 'ذكرت اسمها، لكن () هي التي تشغّلها.'] : ['LOUDER? LOUDER? LOUDER?', 'أعلى؟ أعلى؟ أعلى؟']; }, [['Call the function you just wrote, with its brackets.', 'نادِ الدالة التي كتبتها، مع القوسين.'], ['Choose quiet().', 'اختر quiet().']]),
        c: q([['while echo.is_talking:'], ['    robot.', { s: 'act' }]], { act: { pick: ['shout()', 'listen()', 'sing()'] } }, function (v) { return v.act === 'listen()'; }, function () { return ['It copied your noise and became stronger.', 'قلّد ضجيجك وأصبح أقوى.']; }, [['An echo with no sound to copy disappears.', 'الصدى بلا صوت يقلّده يختفي.'], ['Choose listen().', 'اختر listen().']])
      }, ['Again! Again! Again!', 'مرة أخرى! أخرى! أخرى!']),
    boss(4, ['The Byte', 'البايت'], '#ff3f5e', '#ffd23f', ['It runs away, and a red wall is right behind you. Fix the code on the way!', 'إنه يهرب، وخلفك جدار أحمر. أصلح الكود في الطريق!'], ['Everything', 'كل شيء', 'Steps, loops, lists, functions and bits. You are a real programmer now.', 'خطوات وحلقات وقوائم ودوال وبتات. أنت مبرمج حقيقي الآن.'],
      [['L', 'D', 'R'], ['O', 'D', 'L', 'R'], ['L', 'D', 'R', 'O', 'D']], { p: 0, q: 1, r: 0, sum: '2', neg: 'not False' }, { a: { p: 1, q: 0, r: 1 }, b: { sum: '10' }, c: { neg: 'not True' } }, {
        a: q([['# worth 4 2 1, make 5'], ['shield.code = ', { s: 'p' }, ' ', { s: 'q' }, ' ', { s: 'r' }]], { p: { pick: [0, 1] }, q: { pick: [0, 1] }, r: { pick: [0, 1] } }, function (v) { return v.p * 4 + v.q * 2 + v.r === 5; }, function (v) { var n = v.p * 4 + v.q * 2 + v.r * 1; return ['Your bits make ' + n + ', not 5.', 'خاناتك تصنع ' + n + ' وليس 5.']; }, [['Look at what each place is worth. Which ones add up to five?', 'انظر إلى قيمة كل خانة. أيها مجموعها خمسة؟'], ['4 + 1, so 1 0 1.', '4 + 1، إذن 1 0 1.']]),
        b: q([['# in binary: 1 + 1'], ['answer = "', { s: 'sum' }, '"']], { sum: { pick: ['2', '10', '11'] } }, function (v) { return v.sum === '10'; }, function (v) { return v.sum === '2' ? ['Binary has no 2. Only 0 and 1.', 'لا يوجد 2 في النظام الثنائي. فقط 0 و 1.'] : ['11 in binary is 3. Too much.', '11 في الثنائي تساوي 3. كثير.']; }, [['After 1, binary runs out of digits and starts a new place.', 'بعد 1 تنتهي الأرقام فتبدأ خانة جديدة.'], ['Two is written 10.', 'الاثنان يُكتب 10.']]),
        c: q([['shield.is_on = ', { s: 'neg' }]], { neg: { pick: ['not False', 'not True'] } }, function (v) { return v.neg === 'not True'; }, function () { return ['not False is True, so the shield is on.', 'not False تعني True، فالدرع يعمل.']; }, [['not flips the answer. You want False.', 'not تعكس الإجابة. أنت تريد False.'], ['not True is False.', 'not True تعني False.']])
      }, ['01001000 01000001! That means HA.', '01001000 01000001! هذا يعني ها.'])
  ];

  /* ---------- More danger in the first rooms ---------- */
  function more(level, f) { var old = level.make; level.make = function (v) { return old(v).concat(f(v)); }; }
  var R = C.LEVELS;
  more(R[2], function () { return [spikes(38, { y: 6, per: 2.6, duty: .4 })]; });
  more(R[4], function () { return [spear(33, 1, { y: 7, per: 2.6, duty: .5 })]; });
  more(R[8], function () { return [spikes(36, { x: 2, w: 4, per: 2.4, duty: .45 })]; });
  more(R[9], function () { return [spear(47.5, 1, { per: 2.4, duty: .5 })]; });
  more(R[10], function () { return [spikes(58, { per: 2.2, duty: .45 })]; });
  more(R[11], function () { return [spikes(40, { per: 2.2, duty: .45 }), spear(44, -1, { per: 2.4, duty: .5 })]; });

  R.forEach(function (l, i) { l.id = 'room' + (i + 1); });
  var N = Object.keys(NEW).map(function (k) { NEW[k].id = k; return NEW[k]; }).concat(BOSS);
  N.forEach(function (l) { for (var k in l.fix) l.terms[k].fix = l.fix[k]; });
  C.OLD = R.map(function (l) { return l.id; }); // the order of the first version, for saved stars
  C.LEVELS = [R[0], R[1], R[2], R[3], BOSS[0], R[4], R[5], NEW.spikes, NEW.belt, BOSS[1], R[6], R[7], R[8], NEW.pass, BOSS[2], R[9], R[10], NEW.press, NEW.odd, BOSS[3], NEW.time, NEW.bits, NEW.sort, R[11], BOSS[4]];

  /* ---------- Zone 6, the virus nest: longer rooms, made of parts that follow each other ----------
   * A part gets the start z, the floor height y and the code values, and gives [pieces, length, climb]. */
  function course(v, parts) {
    var els = [F(-3, 5)], z = 5, y = 0, k = 0;
    parts.forEach(function (p) { if (k++) els.push(check(y, z - 1)); var q = p(z, y, v); els = els.concat(q[0]); z = Math.round((z + q[1]) * 10) / 10; y = Math.round((y + (q[2] || 0)) * 10) / 10; });
    return els.concat([F(z, z + 4, y)]);
  }
  var Z = {
    spears: function (z, y) { return [[F(z, z + 13, y), spear(z + 3, -1, { y: y, per: 2.3, duty: .5 }), spikes(z + 6.4, { y: y, per: 2.2, duty: .45 }), spear(z + 9.8, 1, { y: y, per: 2.3, duty: .5, ph: .5 }), coin(2, y + .8, z + 4.8)], 13]; },
    drones: function (z, y) { return [[F(z, z + 12, y), drone(0, y + .35, z + 3.6, M('x', 2.4, 2.6)), drone(0, y + .35, z + 7.6, M('x', 2.4, 2.6, .5)), coin(-2, y + .8, z + 5.6)], 12]; },
    fields: function (z, y) { return [[F(z, z + 12, y), wallLaser(z + 3.4, { y: y, per: 2.2, duty: .5 }), wallLaser(z + 7.8, { y: y, per: 2.2, duty: .5, ph: .5 }), coin(2, y + .8, z + 5.6)], 12]; },
    hammers: function (z, y) { return [[F(z, z + 13, y), press(z + 3.8, { y: y, per: 2.5, duty: .4 }), press(z + 8.4, { y: y, per: 2.5, duty: .4, ph: .5 }), coin(-2, y + .8, z + 6.1)], 13]; },
    bugs: function (z, y) { return [[F(z, z + 13, y), bug(0, y, z + 3.2, M('x', 2.2, 2.3)), bug(0, y, z + 6.4, M('x', 2.2, 2.3, .33)), bug(0, y, z + 9.6, M('x', 2.2, 2.3, .66)), coin(2, y + .8, z + 8)], 13]; },
    ferry: function (z, y) { return [[P(0, y, z + 3.2, 2.7, 2.4, { move: M('x', 2.2, 3.4) }), P(0, y, z + 7, 2.7, 2.4, { move: M('x', 2.2, 3.4, .5) }), P(0, y, z + 10.8, 2.7, 2.4, { move: M('x', 2.2, 3.4) }), F(z + 14, z + 17, y), coin(0, y + 1, z + 7)], 17]; },
    tiles: function (z, y) { return [[-1.5, 1.5, -1.5, 1.5].map(function (x, i) { return P(x, y, z + 2.4 + i * 3.3, 2.5, 2.3, { fall: 1 }); }).concat([F(z + 14.4, z + 17.4, y), coin(1.5, y + .9, z + 5.7)]), 17.4]; },
    climb: function (z, y) { return [[P(-1.6, y + 1.2, z + 2.6, 2.7, 2.5), P(1.6, y + 2.4, z + 5.8, 2.7, 2.5, { fall: 1 }), P(0, y + 3.6, z + 9.2, 2.7, 2.5, { move: M('x', 1.8, 3.4) }), F(z + 12, z + 16, y + 3.6), coin(1.6, y + 3.3, z + 5.8)], 16, 3.6]; },
    belt: function (z, y) { return [[F(z, z + 14, y, { belt: -2.6 }), laser(z + 4, { y: y + .55 }), laser(z + 9, { y: y + .55, per: 2.2, duty: .5 }), F(z + 14, z + 16, y), coin(2, y + .8, z + 6.5)], 16]; }
  };
  function pc(id, more) { return function (z, y, v) { var q = more ? more(z, y, v) : [[], 0]; return [[F(z, z + 7, y), term(id, 2, y, z + 3.6)].concat(q[0]), 7 + q[1], q[2]]; }; }
  function bridge(g, len, text) { return function (z, y, v) { var l = Math.min(len(v), g + 2), e = [sign(text, 0, y + 3.2, z + 7 + g / 2), F(z + 7 + g, z + 11 + g, y), coin(0, y + .8, z + 7 + g / 2)]; if (l > 0) e.push(F(z + 7, z + 7 + l, y, { w: 2.4, h: .4, id: 'bridge' + z, code: 1 })); return [e, g + 4]; }; }
  function room(name, a, b, intro, learn, v, parts, terms, o) { return Object.assign({ name: name, a: a, b: b, intro: intro, learn: learn, v: v, terms: terms, make: function (w) { return course(w, parts); } }, o); }

  var LAST = {
    fork: room(['Two Choices', 'خياران'], '#ff5fa2', '#ffd23f', ['The virus nest. The code here must choose: this, or else that.', 'عش الفيروس. الكود هنا يجب أن يختار: هذا، وإلا فذاك.'],
      ['If and else', 'إذا وإلا', 'If the question is true, do the first thing. Else, do the other one.', 'إذا كان الشرط صحيحاً نفّذ الأول، وإلا نفّذ الآخر.'], { cmp: '>', up: 'True' },
      [Z.spears, Z.ferry, pc('a', bridge(9, function (v) { return v.cmp === '<' ? 9 : 0; }, 'robot 40 kg')), Z.drones, pc('b', function (z, y, v) { return [[F(z + 7, z + 20, y), spikes(z + 13, { y: y, d: 9, rule: 1, near: v.up !== 'False', far: true })], 13]; }), Z.tiles, Z.hammers], {
        a: { fix: { cmp: '<' }, code: [['if robot.weight ', { s: 'cmp' }, ' 50:'], ['    bridge.open()'], ['else:'], ['    bridge.close()']], slots: { cmp: { pick: ['>', '==', '<'] } }, ok: function (v) { return v.cmp === '<'; },
          say: function (v) { return v.cmp === '==' ? ['You weigh 40, not exactly 50. So else runs, and it closes.', 'وزنك 40 وليس 50 تماماً. فينفّذ else ويُغلق.'] : ['40 is not more than 50. So else runs, and it closes.', '40 ليس أكبر من 50. فينفّذ else ويُغلق.']; }, hint: [['Your robot weighs 40. Make the question true for it.', 'روبوتك وزنه 40. اجعل الشرط صحيحاً له.'], ['40 is smaller than 50.', '40 أصغر من 50.']] },
        b: { fix: { up: 'False' }, code: [['if robot.is_close:'], ['    spikes.up = ', { s: 'up' }], ['else:'], ['    spikes.up = True']], slots: { up: { pick: ['True', 'False'] } }, ok: function (v) { return v.up === 'False'; },
          say: function () { return ['Up when you are close, up when you are far. That is no choice at all.', 'مرفوعة وأنت قريب، ومرفوعة وأنت بعيد. هذا ليس خياراً.']; }, hint: [['What should the spikes do when you come close?', 'ماذا يجب أن تفعل الأشواك عندما تقترب؟'], ['Not up.', 'ليست مرفوعة.']] } }),

    count: room(['Countdown', 'العد التنازلي'], '#5ad1ff', '#ff6a2a', ['A clock that never reaches zero, and stairs that stop too soon.', 'ساعة لا تصل إلى الصفر أبداً، ودرج يتوقف مبكراً.'],
      ['Changing a variable', 'تغيير المتغير', 'time = time - 1 takes the old value, changes it, and saves the new one.', 'time = time - 1 يأخذ القيمة القديمة ويغيّرها ويحفظ الجديدة.'], { op: '+', n: 2 },
      [Z.hammers, Z.tiles, pc('a', function (z, y, v) { return [[F(z + 7, z + 11, y), gate('clock', z + 8, v.op === '-', y)], 4]; }), Z.fields, pc('b', function (z, y, v) { var e = [], i; for (i = 0; i < Math.min(v.n, 7); i++) e.push(P(i % 2 ? 1.2 : -1.2, y + .7 * (i + 1), z + 9.2 + i * 2.9, 2.6, 2.3, { id: 'step' + i, code: 1, label: String(i) })); return [e.concat([F(z + 25.4, z + 29, y + 3.5), coin(1.2, y + 3.7, z + 17.9)]), 22, 3.5]; }), Z.drones, Z.ferry], {
        a: { fix: { op: '-' }, code: [['time = 10'], ['while time > 0:'], ['    time = time ', { s: 'op' }, ' 1'], ['door.open()']], slots: { op: { pick: ['+', '-'] } }, ok: function (v) { return v.op === '-'; },
          say: function () { return ['11, 12, 13... It never reaches zero, so the door waits forever.', '11، 12، 13... لن يصل إلى الصفر، والباب ينتظر إلى الأبد.']; }, hint: [['The loop ends at zero. Which way must time go?', 'تنتهي الحلقة عند الصفر. إلى أين يجب أن يتجه الوقت؟'], ['Down.', 'إلى الأسفل.']] },
        b: { fix: { n: 5 }, code: [['# steps 0, 1, 2, 3, 4'], ['for i in range( ', { s: 'n' }, ' ):'], ['    build_step(i)']], slots: { n: { num: [0, 8, 1] } }, ok: function (v) { return v.n === 5; },
          say: function (v) { return v.n > 5 ? ['Too many steps. The last one hits the ledge.', 'درجات كثيرة. الأخيرة اصطدمت بالحافة.'] : ['The stairs end too early.', 'الدرج ينتهي مبكراً.']; }, hint: [['range starts at 0. Count every number in the note.', 'range تبدأ من 0. عُدّ كل الأرقام في الملاحظة.'], ['0 to 4 are five numbers.', 'من 0 إلى 4 خمسة أرقام.']] } }, { ceil: 18 }),

    tools: room(['The Toolbox', 'صندوق الأدوات'], '#b6ff3a', '#ff4fd8', ['Good tools can be used again and again. These ones got the wrong numbers.', 'الأدوات الجيدة تُستخدم مراراً. لكن هذه حصلت على أرقام خاطئة.'],
      ['Function inputs', 'مدخلات الدالة', 'A function can take a number, work with it, and give back an answer.', 'الدالة تأخذ رقماً وتعمل به ثم تعيد جواباً.'], { h: 5, k: 1 },
      [Z.belt, Z.bugs, pc('a', function (z, y, v) { var e = [F(z + 7, z + 13, y), F(z + 13, z + 18, y + 3.8, { h: 5.2 })]; if (v.h) e.push(P(0, y + v.h, z + 11.6, 3, 2.6, { h: v.h + .6, id: 'box', code: 1, label: String(v.h) })); return [e, 11, 3.8]; }), Z.fields, Z.tiles, pc('b', bridge(12, function (v) { return 6 * v.k; }, '12 m')), Z.spears], {
        a: { fix: { h: 2 }, code: [['function make_box(height):'], ['    build(height)'], [''], ['make_box( ', { s: 'h' }, ' )']], slots: { h: { num: [0, 6, 1] } }, ok: function (v) { return v.h === 2; },
          say: function (v) { return v.h > 2 ? ['A box of ' + v.h + ' m. You cannot jump that high.', 'صندوق ارتفاعه ' + v.h + ' م. لا تستطيع القفز إلى هذا الارتفاع.'] : ['Too low. The ledge is still out of reach.', 'منخفض جداً. الحافة ما زالت بعيدة.']; }, hint: [['The ledge is almost 4 m high. The box should be half way.', 'الحافة ارتفاعها 4 م تقريباً. اجعل الصندوق في منتصف الطريق.'], ['Half of 4.', 'نصف 4.']] },
        b: { fix: { k: 2 }, code: [['function longer(x):'], ['    return x * ', { s: 'k' }], [''], ['bridge.length = longer(6)']], slots: { k: { num: [0, 4, 1] } }, ok: function (v) { return v.k === 2; },
          say: function (v) { return v.k > 2 ? ['CRASH! ' + 6 * v.k + ' m is too long.', 'اصطدام! ' + 6 * v.k + ' م طويل جداً.'] : ['The function gave back ' + 6 * v.k + '. The gap is 12 m.', 'أعادت الدالة ' + 6 * v.k + '. والفجوة 12 م.']; }, hint: [['x is 6 here. What turns 6 into the number on the sign?', 'x هنا تساوي 6. ما الذي يحوّل 6 إلى الرقم على اللافتة؟'], ['Double it.', 'ضاعفه.']] } }, { ceil: 19 }),

    dict: room(['The Secret Map', 'الخريطة السرية'], '#c08bff', '#3dffa2', ['Somebody hid the safe way in a dictionary. The virus hid the rest.', 'أحدهم أخفى الطريق الآمن في قاموس. والفيروس أخفى الباقي.'],
      ['Dictionary', 'قاموس', 'A dictionary keeps pairs. You ask with a word, and it gives you the value.', 'القاموس يحفظ أزواجاً. تسأل بكلمة فيعطيك القيمة.'], { key: '"trap"', sum: 4 },
      [Z.drones, Z.climb, pc('a', function (z, y, v) { var x = v.key === '"safe"' ? -2 : 2, e = [], i; if (v.key !== '"pizza"') for (i = 0; i < 4; i++) { e.push(P(x, y, z + 9 + i * 3.3, 2.7, 2.5, { id: 'way' + i, code: 1 })); if (x > 0) e.push(spikes(z + 9 + i * 3.3, { x: x, y: y, w: 2.7, d: 2, on: true })); } return [e.concat([sign('left', -2, y + 2.8, z + 15), sign('right', 2, y + 2.8, z + 15), F(z + 21, z + 24, y), coin(-2, y + .8, z + 12.3)]), 17]; }), Z.hammers, Z.belt, pc('b', function (z, y, v) { return [[F(z + 7, z + 11, y), gate('sum', z + 8, v.sum === 10, y)], 4]; }), Z.ferry, Z.fields], {
        a: { fix: { key: '"safe"' }, code: [['map = {"trap": "right", "safe": "left"}'], ['path.build( map[', { s: 'key' }, '] )']], slots: { key: { pick: ['"trap"', '"safe"', '"pizza"'] } }, ok: function (v) { return v.key === '"safe"'; },
          say: function (v) { return v.key === '"pizza"' ? ['There is no pizza in this map. Sadly.', 'لا توجد بيتزا في هذه الخريطة. للأسف.'] : ['You asked for the trap, and you got the trap.', 'طلبت الفخ، فحصلت على الفخ.']; }, hint: [['Ask the dictionary for the way that you really want.', 'اطلب من القاموس الطريق الذي تريده حقاً.'], ['The safe one.', 'الطريق الآمن.']] },
        b: { fix: { sum: 10 }, code: [['total = 0'], ['for n in [1, 2, 3, 4]:'], ['    total = total + n'], ['door.code = ', { s: 'sum' }]], slots: { sum: { num: [0, 12, 1] } }, ok: function (v) { return v.sum === 10; },
          say: function (v) { return v.sum === 4 ? ['4 is only the last number. The loop adds all of them.', '4 هو آخر رقم فقط. الحلقة تجمعها كلها.'] : ['The door does not know ' + v.sum + '. Follow the loop step by step.', 'الباب لا يعرف ' + v.sum + '. اتبع الحلقة خطوة خطوة.']; }, hint: [['Be the computer: start at 0 and add each number in the list.', 'كن أنت الحاسوب: ابدأ من 0 واجمع كل رقم في القائمة.'], ['1 + 2 + 3 + 4', 'اجمع 1 + 2 + 3 + 4']] } }, { ceil: 18 })
  };
  // The end of a room depends on its parts; each computer looks at what it changes.
  Object.keys(LAST).forEach(function (id) {
    var l = LAST[id], e = l.make(l.v), f = e[e.length - 1]; l.id = id; l.len = Math.round((f.z + f.d / 2) * 10) / 10; l.liquid = 'void';
    e.forEach(function (t) { if (t.t === 'term') l.terms[t.id].look = [0, t.y + 1, t.z + 10]; });
  });

  // The last fight: the virus makes copies of itself, and the code tells which one is real.
  // copies: for each phase the numbers that the real one can have, those of the copies, and the rule.
  var KING = boss(5, ['The Virus', 'الفيروس'], '#ff2f5e', '#b14dff', ['It copies itself! Three of them, and only one is real. The code knows which.', 'إنه ينسخ نفسه! ثلاثة، وواحد فقط حقيقي. والكود يعرف أيهم.'], ['Filtering', 'التصفية', 'Check every item with one question, and keep the one that fits. That is how virus scanners work.', 'افحص كل عنصر بسؤال واحد واحتفظ بالمناسب. هكذا تعمل برامج مكافحة الفيروسات.'],
    [['W', 'O', 'L'], ['D', 'R', 'L', 'O'], ['D', 'O', 'L', 'R']], { r: 1, cmp: '<', op: '+' }, { a: { r: 0 }, b: { cmp: '>' }, c: { op: '*' } }, {
      a: q([['# the real virus has an even number'], ['for copy in viruses:'], ['    if copy.number % 2 == ', { s: 'r' }, ':'], ['        copy.is_real = True']], { r: { pick: [0, 1, 2] } }, function (v) { return v.r === 0; }, function (v) { return v.r === 2 ? ['Nothing leaves 2 when you divide by 2.', 'لا يوجد باقٍ يساوي 2 عند القسمة على 2.'] : ['Remainder 1 finds the odd ones. Those are the copies.', 'الباقي 1 يجد الأرقام الفردية. وهي النسخ.']; }, [['Divide an even number by 2. What is left over?', 'اقسم رقماً زوجياً على 2. كم يبقى؟'], ['Nothing is left.', 'لا يبقى شيء.']]),
      b: q([['# the real virus is above 10'], ['for copy in viruses:'], ['    if copy.number ', { s: 'cmp' }, ' 10:'], ['        copy.is_real = True']], { cmp: { pick: ['<', '==', '>'] } }, function (v) { return v.cmp === '>'; }, function (v) { return v.cmp === '==' ? ['Exactly 10 is not above 10.', '10 تماماً ليس أكبر من 10.'] : ['Those are below 10. All of them are copies.', 'هذه أصغر من 10. كلها نسخ.']; }, [['The sign is like an arrow. Its thin end points at the smaller side, the 10.', 'العلامة تشبه السهم. طرفها الرفيع يشير إلى الجهة الصغيرة، أي 10.'], ['Bigger than.', 'أكبر من.']]),
      c: q([['# the real virus is 3 times 4'], ['secret = 3 ', { s: 'op' }, ' 4'], ['if copy.number == secret:'], ['    copy.is_real = True']], { op: { pick: ['+', '*', '-'] } }, function (v) { return v.op === '*'; }, function (v) { return v.op === '+' ? ['3 + 4 is 7. That one is a copy.', '3 + 4 يساوي 7. هذه نسخة.'] : ['3 - 4 is below zero. No virus has that number.', '3 - 4 أقل من صفر. لا يوجد فيروس بهذا الرقم.']; }, [['One of these signs makes 7, one goes below zero. Which one makes a bigger number?', 'إحدى العلامات تعطي 7، وأخرى تنزل تحت الصفر. أيها تعطي رقماً أكبر؟'], ['With a star.', 'بنجمة.']])
    }, ['You cannot delete me. I am everywhere!', 'لا يمكنك حذفي. أنا في كل مكان!']);
  KING.boss.copies = [{ yes: [4, 8, 14, 20, 26], no: [3, 7, 9, 15, 21, 33], rule: 'number % 2 == 0' }, { yes: [11, 15, 18, 24, 30], no: [2, 5, 7, 9, 10], rule: 'number > 10' }, { yes: [12], no: [7, 34, 43, 1], rule: 'number == 3 * 4' }];
  KING.make = function () { return [F(-3, 34, 0, { w: 14 }), check(0, 2), term('a', -4.4, 0, 7), term('b', 4.4, 0, 7), term('c', 0, 0, 8.5), coin(-5, .8, 4), coin(5, .8, 4), coin(-5, .8, 18), coin(5, .8, 18)].map(function (e) { if (e.t === 'term') e.ph = 'abc'.indexOf(e.id); return e; }); };
  // The Echo copies the player, The Cipher takes the repair back, and The Byte has to be chased.
  BOSS[3].boss.echo = 2.6; BOSS[2].boss.undo = 10;
  Object.assign(BOSS[4].boss, { chase: true, moves: [['r'], ['r'], ['r']] });
  BOSS[4].make = function (v) {
    var e = course(v, [Z.spears, pc('a'), Z.tiles, Z.fields, pc('b'), Z.hammers, Z.ferry, pc('c'), function (z, y) { return [[F(z, z + 22, y, { w: 14 })], 22]; }]), n = 0;
    return e.filter(function (q) { return q.t !== 'coin' || n++ < 4; });
  };
  BOSS[4].make(BOSS[4].v).forEach(function (q) { if (q.t === 'term') BOSS[4].terms[q.id].look = [0, 1, q.z + 10]; if (q.t === 'plat' && q.w === 14) BOSS[4].len = q.z + q.d / 2 + 4; });
  N.push(KING); KING.id = 'boss6'; for (var kk in KING.fix) KING.terms[kk].fix = KING.fix[kk];
  C.LEVELS = C.LEVELS.concat([LAST.fork, LAST.count, LAST.tools, LAST.dict, KING]);

  /* ---------- Prologue: the night the lights went out ---------- */
  C.PROLOGUE = { id: 'prologue', name: ['The Blackout', 'ليلة الظلام'], len: 132, a: '#5fd8ff', b: '#ff3f6e', city: true, half: 6, ceil: 60, v: {}, terms: {},
    intro: ['Nexus City, tonight.', 'مدينة نيكسس، هذه الليلة.'], learn: ['', '', '', ''],
    make: function () { return [F(-3, 22, 0, { w: 7 }), F(24.4, 36, .6, { w: 6 }), P(0, 1.2, 39.4, 4, 3.4), P(-1.6, 1.9, 43.6, 3.6, 3.2), P(1.2, 2.6, 47.8, 3.6, 3.2), F(50.6, 66, 2), check(2, 52), drone(0, 2.35, 60, M('x', 2.4, 3)), P(0, 2, 68.8, 3.4, 3, { fall: 1 }), P(-1.6, 2, 72.8, 3.4, 3, { fall: 1 }), P(1.6, 2, 76.8, 3.4, 3, { fall: 1 }), F(79.6, 98, 1), check(1, 81), laser(87, { y: 1.55 }), bug(0, 1, 92, M('x', 2.2, 3)), P(0, 1.4, 100.8, 3.2, 3, { fall: 1 }), P(0, 1.8, 104.8, 3.2, 3, { fall: 1 }), F(107.4, 132, 1), check(1, 109),
      coin(0, .8, 10), coin(0, 2, 23.2), coin(0, 2, 39.4), coin(-1.6, 2.7, 43.6), coin(1.2, 3.4, 47.8), coin(0, 2.8, 68.8), coin(1.6, 2.8, 76.8), coin(0, 2.2, 100.8), coin(0, 1.8, 116)]; },
    // What to press, shown just before it is needed: keyboard, then touch.
    tips: [[-9, 'Arrow keys or W A S D to run', 'الأسهم أو W A S D للركض', 'Left stick: run', 'العصا اليسرى: اركض'], [17, 'Space to jump. Hold it to jump higher.', 'المسافة للقفز. اضغط مطولاً لتقفز أعلى.', 'Big button: jump. Hold it to jump higher.', 'الزر الكبير: اقفز. اضغط مطولاً لتقفز أعلى.'], [54, 'Wait for the drone to pass, then run', 'انتظر مرور الطائرة ثم اركض', 'Wait for the drone to pass, then run', 'انتظر مرور الطائرة ثم اركض'], [82.5, 'Jump over the laser', 'اقفز فوق الليزر', 'Jump over the laser', 'اقفز فوق الليزر'], [88, 'A bug! Jump on it, or press F to dash into it.', 'حشرة! اقفز عليها أو اضغط F لتندفع نحوها.', 'A bug! Jump on it, or dash with the small button.', 'حشرة! اقفز عليها أو اندفع بالزر الصغير.']]
  };
})(this);
