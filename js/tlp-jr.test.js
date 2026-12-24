// Run with: node js/tlp-jr.test.js
const a = require('assert'), J = require('./tlp-jr.js');
for (const [t, started, k] of [['hi', false, 'hello'], ['A loop repeats steps', false, 'explain'], ['it repeats, right?', true, 'explain'], ['what is a loop', false, 'question'], ['I need help?', false, 'question'],
  ["i don't know", true, 'stuck'], ['What do you remember?', false, 'memory'], ['الحلقة تكرر الأوامر', false, 'explain'], ['ما هو المتغير؟', false, 'question'], ['high scores are kept in a variable', false, 'explain']]) a.strictEqual(J.kind(t, started), k, t);
a.ok(/stop/.test(J.script('a loop repeats', 0)[0]) && /example/.test(J.script('the cloud', 0)[0]));
a.ok(!/\?/.test(J.script('a loop', J.MAX)[0]));
J.TOPICS.forEach(t => { a.ok(t.slice(1).every(p => p.length === 2 && /[\u0600-\u06FF]/.test(p[1])), t[1][0]); a.ok(t[0].test(t[1][0]), t[1][0]); });
a.deepStrictEqual(J.readReply('EN: Oh, really? What if I change it?\nAR: حقاً؟ ماذا لو غيرته؟', 0), ['What if I change it?', 'ماذا لو غيرته؟']);
a.strictEqual(J.readReply('EN: So it is a box.\nAR: ما اسمه؟', 0), null);
a.strictEqual(J.readReply('EN: Thanks! What else?\nAR: شكرا', J.MAX), null);
a.strictEqual(J.readReply('Hello', 0), null);
const p = J.prompt(Array.from({ length: 9 }, () => ({ me: true, t: 'x'.repeat(300) })), 0);
a.ok(p.length <= 1800 && J.prompt([], J.MAX).length < 1800, String(p.length)); // the server cuts longer requests
const OFF = /\b(celebrity|politics|president|football|soccer|recipe|cooking|weather|horoscope|dating|love life|space travel|astronomy|movie|music|song|lyrics|medicine|doctor|health advice)\b/i;
a.ok(!OFF.test(p)); console.log('jr ok, longest request', p.length);
