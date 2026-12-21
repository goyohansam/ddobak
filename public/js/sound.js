// 또박또박 받아쓰기 — 소리
// · 문장 들려주기: audio 폴더에 녹음 파일이 있는 문장(data.js 의 AUDIO.ids)은 녹음으로,
//   없는 문장은 기기에 들어 있는 한국어 읽어 주기 기능으로 읽습니다.
// · 효과음: 정답 "딩동", 색연필 "슥", 통과 가락. 설정에서 끌 수 있습니다(문장 들려주기는 끄지 않습니다).
(function () {
  var LS_FX = 'ddobak2_fx', LS_SLOW = 'ddobak2_slow';
  var fx = true, slowMode = 2;       // slowMode: 1 = 조금 느리게, 2 = 많이 느리게
  try { fx = localStorage.getItem(LS_FX) !== '0'; slowMode = +localStorage.getItem(LS_SLOW) === 1 ? 1 : 2; } catch (e) {}

  // ── 효과음 ──
  var ctx = null;
  function ac() {
    if (!ctx) { var C = window.AudioContext || window.webkitAudioContext; if (C) ctx = new C(); }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, at, dur, vol, type) {
    var c = ac();
    if (!c) return;
    var o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at;
    o.type = type || 'sine';
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(c.destination);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function good() { if (!fx) return; try { tone(784, 0, 0.2, 0.14); tone(1047, 0.15, 0.34, 0.14); } catch (e) {} }
  function soft() { if (!fx) return; try { tone(392, 0, 0.16, 0.1, 'triangle'); } catch (e) {} }
  function fanfare() {
    if (!fx) return;
    try { [523, 659, 784, 1047, 1319].forEach(function (f, i) { tone(f, i * 0.09, 0.4, 0.11, 'triangle'); }); } catch (e) {}
  }

  // ── 문장 들려주기 ──
  var canTTS = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
  var voices = [];
  function loadVoices() { try { voices = speechSynthesis.getVoices() || []; } catch (e) { voices = []; } }
  if (canTTS) { loadVoices(); try { speechSynthesis.onvoiceschanged = loadVoices; } catch (e) {} }
  function koVoice() {
    for (var i = 0; i < voices.length; i++) if (voices[i].lang === 'ko-KR') return voices[i];
    for (i = 0; i < voices.length; i++) if (/^ko/i.test(voices[i].lang || '')) return voices[i];
    return null;
  }

  var player = null, token = 0, guard = 0;
  function stop() {
    token++;
    clearTimeout(guard);
    try { if (player) { player.onended = player.onerror = null; player.pause(); } } catch (e) {}
    try { if (canTTS) speechSynthesis.cancel(); } catch (e) {}
  }

  function tts(text, slow, done) {
    if (!canTTS) { done('none'); return; }
    try {
      var u = new SpeechSynthesisUtterance(text);
      var v = koVoice();
      if (v) u.voice = v;
      u.lang = 'ko-KR';
      u.rate = slow ? (slowMode === 1 ? 0.6 : 0.4) : 0.9;
      u.pitch = 1.05;
      u.onend = function () { done(''); };
      u.onerror = function () { done(''); };
      speechSynthesis.speak(u);
      // 끝났다는 신호를 주지 않는 기기를 위해 넉넉히 기다렸다가 끝난 것으로 봅니다.
      guard = setTimeout(function () { done(''); }, 2500 + text.length * (slow ? 1100 : 450));
      if (!v && voices.length) done('novoice', true);
    } catch (e) { done(''); }
  }

  // say(문장 번호, 문장, 느리게?, 끝났을 때 할 일(문제: '' | 'none' | 'novoice'))
  function say(id, text, slow, onend) {
    stop();
    var my = token, fired = false;
    function done(problem, keep) {
      if (keep) { if (onend && my === token) onend(problem, true); return; }
      if (fired || my !== token) return;
      fired = true;
      clearTimeout(guard);
      if (onend) onend(problem || '');
    }
    var A = window.AUDIO || {};
    if (A.ids && A.ids.indexOf(id) >= 0) {
      try {
        if (!player) player = new Audio();
        player.src = 'audio/' + id + '.' + (A.ext || 'm4a') + '?v=' + (window.APP_V || '');
        player.preservesPitch = true; player.mozPreservesPitch = true; player.webkitPreservesPitch = true;
        player.playbackRate = slow ? (slowMode === 1 ? 0.8 : 0.65) : 1;
        player.onended = function () { done(''); };
        player.onerror = function () { if (my === token) tts(text, slow, done); };   // 파일이 없으면 읽어 주기로
        var p = player.play();
        if (p && p.catch) p.catch(function () { if (my === token && !fired) tts(text, slow, done); });
        return;
      } catch (e) {}
    }
    tts(text, slow, done);
  }

  // 처음 누를 때 한 번: 휴대폰이 "사람이 눌렀다"는 것을 알아야 그 뒤에 저절로 읽어 줄 수 있습니다.
  var unlocked = false;
  function unlock() {
    if (unlocked) return;
    unlocked = true;
    try { ac(); } catch (e) {}
    try {
      if (canTTS) { var u = new SpeechSynthesisUtterance(' '); u.volume = 0; u.lang = 'ko-KR'; speechSynthesis.speak(u); }
    } catch (e) {}
  }

  window.Snd = {
    say: say, stop: stop, unlock: unlock, good: good, soft: soft, fanfare: fanfare, canTTS: canTTS,
    fxOn: function () { return fx; },
    setFx: function (v) { fx = !!v; try { localStorage.setItem(LS_FX, fx ? '1' : '0'); } catch (e) {} },
    slow: function () { return slowMode; },
    setSlow: function (v) { slowMode = v === 1 ? 1 : 2; try { localStorage.setItem(LS_SLOW, String(slowMode)); } catch (e) {} }
  };
})();
