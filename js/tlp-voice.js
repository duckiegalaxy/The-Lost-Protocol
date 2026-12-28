/*
 * Narration voice, shared by every page (window.TLP_VOICE, also TLP.Voice).
 *
 * The game's own lines are recorded: assets/voice holds one small MP3 for each
 * sentence, made with the free Supertonic 3 voice model, so they sound the same
 * on every device. Anything else (a learner's name, an AI answer) is read by the
 * browser's speech engine. For that this file ranks the natural voices first and
 * the harsh ones last, cleans symbols out of the text, reads sentence by
 * sentence, and inside an Arabic sentence hands English words to an English voice.
 *
 * Only one passage is spoken at a time: every new one raises `generation`, and
 * callbacks of an older generation do nothing.
 */
(function (root) {
  'use strict';
  var AR = /[؀-ۿ]/;
  var generation = 0, timers = [], told = false;

  function get(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function set(k, v) { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) {} }

  // Narration loudness 0..1: master times narration, from the volume dialog.
  function level() {
    var v = {};
    try { v = JSON.parse(get('tlp-volumes')) || {}; } catch (e) {}
    var pct = function (n, d) { n = Number(n == null ? d : n); return isFinite(n) ? Math.max(0, Math.min(100, n)) / 100 : 0; };
    return pct(v.master, 85) * pct(v.narr, 100);
  }

  /* ---- Recorded lines ---- */
  // A clip is named after a hash of its sentence; index.json lists the names.
  var clips = {}, DIR = 'assets/voice/', player = null;
  function clipName(s) {
    var a = 0xdeadbeef, b = 0x41c6ce57;
    for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
  }
  // The clip of a sentence, or '' when there is none or the listener chose a device voice.
  function clipOf(s) {
    var n = clipName(s);
    return clips[n] && !get(AR.test(s) ? 'tlp-voice-ar2' : 'tlp-voice-en2') ? n : '';
  }
  // Downloads a clip once; the next one is fetched while the current one plays.
  var loads = {};
  function load(n) {
    return loads[n] = loads[n] || fetch(DIR + n + '.mp3').then(function (r) { if (!r.ok) throw 0; return r.blob(); }).then(function (b) { return URL.createObjectURL(b); })
      .catch(function (e) { delete loads[n]; throw e; });
  }
  function play(part, run, done) {
    var over = false, guard, end = function (failed) {
      if (over) return; over = true; clearTimeout(guard);
      if (!active(run)) return;
      if (failed) part.rest.unshift.apply(part.rest, spoken(part.t));
      done();
    };
    guard = later(function () { end(true); }, 8000, run);
    load(part.clip).then(function (url) {
      if (!active(run) || over) return;
      clearTimeout(guard); guard = later(function () { end(false); }, 6000 + part.t.length * 180, run);
      player = player || new Audio();
      player.onended = function () { end(false); }; player.onerror = function () { end(true); };
      player.src = url; player.volume = level(); player.playbackRate = isKid() ? .95 : 1;
      return player.play();
    }).catch(function () { end(true); });
  }

  /* ---- Choosing a voice ---- */
  // Lower is better. Neural voices sound human, the old built-in ones do not,
  // and macOS also ships joke voices that must never be picked.
  var GOOD = {
    en: ['ava', 'emma', 'jenny', 'aria', 'michelle', 'andrew', 'brian', 'sonia', 'libby'],
    ar: ['zariyah', 'salma', 'hamed', 'shakir', 'fatima', 'sana', 'layla', 'laila', 'amina']
  };
  var HARSH = /zira|david|mark\b|hazel|george|susan|hoda|naayf/;
  var AWFUL = /espeak|albert|bad news|bahh|bells|boing|bubbles|cellos|fred|good news|jester|junior|kathy|organ|ralph|superstar|trinoids|whisper|wobble|zarvox|grandma|grandpa|rocko|eddy|flo\b|reed|sandy|shelley/;
  function rank(v) {
    var n = String(v.name || '').toLowerCase(), l = String(v.lang || '').toLowerCase(), list = /^ar/.test(l) ? GOOD.ar : GOOD.en;
    var liked = list.findIndex(function (g) { return n.indexOf(g) > -1; });
    var score = AWFUL.test(n) ? 900
      : /natural|neural/.test(n) ? 0
      : /premium|enhanced|siri/.test(n) ? 100
      : /google/.test(n) ? 200
      : HARSH.test(n) ? 700
      : 400;
    score += liked > -1 ? liked : 20;
    if (/^en/.test(l) && !/^en[-_]us/.test(l)) score += 30;
    return score;
  }
  function all() { try { return speechSynthesis.getVoices() || []; } catch (e) { return []; } }
  function voices(arabic) {
    return all().filter(function (v) { return (arabic ? /^ar/i : /^en/i).test(v.lang || ''); })
      .sort(function (a, b) { return rank(a) - rank(b); });
  }
  // `localOnly` is the retry when an online voice cannot play.
  function pick(arabic, localOnly) {
    var vs = voices(arabic).filter(function (v) { return !localOnly || v.localService; });
    var mine = get(arabic ? 'tlp-voice-ar2' : 'tlp-voice-en2');
    return vs.filter(function (v) { return v.name === mine; })[0] || vs[0] || null;
  }

  /* ---- Preparing the text ---- */
  // Symbols are read out as noise ("asterisk", "right arrow"), so they become
  // pauses or words, and emoji are dropped.
  function tidy(text) {
    var s = String(text == null ? '' : text).replace(/<[^>]+>/g, ' '), ar = AR.test(s);
    return s
      .replace(/[\u{1F000}-\u{1FAFF}☀-➿️‍ـ]/gu, '')
      .replace(/\s*(?:->|=>|→|←|•|·|\||—|–| - )\s*/g, ar ? '، ' : ', ')
      .replace(/ === | == /g, ar ? ' يساوي ' : ' equals ')
      .replace(/ = /g, ar ? ' يساوي ' : ' is ')
      .replace(/ \+ /g, ar ? ' زائد ' : ' plus ')
      .replace(/&amp;|&/g, ar ? ' و ' : ' and ')
      .replace(/([A-Za-z])_(?=[A-Za-z])/g, '$1 ')
      .replace(/[*_#~`<>{}\[\]\\^«»"“”]/g, ' ')
      .replace(/\s+([.,!?،؟:;])/g, '$1').replace(/([,،])\s*[,،]/g, '$1').replace(/\s+/g, ' ').trim();
  }
  function localize(text) {
    var clean = String(text == null ? '' : text).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    var A = root.TLP_ARABIC;
    if (!A || !A.isActive() || AR.test(clean)) return clean;
    var ar = A.t(clean);
    if (AR.test(ar) && all().length && !voices(true).length && !sentences(tidy(ar)).every(clipOf)) { tellNoArabic(); return clean; }
    return ar;
  }
  // Without an Arabic voice the browser would read Arabic letters with an
  // English one. English narration is better than that noise.
  function tellNoArabic() {
    if (told) return; told = true;
    try { document.dispatchEvent(new CustomEvent('tlp-say', { detail: { en: 'This browser has no Arabic voice, so I read in English. Microsoft Edge has clear Arabic voices.', ar: 'لا يوجد صوت عربي في هذا المتصفح، لذلك أقرأ بالإنجليزية. متصفح Microsoft Edge فيه أصوات عربية واضحة.', quiet: true } })); } catch (e) {}
  }

  // Sentence ends only; "3.5" and "Node.js" stay whole.
  function sentences(text) {
    return (text.match(/[^.!?؟]+(?:[.!?؟](?=\S)[^.!?؟]*)*[.!?؟]*\s*/g) || [text]).map(function (s) { return s.trim(); }).filter(Boolean);
  }
  // Cuts "استخدم for loop هنا" into Arabic, English, Arabic.
  function runs(text) {
    if (!AR.test(text)) return [{ t: text, ar: false }];
    var out = [], re = /[A-Za-z][A-Za-z0-9+#'.\/-]*(?:\s+[A-Za-z0-9][A-Za-z0-9+#'.\/-]*)*/g, at = 0, m;
    var add = function (t, ar) {
      if (!/[A-Za-z0-9؀-ۿ]/.test(t)) return;
      out.push({ t: t.trim(), ar: ar });
    };
    while ((m = re.exec(text))) { add(text.slice(at, m.index), true); add(m[0], false); at = m.index + m[0].length; }
    add(text.slice(at), true);
    return out;
  }

  /* ---- Speaking ---- */
  function active(run) { return run === generation; }
  function later(fn, ms, run) {
    var id = setTimeout(function () { timers = timers.filter(function (x) { return x !== id; }); if (active(run)) fn(); }, ms);
    timers.push(id);
    return id;
  }
  function isKid() {
    try { return document.body.classList.contains('path-g16') || get('tlp-path') === 'g16'; } catch (e) { return false; }
  }
  // English words inside an Arabic sentence: keep to a woman's or a man's voice
  // throughout, unless the listener chose the English voice.
  var WOMAN = /ava|emma|jenny|aria|michelle|sonia|libby|zira|hazel|susan|samantha|female|zariyah|salma|fatima|sana|layla|laila|amina|hoda/i;
  function partner() {
    var ar = pick(true), en = pick(false);
    if (!ar || !en || get('tlp-voice-en2')) return en;
    return voices(false).filter(function (v) { return !AWFUL.test(v.name.toLowerCase()) && WOMAN.test(v.name) === WOMAN.test(ar.name); })[0] || en;
  }
  function utter(part, run, done, localOnly) {
    var voice = part.mixed && !localOnly ? partner() : pick(part.ar, localOnly), over = false, guard;
    if (part.ar && !voice && all().length) { done(); return; }
    var u = new SpeechSynthesisUtterance(part.t);
    if (voice) { u.voice = voice; u.lang = voice.lang; } else u.lang = part.ar ? 'ar-SA' : 'en-US';
    u.rate = isKid() ? .88 : part.ar ? .93 : .95;
    u.pitch = 1;
    u.volume = level() * .9;
    var end = function (failed) {
      if (over) return; over = true; clearTimeout(guard);
      if (!active(run)) return;
      if (failed && !localOnly && voice && !voice.localService && pick(part.ar, true)) utter(part, run, done, true);
      else done();
    };
    u.onend = function () { end(false); };
    u.onerror = function () { end(true); };
    // Some browsers never report the end of a sentence; do not hang the story.
    guard = later(function () { end(false); }, 6000 + part.t.length * 180, run);
    speechSynthesis.speak(u);
  }
  // One sentence for the browser's engine, cut into its language runs.
  function spoken(s) {
    var v = AR.test(s) && pick(true);
    // Neural Arabic voices read English words well, so the sentence stays whole.
    var list = v && /natural|neural/i.test(v.name) ? [{ t: s, ar: true }] : runs(s);
    return list.map(function (p, i) { return { t: p.t, ar: p.ar, mixed: !!v && !p.ar, gap: i === list.length - 1 ? 200 : 0 }; });
  }
  // Reads one line sentence by sentence: the recording if there is one.
  function line(text, run, done) {
    var parts = [];
    sentences(tidy(text)).forEach(function (s) {
      var n = clipOf(s);
      if (n) parts.push({ t: s, clip: n, gap: 120, rest: parts }); else parts.push.apply(parts, spoken(s));
    });
    (function next() {
      if (!active(run)) return;
      var p = parts.shift();
      if (!p) { done(); return; }
      if (parts[0] && parts[0].clip) load(parts[0].clip).catch(function () {});
      var after = function () { if (p.gap) later(next, p.gap, run); else next(); };
      if (p.clip) play(p, run, after);
      else if (root.speechSynthesis && root.SpeechSynthesisUtterance) utter(p, run, after);
      else after();
    })();
  }
  // The clip list and the list of voices arrive late on the first visit; wait briefly.
  var listed = false;
  function ready(fn, run) {
    var tries = 0;
    (function look() { if ((listed && all().length) || tries++ > 12) fn(); else later(look, 80, run); })();
  }
  function quiet() { return level() <= 0; }

  function stop() {
    generation++;
    timers.forEach(clearTimeout); timers = [];
    try { speechSynthesis.cancel(); } catch (e) {}
    if (player) player.pause();
    busy(false);
  }
  // Lets the music step back while somebody is talking.
  function busy(on) {
    if (api.speaking === on) return;
    api.speaking = on;
    try { root.dispatchEvent(new CustomEvent('tlp-voice', { detail: { on: on } })); } catch (e) {}
  }
  function speak(text, onend) {
    stop();
    var run = generation, end = function () { busy(false); if (onend) onend(); };
    if (!String(text == null ? '' : text).trim() || quiet()) { end(); return; }
    busy(true);
    ready(function () { line(localize(text), run, end); }, run);
  }
  /* ---- Story lines: one recording for a whole line, each character with an own voice (assets/story) ---- */
  var STORY = 'assets/story/', tales = {};
  function tale(n) {
    return tales[n] = tales[n] || fetch(STORY + n + '.mp3').then(function (r) { if (!r.ok) throw 0; return r.blob(); }).then(function (b) { return URL.createObjectURL(b); }).catch(function (e) { delete tales[n]; throw e; });
  }
  // Fetches the lines before they are needed, so none of them starts late. lines: [[who, text], ...]
  function prepare(lines) { if (!quiet()) lines.forEach(function (q) { tale(clipName(q[0] + '|' + q[1])).catch(function () {}); }); }
  // onend always comes: after the recording, or, when muted or blocked, after the time it takes to read the line.
  function story(who, text, onend) {
    stop();
    var run = generation, over = false, end = function () { if (over || !active(run)) return; over = true; busy(false); if (onend) onend(); }, read = 900 + text.length * 60;
    if (quiet()) { later(end, read, run); return; }
    busy(true);
    tale(clipName(who + '|' + text)).then(function (url) {
      if (!active(run)) return;
      player = player || new Audio(); player.onended = end; player.onerror = function () { later(end, read, run); };
      player.src = url; player.volume = level(); player.playbackRate = 1; later(end, 15000, run);
      return player.play();
    }).catch(function () { later(end, read, run); });
  }
  // Reads a list and reports which line is being read, so the page can light it
  // up. When muted the steps still advance, on a timer.
  function speakSteps(texts, onstep, onend) {
    stop();
    var run = generation, list = texts || [], i = 0, silent = quiet();
    if (!silent) busy(true);
    var next = function () {
      if (!active(run)) return;
      if (i >= list.length) { busy(false); if (onend) onend(); return; }
      if (onstep) onstep(i);
      var t = list[i++];
      if (silent) later(next, 2100, run); else line(localize(t), run, next);
    };
    if (silent) next(); else ready(next, run);
  }

  /* ---- Choosing a voice by hand (volume dialog) ---- */
  function ui() {
    var row = function (ar) {
      var vs = voices(ar), key = ar ? 'tlp-voice-ar2' : 'tlp-voice-en2', now = get(key);
      var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
      return '<div class="voicerow"><label><b>' + (ar ? 'Arabic voice' : 'English voice') + '</b><select class="ar-bilingual" data-voice="' + key + '"><option value="">Unison ★</option>' +
        vs.map(function (v) { return '<option value="' + esc(v.name) + '"' + (v.name === now ? ' selected' : '') + '>' + esc(v.name.replace(/^Microsoft | Online \(Natural\)/g, '')) + (/natural/i.test(v.name) ? ' ★' : '') + '</option>'; }).join('') +
        '</select></label><button type="button" class="tlpm-btn" data-try="' + (ar ? 'ar' : 'en') + '">Listen</button></div>';
    };
    return '<div class="voiceset">' + row(false) + row(true) + '<p class="s">Unison is a computer-generated voice.</p>' + '</div>';
  }
  function wire(box) {
    box.querySelectorAll('[data-voice]').forEach(function (s) { s.onchange = function () { set(s.dataset.voice, s.value); }; });
    box.querySelectorAll('[data-try]').forEach(function (b) {
      b.onclick = function () { speak(b.dataset.try === 'ar' ? 'أهلاً! أنا دليلك في اللعبة. هيا نتعلم الـ loops والـ functions معاً.' : 'Hi! I am your guide. Let us learn loops and functions together.'); };
    });
  }

  var api = { story: story, prepare: prepare, speak: speak, speakSteps: speakSteps, stop: stop, pick: pick, voices: voices, localize: localize, tidy: tidy, runs: runs, sentences: sentences, rank: rank, clipName: clipName, ui: ui, wire: wire, speaking: false };
  root.TLP_VOICE = api;
  if (root.document && root.fetch) fetch(DIR + 'index.json').then(function (r) { return r.json(); }).then(function (l) { l.forEach(function (n) { clips[n] = 1; }); }).catch(function () {}).then(function () { listed = true; });
  if (root.speechSynthesis) { all(); try { speechSynthesis.addEventListener('voiceschanged', all); } catch (e) {} }
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window === 'undefined' ? globalThis : window);
