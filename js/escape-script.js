/*
 * Module: Escape the Facility, everything that is said out loud
 * [when, who, English, Arabic]. who: s narrator, l Dr. Lena Voss, v the virus, u Unison.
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
    [.3, 'u', 'Hi! I\'m Unison, your flying sidekick! First, let\'s run!', 'مرحباً! أنا يونيسون! أولاً، هيا نركض!'],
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
    [81, 'u', 'Hey! I\'m Unison. I fly, you run. Deal?', 'أهلاً! أنا يونيسون. أنا أطير وأنت تركض. اتفقنا؟'],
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
  S.all = function () { return [].concat(S.intro, S.how, S.ending, S.radio, S.win, S.down, S.low); };
  if (typeof module !== 'undefined') module.exports = S; else root.TLP_ESCAPE_SCRIPT = S;
})(this);
