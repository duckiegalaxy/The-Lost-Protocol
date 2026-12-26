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
      'Voice input needs an internet connection to the browser speech service. Check your connection, or type instead.',
      'الإدخال الصوتي يحتاج اتصالاً بالإنترنت. تحقق من الاتصال، أو اكتب.'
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

  function message(key, ar) {
    // The desktop app's browser engine has no speech service key, so every voice request fails the same way there.
    if (key === 'network' && root.TLP_DESKTOP) return ar ? 'الإدخال الصوتي غير متاح في تطبيق سطح المكتب بعد. اكتب سؤالك، أو استخدم الموقع في Chrome أو Edge.' : 'Voice input is not available in the desktop app yet. Type your question, or use the website in Chrome or Edge.';
    var m = MSG[key] || MSG.other;
    return ar ? m[1] : m[0];
  }

  function listen(o) {
    o = o || {};
    var finish = function (text, err) { if (typeof o.onEnd === 'function') o.onEnd(text || '', err || null); };
    if (!SR) { finish('', 'unsupported'); return null; }

    var rec, heard = '', err = null, over = false;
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
      over = true;
      if (err === 'aborted') return finish(heard, null);
      if (heard) return finish(heard, null);
      finish('', err || 'no-speech');
    };

    try { rec.start(); }
    catch (e) { over = true; setTimeout(function () { finish('', 'other'); }, 0); return null; }

    return {
      stop: function () { try { rec.stop(); } catch (e) {} },
      abort: function () { over = true; try { rec.abort(); } catch (e) {} }
    };
  }

  root.TLP_MIC = { listen: listen, message: message, supported: !!SR };
})(window);
