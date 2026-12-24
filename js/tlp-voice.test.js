// node js/tlp-voice.test.js
const assert = require('assert'), V = require('./tlp-voice.js');
assert.deepStrictEqual(V.runs('استخدم for loop هنا.').map(r => [r.t, r.ar]), [['استخدم', true], ['for loop', false], ['هنا.', true]]);
assert.deepStrictEqual(V.runs('Use a loop.'), [{ t: 'Use a loop.', ar: false }]);
assert.deepStrictEqual(V.sentences('Pi is 3.5 here. Node.js runs! Ok'), ['Pi is 3.5 here.', 'Node.js runs!', 'Ok']);
assert.strictEqual(V.tidy('🚀 **Go** -> next_step'), 'Go, next step');
assert.strictEqual(V.tidy('الـ loop → تكرر'), 'ال loop، تكرر');
const best = l => l.map(name => ({ name, lang: 'en-US' })).sort((a, b) => V.rank(a) - V.rank(b))[0].name;
assert.strictEqual(best(['Microsoft Zira', 'Google US English', 'Microsoft Ava Online (Natural)', 'Zarvox']), 'Microsoft Ava Online (Natural)');
assert.strictEqual(best(['Microsoft David', 'Samantha', 'Zarvox']), 'Samantha');
console.log('voice ok');
// Every recorded sentence listed in index.json has its file, and a known line still finds its clip.
const fs = require('fs'), dir = __dirname + '/../assets/voice/', list = JSON.parse(fs.readFileSync(dir + 'index.json', 'utf8'));
assert.deepStrictEqual(list.filter(n => !fs.existsSync(dir + n + '.mp3')), []);
assert(list.includes(V.clipName(V.sentences(V.tidy('A variable is a labelled box. This one is called score.'))[0])));
console.log('recordings ok', list.length);
