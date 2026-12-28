// node js/escape-music.test.js : every level has an own, well written and recorded song.
'use strict';
const M = require('./escape-music.js'), T = require('../tools/escape-songs.js'), C = require('./escape-core.js'), assert = require('assert'), fs = require('fs'); require('./escape-rooms.js');
C.LEVELS.concat({ id: 'title' }, { id: 'city' }, { id: 'ending' }).forEach(l => { assert(T.SONGS[l.id], 'no song for ' + l.id); assert(fs.statSync(__dirname + '/../assets/music/' + l.id + '.mp3').size > 3e5, 'not recorded: ' + l.id); });
const seen = new Set();
for (const [id, q] of Object.entries(T.SONGS)) {
  assert(Math.abs(M.LOOP[id] - 5760 / q[0]) < 1e-4, id + ': loop length');
  assert(q[8].length === 32 && q[9].length === 32, id + ': a melody is 32 steps'); assert(/^[0-9ab.-]+$/.test(q[8] + q[9]), id); assert(T.KIT[q[4]] && T.BASS[q[5]] && q[3].length === 4, id);
  for (const k of 'kshop') assert.equal(T.KIT[q[4]][k].length, 16, q[4] + k); assert.equal(T.BASS[q[5]].length, 16, q[5]);
  assert(!seen.has(q[8]), id + ': same melody twice'); seen.add(q[8]);
}
console.log('music ok,', seen.size, 'songs');
