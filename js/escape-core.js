/*
 * Module: Escape the Facility, rules
 * Levels, code puzzles and movement, with no drawing, so js/escape-core.test.js
 * can play every level in Node. x is right, y is up, z is forward.
 * Each level's make(v) builds the room from the values in its code, so changing
 * the code changes the room. js/pages/escape.js draws it.
 */
(function (root) {
  'use strict';
  var R = .36, TALL = 1.35, SPEED = 5.8, JUMP = 10.9, GRAV = 27, LAVA = -1.6;

  /* ---------- Room pieces ---------- */
  // Solid with its top at y. o: h height, move {ax, amp, per, ph}, fall, belt, id.
  function P(x, y, z, w, d, o) { return Object.assign({ t: 'plat', x: x, y: y, z: z, w: w, d: d, h: .8 }, o); }
  function F(a, b, y, o) { o = o || {}; return P(o.x || 0, y || 0, (a + b) / 2, o.w || 6, b - a, Object.assign({ h: 1.4 }, o)); }
  function M(ax, amp, per, ph) { return { ax: ax, amp: amp, per: per, ph: ph || 0 }; }
  function laser(z, o) { return Object.assign({ t: 'laser', x: 0, y: .55, z: z, w: 6, h: .22, d: .22 }, o); }
  function wallLaser(z, o) { return laser(z, Object.assign({ y: 0, h: 4, wall: true }, o)); }
  function drone(x, y, z, move) { return { t: 'drone', x: x, y: y, z: z, w: .9, h: .8, d: .9, move: move }; }
  function bug(x, y, z, move) { return { t: 'bug', x: x, y: y, z: z, w: 1, h: .8, d: 1, move: move }; }
  function coin(x, y, z) { return { t: 'coin', x: x, y: y, z: z }; }
  function key(id, x, y, z, color) { return { t: 'key', id: id, x: x, y: y, z: z, color: color }; }
  function pad(x, y, z, power) { return { t: 'pad', x: x, y: y, z: z, power: power }; }
  function check(y, z, x) { return { t: 'check', x: x || 0, y: y, z: z }; }
  function term(id, x, y, z) { return { t: 'term', id: id, x: x, y: y, z: z, w: 1.8, d: .8, h: 2.3 }; }
  function gate(id, z, open, y) { return { t: 'gate', id: id, x: 0, y: (y || 0) + 5, z: z, w: 30, h: 5, d: .5, open: open }; }
  function sign(text, x, y, z) { return { t: 'sign', text: text, x: x, y: y, z: z }; }

  // Traps: spikes come out of the floor, spears out of a side wall (s: -1 left, 1 right), and a press falls from above.
  // per, duty and ph: when they are out. on: always out or never. rule: see lit().
  function spikes(z, o) { return Object.assign({ t: 'trap', k: 'floor', x: 0, y: 0, z: z, w: 6, h: .7, d: 1.6 }, o); }
  function spear(z, s, o) { return Object.assign({ t: 'trap', k: 'wall', s: s, x: s * 3.6, y: 0, z: z, w: 6.8, h: 1.7, d: 1.1 }, o); }
  function press(z, o) { return Object.assign({ t: 'trap', k: 'press', x: 0, y: 0, z: z, w: 6, h: 3, d: 2.2 }, o); }

  /* ---------- Levels ----------
   * terms: one entry per computer. code: lines made of text and {slot} parts.
   * slots: num [min, max, step] or pick [options]. ok(v): is it fixed. say(v): what a wrong answer did. */
  var LEVELS = [
    { name: ['Wake Up', 'الاستيقاظ'], len: 44, a: '#35d6ff', b: '#ff4d6d',
      intro: ['You wake up in the dark. Every door is locked, and the code that runs them is broken.', 'تستيقظ في الظلام. كل الأبواب مغلقة، والكود الذي يشغّلها معطّل.'],
      learn: ['Variable', 'متغيّر', 'A name that keeps a value. Change the value and the world changes.', 'اسم يحفظ قيمة. غيّر القيمة فيتغيّر العالم.'],
      v: { door: '"closed"' },
      make: function () { return [F(-3, 9), F(11.5, 19), P(0, 1, 22.4, 4, 3.4), F(26, 44), check(0, 28), term('a', 1.8, 0, 36),
        coin(0, .8, 5), coin(0, 1.9, 10.2), coin(0, 1.8, 22.4), coin(-2, .8, 31), coin(2, .8, 31)]; },
      terms: { a: { look: [0, 2, 44], code: [['door = ', { s: 'door' }]], slots: { door: { pick: ['"closed"', '"open"', '"banana"'] } },
        ok: function (v) { return v.door === '"open"'; },
        say: function (v) { return v.door === '"banana"' ? ['The door is now a banana. Tasty, but still shut.', 'أصبح الباب موزة. لذيذ، لكنه ما زال مغلقاً.'] : ['The door still says closed.', 'ما زال الباب مغلقاً.']; },
        hint: [['The variable door keeps one word. Which word lets you out?', 'المتغير door يحفظ كلمة واحدة. أي كلمة تخرجك؟'], ['Set door to "open".', 'اجعل door تساوي "open".']] } } },

    { name: ['The Broken Bridge', 'الجسر المكسور'], len: 50, a: '#ffb03a', b: '#ff5a2a',
      intro: ['Careful, that is lava. The bridge ahead is far too short.', 'احذر، هذه حمم. الجسر أمامك قصير جداً.'],
      learn: ['Number', 'رقم', 'Code can measure the world. A number sets how long, how high or how fast.', 'الكود يقيس العالم. الرقم يحدد الطول والارتفاع والسرعة.'],
      v: { bridge: 2 },
      make: function (v) { var e = [F(-3, 6), P(0, 0, 9, 2.8, 2.8), P(-2.4, .6, 13, 2.8, 2.8), P(1.4, 1.1, 16.8, 2.8, 2.8), F(20, 28), check(0, 22), term('a', 2, 0, 25.5), F(38, 50),
        sign('10 m', 0, 3.2, 33), coin(0, .9, 9), coin(-2.4, 1.5, 13), coin(1.4, 2, 16.8), coin(0, .8, 33), coin(0, .8, 42)];
        if (v.bridge) e.push(F(28, 28 + v.bridge, 0, { w: 2.4, h: .4, id: 'bridge', code: 1 })); return e; },
      terms: { a: { look: [0, 0, 33], code: [['bridge.length = ', { s: 'bridge' }]], slots: { bridge: { num: [0, 14, 1] } },
        ok: function (v) { return v.bridge === 10; },
        say: function (v) { return v.bridge > 10 ? ['CRASH! Too long. The bridge hit the other side.', 'اصطدام! الجسر طويل جداً وضرب الجهة الأخرى.'] : ['Still too short. You would land in the lava.', 'ما زال قصيراً. ستسقط في الحمم.']; },
        hint: [['Look at the glowing sign over the gap.', 'انظر إلى اللافتة المضيئة فوق الفجوة.'], ['The gap is 10 m, so the length is 10.', 'الفجوة 10 أمتار، إذن الطول 10.']] } } },

    { name: ['Stair Factory', 'مصنع السلالم'], len: 62, a: '#8f7bff', b: '#ff5fd0', ceil: 15,
      intro: ['This machine builds stairs. Somebody told it to build only one.', 'هذه الآلة تبني السلالم. لكن أحدهم أمرها ببناء درجة واحدة.'],
      learn: ['Loop', 'حلقة تكرار', 'Repeat runs the same line many times, so you write it only once.', 'التكرار ينفّذ السطر مرات كثيرة، فتكتبه مرة واحدة.'],
      v: { n: 1 },
      make: function (v) { var e = [F(-3, 5), P(0, 0, 8.6, 3.2, 3, { move: M('x', 2, 4) }), F(12, 20), check(0, 14), term('a', 2, 0, 18), F(33, 43, 6), check(6, 35), P(0, 6, 45.6, 2.6, 2.4, { fall: 1 }), P(-2, 6, 49, 2.6, 2.4, { fall: 1 }), P(1, 6, 52.4, 2.6, 2.4, { fall: 1 }), F(55, 62, 6),
        sign('x 5', -3.2, 4.5, 27), coin(0, 1, 8.6), coin(0, 4.4, 26.6), coin(0, 6.8, 38), coin(-2, 6.8, 49), coin(1, 6.8, 52.4)];
        for (var i = 1; i <= v.n; i++) e.push(P(0, i * 1.2, 19.4 + i * 2.4, 3.4, 2.2, { id: 'step' + i, code: 1 })); return e; },
      terms: { a: { look: [0, 3, 27], code: [['repeat ', { s: 'n' }, ' times:'], ['    build_step()']], slots: { n: { num: [0, 8, 1] } },
        ok: function (v) { return v.n === 5; },
        say: function (v) { return v.n > 5 ? ['Too many! The stairs went through the ledge.', 'كثير جداً! السلالم اخترقت الحافة.'] : ['Not enough steps to reach the ledge.', 'الدرجات لا تكفي للوصول إلى الحافة.']; },
        hint: [['Each repeat builds one step. The sign on the wall counts them.', 'كل تكرار يبني درجة. اللافتة على الجدار تعدّها.'], ['Repeat 5 times.', 'كرّر 5 مرات.']] } } },

    { name: ['Laser Hall', 'قاعة الليزر'], len: 64, a: '#39ff9c', b: '#ff2f5e',
      intro: ['The security lasers think you are the enemy. Their rule is backwards.', 'أشعة الأمن تظنك العدو. قاعدتها معكوسة.'],
      learn: ['If and else', 'إذا وإلا', 'If asks a question. One answer runs the first line, the other runs else.', 'إذا تطرح سؤالاً. إجابة تنفّذ السطر الأول، والأخرى تنفّذ else.'],
      v: { near: 'ON', far: 'OFF' },
      make: function (v) { var o = { near: v.near === 'ON', far: v.far === 'ON', rule: 1 };
        return [F(-3, 14), laser(6), laser(10.5, { per: 2.2, duty: .5 }), F(16.5, 44), check(0, 18), term('a', 2, 0, 23), wallLaser(29, o), wallLaser(34, o), wallLaser(39, o), F(47, 64), check(0, 48.5), wallLaser(53, { per: 2.6, duty: .5 }), wallLaser(58, { per: 2.6, duty: .5, ph: .5 }),
          coin(0, 1.7, 6), coin(0, .8, 12.5), coin(-2, .8, 36.5), coin(0, 1.9, 45.5), coin(0, .8, 55.5)]; },
      terms: { a: { look: [0, 2, 31], code: [['if robot.is_near:'], ['    laser = ', { s: 'near' }], ['else:'], ['    laser = ', { s: 'far' }]], slots: { near: { pick: ['ON', 'OFF'] }, far: { pick: ['ON', 'OFF'] } },
        ok: function (v) { return v.near === 'OFF'; },
        say: function () { return ['Zap! The lasers still fire when you get near.', 'زاب! ما زال الليزر يعمل عندما تقترب.']; },
        hint: [['Read it aloud: if the robot is near, laser is ON. Do you want that?', 'اقرأها بصوت عالٍ: إذا اقترب الروبوت فالليزر ON. هل تريد ذلك؟'], ['When the robot is near, laser must be OFF.', 'عندما يقترب الروبوت يجب أن يكون الليزر OFF.']] } } },

    { name: ['The Impatient Lift', 'المصعد المستعجل'], len: 60, a: '#4cc9ff', b: '#ffd23f', ceil: 17,
      intro: ['The lift always leaves without you. It does the right things in the wrong order.', 'المصعد يغادر دائماً بدونك. يفعل الأشياء الصحيحة بترتيب خاطئ.'],
      learn: ['Sequence', 'التسلسل', 'Code runs from top to bottom. The same lines in another order do something else.', 'الكود يعمل من أعلى إلى أسفل. ترتيب مختلف يعطي نتيجة مختلفة.'],
      v: { order: ['up', 'exit', 'wait'] },
      make: function (v) { var k = v.order.join(), good = k === 'wait,up,exit';
        return [F(-3, 6), F(8.5, 22), drone(0, .35, 12, M('x', 2.4, 3)), drone(0, .35, 16, M('x', 2.4, 3, .5)), check(0, 18.5), term('a', 2, 0, 20),
          P(0, good ? 3.5 : v.order[0] === 'up' ? 7 : 0, 24, 3, 3, { id: 'lift', code: 1, move: good ? M('y', 3.5, 6, -.25) : null }), F(26, 38, 7), check(7, 28), F(40.5, 52, 7, { belt: -3.2 }), F(54.5, 60, 7),
          drone(0, 7.35, 47, M('x', 2.4, 2.8)), coin(0, .8, 14), coin(0, 4.2, 24), coin(-2, 7.8, 33), coin(2, 7.8, 33), coin(0, 8.7, 53.2)]; },
      terms: { a: { look: [0, 3.5, 24], order: { up: 'lift.go_up()', exit: 'lift.open_door()', wait: 'lift.wait_for(robot)' },
        ok: function (v) { return v.order.join() === 'wait,up,exit'; },
        say: function (v) { return v.order[0] === 'up' ? ['There it goes. Without you. Again.', 'ها هو يصعد. بدونك. مرة أخرى.'] : v.order[0] === 'exit' ? ['The door opened on nothing. The lift is confused.', 'فُتح الباب على لا شيء. المصعد محتار.'] : ['It waited, then opened before going up. You are still down here.', 'انتظر ثم فتح الباب قبل الصعود. ما زلت في الأسفل.']; },
        hint: [['What should a polite lift do first?', 'ما أول شيء يفعله مصعد مهذّب؟'], ['Wait for the robot, go up, then open the door.', 'انتظر الروبوت، ثم اصعد، ثم افتح الباب.']] } } },

    { name: ['Bug Hunt', 'صيد الحشرات'], len: 58, a: '#b6ff3a', b: '#ff7a1a',
      intro: ['Real bugs got into the system. Jump on them! The door is counting.', 'دخلت حشرات حقيقية إلى النظام. اقفز فوقها! الباب يعدّها.'],
      learn: ['Comparing', 'المقارنة', '== asks: are these two the same? The door checks it again and again.', '== تسأل: هل الاثنان متساويان؟ والباب يتحقق منها باستمرار.'],
      v: { op: '<', n: 0 },
      make: function () { return [F(-3, 26, 0, { w: 9 }), P(-3, 1, 9, 2, 2, { h: 1 }), P(3, 1, 15, 2, 2, { h: 1 }), bug(0, 0, 6, M('x', 3, 4)), bug(0, 0, 12, M('x', 3.2, 3.4, .3)), bug(0, 0, 18.5, M('x', 3, 3)), check(0, 21), term('a', 3, 0, 23.5), F(28.5, 38), bug(0, 0, 34.5, M('x', 2.2, 2.6)), P(0, 0, 41, 2.6, 2.2, { move: M('x', 2.6, 3.6) }), F(44, 58), check(0, 45.5), bug(0, 0, 50, M('z', 2.5, 3)),
        coin(-3, 1.8, 9), coin(3, 1.8, 15), coin(0, 1.9, 27.2), coin(0, 1, 41), coin(2, .8, 54)]; },
      terms: { a: { look: [0, 2, 58], code: [['if bugs ', { s: 'op' }, ' ', { s: 'n' }, ':'], ['    door.open()']], slots: { op: { pick: ['<', '=='] }, n: { pick: [0, 5, 100] } },
        ok: function (v) { return v.op === '==' && v.n === 0; },
        say: function (v) { return v.op === '<' && v.n > 0 ? ['Then the door would open with bugs still inside. Security says no.', 'عندها يُفتح الباب والحشرات بالداخل. الأمن يرفض.'] : v.op === '<' ? ['Fewer than 0 bugs? That can never happen.', 'أقل من 0 حشرات؟ هذا مستحيل.'] : ['Now the door wants ' + v.n + ' bugs. Yuck!', 'الآن الباب يريد ' + v.n + ' حشرات. مقرف!']; },
        hint: [['The door should open when no bugs are left. What number is that?', 'يجب أن يُفتح الباب عندما لا تبقى حشرات. ما هذا الرقم؟'], ['Use: bugs == 0', 'استخدم: bugs == 0']] } },
      open: function (d) { return d.bugsLeft === 0; }, wait: ['bugs left', 'حشرات متبقية'] },

    { name: ['Gravity Lab', 'مختبر الجاذبية'], len: 66, a: '#c08bff', b: '#4cf0ff', ceil: 18, liquid: 'void',
      intro: ['You feel so heavy. Someone turned the gravity up.', 'تشعر بثقل شديد. أحدهم رفع الجاذبية.'],
      learn: ['Testing', 'التجربة', 'Programmers try a value, watch what happens, then adjust it.', 'المبرمج يجرّب قيمة، يراقب النتيجة، ثم يعدّلها.'],
      v: { g: 25 }, grav: function (v) { return v.g / 10; },
      make: function () { return [F(-3, 4.2), P(0, 0, 6.9, 3.4, 2.4), F(9.6, 16), check(0, 10.6), term('a', 2, 0, 13.5), P(0, 1.5, 26, 5, 4), P(-2.6, 4, 36, 4, 4), P(2.6, 5, 46, 4, 4), F(54, 66, 3), check(3, 55),
        coin(0, 5.4, 21), coin(0, 2.3, 26), coin(-2.6, 4.8, 36), coin(2.6, 5.8, 46), coin(1, 8, 50)]; },
      terms: { a: { look: [0, 3, 30], code: [['world.gravity = ', { s: 'g' }]], slots: { g: { pick: [1, 4, 10, 25] } },
        ok: function (v) { return v.g === 4; },
        say: function (v) { return v.g === 1 ? ['Whoa! That weak, you would float away forever.', 'يا إلهي! بهذا الضعف ستطفو بعيداً إلى الأبد.'] : v.g === 10 ? ['Normal, like on Earth. Those gaps are bigger than an Earth jump.', 'طبيعية كالأرض. لكن الفجوات أكبر من قفزة أرضية.'] : ['Oof. Still far too heavy to jump.', 'أوف. ما زلت أثقل من أن تقفز.']; },
        hint: [['Less gravity means longer jumps. 10 is like Earth.', 'جاذبية أقل تعني قفزات أطول. الرقم 10 مثل الأرض.'], ['Try 4, close to gravity on Mars.', 'جرّب 4، قريبة من جاذبية المريخ.']] } } },

    { name: ['Launch Function', 'دالة الإطلاق'], len: 62, a: '#ff6ad5', b: '#ffe14d', ceil: 22,
      intro: ['Three jump pads share one function. Fix it once and all three work.', 'ثلاث منصات قفز تشترك في دالة واحدة. أصلحها مرة فتعمل كلها.'],
      learn: ['Function', 'دالة', 'A named set of instructions. Fix it in one place and it is fixed everywhere.', 'تعليمات لها اسم. أصلحها في مكان واحد فتصلح في كل مكان.'],
      v: { power: 1, call: 'sleep()' },
      make: function (v) { var p = v.call === 'launch()' ? v.power * 6 : 0;
        return [F(-3, 12), check(0, 3), term('a', 2, 0, 6), pad(0, 0, 10, p), F(13.5, 22, 5), check(5, 15), pad(0, 5, 20.5, p), F(24, 33, 10), check(10, 25.5), pad(0, 10, 31, p), P(0, 11, 38, 4, 4), F(43, 62, 4), check(4, 45), laser(52, { y: 4.55 }), laser(56, { y: 4.55, per: 2, duty: .5 }),
          sign('power 3', -3.2, 3.5, 12), coin(0, 4, 11), coin(0, 9, 21.5), coin(0, 15, 33.5), coin(0, 11.8, 38), coin(0, 4.8, 54)]; },
      terms: { a: { look: [0, 4, 14], code: [['function launch():'], ['    robot.jump(power = ', { s: 'power' }, ')'], [''], ['when robot steps on a pad:'], ['    ', { s: 'call' }]], slots: { power: { num: [0, 5, 1] }, call: { pick: ['sleep()', 'launch()', 'dance()'] } },
        ok: function (v) { return v.call === 'launch()' && v.power === 3; },
        say: function (v) { return v.call === 'dance()' ? ['The pads are dancing. Lovely, but they do not lift you.', 'المنصات ترقص. جميل، لكنها لا ترفعك.'] : v.call === 'sleep()' ? ['The pads are asleep. Nobody calls launch().', 'المنصات نائمة. لا أحد يستدعي launch().'] : v.power > 3 ? ['BONK! Straight into the ceiling.', 'بونك! مباشرة إلى السقف.'] : ['A tiny hop. It needs more power.', 'قفزة صغيرة. تحتاج قوة أكبر.']; },
        hint: [['A function does nothing until someone calls it by name.', 'الدالة لا تعمل حتى يناديها أحد باسمها.'], ['Set power to 3 and call launch().', 'اجعل power تساوي 3 واستدعِ launch().']] } } },

    { name: ['Four Bridges', 'الجسور الأربعة'], len: 62, a: '#40e0c0', b: '#ff8a3a', half: 9,
      intro: ['Only the third bridge leads out. Computers count in a funny way.', 'الجسر الثالث فقط يؤدي إلى الخارج. الحواسيب تعدّ بطريقة عجيبة.'],
      learn: ['List', 'قائمة', 'A list keeps many things in order, and the first one is number 0.', 'القائمة تحفظ أشياء كثيرة بالترتيب، وأولها رقم 0.'],
      v: { i: 3 },
      make: function (v) { return [F(-3, 7), F(9, 17, 0, { w: 16 }), check(0, 10), term('a', 0, 0, 14), F(30, 40, 0, { x: 2, w: 4 }), check(0, 31.5, 2), F(17, 30, 0, { x: -6 + v.i * 4, w: 1.9, h: .4, id: 'lane', code: 1 }),
        sign('1st', -6, 2.6, 17), sign('2nd', -2, 2.6, 17), sign('3rd', 2, 2.6, 17), sign('4th', 6, 2.6, 17), laser(23.5, { x: 2, w: 3, per: 2, duty: .5 }), P(2, .4, 43, 2.6, 2.4, { fall: 1 }), P(0, .8, 47, 2.8, 2.6, { move: M('x', 3, 4) }), F(51, 62), check(0, 52.5), drone(0, .35, 57, M('x', 2.4, 2.6)),
        coin(-6, .8, 13), coin(6, .8, 13), coin(2, .8, 27), coin(2, 1.3, 43), coin(0, 1.8, 47)]; },
      terms: { a: { look: [2, 0, 26], code: [['bridges = ["1st", "2nd", "3rd", "4th"]'], ['build( bridges[', { s: 'i' }, '] )']], slots: { i: { pick: [0, 1, 2, 3] } },
        ok: function (v) { return v.i === 2; },
        say: function (v) { return v.i === 3 ? ['bridges[3] is the 4th one! It leads nowhere.', 'bridges[3] هو الرابع! لا يؤدي إلى شيء.'] : ['That bridge leads nowhere.', 'هذا الجسر لا يؤدي إلى شيء.']; },
        hint: [['Lists start counting at 0, not at 1.', 'القوائم تبدأ العد من 0 وليس من 1.'], ['1st is 0, 2nd is 1, so 3rd is 2.', 'الأول 0، والثاني 1، إذن الثالث 2.']] } } },

    { name: ['The Tile Printer', 'طابعة البلاط'], len: 62, a: '#5fa8ff', b: '#ff4fa0', half: 8,
      intro: ['A lake of lava, and a machine that prints floor. Do not stand still!', 'بحيرة حمم، وآلة تطبع الأرضية. لا تقف مكانك!'],
      learn: ['Loop in a loop', 'حلقة داخل حلقة', 'The inside loop finishes completely every time the outside loop runs once.', 'الحلقة الداخلية تكتمل كلها مع كل دورة للحلقة الخارجية.'],
      v: { r: 2, c: 1 },
      make: function (v) { var e = [F(-3, 10, 0, { w: 9 }), check(0, 3), term('a', -3, 0, 7), F(28.6, 38, 0, { x: 3.4, w: 3 }), check(0, 30, 3.4), P(0, .5, 40.8, 2.6, 2.6, { move: M('x', 3, 3.6) }), F(44, 62), check(0, 45.5), laser(50), drone(0, .35, 54, M('x', 2.4, 2.6)), laser(58, { per: 2, duty: .5 }),
        sign('5 rows x 3', -5.5, 3.4, 20), coin(-3.4, .8, 16.4), coin(3.4, .8, 19.8), coin(0, .8, 23.2), coin(3.4, .8, 34), coin(0, 1.9, 50)];
        for (var r = 0; r < v.r; r++) for (var c = 0; c < v.c; c++) e.push(P(-3.4 + c * 3.4, 0, 13 + r * 3.4, 2.3, 2.3, { id: 'tile' + r + '_' + c, fall: 1, code: 1 })); return e; },
      terms: { a: { look: [0, 0, 20], code: [['repeat ', { s: 'r' }, ' rows:'], ['    repeat ', { s: 'c' }, ' times:'], ['        print_tile()']], slots: { r: { num: [0, 6, 1] }, c: { num: [0, 4, 1] } },
        ok: function (v) { return v.r === 5 && v.c === 3; },
        say: function (v) { return v.r > 5 || v.c > 3 ? ['Too much floor! The printer jammed.', 'أرضية زائدة! تعطلت الطابعة.'] : ['You printed ' + v.r * v.c + ' tiles. The lake needs 15.', 'طبعت ' + v.r * v.c + ' بلاطات. البحيرة تحتاج 15.']; },
        hint: [['Rows go forward. The inside loop decides how wide each row is.', 'الصفوف تمتد للأمام. الحلقة الداخلية تحدد عرض كل صف.'], ['5 rows, 3 times each.', '5 صفوف، و3 مرات في كل صف.']] } } },

    { name: ['Two Keys', 'مفتاحان'], len: 62, a: '#ffd23f', b: '#ff3f6e', half: 13,
      intro: ['This door must need both keys. Right now its rule makes no sense.', 'هذا الباب يجب أن يحتاج المفتاحين معاً. قاعدته الآن غير منطقية.'],
      learn: ['And, or, not', 'و، أو، ليس', 'and needs both to be true. or needs only one. not flips the answer.', 'and تحتاج الاثنين. or تكفيها واحدة. not تعكس الإجابة.'],
      v: { op: 'or', k: 'not blue_key' },
      make: function () { return [F(-3, 14, 0, { w: 8 }), check(0, 2), term('a', 0, 0, 10), P(-6.4, .3, 6, 2.4, 2.4, { move: M('z', 1.6, 3.2) }), P(-10.6, 1, 8, 3, 3), key('red', -10.6, 1.9, 8, '#ff3f6e'), P(6.6, .4, 5, 2.4, 2.4, { fall: 1 }), P(10.4, .9, 8, 3.2, 3.2), key('blue', 10.4, 1.8, 8, '#3f9bff'),
        F(16.5, 30), check(0, 17.5), wallLaser(21, { per: 2.4, duty: .5 }), wallLaser(26, { per: 2.4, duty: .5, ph: .4 }), P(0, .6, 33, 2.8, 2.8, { move: M('x', 2, 3.4) }), F(36, 47), check(0, 37), bug(0, 0, 41, M('x', 2.2, 2.4)), bug(0, 0, 44.5, M('x', 2.2, 2.4, .5)), P(0, .5, 49.7, 2.4, 2.4, { fall: 1 }), F(52.5, 62),
        coin(-6.4, 1.2, 6), coin(6.6, 1.3, 5), coin(0, .8, 23.5), coin(0, 1.6, 33), coin(0, 1.3, 49.7)]; },
      terms: { a: { look: [0, 2, 62], code: [['if red_key ', { s: 'op' }, ' ', { s: 'k' }, ':'], ['    door.open()']], slots: { op: { pick: ['or', 'and'] }, k: { pick: ['not blue_key', 'blue_key'] } },
        ok: function (v) { return v.op === 'and' && v.k === 'blue_key'; },
        say: function (v) { return v.op === 'or' ? ['With or, one key is enough. The door is not safe, so the alarm locks it.', 'مع or يكفي مفتاح واحد. الباب غير آمن، فيغلقه الإنذار.'] : ['It wants the red key and no blue key. Strange door.', 'يريد المفتاح الأحمر وألا يكون معك الأزرق. باب غريب.']; },
        hint: [['Which small word means both together?', 'أي كلمة صغيرة تعني الاثنين معاً؟'], ['red_key and blue_key', 'red_key and blue_key: الأحمر "و" الأزرق معاً.']] } },
      open: function (d) { return !!(d.keys.red && d.keys.blue); }, wait: ['keys', 'مفاتيح'] },

    { name: ['The Lost Protocol', 'البروتوكول المفقود'], len: 104, a: '#7df9ff', b: '#ff2f5e', ceil: 32, half: 8,
      intro: ['The core. Fix the last three computers, then climb. The lava is coming with you.', 'النواة. أصلح آخر ثلاثة حواسيب، ثم تسلّق. الحمم ستصعد خلفك.'],
      learn: ['Debugging', 'تصحيح الأخطاء', 'Find what is wrong, change one thing, and test again. That is what programmers do all day.', 'ابحث عن الخطأ، غيّر شيئاً واحداً، ثم جرّب. هذا عمل المبرمج كل يوم.'],
      v: { power: 0, n: 1, act: 'hug' }, rise: { from: 63.5, speed: .62 },
      make: function (v) { var e = [F(-3, 12), check(0, 2), term('a', 2, 0, 8), gate('g1', 12, v.power === 100), P(0, .3, 14.2, 2.6, 2.6, { fall: 1 }), P(0, .8, 18, 2.8, 2.8, { move: M('x', 2.4, 3.6) }), F(21, 36), check(0, 22), bug(0, 0, 25, M('x', 2.2, 2.6)), term('b', 2, 0, 29.5), F(36, 46), F(49, 64), check(0, 50.5), wallLaser(54, { per: 2.4, duty: .5 }), term('c', 2, 0, 59), gate('g5', 62, v.act === 'delete'), check(0, 63),
          coin(0, 1.1, 14.2), coin(0, 1.6, 18), coin(-2, .8, 40), coin(0, 1.8, 47.5), coin(0, 5, 72.4), coin(0, 10.6, 84.4)];
        for (var i = 0; i < 3; i++) e.push(gate('s' + i, 34 + i * 3.4, i < v.n));
        for (i = 0; i < 9; i++) e.push(P([0, 2.6, 0, -2.6][i % 4], 1.4 + i * 1.4, 66.4 + i * 3, 2.8, 2.6, i % 4 === 2 ? { move: M('x', 1.6, 3.2) } : i % 4 === 1 && i > 1 ? { fall: 1 } : {}));
        e.push(F(93, 104, 13.6)); return e; },
      terms: {
        a: { look: [0, 2, 12], code: [['core.power = ', { s: 'power' }, '   # percent']], slots: { power: { num: [0, 100, 25] } }, ok: function (v) { return v.power === 100; },
          say: function (v) { return ['The core is only ' + v.power + '% awake. The gate needs all of it.', 'النواة مستيقظة ' + v.power + '% فقط. البوابة تحتاجها كاملة.']; }, hint: [['Full power is how many percent?', 'الطاقة الكاملة كم بالمئة؟'], ['Set it to 100.', 'اجعلها 100.']] },
        b: { look: [0, 2, 37], code: [['repeat ', { s: 'n' }, ' times:'], ['    break_next_shield()']], slots: { n: { num: [0, 5, 1] } }, ok: function (v) { return v.n === 3; },
          say: function (v) { return v.n > 3 ? ['No shields left, and it keeps punching the air. The gates reset.', 'لا دروع باقية وما زال يضرب الهواء. أُعيدت البوابات.'] : ['Some shields are still up. Count them.', 'ما زالت بعض الدروع قائمة. عدّها.']; }, hint: [['Look ahead and count the red shields.', 'انظر أمامك وعدّ الدروع الحمراء.'], ['There are 3 shields.', 'هناك 3 دروع.']] },
        c: { look: [0, 2, 62], code: [['for file in facility:'], ['    if file.is_virus:'], ['        ', { s: 'act' }, '(file)']], slots: { act: { pick: ['hug', 'copy', 'delete'] } }, ok: function (v) { return v.act === 'delete'; },
          say: function (v) { return v.act === 'hug' ? ['The virus loves hugs. It is stronger now.', 'الفيروس يحب العناق. أصبح أقوى.'] : ['Great, now there are two of them.', 'رائع، الآن أصبحا اثنين.']; }, hint: [['How do you get rid of a virus?', 'كيف تتخلص من فيروس؟'], ['Choose delete.', 'اختر delete.']] }
      } }
  ];

  // The repaired values, for the tests and so the AI companion never says them.
  [{ a: { door: '"open"' } }, { a: { bridge: 10 } }, { a: { n: 5 } }, { a: { near: 'OFF' } }, { a: { order: ['wait', 'up', 'exit'] } }, { a: { op: '==', n: 0 } }, { a: { g: 4 } }, { a: { power: 3, call: 'launch()' } },
    { a: { i: 2 } }, { a: { r: 5, c: 3 } }, { a: { op: 'and', k: 'blue_key' } }, { a: { power: 100 }, b: { n: 3 }, c: { act: 'delete' } }].forEach(function (f, i) { for (var k in f) LEVELS[i].terms[k].fix = f[k]; });

  /* ---------- Playing ---------- */
  function build(level, v) {
    var n = {}, els = level.make(v);
    els.forEach(function (e) { if (!e.id) { n[e.t] = (n[e.t] || 0) + 1; e.id = e.t + n[e.t]; } });
    // A wall of energy behind every computer: nobody walks past broken code.
    if (!level.boss || level.boss.chase) els.filter(function (e) { return e.t === 'term'; }).forEach(function (e) { els.push({ t: 'gate', id: 'stop' + e.id, stop: e.id, x: 0, y: e.y + 9, z: e.z + 1.5, w: 30, h: 9, d: .4, open: level.terms[e.id].ok(v) }); });
    var y = exitY(els, level.len);
    els.push(F(level.len, level.len + 9, y, { id: 'hall' }));
    els.push({ t: 'gate', id: 'exit', x: 0, y: y + 5, z: level.len, w: 30, h: 5, d: .5, exit: true });
    return els;
  }
  function exitY(els, z) { var y = 0; els.forEach(function (e) { if (e.t === 'plat' && Math.abs(e.z + e.d / 2 - z) < .1) y = e.y; }); return y; }
  function fixed(level, v) { return Object.keys(level.terms).every(function (k) { return level.terms[k].ok(v); }); }

  // d holds everything that changes while playing, so a copy of it is a saved moment.
  // o.hard: everything moves faster, two hearts, stronger guardians. o.seed: another order of attacks each time.
  function start(level, o) {
    o = o || {};
    return { k: o.hard ? 1.2 : 1, seed: o.seed || 0, t: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, on: true, air: 0, want: 9, held: false, ground: null, fall: {}, got: {}, keys: {}, dead: false, deaths: 0, hearts: o.hard ? 2 : 3, hp: 100, safe: 0, over: false, kept: null, save: [0, 0, 0], savedId: '', rise: null, done: false, dash: 0, ready: 0, tapped: false, pace: 0, fx: 0, fz: 1, cause: '', boss: level.boss ? { hp: 3, mode: 'guard', t: 0, n: -1, px: 0, pz: 0, fx: 0, fz: BZ, z: 11, wall: level.boss.chase ? -15 : null } : null, bugsLeft: level.make(level.v).filter(function (e) { return e.t === 'bug'; }).length, ev: [] };
  }
  function at(e, t, d) {
    var x = e.x, y = e.y, z = e.z, m = e.move;
    if (m) { var o = m.amp * Math.sin(Math.PI * 2 * (t * d.k / m.per + m.ph)); if (m.ax === 'x') x += o; else if (m.ax === 'y') y += o; else z += o; }
    if (e.fall && d.fall[e.id] != null) { var k = t - d.fall[e.id] - .6; if (k > 0) y -= 14 * k * k; }
    return { x: x, y: y, z: z };
  }
  function lit(e, t, d) {
    if (e.on != null) return e.on;
    if (e.rule) return Math.abs(d.z - e.z) < 4.2 ? e.near : e.far;
    return !e.per || ((t * d.k / e.per + (e.ph || 0)) % 1) < e.duty;
  }
  function lavaY(level, d) { return LAVA + (d.rise == null ? 0 : (d.t - d.rise) * level.rise.speed); }
  function isOpen(e, level, v, d) { return e.exit ? fixed(level, v) && (!level.open || level.open(d)) : e.open; }
  function solid(e) { return e.t === 'plat' || e.t === 'gate' || e.t === 'term'; }

  /* ---------- Guardians ---------- */
  // d.boss: hp, mode (guard: shield up, open: can be hit, dead), t: when the mode began, n: the attack number,
  // px pz: where the player was when that attack began, fx fz: where the guardian came from.
  var BZ = 26;
  function rnd(n, k) { var x = Math.sin(n * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); }
  function beat(level, d) { return (d.boss.mode === 'open' ? 2.8 : 3.5 - (3 - d.boss.hp) * .35 - level.boss.k * .06) / (d.k > 1 ? 1.12 : 1); }
  function bossAt(level, d) {
    var b = d.boss, u = d.t - b.t, k = Math.min(1, u / 1.1), e = k * k * (3 - 2 * k), x, y, z, run = level.boss.chase;
    if (run && b.mode === 'guard') return { x: 2.6 * Math.sin(d.t * .9), y: 1.7, z: b.z };
    if (b.mode === 'open' && level.boss.copies) return copies(level, d).filter(function (c) { return c.real; })[0];
    if (b.mode === 'open') { x = 4 * Math.sin(Math.max(0, u - 1.1) * 1.15); y = 0; z = run ? level.len - 9 : 13; }
    else if (b.mode === 'dead') { x = 0; y = 0; z = run ? level.len - 7 : BZ; }
    else { x = level.boss.k === 0 ? Math.round(rnd(Math.floor(u / 1.6) + d.seed, 3) * 4 - 2) * 2 : 3.6 * Math.sin(u * .9); y = 1.5; z = BZ; }
    return { x: b.fx + (x - b.fx) * e, y: (b.mode === 'open' ? 1.5 : 0) * (1 - e) + y * e, z: b.fz + (z - b.fz) * e };
  }
  // The last guardian stands there three times, each with a number. mix: counts the wrong hits; they change places each time.
  function copies(level, d) {
    var b = d.boss, c = level.boss.copies; if (!c || b.mode !== 'open') return null;
    var p = 3 - b.hp, s = d.seed + p * 7 + (b.mix || 0) * 13, w = c[p], at = Math.floor(rnd(s, 77) * 3), no = Math.floor(rnd(s, 5) * w.no.length), u = d.t - b.t, k = Math.min(1, u / 1.1), e = k * k * (3 - 2 * k), out = [], j = 0;
    for (var i = 0; i < 3; i++) out.push({ real: i === at, n: i === at ? w.yes[Math.floor(rnd(s, 9) * w.yes.length)] : w.no[(no + j++) % w.no.length], x: b.fx + ((i - 1) * 4.1 + .3 * Math.sin(u * 1.4 + i * 2) - b.fx) * e, y: 1.5 * (1 - e), z: b.fz + (14 - b.fz) * e });
    return out;
  }
  // Everything dangerous right now. on: it hurts; otherwise it is only the warning.
  function haz(level, d) {
    var b = d.boss, out = [], u = d.t - b.t - 1.2, B, i; if (!b || b.mode === 'dead') return out;
    if (level.boss.echo && b.trail && b.trail.length > level.boss.echo * 10) { i = b.trail[0]; out.push({ k: 'echo', x: i[0], y: i[1], z: i[2], w: .8, d: .8, h: i[1] + 1.2, on: true, f: 1 }); }
    if (u < 0) return out;
    B = beat(level, d); var now = Math.floor(u / B), ph = 3 - b.hp, row = level.boss.moves[Math.min(ph, 2)];
    var spot = function (x, z, a, w) { if (w > a && w < a + 1.45) out.push({ k: 'rain', x: x, z: z, w: 3, d: 3, h: 2.4, on: w > a + 1.1, f: (w - a) / 1.1 }); };
    for (var n = Math.max(0, now - 1); n <= now; n++) {
      var w = u - n * B, m = b.mode === 'open' ? 'r' : row[d.seed ? Math.floor(rnd(n + d.seed, 31 + ph) * row.length) : n % row.length];
      if (m === 'W' || m === 'D') for (i = 0; i < (m === 'D' ? 2 : 1); i++) { var z = BZ - 2 - (w - .5 - i) * (8 + ph * .5); if (w > .5 + i && z > -3) out.push({ k: 'wave', x: 0, z: z, w: 15, d: .5, h: .55, on: true }); }
      if (n < now) continue;
      if (m === 'L') { var safe = Math.floor(rnd(n + d.seed, ph + level.boss.k) * 4), also = ph ? -1 : (safe + 2) % 4; for (i = 0; i < 4; i++) if (i !== safe && i !== also && w < 2.3) out.push({ k: 'lane', x: -5.1 + i * 3.4, z: 10, w: 3.2, d: 25, h: 1.6, on: w > 1.45, f: w / 1.45 }); }
      if (m === 'O') for (i = 0; i < 6; i++) if ((i + n) % 2 && w < 2.1) out.push({ k: 'lane', x: 0, z: .4 + i * 4, w: 14, d: 3.6, h: 1.6, on: w > 1.3, f: w / 1.3 });
      if (m === 'R') { spot(b.px, b.pz, .1, w); for (i = 0; i < 2 + ph * 2; i++) spot(rnd(n + d.seed, i + 5) * 11 - 5.5, rnd(n + d.seed, i + 11) * 19, .1 + i * .12, w); }
      if (m === 'r') spot(b.px, b.pz, .4, w);
    }
    return out;
  }
  // The chase: the guardian flies ahead, a red wall follows, and every repaired computer costs it a part of its armour.
  function chase(level, v, d, dt, go) {
    var b = d.boss, n = 0; while (n < 3 && level.terms['abc'[n]].ok(v)) n++;
    if (n > 3 - b.hp && n < 3) { b.hp = 3 - n; b.t = d.t; b.wall = Math.min(b.wall, d.z - 15); d.ev.push('bosshit'); }
    if (n === 3) { b.hp = 1; b.wall = null; go('open', 'bossopen'); return ''; }
    var gap = d.z - b.wall; b.z += (Math.min(d.z + 11, level.len - 7) - b.z) * Math.min(1, dt * 2.2); b.wall += dt * (gap > 17 ? 7 : 3.7) * d.k;
    if (b.wall > d.z - .8) { b.wall = d.z - 15; return 'bosswall'; }
    return '';
  }
  function fight(level, v, d, dt) {
    var b = d.boss, t = d.t, p = bossAt(level, d), go = function (mode, ev) { b.fx = p.x; b.fz = p.z; b.mode = mode; b.t = t; b.n = -1; d.ev.push(ev); }, i, h, hurt = '';
    if (b.mode === 'dead') return '';
    // The Echo walks where the player walked a moment ago. A new list each time, so a saved moment stays as it was.
    if (level.boss.echo) { if (b.mode !== 'guard') b.trail = []; else if (Math.floor(t * 10) !== Math.floor((t - dt) * 10)) b.trail = (b.trail || []).concat([[d.x, d.y, d.z]]).slice(-Math.round(level.boss.echo * 10) - 1); }
    if (level.boss.chase && b.mode === 'guard') hurt = chase(level, v, d, dt, go);
    // The Cipher writes the wrong code back when the player is too slow. b.undo: the page has to put the old values back first.
    if (level.boss.undo && b.mode === 'open' && t - b.t > level.boss.undo) { b.undo = true; go('guard', 'bossundo'); return ''; }
    if (b.mode === 'guard' && !level.boss.chase) { var T = level.terms['abc'[3 - b.hp]]; if (T && T.ok(v)) { if (!b.undo) { go('open', 'bossopen'); return ''; } } else b.undo = false; }
    var n = Math.floor((t - b.t - 1.2) / beat(level, d)); if (n !== b.n) { b.n = n; b.px = d.x; b.pz = d.z; if (n >= 0) d.ev.push('bossmove'); }
    if (b.mode !== 'open' || t > d.dash) haz(level, d).forEach(function (q) { if (q.on && Math.abs(d.x - q.x) < q.w / 2 + R * .4 && Math.abs(d.z - q.z) < q.d / 2 + R * .4 && d.y < q.h) hurt = 'boss' + q.k; });
    if (t - b.t > 1.1 && t >= d.safe && level.boss.copies && b.mode === 'open' && copies(level, d).some(function (c) { return !c.real && Math.hypot(d.x - c.x, d.z - c.z) < 1.75 && d.y < 1.75; })) { b.mix = (b.mix || 0) + 1; return 'bossfake'; }
    if (t - b.t > 1.1 && Math.hypot(d.x - p.x, d.z - p.z) < 1.75 && d.y < p.y + 1.75) {
      if (b.mode === 'open' && (t < d.dash + .08 || d.vy < 0 && d.y > .55)) { b.hp--; d.vy = 9; d.air = 1; d.on = false; d.ground = null; d.dash = 0; go(b.hp > 0 ? 'guard' : 'dead', b.hp > 0 ? 'bosshit' : 'bossdead'); return ''; }
      hurt = 'boss';
    }
    return hurt;
  }

  // One tick. inp: x and z from -1 to 1, jump: the button is down.
  function step(level, els, v, d, inp, dt) {
    if (d.dead || d.done) return;
    var t = d.t + dt, i, e, b, g = GRAV * (level.grav ? level.grav(v) : 1), belt = 0;
    // Standing on something that moves: go along with it.
    if (d.ground) {
      e = els.find(function (q) { return q.id === d.ground; });
      if (e) { var p0 = at(e, d.t, d), p1 = at(e, t, d); d.x += p1.x - p0.x; d.z += p1.z - p0.z; if (p1.y - p0.y > -.06) d.y = p1.y; belt = e.belt || 0; if (e.fall && d.fall[e.id] == null) { d.fall[e.id] = t; d.ev.push('crack'); } }
    }
    d.t = t;
    for (var id in d.fall) if (t - d.fall[id] > 3.4) delete d.fall[id];
    var len = Math.hypot(inp.x, inp.z), s = len > 1 ? 1 / len : 1, k = Math.min(1, dt * (d.on ? len > .1 ? 14 : 22 : 8));
    // A tap is a small careful step; holding the key builds up to a run.
    d.pace = len > .1 ? Math.min(1, d.pace + dt * 2.6) : 0; var speed = SPEED * (.4 + .6 * d.pace);
    d.vx += (inp.x * s * speed - d.vx) * k; d.vz += (inp.z * s * speed - d.vz) * k;
    // A jump pressed just before landing, or just after leaving an edge, still counts.
    if (inp.jump && !d.held) d.want = 0; else d.want += dt;
    if (d.want < .13 && d.air < .11) { d.vy = JUMP; d.on = false; d.air = 1; d.want = 9; d.ground = null; d.ev.push('jump'); d.cut = true; }
    if (d.cut && !inp.jump && d.vy > 4.5) { d.vy = 4.5; d.cut = false; }
    d.held = !!inp.jump;
    d.vy = Math.max(-24, d.vy - g * dt);
    // Dash: a short burst in the running direction that also smashes bugs.
    if (len > .3) { d.fx = inp.x / len; d.fz = inp.z / len; }
    if (inp.dash && !d.tapped && t >= d.ready) { d.dash = t + .17; d.ready = t + .8; d.cut = false; d.ev.push('dash'); }
    d.tapped = !!inp.dash;
    if (t < d.dash) { d.vx = d.fx * 16; d.vz = d.fz * 16; d.vy = 0; }

    var solids = [], half = (level.half || 7) - R;
    for (i = 0; i < els.length; i++) { e = els[i]; if (!solid(e) || e.t === 'gate' && isOpen(e, level, v, d) || e.t === 'plat' && Math.abs(e.z - d.z) > e.d / 2 + 6) continue; b = at(e, t, d); var up = e.t === 'term' ? e.h : 0; solids.push({ e: e, x: b.x, y: b.y + up, z: b.z, X: e.w / 2 + R, Z: e.d / 2 + R, lo: b.y + up - e.h }); }
    var hits = function (q) { return Math.abs(d.x - q.x) < q.X && Math.abs(d.z - q.z) < q.Z && d.y < q.y - .01 && d.y + TALL > q.lo + .01; };
    var side = function (ax, size) {
      solids.forEach(function (q) {
        // A door fills the room from wall to wall, so it only pushes back, never sideways.
        if (!hits(q) || ax === 'x' && q.e.t === 'gate') return;
        // Feet almost over the edge: help the player up instead of bouncing off.
        if (q.y - d.y < .42 && d.vy <= 1) { d.y = q.y; return; }
        d[ax] = q[ax] + (d[ax] < q[ax] ? -1 : 1) * (q[size] + .0005); d['v' + ax] = 0;
      });
    };
    d.x = Math.max(-half, Math.min(half, d.x + d.vx * dt)); side('x', 'X');
    d.z = Math.max(-2.6, d.z + (d.vz + belt) * dt); side('z', 'Z');
    var was = d.y, fell = d.vy, on = null;
    d.y += d.vy * dt;
    solids.forEach(function (q) {
      // Without the first test a robot that stands still counts as falling in most ticks.
      if (d.vy <= 0 && was >= q.y - .001 && d.y <= q.y && Math.abs(d.x - q.x) < q.X && Math.abs(d.z - q.z) < q.Z) { d.y = q.y; on = q.e; return; }
      if (!hits(q)) return;
      if (d.vy <= 0 && was >= q.y - .45) { d.y = q.y; on = q.e; } else if (d.vy > 0 && was + TALL <= q.lo + .3) { d.y = q.lo - TALL; d.vy = 0; }
    });
    if (on) { if (!d.on && fell < -5) d.ev.push('land'); d.vy = 0; d.on = true; d.air = 0; d.ground = on.id; d.cut = false; } else { d.on = false; d.air += dt; d.ground = null; }
    if (level.ceil && d.y + TALL > level.ceil) { d.y = level.ceil - TALL; d.vy = Math.min(0, d.vy); }

    if (level.rise && d.rise == null && d.z > level.rise.from) { d.rise = t; d.ev.push('rise'); }
    var hurt = d.y < lavaY(level, d) ? 'lava' : '';
    for (i = 0; i < els.length; i++) {
      e = els[i];
      if (solid(e) || e.t === 'term' || e.t === 'sign' || Math.abs(e.z - d.z) > 5 || d.got[e.id]) continue;
      b = at(e, t, d);
      var dx = Math.abs(d.x - b.x), dz = Math.abs(d.z - b.z), dy = d.y - b.y;
      if (e.t === 'coin' || e.t === 'key') { if (dx < .95 && dz < .95 && dy < .7 && dy > -TALL - .5) { d.got[e.id] = 1; if (e.t === 'key') d.keys[e.id] = 1; d.ev.push(e.t); } }
      else if (e.t === 'check') { if (d.savedId !== e.id && d.on && dx < 3 && dz < 1.3 && Math.abs(dy) < .6) { d.save = [e.x, e.y, e.z]; d.savedId = e.id; keep(d); d.ev.push('check'); } }
      else if (e.t === 'pad') { if (e.power && dx < 1 && dz < 1 && dy < .2 && dy > -.1 && d.vy <= 0) { d.vy = e.power; d.on = false; d.air = 1; d.ground = null; d.cut = false; d.ev.push('pad'); } }
      else {
        var w = (e.w / 2) + R * .7, h = dx < w && dz < e.d / 2 + R * .7 && dy < e.h && dy > -TALL;
        if (!h || (e.t === 'laser' || e.t === 'trap') && !lit(e, t, d)) continue;
        if (e.t === 'bug' && (d.vy < 0 && dy > .2 || t < d.dash + .05)) { d.got[e.id] = 1; d.bugsLeft--; d.vy = 9; d.air = 1; d.ev.push('squash'); } else hurt = e.t === 'trap' ? 'trap' + e.k : e.rule ? 'rule' : e.per ? 'timed' : e.t;
      }
    }
    if (level.boss) hurt = fight(level, v, d, dt) || hurt;
    // A guardian's hit takes a part of the health bar and pushes the robot back; then it is safe for a moment.
    if (hurt && level.boss) {
      if (hurt !== 'lava' && t < d.safe) hurt = '';
      else { d.hp = Math.max(0, d.hp - (hurt === 'boss' ? 25 : 20) * (d.k > 1 ? 1.4 : 1)); d.cause = hurt; d.safe = t + 1.5; if (d.boss.trail) d.boss.trail = []; d.ev.push('ouch'); if (hurt !== 'lava' && d.hp > 0) { hurt = ''; d.vz = -7; d.vy = 5.5; d.on = false; d.air = 1; d.ground = null; d.dash = 0; } }
    }
    if (hurt && !level.city) { if (!level.boss) d.hearts--; d.over = level.boss ? d.hp <= 0 : d.hearts <= 0; }
    if (hurt) { d.dead = true; d.cause = hurt; d.deaths++; d.ev.push('die'); }
    else if (d.z > level.len + 1.6) { d.done = true; d.ev.push('done'); }
  }
  // A checkpoint keeps what was collected. After a fall everything since then is back in its place.
  function keep(d) { d.kept = { got: Object.assign({}, d.got), keys: Object.assign({}, d.keys), bugsLeft: d.bugsLeft }; }
  function respawn(d) {
    if (d.kept) { d.got = Object.assign({}, d.kept.got); d.keys = Object.assign({}, d.kept.keys); d.bugsLeft = d.kept.bugsLeft; }
    else { d.bugsLeft += Object.keys(d.got).filter(function (k) { return /^bug/.test(k); }).length; d.got = {}; d.keys = {}; }
    d.x = d.save[0]; d.y = d.save[1] + .02; d.z = d.save[2]; d.vx = d.vy = d.vz = 0; d.dead = false; d.on = true; d.air = 0; d.ground = null; d.fall = {}; d.rise = null; d.want = 9; d.held = true; d.dash = 0; if (d.boss && d.boss.mode !== 'dead') { d.boss.t = d.t; d.boss.n = -1; if (d.boss.trail) d.boss.trail = []; if (d.boss.wall != null) { d.boss.wall = d.z - 17; d.boss.z = d.z + 11; } } }
  function nearTerm(els, d) { return els.find(function (e) { return e.t === 'term' && (e.ph == null || d.boss.mode === 'guard' && e.ph === 3 - d.boss.hp) && Math.abs(e.y - d.y) < 1 && Math.hypot(e.x - d.x, e.z - d.z) < 2.6; }); }
  function par(level) { return level.boss ? 75 : Math.round(level.len * .6 + 8); }
  function stars(level, d) { var n = level.make(level.v).filter(function (e) { return e.t === 'coin'; }).length, c = Object.keys(d.got).filter(function (k) { return /^coin/.test(k); }).length; return { coins: c, all: n, time: d.t, par: par(level), n: 1 + (c === n ? 1 : 0) + (d.t <= par(level) ? 1 : 0) }; }

  var API = { LEVELS: LEVELS, build: build, start: start, step: step, at: at, lit: lit, lavaY: lavaY, isOpen: isOpen, fixed: fixed, respawn: respawn, nearTerm: nearTerm, stars: stars, TALL: TALL, haz: haz, bossAt: bossAt, copies: copies,
    kit: { P: P, F: F, M: M, laser: laser, wallLaser: wallLaser, drone: drone, bug: bug, coin: coin, check: check, term: term, gate: gate, sign: sign, spikes: spikes, spear: spear, press: press } };
  if (typeof module !== 'undefined') module.exports = API; else root.TLP_ESCAPE = API;
})(this);
