/* Shared microphone input for the game: voice commands, the Guide and Ask Jr.
 * One place handles browser support, every speech error and the messages shown to the learner,
 * so each caller only says what to do with the text it hears.
 *
 * TLP_MIC.listen({ ar, interim, onStart, onText(text), onEnd(text, errorKey) }) -> { stop, abort } | null
 *   onEnd is always called exactly once, unless abort() was called. errorKey is null on success
 *   and on abort, and 'unsupported' when the browser has no speech recognition at all.
 * TLP_MIC.message(errorKey, ar) -> the learner-facing sentence for that key.
 */
(function (root) {
  'use strict';

  var SR = root.SpeechRecognition || root.webkitSpeechRecognition;

  var MSG = {
    unsupported: [
      'Voice input does not work in this browser. Use Chrome, Edge or Safari, or type instead.',
      'الإدخال الصوتي لا يعمل في هذا المتصفح. استخدم Chrome أو Edge أو Safari، أو اكتب.'
    ],
    'not-allowed': [
      'The microphone is blocked. Allow it from the address bar (the lock icon), then try again.',
      'الميكروفون محظور. اسمح به من شريط العنوان (أيقونة القفل) ثم حاول مرة أخرى.'
    ],
    'service-not-allowed': [
      'The microphone is blocked. Allow it from the address bar (the lock icon), then try again.',
      'الميكروفون محظور. اسمح به من شريط العنوان (أيقونة القفل) ثم حاول مرة أخرى.'
    ],
    'audio-capture': [
      'No microphone was found. Plug one in, or type instead.',
      'لم يتم العثور على ميكروفون. وصّل واحداً، أو اكتب.'
    ],
    network: [
      'Voice input needs an internet connection. Check your connection, or type instead.',
      'الإدخال الصوتي يحتاج اتصالاً بالإنترنت. تحقق من الاتصال، أو اكتب.'
    ],
    service: [
      'Voice service is not available right now. Type your question instead.',
      'خدمة الصوت غير متاحة الآن. اكتب سؤالك بدلاً من ذلك.'
    ],
    signin: [
      'Sign in to use voice input. You can always type instead.',
      'سجّل الدخول لاستخدام الإدخال الصوتي. يمكنك دائماً الكتابة.'
    ],
    limit: [
      'You have used today\'s voice questions. Type your question instead.',
      'استخدمت أسئلة الصوت اليوم. اكتب سؤالك بدلاً من ذلك.'
    ],
    'no-speech': [
      'I did not hear anything. Tap the microphone and speak clearly.',
      'لم أسمع شيئاً. اضغط الميكروفون وتحدث بوضوح.'
    ],
    other: [
      'Voice input stopped. Try again, or type instead.',
      'توقف الإدخال الصوتي. حاول مرة أخرى، أو اكتب.'
    ]
  };

  // The signed-in learner's session token (null for guests or when accounts are not loaded).
  function sessionToken() {
    try {
      if (!root.TLP_AUTH || !TLP_AUTH.supabase) return Promise.resolve(null);
      return TLP_AUTH.supabase.auth.getSession().then(function (r) { return r.data && r.data.session ? r.data.session.access_token : null; }).catch(function () { return null; });
    } catch (e) { return Promise.resolve(null); }
  }

  function message(key, ar) {
    var m = MSG[key] || MSG.other;
    return ar ? m[1] : m[0];
  }

  // Records the learner and sends the clip to the server for transcription. Used where the browser's
  // own speech service is missing (the desktop app, Firefox). Tap again to stop; stops by itself after 15 seconds.
  var SERVICE = 'speech-to-text', MAX_MS = 15000, MAX_BYTES = 2 * 1024 * 1024;
  function recorderSupported() { return !!(root.MediaRecorder && navigator.mediaDevices && navigator.mediaDevices.getUserMedia); }
  function extFor(type) { return /mp4/.test(type) ? 'm4a' : /ogg/.test(type) ? 'ogg' : /wav/.test(type) ? 'wav' : 'webm'; }
  function recordListen(o) {
    var finish = function (text, err) { if (typeof o.onEnd === 'function') o.onEnd(text || '', err || null); };
    var chunks = [], rec = null, stream = null, timer = 0, over = false, stopAsked = false;
    function release() { if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; }
    function send() {
      release();
      if (over) return;
      over = true;
      var type = (rec && rec.mimeType) || 'audio/webm', blob = new Blob(chunks, { type: type });
      if (!blob.size) return finish('', 'no-speech');
      if (blob.size > MAX_BYTES) return finish('', 'other');
      var c = root.TLP_CONFIG;
      if (!c || !c.SUPABASE_URL) return finish('', 'service');
      if (typeof o.onProcessing === 'function') o.onProcessing();
      var body = new FormData();
      body.append('audio', blob, 'speech.' + extFor(type));
      body.append('language', o.ar ? 'ar' : 'en');
      // Voice is for signed-in learners: the server needs the session token, not just the public key.
      sessionToken().then(function (tok) {
        if (!tok) return Promise.reject('signin');
        return fetch(c.SUPABASE_URL.trim() + '/functions/v1/' + SERVICE, {
          method: 'POST', body: body,
          headers: { apikey: c.SUPABASE_ANON_KEY.trim(), Authorization: 'Bearer ' + tok }
        }).then(function (r) {
          if (r.status === 401) return Promise.reject('signin');
          if (r.status === 429) return Promise.reject('limit');
          return r.ok ? r.json() : Promise.reject(r.status);
        });
      }).then(function (d) { finish(d && d.text ? d.text : '', d && d.text ? null : 'no-speech'); })
        .catch(function (e) {
          if (e === 'signin' || e === 'limit') return finish('', e);
          // Offline is a connection problem. Online but failing means the voice service itself is down or missing.
          finish('', navigator.onLine === false ? 'network' : 'service');
        });
    }
    function stopNow() {
      stopAsked = true; clearTimeout(timer);
      if (rec && rec.state !== 'inactive') { try { rec.stop(); } catch (e) { send(); } }
    }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (s) {
      stream = s;
      if (over) return release();
      var type = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'].filter(function (t) { return !root.MediaRecorder.isTypeSupported || root.MediaRecorder.isTypeSupported(t); })[0];
      rec = type ? new root.MediaRecorder(s, { mimeType: type }) : new root.MediaRecorder(s);
      rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
      rec.onstop = send;
      rec.start();
      if (o.onStart) o.onStart();
      if (typeof o.onRecording === 'function') o.onRecording();
      timer = setTimeout(stopNow, MAX_MS);
      if (stopAsked) stopNow();
    }).catch(function (e) {
      over = true;
      var name = e && e.name;
      finish('', name === 'NotAllowedError' || name === 'SecurityError' ? 'not-allowed' : name === 'NotFoundError' ? 'audio-capture' : 'other');
    });
    return {
      stop: stopNow,
      abort: function () { over = true; clearTimeout(timer); if (rec && rec.state !== 'inactive') { try { rec.stop(); } catch (e) {} } release(); }
    };
  }

  // Every recording (SpeechRecognition or MediaRecorder) pauses the background music until it ends or is aborted.
  function listen(o) {
    o = o || {};
    var music = root.TLP_MUSIC, held = false;
    var release = function () { if (held) { held = false; music.resumeFromMic(); } };
    if (music) { music.pauseForMic(); held = true; }
    var userEnd = o.onEnd;
    o = Object.assign({}, o, { onEnd: function (t, e) { release(); if (typeof userEnd === 'function') userEnd(t, e); } });
    var h = listenRaw(o);
    if (!h) { release(); return null; }
    var ab = h.abort;
    h.abort = function () { ab(); release(); };
    return h;
  }
  function listenRaw(o) {
    o = o || {};
    var finish = function (text, err) { if (typeof o.onEnd === 'function') o.onEnd(text || '', err || null); };
    // The desktop app and browsers without speech recognition record the learner and transcribe it on the server.
    if (!SR || root.TLP_DESKTOP) { if (recorderSupported()) return recordListen(o); finish('', 'unsupported'); return null; }

    var rec, heard = '', err = null, over = false, fallback = null, asked = false;
    try { rec = new SR(); } catch (e) { finish('', 'unsupported'); return null; }
    rec.lang = o.ar ? 'ar-EG' : 'en-US';
    rec.interimResults = !!o.interim;
    rec.maxAlternatives = 1;
    rec.continuous = false;

    rec.onstart = function () { if (o.onStart) o.onStart(); };
    rec.onresult = function (e) {
      var t = '';
      for (var i = 0; i < e.results.length; i++) t += e.results[i][0].transcript;
      heard = t.trim();
      if (o.onText) o.onText(heard);
    };
    rec.onerror = function (e) { err = e.error || 'other'; };
    rec.onend = function () {
      if (over) return;
      // The browser's speech service is unreachable: record and transcribe on the server instead.
      if (err === 'network' && !heard && recorderSupported() && !fallback) {
        if (asked) { over = true; return finish('', 'network'); }
        over = true;
        fallback = recordListen(Object.assign({}, o, { onStart: null }));
        return;
      }
      over = true;
      if (err === 'aborted') return finish(heard, null);
      if (heard) return finish(heard, null);
      finish('', err || 'no-speech');
    };

    try { rec.start(); }
    catch (e) { over = true; setTimeout(function () { finish('', 'other'); }, 0); return null; }

    return {
      stop: function () { asked = true; if (fallback) return fallback.stop(); try { rec.stop(); } catch (e) {} },
      abort: function () { if (fallback) return fallback.abort(); over = true; try { rec.abort(); } catch (e) {} }
    };
  }

  root.TLP_MIC = { listen: listen, message: message, supported: !!SR || recorderSupported() };
})(window);
