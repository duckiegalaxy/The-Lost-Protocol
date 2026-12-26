// Run with: node js/tlp-guide.test.js
const a = require('assert'), G = require('./tlp-guide.js');
const cases = {
  'How do I get Sparks?': 'quests', 'كيف أحصل على Sparks؟': 'quests',
  'open the shop': 'shop', 'where is the little student': 'jr', 'call the robot': 'jr', 'فين الطالب': 'jr', 'I want to change my character': 'avatar', 'where is the leaderboard?': 'board', 'play with a friend': 'multi',
  'play football': 'cup', 'robocup': 'goblet', 'rescue maze': 'goblet', 'turn off the music': 'sound', 'play': 'missions', 'dark mode': 'theme', 'log in': 'account', 'daily challenge': 'daily',
  'Which level suits me?': 'test', 'ما المستوى المناسب لي؟': 'test', 'who has the most stars': 'board', 'مين الأول في اللعبة': 'board', 'ازاي احفظ تقدمي': 'account',
  'my dad wants to see how I am doing': 'parent', 'what is a loop': 'tutor', 'عايز حد يشرحلي البرمجة': 'tutor', 'loop lab': 'arcade',
  'وديني المتجر': 'shop', 'عايز اغير شخصيتي': 'avatar', 'أين لوحة الصدارة؟': 'board', 'العب مع صديق': 'multi', 'كرة القدم': 'cup',
  'افتح الإعدادات': 'settings', 'المهمات': 'missions', 'المهام اليومية': 'quests', 'أنا جديد هنا': 'tour', 'فين المكتبة': 'library', 'مختبر التاريخ': 'history', 'الصوت': 'sound'
};
for (const [q, id] of Object.entries(cases)) a.strictEqual(G.match(q).id, id, q);
G.PLACES.filter(p => p.id !== 'arabic').forEach(p => { a.strictEqual(G.match(p.en).id, p.id, p.en); a.strictEqual(G.match(p.ar).id, p.id, p.ar); });
a.ok(G.match('open the shop').go && !G.match('open the shop').ask);
a.ok(G.match('How do I get Sparks?').ask && G.match('كيف أحصل على Sparks؟').ask);
a.strictEqual(G.match('banana').id, null);

// The request must fit the server limit and pass the server's topic filter.
const OFF = /\b(celebrity|politics|president|football|soccer|recipe|cooking|weather|horoscope|dating|love life|space travel|astronomy|movie|music|song|lyrics|medicine|doctor|health advice)\b/i;
const p = G.prompt('x'.repeat(900), true);
a.ok(p.length < 1800 && /id none\.$/.test(p), String(p.length));
a.ok(!OFF.test(p));

a.deepStrictEqual([' Shop\n', 'id: shop', '**shop**', 'none.'].map(r => G.readReply(r).id), ['shop', 'shop', 'shop', null]);
a.strictEqual(G.readReply('leaderboard').id, 'board');
for (const bad of ['admin', 'hello there', '']) a.strictEqual(G.readReply(bad), null, bad);
console.log('guide ok, longest request', p.length);
// Typos: a near miss finds the place, but only as a suggestion ("did you mean"), never by opening it.
a.strictEqual(G.fuzzy('shpo').id, 'shop');
a.strictEqual(G.fuzzy('cat').id, null, 'three letter words get no typo allowance');
a.strictEqual(G.fuzzy('leaderbord').id, 'board');
a.strictEqual(G.match('stop').id, null, 'a near miss is never an exact match');
a.strictEqual(G.match('shpo').id, null, 'typos are not exact matches');
// Suggestions while typing start with what was typed.
a.ok(G.suggest('sho').some(p => p.id === 'shop'));
a.strictEqual(G.suggest('a').length, 0);
// Game questions are answered without the AI.
a.ok(G.faq('what is the lifeline?') && G.faq('do I need an account') && G.faq('can I play offline'));
a.strictEqual(G.faq('what is a loop'), null);
console.log('guide typos + faq ok');

