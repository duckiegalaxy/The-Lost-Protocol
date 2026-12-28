/*
 * Module: Escape the Facility, the soundtrack player
 * Every room and every guardian has an own song (assets/music, written in tools/escape-songs.js).
 * A file holds a little of the loop's end before it and of its start after it, so LOOP seconds from LEAD never shows a seam.
 */
(function (root) {
  'use strict';
  var LEAD = .3, LOOP = { title: 51.42857, city: 41.73913, ending: 48.00000, room1: 49.65517, room2: 45.71429, room3: 43.63636, room4: 45.00000, room5: 48.81356, room6: 41.14286, spikes: 47.21311, belt: 42.98507, room7: 55.38462, room8: 42.35294, room9: 46.45161, pass: 52.36364, room10: 44.30769, room11: 45.71429, press: 40.00000, odd: 45.00000, time: 41.73913, bits: 43.63636, sort: 41.14286, room12: 38.40000, boss1: 37.89474, boss2: 42.35294, boss3: 39.45205, boss4: 36.00000, boss5: 33.48837, fork: 40.56338, count: 38.91892, tools: 44.30769, dict: 48.00000, boss6: 32.35955 };
  var cache = {}, order = [], want = '';
  // The last few songs stay in memory.
  function get(id) {
    if (!cache[id]) {
      cache[id] = fetch('assets/music/' + id + '.mp3').then(function (r) { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(function (b) { return new OfflineAudioContext(2, 1, 44100).decodeAudioData(b); });
      order.push(id); cache[id].catch(function () { delete cache[id]; order.splice(order.indexOf(id), 1); }); if (order.length > 3) delete cache[order.shift()];
    }
    return cache[id];
  }
  function play(id) {
    if (!LOOP[id] || want === id) return; want = id;
    get(id).then(function (b) { if (want === id) root.TLP_MUSIC.song(b, LEAD, LEAD + LOOP[id]); }).catch(function (e) { if (want === id) want = ''; console.warn('No song:', e); });
  }
  var api = { LOOP: LOOP, play: play, prepare: function (id) { if (LOOP[id]) get(id).catch(function () {}); } };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TLP_ESCAPE_MUSIC = api;
})(typeof window === 'undefined' ? globalThis : window);
