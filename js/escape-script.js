/*
 * Module: Escape the Facility, everything that is said out loud
 * [when, who, English, Arabic]. who: s narrator, l Dr. Lena Voss, v the virus, u Unison, boss1 to boss5 the guardians.
 * Every line here is recorded in assets/story (one file for a whole line, named by TLP_VOICE.clipName(who|text)).
 * js/escape-script.test.js checks that no recording is missing and that each one ends before the next line starts.
 */
(function (root) {
  'use strict';
  var S = {};
  S.intro = [
    [.5, 's', 'Nexus City. Ten million lights, and every single one runs on code.', 'مدينة نيكسس. عشرة ملايين ضوء، وكلها تعمل بالكود.'],
    [6.7, 's', 'One machine keeps it all alive. The Facility.', 'آلة واحدة تبقي كل شيء حياً. المنشأة.'],
    [12, 'l', 'Wait! There is something on the core. What is that thing?', 'لحظة! هناك شيء على النواة. ما هذا الشيء؟'],
    [17.1, 'v', 'Delicious code! I will eat it all!', 'كود لذيذ! سآكله كله!'],
    [22.3, 'l', 'No! The whole city is shutting down! Everyone is falling asleep!', 'لا! المدينة كلها تنطفئ! الجميع ينام!'],
    [27.7, 'l', 'R-067! You are the last one awake. You are our only hope!', 'R-067! أنت آخر مستيقظ. أنت أملنا الوحيد!'],
    [33.4, 'u', 'Twenty-five broken rooms. One way out. Let\'s go!', 'خمس وعشرون غرفة معطلة. مخرج واحد. هيا بنا!']];
  S.how = [
    [.3, 'u', 'Hi! I\'m Unison! I fly beside you and help you. First, run!', 'أنا يونيسون! أطير بجانبك وأساعدك. اركض!'],
    [4.9, 'u', 'Lava! Jump! Hold it to jump higher.', 'حمم! اقفز! اضغط أطول لتعلو.'],
    [8.6, 'u', 'Ugh, a bug! Dash right into it!', 'يا إلهي، حشرة! اندفع نحوها!'],
    [12.9, 'u', 'Locked! This computer has broken code. Find the wrong part and change it.', 'مغلق! في هذا الحاسوب كود معطل. جد الخطأ وغيّره.'],
    [18.3, 'u', 'Yes! It works!', 'نعم! نجحنا!'],
    [20.5, 'u', 'Are you stuck? Ask me anything!', 'هل أنت عالق؟ اسألني أي شيء!'],
    [24.2, 'u', 'Fix the code, open the door, escape!', 'أصلح الكود، افتح الباب، اهرب!']];
  S.ending = [
    [.4, 'v', 'No! My beautiful bugs! What have you done?', 'لا! حشراتي الجميلة! ماذا فعلت؟'],
    [4.9, 'l', 'The core is clean! You did it, R-067!', 'النواة نظيفة! لقد فعلتها!'],
    [8.7, 'l', 'But the building is coming down! Run! Run!', 'لكن المبنى ينهار! اركض! اركض!'],
    [14.2, 'u', 'Light! Real sunlight!', 'ضوء! ضوء شمس حقيقي!'],
    [18.8, 'u', 'Look at this place! Flowers! Trees! A rainbow!', 'انظر إلى هذا المكان! زهور! أشجار! قوس قزح!'],
    [25, 'l', 'Twenty-five rooms. And you fixed every single one.', 'خمس وعشرون غرفة. وأنت أصلحتها كلها.'],
    [31.3, 'u', 'And everybody made it out!', 'والجميع خرج بأمان!'],
    [37.5, 's', 'They searched for the Lost Protocol for years. It was you, all along.', 'بحثوا عن البروتوكول المفقود لسنوات. وكان أنت طوال الوقت.']];
  // The playable blackout: when = how far the player has run. These wait for each other.
  S.radio = [
    [1, 'l', 'R-067, it\'s Lena! Run to the tower! Go, go, go!', 'R-067، أنا لينا! اركض إلى البرج! هيا، هيا!'],
    [27, 'l', 'Something is eating the city\'s code!', 'شيء ما يأكل كود المدينة!'],
    [51, 'v', 'Your lights taste so good!', 'أضواؤكم لذيذة جداً!'],
    [66, 'l', 'It is breaking the bridges! Don\'t stop!', 'إنه يحطم الجسور! لا تتوقف!'],
    [81, 'u', 'Hey! I\'m Unison! I will fly beside you and warn you about danger!', 'أهلاً! أنا يونيسون! سأطير بجانبك وأحذرك من الخطر!'],
    [107, 'v', 'Too late, little robot!', 'فات الأوان أيها الروبوت الصغير!'],
    [122, 'l', 'The floor! Look out!', 'الأرضية! انتبه!']];
  // After every room.
  var CHEER = [['Congratulations! Let\'s move on to the next room!', 'تهانينا! هيا إلى الغرفة التالية!'], ['Amazing work! The next door is open!', 'عمل رائع! الباب التالي مفتوح!'], ['You are a real programmer! Next room, here we come!', 'أنت مبرمج حقيقي! إلى الغرفة التالية!'], ['The code runs perfectly! Keep going!', 'الكود يعمل تماماً! واصل!']];
  var NUM = ['واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة', 'عشرة', 'أحد عشر', 'اثنا عشر', 'ثلاثة عشر', 'أربعة عشر', 'خمسة عشر', 'ستة عشر', 'سبعة عشر', 'ثمانية عشر', 'تسعة عشر', 'عشرون', 'واحد وعشرون', 'اثنان وعشرون', 'ثلاثة وعشرون', 'أربعة وعشرون'];
  S.win = NUM.map(function (ar, i) { var n = i + 1, c = n % 5 ? CHEER[(i - Math.floor(i / 5)) % 4] : ['The guardian is down! What a fight!', 'سقط الحارس! يا له من قتال!']; return [n, 'u', 'Room ' + n + ' finished! ' + c[0], 'انتهت الغرفة ' + ar + '! ' + c[1]]; });
  S.down = [
    [0, 'u', 'Robot down! Get up, we can do this!', 'سقط الروبوت! انهض، نستطيع فعلها!'],
    [1, 'u', 'Oh no! So close! One more try!', 'يا إلهي! كدنا ننجح! محاولة أخرى!']];
  S.low = [[0, 'u', 'Careful! One more hit and we are down!', 'انتبه! ضربة أخرى وننتهي!']];
  // What Unison says when a room opens.
  S.room = {
    room1: ['Wake up! Every door is locked. Find the computer and fix its code!', 'استيقظ! كل الأبواب مغلقة. جد الحاسوب وأصلح الكود!'],
    room2: ['Careful, that is lava! And the bridge is way too short.', 'انتبه، هذه حمم! والجسر قصير جداً.'],
    room3: ['This machine builds stairs, but only one! Let\'s teach it to repeat.', 'هذه الآلة تبني السلالم، لكن درجة واحدة فقط! هيا نعلّمها التكرار.'],
    room4: ['Whoa, lasers! They think we are the enemy. Let\'s change their rule!', 'يا إلهي، ليزر! يظننا العدو. هيا نغيّر قاعدته!'],
    room5: ['This lift always leaves without us. Let\'s fix the order!', 'هذا المصعد يغادر دائماً بدوننا. هيا نصلح الترتيب!'],
    room6: ['Real bugs! Jump on all of them, then fix the door!', 'حشرات حقيقية! اقفز عليها كلها، ثم أصلح الباب!'],
    spikes: ['Watch your feet! Spikes everywhere! Let\'s put them to sleep.', 'انتبه لقدميك! الأشواك في كل مكان! هيا نجعلها تنام.'],
    belt: ['The floor is running backwards! Let\'s fix its speed!', 'الأرضية تتحرك إلى الخلف! هيا نصلح سرعتها!'],
    room7: ['I feel so heavy. Somebody broke gravity!', 'أشعر بثقل شديد. أحدهم أفسد الجاذبية!'],
    room8: ['Jump pads! One function controls them all. Fix it once!', 'منصات قفز! دالة واحدة تتحكم بها كلها. أصلحها مرة واحدة!'],
    room9: ['Four bridges, but only one is safe. And computers count from zero!', 'أربعة جسور، وواحد فقط آمن. والحاسوب يبدأ العد من صفر!'],
    pass: ['A talking door! It wants a password. Look up at the wall!', 'باب يتكلم! يريد كلمة سر. انظر إلى أعلى الجدار!'],
    room10: ['A whole lake of lava! Let\'s print our own floor!', 'بحيرة كاملة من الحمم! هيا نطبع أرضيتنا!'],
    room11: ['Two keys, one door. Find them both!', 'مفتاحان وباب واحد. جدهما معاً!'],
    press: ['Giant hammers! Wait for them to lift, then run!', 'مطارق عملاقة! انتظر حتى ترتفع، ثم اركض!'],
    odd: ['Only step on the even numbers! The odd ones bite!', 'اخطُ على الأرقام الزوجية فقط! الفردية تعض!'],
    time: ['These platforms had too much coffee! Slow them down!', 'هذه المنصات شربت قهوة كثيرة! أبطئها!'],
    bits: ['Ones and zeros! Let\'s build a bridge with them.', 'آحاد وأصفار! هيا نبني بها جسراً.'],
    sort: ['What a mess! Let\'s sort these blocks into stairs.', 'يا لها من فوضى! هيا نرتب المكعبات كالسلالم.'],
    room12: ['This is the core! Fix three computers, then climb! Don\'t look down!', 'هذه هي النواة! أصلح ثلاثة حواسيب، ثم تسلّق! لا تنظر إلى الأسفل!']
  };
  S.room.mystery = ['A brand new room! Nobody has ever seen it before. Not even me!', 'غرفة جديدة تماماً! لم يرها أحد من قبل. ولا حتى أنا!'];
  S.mystery = ['Mystery solved! Want another one?', 'حللنا اللغز! هل تريد غرفة أخرى؟'];
  // The guardians: hello, first hit, second hit, when they win, when they lose.
  S.boss = {
    boss1: [['I am The Glitch! I ate your doors. And you are dessert!', 'أنا الخلل! أكلت أبوابكم. وأنت الحلوى!'], ['Ouch! That was only a lucky hit!', 'آخ! ضربة حظ!'], ['My code! It is breaking!', 'الكود الخاص بي! إنه يتحطم!'], ['Ha ha ha! Game over, little robot!', 'ها ها ها! انتهت اللعبة أيها الروبوت الصغير!'], ['Oh no! Error! I am crashing!', 'يا إلهي! أنا أتحطم! أنا أتحطم!']],
    boss2: [['Mine! All mine! And your sparks will be mine too!', 'لي! كل شيء لي! وشراراتك ستصبح لي أيضاً!'], ['Hey! Give that back!', 'أنت! أعد لي هذا!'], ['Stop it! Not my treasure!', 'توقف! ليس كنزي!'], ['One more robot for my collection!', 'روبوت آخر أضمه إلى مجموعتي!'], ['My beautiful treasure! It is gone!', 'كنزي الجميل! لقد ضاع!']],
    boss3: [['I am The Cipher. You will never read my secrets.', 'أنا الشيفرة. لن تقرأ أسراري أبداً.'], ['You guessed one. Only one!', 'خمّنت واحداً. واحداً فقط!'], ['Impossible! Who told you?', 'مستحيل! من أخبرك؟'], ['Too hard for you? I thought so.', 'صعب عليك؟ كنت أعرف ذلك.'], ['My secrets! You solved them all!', 'أسراري! لقد حللتها كلها!']],
    boss4: [['Hello! Hello! Everything comes back to you! Back to you!', 'مرحباً! مرحباً! كل شيء يعود إليك! يعود إليك!'], ['That hurt! That hurt!', 'هذا يؤلمني! هذا يؤلمني!'], ['Stop it! Stop it!', 'كفى! توقف الآن! توقف الآن!'], ['Goodbye, robot! Goodbye!', 'وداعاً يا صغيري! وداعاً يا صغيري!'], ['Silence? No! Not silence!', 'لا أسمع صوتي! أين صوتي؟']],
    boss5: [['I am The Byte, the last guardian. No robot leaves this place!', 'أنا البايت، الحارس الأخير. لا يغادر أي روبوت هذا المكان!'], ['Only one hit. I still have power!', 'ضربة واحدة فقط. ما زالت لدي طاقة!'], ['How? You are only a little robot!', 'كيف؟ أنت مجرد روبوت صغير!'], ['Zero points for you! You lose, little robot!', 'واحد. صفر. لقد خسرت!'], ['System failure. You are free, little robot.', 'فشل النظام. أنت حر أيها الروبوت الصغير.']]
  };
  // Short tips and cheers while playing.
  S.chat = {
  squash: [['Bug fixed! Best kind of debugging.', 'تم إصلاح الحشرة! أفضل طريقة للتصحيح.'], ['Splat! One less bug.', 'سبلات! نقصت حشرة.'], ['Ctrl + Squash!', 'أحسنت! سحقت الحشرة!']],
  lava: [['Hot, hot, hot! Hold jump a little longer.', 'ساخن! اضغط القفز مدة أطول.'], ['Jump later, right at the edge.', 'اقفز متأخراً، عند الحافة تماماً.'], ['A dash in the air gets you further.', 'الاندفاع في الهواء يوصلك أبعد.']],
  timed: [['Watch the lamps on the posts. Green means go.', 'راقب مصابيح الأعمدة. الأخضر يعني انطلق.']], rule: [['That laser obeys code. Find the computer first.', 'هذا الليزر يطيع الكود. ابحث عن الحاسوب أولاً.']],
  laser: [['That one is low. Jump over it.', 'هذا منخفض. اقفز فوقه.']], drone: [['It always moves the same way. Go right behind it.', 'يتحرك دائماً بنفس الطريقة. مرّ خلفه مباشرة.']], bug: [['Land on top of it, or dash into it.', 'اهبط فوقها، أو اندفع نحوها.']],
  guard: [['Its shield is up! Reach the computer with the red arrow.', 'درعه يعمل! اذهب إلى الحاسوب ذي السهم الأحمر.'], ['Next computer! It is faster now.', 'الحاسوب التالي! أصبح أسرع.'], ['Last one! You can do this.', 'الأخير! تستطيع فعلها.']],
  bosswave: [['A wave on the floor: jump over it.', 'موجة على الأرض: اقفز فوقها.']], bosslane: [['Red floor means spikes are coming. Step off it!', 'الأرض الحمراء تعني أشواكاً قادمة. ابتعد عنها!']], bossrain: [['Look for the circles on the floor and keep moving.', 'انتبه للدوائر على الأرض واستمر بالحركة.']], boss: [['Do not touch it! Land on its head, or dash.', 'لا تلمسه! اهبط على رأسه أو اندفع.']],
  trapfloor: [['Tips showing? The spikes come out next. Wait, then go.', 'ظهرت الأطراف؟ ستخرج الأشواك. انتظر ثم انطلق.']], trapwall: [['The spears reach only half way. Use the other side.', 'الرماح تصل للنصف فقط. استخدم الجهة الأخرى.']], trappress: [['Go right after it lifts.', 'انطلق فور ارتفاعه.']],
  term: [['A broken computer! Let us look at its code.', 'هذا الحاسوب معطل! هيا نرى الكود.']], open: [['The door is open! Go, go, go!', 'الباب مفتوح! انطلق!']]
};
  S.all = function () {
    var more = Object.keys(S.room).map(function (k) { return [0, 'u'].concat(S.room[k]); });
    Object.keys(S.boss).forEach(function (k) { S.boss[k].forEach(function (q) { more.push([0, k].concat(q)); }); });
    Object.keys(S.chat).forEach(function (k) { S.chat[k].forEach(function (q) { more.push([0, 'u'].concat(q)); }); });
    return [].concat(S.intro, S.how, S.ending, S.radio, S.win, S.down, S.low, [[0, 'u'].concat(S.mystery)], more);
  };
  if (typeof module !== 'undefined') module.exports = S; else root.TLP_ESCAPE_SCRIPT = S;
})(this);
