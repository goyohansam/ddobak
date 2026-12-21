// 또박또박 받아쓰기 v2.1 — 앱 동작
// 기록은 문장을 확인할 때마다 이 기기에 바로 적고, 서버(파이어베이스)에는 틈틈이 보냅니다.
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var V = window.VILLAGES, ITEMS = window.ITEMS, FR = window.FRIENDS, RULE = window.RULE;
  var Art = window.Art, Grade = window.Grade, Snd = window.Snd;
  var LS_CUR = 'ddobak2_cur', LS_U = 'ddobak2_u_', LS_FS = 'ddobak2_fs';
  var LAST = 10;

  var S = null;        // 지금 들어온 사람의 기록
  var Q = null;        // 지금 쓰고 있는 받아쓰기 한 판
  var view = 'login';
  var rev = 0;         // 기록이 바뀔 때마다 1씩 늘어남(서버와 맞추는 동안 바뀌었는지 보려고)

  function now() { return Date.now(); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function num(x, d) { return typeof x === 'number' && isFinite(x) ? x : (d || 0); }
  function dstr(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function today() { return dstr(new Date()); }
  // 이번 주 월요일부터 일요일까지
  function weekDays() {
    var d = new Date(), out = [];
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - (d.getDay() + 6) % 7);
    for (var i = 0; i < 7; i++) { out.push(dstr(d)); d.setDate(d.getDate() + 1); }
    return out;
  }
  function addDay(list, d) {
    if (list.indexOf(d) >= 0) return;
    list.push(d); list.sort();
    if (list.length > 400) list.splice(0, list.length - 400);
  }
  function dayList(a) { return Array.isArray(a) ? a.filter(function (x) { return /^\d{4}-\d\d-\d\d$/.test(x); }).slice(-400) : []; }

  // ═══════════ 문장 ═══════════
  function item(id) {
    var p = String(id).split('-'), n = +p[0], raw = (ITEMS[n] || [])[+p[1] - 1];
    if (raw == null) return null;
    var arr = Array.isArray(raw);
    return { id: id, lv: n, a: arr ? raw[0] : raw, pic: arr ? (raw[1] || '') : '' };
  }
  function idsOf(n) { return ITEMS[n].map(function (_, i) { return n + '-' + (i + 1); }); }

  // ═══════════ 기록 ═══════════
  // lv[n]   = { b: 가장 많이 맞힌 개수, s: 별, c: 통과한 횟수, h: 틀린 적 있음, o: 극복 }
  // it[id]  = { t: 쓴 횟수, w: 틀린 횟수, last: 가장 최근에 틀리게 쓴 답, at }
  // wrong[id] = { on: 1(내 공책에 있음) | 0(지워짐), at }
  // it[id].h = 힌트를 쓴 적 있음(선생님 화면에서만 봅니다)
  // fr[이름] = 이사 온 마을 번호 / days = 걸은 날 / fin = 완주한 때 / prog = 쓰다가 쉬는 자리
  // ex.daily = 오늘의 받아쓰기를 끝낸 날 / ex.kid = 아이와 함께 한 날
  function newState(nick, key) {
    return { v: 1, nick: nick, key: key, lv: {}, it: {}, wrong: {}, fr: {}, days: [], fin: 0, prog: null, ex: { daily: [], kid: [] }, at: now(), dirty: true };
  }
  function cleanProg(p) {
    if (!p || typeof p !== 'object' || !num(p.at)) return null;
    var lv = num(p.lv);
    if (!(lv >= 1 && lv <= LAST) || !ITEMS[lv]) return { at: p.at, lv: 0 };
    var n = ITEMS[lv].length, f = [], a = [], h = [];
    for (var i = 0; i < n; i++) {
      var x = Array.isArray(p.f) ? p.f[i] : -1;
      f.push(x === 1 ? 1 : x === 0 ? 0 : -1);
      a.push(Array.isArray(p.a) && typeof p.a[i] === 'string' ? p.a[i].slice(0, 80) : '');
      h.push(Array.isArray(p.h) ? Math.max(0, Math.min(3, num(p.h[i]))) : 0);
    }
    return { at: p.at, lv: lv, idx: Math.max(0, Math.min(n - 1, num(p.idx))), f: f, a: a, h: h };
  }
  // 서버나 기기에서 읽은 것을 믿을 수 있는 모양으로 다듬습니다.
  function clean(d, nick, key) {
    if (!d || typeof d !== 'object') return null;
    var st = newState(nick || String(d.nick || '').slice(0, 10) || '친구', key), k, x;
    st.dirty = false;
    for (k in (d.lv || {})) {
      x = d.lv[k];
      if (+k >= 1 && +k <= LAST && x && typeof x === 'object') st.lv[+k] = { b: num(x.b), s: Math.min(3, num(x.s)), c: num(x.c), h: x.h ? 1 : 0, o: x.o ? 1 : 0 };
    }
    for (k in (d.it || {})) {
      x = d.it[k];
      if (/^\d+-\d+$/.test(k) && x && typeof x === 'object') st.it[k] = { t: num(x.t), w: num(x.w), last: typeof x.last === 'string' ? x.last.slice(0, 80) : '', at: num(x.at), h: x.h ? 1 : 0 };
    }
    for (k in (d.wrong || {})) {
      x = d.wrong[k];
      if (/^\d+-\d+$/.test(k) && x && typeof x === 'object') st.wrong[k] = { on: x.on ? 1 : 0, at: num(x.at) };
    }
    for (k in (d.fr || {})) if (FR[k]) st.fr[k] = num(d.fr[k], 1);
    if (Array.isArray(d.days)) st.days = d.days.filter(function (s) { return /^\d{4}-\d\d-\d\d$/.test(s); }).slice(-400);
    st.fin = num(d.fin);
    st.prog = cleanProg(d.prog);
    if (d.ex && typeof d.ex === 'object') st.ex = { daily: dayList(d.ex.daily), kid: dayList(d.ex.kid) };
    st.at = num(d.at, now());
    return st;
  }
  // 두 기록 합치기: 별·통과 횟수·친구는 한 번 얻으면 그대로, 내 공책은 문장마다 더 나중 기록을 따릅니다.
  function merge(a, b) {
    if (!b) return a;
    var m = newState(a.nick, a.key), k, x, y;
    m.dirty = !!a.dirty;
    for (var n = 1; n <= LAST; n++) {
      x = a.lv[n]; y = b.lv[n];
      if (!x && !y) continue;
      x = x || {}; y = y || {};
      m.lv[n] = { b: Math.max(x.b || 0, y.b || 0), s: Math.max(x.s || 0, y.s || 0), c: Math.max(x.c || 0, y.c || 0), h: (x.h || y.h) ? 1 : 0, o: (x.o || y.o) ? 1 : 0 };
    }
    var ids = {};
    for (k in a.it) ids[k] = 1;
    for (k in b.it) ids[k] = 1;
    for (k in ids) {
      x = a.it[k]; y = b.it[k];
      if (!x || !y) { m.it[k] = x || y; continue; }
      var later = (y.at || 0) > (x.at || 0) ? y : x;
      m.it[k] = { t: Math.max(x.t, y.t), w: Math.max(x.w, y.w), last: later.last || x.last || y.last || '', at: later.at, h: (x.h || y.h) ? 1 : 0 };
    }
    ids = {};
    for (k in a.wrong) ids[k] = 1;
    for (k in b.wrong) ids[k] = 1;
    for (k in ids) {
      x = a.wrong[k]; y = b.wrong[k];
      m.wrong[k] = !x ? y : !y ? x : ((y.at || 0) > (x.at || 0) ? y : x);
    }
    for (k in b.fr) m.fr[k] = b.fr[k];
    for (k in a.fr) m.fr[k] = a.fr[k];
    var days = {};
    a.days.concat(b.days).forEach(function (d) { days[d] = 1; });
    m.days = Object.keys(days).sort().slice(-400);
    m.fin = a.fin && b.fin ? Math.min(a.fin, b.fin) : (a.fin || b.fin || 0);
    m.prog = !a.prog ? b.prog : !b.prog ? a.prog : ((b.prog.at || 0) > (a.prog.at || 0) ? b.prog : a.prog);
    ['daily', 'kid'].forEach(function (f) {
      var set = {};
      ((a.ex || {})[f] || []).concat((b.ex || {})[f] || []).forEach(function (d) { set[d] = 1; });
      m.ex[f] = Object.keys(set).sort().slice(-400);
    });
    m.at = Math.max(a.at || 0, b.at || 0);
    return m;
  }

  function saveLocal() {
    if (!S) return;
    try { localStorage.setItem(LS_U + S.key, JSON.stringify(S)); } catch (e) {}
  }
  function loadUser(key) {
    try {
      var raw = localStorage.getItem(LS_U + key);
      if (!raw) return null;
      var d = JSON.parse(raw), st = clean(d, d.nick, key);
      if (st) st.dirty = d.dirty !== false;
      return st;
    } catch (e) { return null; }
  }
  function touch() {
    S.at = now(); S.dirty = true; rev++;
    saveLocal();
    scheduleSync(20000);
  }

  function L(n) { return S.lv[n] || { b: 0, s: 0, c: 0, h: 0, o: 0 }; }
  function isOpen(n) { return n === 1 || L(n - 1).c > 0; }
  function nextLv() { for (var n = 1; n <= LAST; n++) if (L(n).c === 0) return n; return LAST; }
  function allDone() { for (var n = 1; n <= LAST; n++) if (L(n).c === 0) return false; return true; }
  function totalStars() { var t = 0; for (var n = 1; n <= LAST; n++) t += L(n).s; return t; }
  function wrongIds() {
    return Object.keys(S.wrong).filter(function (id) { return S.wrong[id].on && item(id); })
      .sort(function (a, b) { return (S.wrong[a].at || 0) - (S.wrong[b].at || 0); });
  }
  function prog() { return S.prog && S.prog.lv ? S.prog : null; }
  function answered(p) { return p.f.filter(function (x) { return x !== -1; }).length; }

  // ═══════════ 화면 바꾸기 ═══════════
  function show(name) {
    view = name;
    ['login', 'home', 'quiz', 'result', 'note', 'kid'].forEach(function (v) { $('view-' + v).classList.toggle('hidden', v !== name); });
    var nav = name === 'home' || name === 'note';
    $('nav').classList.toggle('hidden', !nav);
    Array.prototype.forEach.call($('nav').children, function (b) { b.classList.toggle('on', b.dataset.go === name); });
    if (name !== 'home') window.scrollTo(0, 0);
    if (name !== 'result') Array.prototype.forEach.call(document.querySelectorAll('.confetti'), function (c) { c.remove(); });
  }
  var toastT = 0;
  function toast(msg, ms) {
    var t = $('toast');
    t.textContent = msg;
    t.classList.remove('hidden');
    clearTimeout(toastT);
    toastT = setTimeout(function () { t.classList.add('hidden'); }, ms || 2400);
  }

  // 물어보는 창. { art, title, msg, yes, no } → 예(true) / 아니요(false)
  var askDone = null;
  function ask(o) {
    $('ask-art').innerHTML = o.art || '';
    $('ask-title').textContent = o.title || '';
    $('ask-msg').textContent = o.msg || '';
    $('ask-yes').textContent = o.yes || '좋아요';
    $('ask-no').textContent = o.no || '';
    $('ask-no').classList.toggle('hidden', !o.no);
    $('ask').classList.remove('hidden');
    $('ask-yes').focus();
    return new Promise(function (res) { askDone = res; });
  }
  function closeAsk(v) {
    $('ask').classList.add('hidden');
    var f = askDone; askDone = null;
    if (f) f(v);
  }

  // ═══════════ 들어가기 ═══════════
  async function sha256(text) {
    var buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.prototype.map.call(new Uint8Array(buf), function (b) { return (b < 16 ? '0' : '') + b.toString(16); }).join('');
  }
  var busy = false, FINDING = '여행 기록을 찾고 있어요…';
  function setBusy(on, msg) {
    busy = on;
    $('btn-enter').disabled = on;
    $('login-msg').textContent = msg || '';
  }
  async function submitLogin() {
    if (busy) return;
    var nick = $('in-nick').value.replace(/\s+/g, ' ').trim();
    var pin = $('in-pin').value.trim();
    if (!nick) { $('login-msg').textContent = '별명을 써 주세요.'; $('in-nick').focus(); return; }
    if (!/^\d{4}$/.test(pin)) { $('login-msg').textContent = '비밀 숫자 4자리를 써 주세요.'; $('in-pin').focus(); return; }
    if (!(window.crypto && crypto.subtle)) { $('login-msg').textContent = '이 주소에서는 들어갈 수 없어요. https:// 로 시작하는 주소로 열어 주세요.'; return; }
    setBusy(true, FINDING);
    try {
      // 비밀 숫자는 어디에도 그대로 두지 않습니다. 별명과 섞어 알아볼 수 없는 글자(열쇠)로 바꿔서만 씁니다.
      var key = await sha256('ddobak|' + nick + '|' + pin);
      var local = loadUser(key);
      if (local) { enter(local); return; }             // 이 기기에서 하던 사람
      for (;;) {
        var r = await remoteGet(key);
        if (r.state === 'ok' && r.data) { var st = merge(newState(nick, key), clean(r.data, nick, key)); st.dirty = false; enter(st); return; }
        if (r.state === 'ok' || r.state === 'off') {
          var yes = await ask({
            art: Art.ddo('normal', 96), title: '처음 오셨나요?',
            msg: '‘' + nick + '’ 님의 새 여행을 시작해요.\n이 별명과 숫자를 꼭 기억해 주세요.\n\n전에 하던 분이면 별명과 숫자를 다시 확인해 주세요.',
            yes: '새로 시작', no: '다시 쓰기'
          });
          if (yes) enter(newState(nick, key));
          return;
        }
        var go = await ask({
          title: '인터넷 연결이 약해요',
          msg: '지금은 서버에서 기록을 찾지 못했어요.\n이 기기에서 먼저 시작해도 돼요. 전에 하던 기록은 연결되면 저절로 합쳐져요.',
          yes: '이 기기에서 시작', no: '다시 찾아보기'
        });
        if (go) { enter(newState(nick, key)); return; }
      }
    } catch (e) {
      $('login-msg').textContent = '잠깐 문제가 생겼어요. 다시 눌러 주세요.';
    } finally {
      setBusy(false, $('login-msg').textContent === FINDING ? '' : $('login-msg').textContent);
    }
  }
  function enter(st) {
    S = st; Q = null; rev++;
    try { localStorage.setItem(LS_CUR, S.key); } catch (e) {}
    saveLocal();
    showHome(true);
    syncNow();
  }
  function leave() {
    Snd.stop();
    S = null; Q = null;
    try { localStorage.removeItem(LS_CUR); } catch (e) {}
    $('in-nick').value = ''; $('in-pin').value = ''; $('login-msg').textContent = '';
    show('login');
  }

  // ═══════════ 홈: 마을 지도 ═══════════
  var MW = 340, STEP = 132, MH = 96 + 9 * STEP + 112;
  var MX = [0, 170, 92, 248, 92, 248, 92, 248, 92, 248, 170];
  function my(n) { return MH - 112 - (n - 1) * STEP; }
  var FLOWER_COL = ['#FBCFE0', '#FFD8BF', '#DDD8FB', '#FFE9A8', '#C6DDFA'];
  var friendSpot = {};

  function cubic(a, b, t) {
    var m = (a.y + b.y) / 2, u = 1 - t;
    return {
      x: u * u * u * a.x + 3 * u * u * t * a.x + 3 * u * t * t * b.x + t * t * t * b.x,
      y: u * u * u * a.y + 3 * u * u * t * m + 3 * u * t * t * m + t * t * t * b.y
    };
  }
  function labelW(t) {
    var w = 24;
    for (var i = 0; i < t.length; i++) w += /[가-힣]/.test(t[i]) ? 15.2 : 7.5;
    return w;
  }

  function showHome(first) {
    show('home');
    renderHome();
    var n = prog() ? prog().lv : nextLv();
    setTimeout(function () {
      var box = $('map').getBoundingClientRect();
      var y = box.top + window.scrollY + box.height * (my(n) / MH) - window.innerHeight * 0.5;
      window.scrollTo({ top: Math.max(0, y), behavior: first ? 'auto' : 'smooth' });
    }, 60);
  }

  function renderHome() {
    var p = prog(), done = allDone(), n = p ? p.lv : nextLv();
    $('chip-stars').innerHTML = Art.starIco(22) + '<span>' + totalStars() + (done ? ' · 완주' : '') + '</span>';
    var b = '<b style="background:' + V[n].color + '">' + esc(V[n].name) + '</b>';
    $('hello').innerHTML = p ? esc(S.nick) + '님, ' + b + '에서 쉬고 있었어요'
      : done ? esc(S.nick) + '님, 열 마을을 모두 걸었어요!'
        : esc(S.nick) + '님, 오늘은 ' + b + '에 가요';
    $('btn-go').textContent = p ? '이어서 쓰기 (' + answered(p) + '/' + p.f.length + ')' : '마을로 가기';
    $('btn-go').classList.toggle('hidden', !p && done);
    var w = wrongIds().length;
    $('nav-n').textContent = w;
    $('nav-n').classList.toggle('hidden', !w);
    renderDaily();
    renderMap();
  }

  // ═══════════ 오늘의 받아쓰기 · 이번 주 발자국 ═══════════
  var WD = ['월', '화', '수', '목', '금', '토', '일'];
  function dailyDone() { return S.ex.daily.indexOf(today()) >= 0; }
  function footHtml() {
    var t = today();
    return '<div class="foot">' + weekDays().map(function (d, i) {
      var on = S.ex.daily.indexOf(d) >= 0;
      return '<div class="' + (on ? 'on' : '') + (d === t ? ' today' : '') + '"><span>' + (on ? Art.S(26, 40, 38, Art.paw('#E3AC2F')) : '') + '</span>' + WD[i] + '</div>';
    }).join('') + '</div>';
  }
  // 고르는 차례: 내 공책의 틀린 문장(오래된 것부터) → 통과한 마을의 문장 가운데 쓴 지 오래된 것
  function dailyIds() {
    var max = RULE.daily || 5, out = wrongIds().slice(0, max), pool = [], n;
    for (n = 1; n <= LAST; n++) if (L(n).c > 0) pool = pool.concat(idsOf(n));
    pool = pool.filter(function (id) { return out.indexOf(id) < 0; });
    pool.sort(function (a, b) { return ((S.it[a] || {}).at || 0) - ((S.it[b] || {}).at || 0); });
    return out.concat(pool).slice(0, max);
  }
  function renderDaily() {
    var box = $('daily');
    if (L(1).c === 0) { box.classList.add('hidden'); return; }     // 첫 마을을 통과한 뒤부터
    var done = dailyDone();
    box.classList.remove('hidden');
    box.innerHTML = '<div class="d-top"><div><b>오늘의 받아쓰기</b><small>' +
      (done ? '오늘 발자국을 찍었어요!' : (RULE.daily || 5) + '문장 · 끝내면 발자국이 찍혀요') + '</small></div>' +
      '<button class="d-go' + (done ? ' done' : '') + '" id="daily-go">' + (done ? '한 번 더' : '시작') + '</button></div>' + footHtml();
  }
  function startDaily() {
    var ids = dailyIds();
    if (!ids.length) return;
    Snd.unlock();
    Q = newQ('daily', 0, ids);
    enterQuiz();
  }

  function renderMap() {
    var s = '', hits = '', n, i, k;
    var cur = prog() ? prog().lv : nextLv();
    // 하늘의 해와 구름, 낮은 언덕
    s += '<circle cx="' + (MW - 46) + '" cy="44" r="24" fill="#FFE08A"/><circle cx="' + (MW - 46) + '" cy="44" r="34" fill="#FFE08A" opacity=".3"/>';
    s += '<ellipse cx="60" cy="40" rx="30" ry="12" fill="#fff" opacity=".85"/><ellipse cx="84" cy="33" rx="20" ry="11" fill="#fff" opacity=".85"/>';
    s += '<ellipse cx="60" cy="' + (MH + 6) + '" rx="150" ry="40" fill="#CDEBD6"/><ellipse cx="300" cy="' + (MH + 10) + '" rx="130" ry="36" fill="#C3E6CE"/>';
    // 길
    for (n = 1; n < LAST; n++) {
      var a = { x: MX[n], y: my(n) }, b = { x: MX[n + 1], y: my(n + 1) }, m = (a.y + b.y) / 2;
      var d = 'M' + a.x + ' ' + a.y + ' C' + a.x + ' ' + m + ' ' + b.x + ' ' + m + ' ' + b.x + ' ' + b.y;
      var open = isOpen(n + 1);
      s += '<path d="' + d + '" fill="none" stroke="#F3E3C3" stroke-width="17" stroke-linecap="round" opacity="' + (open ? 1 : .55) + '"/>';
      if (L(n).c > 0 && L(n + 1).c > 0) s += '<path d="' + d + '" fill="none" stroke="#9ADBB0" stroke-width="7" stroke-linecap="round"/>';
      else s += '<path d="' + d + '" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="2 13" stroke-linecap="round" opacity="' + (open ? .95 : .5) + '"/>';
      // 복습할수록 길가에 꽃이 더 핍니다
      var c = L(n).c;
      if (c > 0) {
        var cnt = Math.min(c + 1, 6), r = 3.8 + Math.min(c, 4) * 0.55;
        for (k = 0; k < cnt; k++) {
          var pt = cubic(a, b, (k + 1) / (cnt + 1)), off = (k % 2 ? 1 : -1) * (17 + (k % 3) * 5);
          s += '<g class="bloom" style="animation-delay:' + (k * 0.08) + 's">' + Art.flower(Math.round(pt.x + off), Math.round(pt.y), r, FLOWER_COL[(n + k) % FLOWER_COL.length]) + '</g>';
        }
      }
    }
    // 마을
    friendSpot = {};
    for (n = 1; n <= LAST; n++) {
      var x = MX[n], y = my(n), rec = L(n), locked = !isOpen(n), cleared = rec.c > 0;
      var side = x < 171 ? 1 : -1;
      var cls = cleared ? '' : locked ? 'sketch' : 'sketch open';
      s += Art.G('<g class="' + (n === cur && !cleared ? 'sway' : '') + '">' + Art.village(n) + '</g>', x - 48, y - 46, 0.8, cls);
      if (rec.c >= 4) s += Art.spark(x + 44, y - 40, 7) + Art.spark(x - 48, y - 26, 5) + Art.spark(x + 54, y - 6, 4.5);
      // 이름표
      var name = n + '. ' + V[n].name, lw = labelW(name), lx = Math.max(6 + lw / 2, Math.min(MW - 6 - lw / 2, x));
      s += '<rect x="' + (lx - lw / 2) + '" y="' + (y + 33) + '" width="' + lw + '" height="25" rx="12.5" fill="#fff" opacity="' + (locked ? .8 : 1) + '"/>' +
        Art.T(lx, y + 51, name, 15, locked ? '#7F8DA1' : '#2E2A35');
      // 별
      var st = [];
      for (i = 0; i < rec.s; i++) st.push('#FFC93C');
      if (rec.o) st.push('#FF9A3C');
      for (i = 0; i < st.length; i++) s += Art.star(lx - (st.length - 1) * 9 + i * 18, y + 71, 7, st[i]);
      // 복습 횟수
      if (rec.c > 1) {
        var bc = rec.c >= 4 ? '#FFC93C' : rec.c === 3 ? '#FFE08A' : '#BFEACD', bt = '복습 ×' + (rec.c - 1), bw = labelW(bt) - 4;
        var bx = Math.max(4, Math.min(MW - 4 - bw, x + 12));
        s += '<rect x="' + bx + '" y="' + (y - 70) + '" width="' + bw + '" height="23" rx="11.5" fill="' + bc + '"/>' + Art.T(bx + bw / 2, y - 53.5, bt, 14);
      }
      // 이사 온 친구
      var fn = V[n].friend;
      if (fn && S.fr[fn]) {
        var fx = x - side * 64, fy = y - 4;
        friendSpot[fn] = { x: fx, y: fy };
        s += Art.G(Art.friend(fn), fx - 21, fy - 21, 0.52);
        hits += '<g class="hit" data-friend="' + fn + '" tabindex="0" role="button" aria-label="' + fn + '"><rect x="' + (fx - 24) + '" y="' + (fy - 24) + '" width="48" height="48" rx="12" fill="transparent"/></g>';
      }
      // 또박이
      if (n === cur) s += Art.G('<g class="hop">' + Art.ddobak(allDone() ? 'cheer' : 'normal') + '</g>', x + side * 78 - 25, y - 50, 0.5);
      hits += '<g class="hit" data-n="' + n + '" tabindex="0" role="button" aria-label="' + n + '단계 ' + V[n].name + (locked ? ' (아직 잠겨 있어요)' : '') + '">' +
        '<rect x="' + (x - 58) + '" y="' + (y - 50) + '" width="116" height="108" rx="16" fill="transparent"/></g>';
    }
    $('map').innerHTML = '<svg viewBox="0 0 ' + MW + ' ' + MH + '" xmlns="http://www.w3.org/2000/svg">' + s + hits + '</svg>';
  }

  function talk(name) {
    var sp = friendSpot[name];
    if (!sp) return;
    var old = $('map').querySelector('.talk');
    if (old) old.remove();
    var b = document.createElement('div');
    b.className = 'talk';
    b.textContent = name + ': ' + FR[name];
    b.style.left = Math.max(30, Math.min(70, sp.x / MW * 100)) + '%';
    b.style.top = ((sp.y - 26) / MH * 100) + '%';
    $('map').appendChild(b);
    setTimeout(function () { if (b.parentNode) b.remove(); }, 2600);
  }

  // ═══════════ 마을 문패 ═══════════
  var plateN = 0;
  function openPlate(n) {
    if (!isOpen(n)) { toast('앞 마을을 통과하면 열려요'); return; }
    plateN = n;
    var rec = L(n), p = prog(), fn = V[n].friend, i, st = '';
    $('plate-art').innerHTML = Art.vil(n, 200, rec.c === 0);
    $('plate-name').textContent = V[n].name;
    $('plate-say').textContent = V[n].say;
    for (i = 0; i < 3; i++) st += Art.starIco(26, i < rec.s ? '#FFC93C' : '#DCE4EE');
    if (rec.o) st += Art.starIco(26, '#FF9A3C');
    if (rec.c > 1) st += '<em>복습 ×' + (rec.c - 1) + '</em>';
    $('plate-stars').innerHTML = st;
    var fb = $('plate-friend');
    if (fn) {
      fb.innerHTML = S.fr[fn]
        ? Art.fr(fn, 54) + '<div>' + fn + '<small>' + esc(FR[fn]) + '</small></div>'
        : '<span class="ghost">' + Art.fr(fn, 54) + '</span><div>누가 살까요?<small>통과하면 새 친구가 이사 와요</small></div>';
    } else {
      fb.innerHTML = Art.ddo('cheer', 54) + '<div>마지막 마을<small>' + (S.fin ? '모두 모여 축하했어요!' : '여기까지 오면 모두 모여 축하해요') + '</small></div>';
    }
    var h = '';
    if (p && p.lv === n) h += '<button class="btn" data-act="resume">이어서 쓰기 (' + answered(p) + '/' + p.f.length + ')</button><button class="btn soft" data-act="fresh">처음부터 다시</button>';
    else h += '<button class="btn" data-act="fresh">' + (rec.c > 0 ? '한 번 더 걷기' : '시작') + '</button>';
    if (n === LAST && S.fin) h += '<button class="btn soft" data-act="cert">완주 증서 보기</button><button class="btn soft" data-act="finale">완주 축하 다시 보기</button>';
    $('plate-btns').innerHTML = h;
    $('plate').classList.remove('hidden');
  }
  function closePlate() { $('plate').classList.add('hidden'); }

  // ═══════════ 받아쓰기 ═══════════
  function newQ(mode, lv, ids) {
    return {
      mode: mode, lv: lv, ids: ids, idx: 0,
      f: ids.map(function () { return -1; }),     // 처음 확인했을 때: 1 맞음, 0 틀림(건너뜀), -1 아직
      a: ids.map(function () { return ''; }),     // 마지막으로 확인한 내 답
      h: ids.map(function () { return 0; }),      // 힌트를 몇 번 눌렀는지
      w: ids.map(function () { return ''; }),     // 틀리게 썼던 답(결과 화면의 '내 답')
      tries: ids.map(function () { return 0; })
    };
  }
  function startLevel(n, fresh) {
    Snd.unlock();
    var p = prog();
    if (!fresh && p && p.lv === n) {
      Q = newQ('level', n, idsOf(n));
      Q.f = p.f.slice(); Q.a = p.a.slice(); Q.h = p.h.slice(); Q.idx = p.idx;
      Q.ids.forEach(function (id, i) { if (Q.f[i] === 0 && S.it[id]) Q.w[i] = S.it[id].last || ''; });
    } else {
      Q = newQ('level', n, idsOf(n));
    }
    enterQuiz();
  }
  function startRetry(lv, ids) { Snd.unlock(); Q = newQ('retry', lv, ids); enterQuiz(); }
  function startNote() {
    var ids = wrongIds().slice(0, RULE.noteMax);
    if (!ids.length) return;
    Snd.unlock();
    Q = newQ('note', 0, ids);
    enterQuiz();
  }
  function enterQuiz() {
    show('quiz');
    $('q-where').textContent = Q.mode === 'note' ? '내 공책' : Q.mode === 'daily' ? '오늘의 받아쓰기' : V[Q.lv].name;
    loadItem();
  }
  function cur() { return item(Q.ids[Q.idx]); }
  function saveProg() {
    if (Q.mode === 'level') S.prog = { at: now(), lv: Q.lv, idx: Q.idx, f: Q.f.slice(), a: Q.a.slice(), h: Q.h.slice() };
    touch();
  }

  function drawDots() {
    var h = '';
    Q.ids.forEach(function (_, i) {
      h += '<i class="' + (Q.f[i] === 1 ? 'ok' : Q.f[i] === 0 ? 'no' : '') + (i === Q.idx ? ' now' : '') + '"></i>';
    });
    $('q-dots').innerHTML = h;
  }
  function setButtons(state) {      // fresh: 확인 / again: 다음 + 확인 / done: 다음
    $('btn-check').classList.toggle('hidden', state === 'done');
    $('btn-next2').classList.toggle('hidden', state !== 'again');
    $('btn-next').classList.toggle('hidden', state !== 'done');
    Q.state = state;
  }
  function setSay(text, cls) { var e = $('q-say'); e.textContent = text; e.className = 'say' + (cls ? ' ' + cls : ''); }
  function drawHint() {
    var st = Q.h[Q.idx];
    $('q-hint').textContent = st ? ['', '글자 수', '첫 글자', '첫소리'][st] + '  ' + Grade.hint(cur().a, st) : '';
  }
  var loadT = 0;
  function loadItem() {
    var it = cur(), i = Q.idx, inp = $('q-input');
    clearTimeout(loadT);
    Snd.stop();
    drawDots();
    $('q-pic').innerHTML = it.pic ? Art.hint(it.pic, 84) : '';
    $('q-pic').classList.toggle('hidden', !it.pic);
    drawHint();
    $('q-book').classList.add('hidden');
    $('btn-play').classList.remove('playing'); $('btn-slow').classList.remove('playing');
    if (Q.f[i] !== -1 && Q.a[i]) {
      // 앞에서 확인한 문장: 내가 쓴 답과 채점을 그대로 보여 줍니다.
      inp.value = Q.a[i]; inp.readOnly = false; fit();
      feedback(Grade.check(Q.a[i], it.a, it.lv), false);
      return;
    }
    inp.value = ''; inp.readOnly = false; fit();
    $('q-ddo').innerHTML = Art.ddo('listen', 96);
    setSay(Q.f[i] === 0 ? '건너뛴 문장이에요. 다시 써 볼 수 있어요' : '잘 듣고 또박또박 써 보세요');
    setButtons('fresh');
    // 문제에 들어가면 0.5초 뒤에 한 번 읽어 주고, 다 읽으면 쓰는 칸으로
    loadT = setTimeout(function () { if (Q && view === 'quiz' && Q.ids[Q.idx] === it.id && Q.state === 'fresh') play(false, true); }, 500);
  }

  // 긴 문장은 쓰는 칸이 두 줄로 늘어납니다.
  function fit() {
    var inp = $('q-input');
    inp.style.height = 'auto';
    inp.style.height = (inp.scrollHeight + 6) + 'px';
  }
  var warned = false;
  function play(slow, focusAfter) {
    var it = cur(), b = $(slow ? 'btn-slow' : 'btn-play');
    $('btn-play').classList.remove('playing'); $('btn-slow').classList.remove('playing');
    b.classList.add('playing');
    Snd.say(it.id, it.a, slow, function (problem, notEnd) {
      if (problem && !warned) {
        warned = true;
        toast('이 기기에서 한국어 읽어 주기 목소리를 찾지 못했어요. 기기 설정에서 한국어 음성을 설치해 주세요.', 5000);
      }
      if (notEnd) return;
      b.classList.remove('playing');
      if (focusAfter) focusInput();
    });
  }
  function focusInput() {
    var inp = $('q-input');
    if (view === 'quiz' && !inp.readOnly && $('ask').classList.contains('hidden')) inp.focus();
  }

  var RING = '<svg class="ring" viewBox="0 0 270 52" preserveAspectRatio="none" aria-hidden="true"><path d="M20 30 C10 8 80 2 150 4 C225 6 266 14 260 30 C254 48 150 50 80 47 C30 45 8 40 16 22" fill="none" stroke="#F0705A" stroke-width="3" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>';
  function cellsHtml(cells, ring) {
    var h = cells.map(function (c) {
      switch (c.t) {
        case 'ok': return '<div class="cell">' + esc(c.c) + '</div>';
        case 'miss': return '<div class="cell miss">' + esc(c.c) + '</div>';
        case 'extra': return '<div class="cell extra">' + esc(c.c) + '</div>';
        case 'gap': return '<div class="cell gap"></div>';
        case 'sp': return '<div class="cell sp"></div>';
        case 'spx': return '<div class="cell spx">⌒</div>';
        case 'v': return '<div class="vmark">∨</div>';
        case 'p': return '<div class="cell p">' + esc(c.c) + '</div>';
        case 'pmiss': return '<div class="cell pmiss">' + esc(c.c) + '</div>';
        default: return '<div class="cell pgap"></div>';
      }
    }).join('');
    return ring ? '<span class="ringed">' + h + RING + '</span>' : h;
  }
  // 한 줄 도움말: data.js 의 RULE.tips 가 true 이거나, 주소 끝에 ?tips 를 붙여 열었을 때만 보입니다.
  function tipsOn() { return !!(window.TIPS && (RULE.tips || /[?&]tips\b/.test(location.search))); }
  // 채점 결과 보여 주기. live = 방금 확인한 것(소리·움직임 있음)
  function feedback(g, live) {
    var it = cur(), i = Q.idx, inp = $('q-input');
    $('q-book').classList.remove('hidden');
    $('q-cells').innerHTML = cellsHtml(g.cells, g.kind === 'ok');
    var why = $('q-why'), right = $('q-right');
    why.className = 'why'; why.textContent = ''; right.classList.add('hidden');
    var tip = tipsOn() ? window.TIPS[it.id] : '';
    $('q-tip').classList.toggle('hidden', !tip);
    $('q-tip').innerHTML = tip ? Art.ddo('normal', 38) + '<span>' + esc(tip) + '</span>' : '';
    if (g.kind === 'ok') {
      $('q-ddo').innerHTML = Art.ddo('happy', 96, live ? 'hop' : '');
      setSay(Q.f[i] === 1 ? '또박또박 잘 썼어요!' : '다시 써서 맞혔어요!', 'good');
      inp.readOnly = true;     // 잠그기만 하고 그대로 둡니다(휴대폰 자판이 내려가지 않고, 엔터로 다음 문장에 갈 수 있게)
      setButtons('done');
      if (live) Snd.good();
    } else if (g.kind === 'punct') {
      $('q-ddo').innerHTML = Art.ddo('happy', 96);
      setSay('글자와 띄어쓰기는 다 맞았어요!', 'good');
      why.textContent = g.msg; why.className = 'why note';
      setButtons('again');
      if (live) Snd.good();
    } else {
      $('q-ddo').innerHTML = Art.ddo('tilt', 96);
      setSay('거의 다 왔어요! 다시 써 볼까요?', 'again');
      why.textContent = g.msg;
      if (Q.tries[i] >= 2) { right.classList.remove('hidden'); $('q-right-text').textContent = it.a; }
      setButtons('again');
      if (live) Snd.soft();
    }
    drawDots();
  }

  function record(id, ok, input) {
    var e = S.it[id] || { t: 0, w: 0, last: '', at: 0 };
    e.t++;
    if (!ok) { e.w++; if (input) e.last = input.slice(0, 80); }
    e.at = now();
    S.it[id] = e;
  }
  function addWrong(id) { S.wrong[id] = { on: 1, at: now() }; }
  function removeWrong(id) { if (S.wrong[id] && S.wrong[id].on) S.wrong[id] = { on: 0, at: now() }; }

  function check() {
    if (!Q || Q.state === 'done') return;
    var it = cur(), i = Q.idx, input = $('q-input').value.replace(/[\r\n]+/g, ' ');
    if (Grade.isEmpty(input)) { toast('먼저 들리는 대로 써 보세요'); focusInput(); return; }
    Snd.stop();
    var g = Grade.check(input, it.a, it.lv), first = Q.f[i] === -1;
    if (first) {
      Q.f[i] = g.ok ? 1 : 0;
      record(it.id, g.ok, input);
      if (!g.ok && Q.mode !== 'note') addWrong(it.id);
    } else if (!g.ok && S.it[it.id]) {
      S.it[it.id].last = input.slice(0, 80);
    }
    if (g.ok && (first || Q.mode === 'note')) removeWrong(it.id);   // 다시 맞히면 내 공책에서 지워집니다
    Q.a[i] = input;
    if (!g.ok) Q.w[i] = input;
    Q.tries[i]++;
    saveProg();
    feedback(g, true);
  }
  function skip() {
    if (!Q) return;
    var it = cur(), i = Q.idx;
    if (Q.f[i] === -1) {
      Q.f[i] = 0; Q.a[i] = '';
      record(it.id, false, '');
      if (Q.mode !== 'note') addWrong(it.id);
    }
    go(1);
  }
  function go(step) {
    if (!Q) return;
    if (step < 0 && Q.idx === 0) { toast('첫 번째 문장이에요'); return; }
    if (step > 0 && Q.idx + 1 >= Q.ids.length) { finish(); return; }
    Q.idx += step;
    saveProg();
    loadItem();
  }
  function useHint() {
    if (!Q) return;
    Q.h[Q.idx] = Math.min(3, Q.h[Q.idx] + 1);
    var id = cur().id;
    (S.it[id] || (S.it[id] = { t: 0, w: 0, last: '', at: 0 })).h = 1;     // 힌트를 쓴 문장(별에는 영향 없음)
    drawHint();
    saveProg();
    focusInput();
  }
  async function quit() {
    if (!Q) { showHome(); return; }
    var yes = await ask({
      art: Art.ddo('normal', 84), title: '여기서 쉬어 갈까요?',
      msg: Q.mode === 'level' ? '다음에 이어서 쓸 수 있어요.' : '지금까지 쓴 것은 기록돼요.',
      yes: '쉬어 가기', no: '계속 쓰기'
    });
    if (!yes) { focusInput(); return; }
    clearTimeout(loadT);
    Snd.stop();
    Q = null;
    syncNow();
    showHome();
  }

  // ═══════════ 끝났을 때 ═══════════
  var lastRes = null;
  function finish() {
    clearTimeout(loadT);
    Snd.stop();
    var total = Q.ids.length, cnt = Q.f.filter(function (x) { return x === 1; }).length;
    var res = {
      mode: Q.mode, lv: Q.lv, total: total, cnt: cnt, ids: Q.ids.slice(), mine: Q.w.slice(),
      wrong: Q.ids.filter(function (_, i) { return Q.f[i] !== 1; }),
      pass: false, stars: 0, firstPass: false, over: false, friend: '', finale: false, footNew: false
    };
    var n, k, journey = Q.mode === 'level' || Q.mode === 'retry';     // 마을 여행(별·통과에 닿는 것)
    if (journey) {
      var r = L(Q.lv);
      r = { b: r.b, s: r.s, c: r.c, h: r.h, o: r.o };
      if (Q.mode === 'level') {
        r.b = Math.max(r.b, cnt);
        res.pass = cnt >= RULE.pass;
        res.stars = RULE.stars[cnt] || 0;
        if (res.pass) {
          res.firstPass = r.c === 0;
          r.c++;
          r.s = Math.max(r.s, res.stars);
          if (cnt === total && r.h) { if (!r.o) res.over = true; r.o = 1; }   // 틀린 적 있는 마을을 다 맞히면 극복 별
        }
        if (cnt < total) r.h = 1;
        S.prog = { at: now(), lv: 0 };
      } else {
        // 틀린 문장만 다시 써서 모두 맞히면 통과(별 하나)
        res.pass = cnt === total;
        res.stars = res.pass ? 1 : 0;
        if (res.pass) { res.firstPass = r.c === 0; r.c++; r.s = Math.max(r.s, 1); }
      }
      S.lv[Q.lv] = r;
    }
    // 내 공책에서 그 마을 문장을 모두 지웠으면 극복 별
    for (n = 1; n <= LAST; n++) {
      var rr = S.lv[n];
      if (!rr || !rr.h || rr.o) continue;
      var left = false;
      for (k in S.wrong) if (S.wrong[k].on && k.indexOf(n + '-') === 0) { left = true; break; }
      if (!left) { rr.o = 1; res.over = true; }
    }
    var fn = journey && res.firstPass ? V[Q.lv].friend : '';
    if (Q.mode === 'daily') { res.footNew = !dailyDone(); addDay(S.ex.daily, today()); }
    if (fn && !S.fr[fn]) { S.fr[fn] = Q.lv; res.friend = fn; }
    if (!S.fin && allDone()) { S.fin = now(); res.finale = true; }
    var d = today();
    if (S.days[S.days.length - 1] !== d) { S.days.push(d); S.days = S.days.slice(-400); }
    touch();
    syncNow();
    lastRes = res;
    Q = null;
    showResult(res);
    celebrate(res);
  }

  function pairHtml(id, mine) {
    var it = item(id);
    if (!it) return '';
    return '<div class="pairs">' + (mine ? '<div class="pair mine"><span>내 답</span><b>' + esc(mine) + '</b></div>' : '') +
      '<div class="pair"><span>바른 답</span><b>' + esc(it.a) + '</b></div></div>';
  }
  function showResult(res) {
    show('result');
    var daily = res.mode === 'daily', note = res.mode === 'note' || daily, perfect = res.cnt === res.total, i, h = '';
    $('r-art').innerHTML = Art.ddo(res.pass || (note && perfect) ? 'cheer' : 'normal', 120) +
      (perfect && res.mode === 'level' ? '<div class="stampwrap">' + Art.S(78, 60, 60, Art.stamp('참', '잘했어요')) + '</div>' : '');
    if (!note) for (i = 0; i < 3; i++) h += Art.starIco(42, i < res.stars ? '#FFC93C' : '#DCE4EE');
    if (res.over) h += Art.starIco(42, '#FF9A3C');
    $('r-stars').innerHTML = h;
    $('r-big').textContent = res.total + '문장 중 ' + res.cnt + '문장';
    var sub;
    if (daily) sub = res.footNew ? '오늘의 발자국을 찍었어요!' : '오늘도 한 번 더 걸었어요!';
    else if (note) sub = perfect ? '다시 볼 문장을 모두 맞혔어요!' : '틀렸던 문장과 다시 만났어요.';
    else if (res.pass) sub = '‘' + V[res.lv].name + '’ 통과!' + (res.mode === 'retry' ? ' 틀린 문장을 모두 다시 썼어요.' : '');
    else sub = res.mode === 'retry' ? '조금만 더! 다시 써 볼까요?' : '한 번 더 걸어 볼까요? ' + RULE.pass + '문장을 맞히면 다음 마을이 열려요.';
    if (res.over) sub += ' 극복 별도 받았어요!';
    $('r-sub').textContent = sub;

    $('r-foot').innerHTML = daily ? '<div class="card"><div class="t">이번 주 발자국</div>' + footHtml() + '</div>' : '';
    $('r-wrong').classList.toggle('hidden', !res.wrong.length);
    $('r-wrong-t').textContent = '다시 볼 문장 ' + res.wrong.length + '개';
    $('r-wrong-list').innerHTML = res.wrong.map(function (id) { return pairHtml(id, res.mine[res.ids.indexOf(id)]); }).join('');

    var read = $('r-read');
    read.classList.toggle('hidden', res.mode !== 'level');
    read.open = false;
    if (res.mode === 'level') $('r-read-list').innerHTML = readHtml(res.lv);

    var b = '';
    if (daily) {
      b += '<button class="btn" data-act="home">지도로</button>';
      if (wrongIds().length) b += '<button class="btn soft" data-act="note">내 공책으로</button>';
    } else if (note) {
      b += '<button class="btn" data-act="note">내 공책으로</button>';
      if (wrongIds().length) b += '<button class="btn soft" data-act="again-note">다시 써 보기</button>';
    } else if (res.pass) {
      b += '<button class="btn" data-act="home">지도로</button>';
      if (res.mode === 'level') b += '<button class="btn soft" data-act="again">한 번 더</button>';
      b += '<button class="btn soft" data-act="kid">아이에게 불러 주기</button>';
    } else {
      var part = res.wrong.length < idsOf(res.lv).length;     // 전부 틀렸으면 '처음부터'와 같으니 단추를 하나로
      if (part) b += '<button class="btn" data-act="retry">틀린 문장만 다시 쓰기</button>';
      b += '<button class="btn' + (part ? ' soft' : '') + '" data-act="again">처음부터 한 번 더</button><button class="btn soft" data-act="home">지도로</button>';
    }
    $('r-btns').innerHTML = b;
  }
  function readHtml(n) {
    return idsOf(n).map(function (id) { var it = item(id); return '<div class="read-item">' + (it.pic ? Art.hint(it.pic, 34) : '') + esc(it.a) + '</div>'; }).join('');
  }

  var CONF = ['#F0705A', '#FFD76A', '#9ADBB0', '#FBCFE0', '#8CC8F2', '#DDD8FB', '#FFC93C'];
  function confetti(count, dur) {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    for (var i = 0; i < count; i++) {
      var c = document.createElement('div'), size = 6 + Math.random() * 8;
      c.className = 'confetti';
      c.style.width = size + 'px'; c.style.height = (size * 0.6) + 'px';
      c.style.left = (Math.random() * 100) + 'vw';
      c.style.background = CONF[i % CONF.length];
      c.style.animationDuration = (1.8 + Math.random() * 1.6) + 's';
      c.style.animationDelay = (Math.random() * (dur / 1000 - 1.5)) + 's';
      document.body.appendChild(c);
      (function (el) { setTimeout(function () { el.remove(); }, dur + 2200); })(c);
    }
  }
  // 종이 꽃가루는 마을을 처음 통과한 날과 완주한 날에만
  async function celebrate(res) {
    if (res.pass && res.firstPass) { confetti(40, 2600); Snd.fanfare(); }
    else if (res.pass || res.mode === 'daily' || (res.mode === 'note' && res.cnt === res.total)) Snd.good();
    if (res.friend) {
      await new Promise(function (r) { setTimeout(r, 900); });
      if (view !== 'result') return;
      await ask({
        art: '<div class="hop">' + Art.fr(res.friend, 116) + '</div>', title: res.friend + '가 이사 왔어요!',
        msg: '“' + FR[res.friend] + '”\n‘' + V[res.lv].name + '’ 옆에 살아요.', yes: '어서 와요!'
      });
    }
    if (res.finale) {
      await new Promise(function (r) { setTimeout(r, 700); });
      await showFinale();
      showCert();
    }
  }
  function showFinale() {
    var fr = '';
    Object.keys(FR).forEach(function (n) { if (S.fr[n]) fr += Art.fr(n, 44); });
    confetti(90, 4000);
    Snd.fanfare();
    return ask({
      art: '<div><div style="display:flex;justify-content:center">' + Art.ddo('cheer', 120, 'hop') + '</div><div class="fin-friends">' + fr + '</div></div>',
      title: '마을 여행 완주!',
      msg: '정말 대단해요, ' + S.nick + '님!\n열 개 마을을 모두 여행했어요.\n또박이와 친구들이 축하해요!',
      yes: '고마워요'
    });
  }

  // ═══════════ 아이와 함께: 엄마가 선생님 ═══════════
  // 엄마가 문장을 읽어 주고, 아이는 종이에 받아씁니다. 기록에는 함께 한 날만 남습니다(아이 이름·점수는 받지 않음).
  var K = null;
  function startKid(lv, back) {
    Snd.unlock();
    K = { lv: lv, q: idsOf(lv), i: 0, again: {}, back: back || 'note' };
    show('kid');
    drawKid();
  }
  function drawKid() {
    var it = item(K.q[K.i]);
    $('k-count').textContent = (K.i + 1) + ' / ' + K.q.length;
    $('k-count').classList.remove('hidden');
    $('k-body').innerHTML =
      '<p class="k-guide">소리 내어 읽어 주세요.<br>아이는 종이에 받아써요.</p>' +
      '<div class="card k-card">' + (it.pic ? Art.hint(it.pic, 64) : '') + '<b>' + esc(it.a) + '</b>' +
      '<button class="lb" data-k="listen"><span>' + Art.S(30, 38, 28, Art.speaker(false)) + '</span>먼저 들어 보기</button></div>' +
      '<p class="k-guide small">아이가 다 쓰면 화면의 글과 맞대어 보세요.</p>' +
      '<div class="two"><button class="btn soft" data-k="again">다시 한 번</button><button class="btn" data-k="ok">동그라미</button></div>';
    window.scrollTo(0, 0);
  }
  function kidStep(act) {
    if (!K) return;
    var id = K.q[K.i];
    if (act === 'listen') { var it = item(id); Snd.say(it.id, it.a, false); return; }
    Snd.stop();
    if (act === 'again') {
      if (!K.again[id]) { K.again[id] = 1; K.q.push(id); toast('맨 뒤에 한 번 더 나와요'); }     // 같은 문장은 한 번만 더
    } else Snd.good();
    K.i++;
    if (K.i >= K.q.length) endKid(); else drawKid();
  }
  function endKid() {
    addDay(S.ex.kid, today());
    touch();
    syncNow();
    $('k-count').classList.add('hidden');
    $('k-body').innerHTML = '<div class="k-end"><div class="art">' + Art.ddo('cheer', 130) +
      '<div class="stampwrap">' + Art.S(84, 60, 60, Art.stamp('함께', '도장')) + '</div></div>' +
      '<h3>오늘은 엄마가 선생님!</h3><p>‘' + esc(V[K.lv].name) + '’ 문장을 아이와 함께 썼어요.<br>함께 한 날 ' + S.ex.kid.length + '일</p></div>' +
      '<div class="stack"><button class="btn" data-k="home">지도로</button><button class="btn soft" data-k="note">내 공책으로</button></div>';
    Snd.fanfare();
    K.done = true;
  }
  function leaveKid(to) {
    Snd.stop();
    var back = to || (K && K.back) || 'note';
    K = null;
    if (back === 'home') showHome(); else showNote();
  }

  // ═══════════ 완주 증서 ═══════════
  function certDate(ts) { var d = new Date(ts || now()); return d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일'; }
  // 그림(또박이·친구들)은 SVG로, 글자는 그 위에 따로 써서 한 장의 그림 파일(PNG)로 만듭니다.
  function makeCert() {
    var W = 1080, H = 1350, s = '', i;
    var who = S.nick + ' 님', when = certDate(S.fin);
    var lines = ['완주 증서', '또박또박 글쓰기 여행', who, '열 개 마을을 모두 여행했어요.', '끝까지 또박또박 걸은 것을 축하해요!', when];
    s += '<rect width="1080" height="1350" fill="#EAF4FD"/>';
    for (i = 0; i < 60; i++) s += '<circle cx="' + (40 + (i % 6) * 200) + '" cy="' + (40 + Math.floor(i / 6) * 140) + '" r="7" fill="#fff"/>';
    s += '<rect x="48" y="48" width="984" height="1254" rx="64" fill="#fff" stroke="#FFD76A" stroke-width="16"/>';
    s += '<rect x="82" y="82" width="916" height="1186" rx="42" fill="none" stroke="#E3AC2F" stroke-width="4" stroke-dasharray="2 16" stroke-linecap="round"/>';
    s += '<ellipse cx="540" cy="868" rx="350" ry="52" fill="#DDF3E4"/>';
    s += Art.star(170, 190, 26) + Art.star(910, 190, 26) + Art.star(236, 268, 14, '#FF9A3C') + Art.star(844, 268, 14, '#FF9A3C');
    s += Art.flower(190, 860, 16, '#FBCFE0') + Art.flower(890, 860, 16, '#DDD8FB') + Art.flower(250, 884, 11, '#FFE9A8') + Art.flower(830, 884, 11, '#C6DDFA');
    s += Art.G(Art.ddobak('cheer'), 540 - 165, 500, 3.3);
    Object.keys(FR).forEach(function (name, k) { s += Art.G(Art.friend(name), 97 + k * 99, 900, 1.16); });
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '">' + s + '</svg>';
    return new Promise(function (res, rej) {
      var img = new Image();
      img.onload = function () {
        var cv = document.createElement('canvas');
        cv.width = W; cv.height = H;
        var x = cv.getContext('2d');
        x.drawImage(img, 0, 0, W, H);
        function write() {
          try {
            var T = '"Jua", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif', B = '"Gowun Dodum", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
            x.textAlign = 'center'; x.textBaseline = 'alphabetic';
            x.fillStyle = '#2E2A35'; x.font = '104px ' + T; x.fillText(lines[0], 540, 250);
            x.fillStyle = '#5A667A'; x.font = '40px ' + B; x.fillText(lines[1], 540, 318);
            x.font = '80px ' + T;
            var w = Math.min(820, x.measureText(who).width + 80);
            x.fillStyle = '#FFF4CF'; x.beginPath();
            if (x.roundRect) x.roundRect(540 - w / 2, 362, w, 116, 58); else x.rect(540 - w / 2, 362, w, 116);
            x.fill();
            x.fillStyle = '#2E2A35'; x.fillText(who, 540, 448, 780);
            x.font = '42px ' + B; x.fillText(lines[3], 540, 1080); x.fillText(lines[4], 540, 1140);
            x.fillStyle = '#5A667A'; x.font = '40px ' + T; x.fillText(when, 540, 1222);
            res(cv.toDataURL('image/png'));
          } catch (e) { rej(e); }
        }
        // 글꼴이 준비된 뒤에 씁니다(안 되면 기기 글꼴로)
        var all = lines.join('');
        if (document.fonts && document.fonts.load) {
          Promise.all([document.fonts.load('80px Jua', all), document.fonts.load('40px "Gowun Dodum"', all)]).then(write, write);
        } else write();
      };
      img.onerror = function () { rej(new Error('image')); };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    });
  }
  function showCert() {
    if (!S || !S.fin) return;
    $('cert-img').innerHTML = '<p class="fine">증서를 그리고 있어요…</p>';
    $('cert-save').classList.add('hidden');
    $('cert').classList.remove('hidden');
    makeCert().then(function (url) {
      $('cert-img').innerHTML = '<img alt="' + esc(S.nick) + ' 님의 완주 증서" src="' + url + '">';
      $('cert-save').href = url;
      $('cert-save').classList.remove('hidden');
    }, function () {
      $('cert-img').innerHTML = '<p class="fine">이 기기에서는 증서 그림을 만들지 못했어요.</p>';
    });
  }
  function closeCert() { $('cert').classList.add('hidden'); }

  // ═══════════ 내 공책 ═══════════
  function showNote() {
    show('note');
    var w = wrongIds(), h = '', n, by = {};
    $('nav-n').textContent = w.length;
    $('nav-n').classList.toggle('hidden', !w.length);
    h += '<div class="n-top">' + Art.ddo(w.length ? 'normal' : 'happy', 76) + '<p>' +
      (w.length ? '다시 볼 문장이 ' + w.length + '개 있어요' : '다시 볼 문장이 없어요.<br>참 잘했어요!') + '</p></div>';
    if (w.length) h += '<button class="btn" id="note-go">다시 써 보기' + (w.length > RULE.noteMax ? ' (' + RULE.noteMax + '문장씩)' : '') + '</button>';
    w.forEach(function (id) { var lv = +id.split('-')[0]; (by[lv] = by[lv] || []).push(id); });
    for (n = 1; n <= LAST; n++) {
      if (!by[n]) continue;
      h += '<div class="card n-group"><div class="n-head" style="background:' + V[n].color + '">' + esc(V[n].name) + '</div><div class="n-body">' +
        by[n].map(function (id) { return pairHtml(id, (S.it[id] || {}).last || ''); }).join('') + '</div></div>';
    }
    // 아이에게 불러 주기 카드
    h += '<p class="n-sec">아이에게 불러 주기 카드</p>';
    var any = false;
    for (n = 1; n <= LAST; n++) {
      if (L(n).c === 0) continue;
      any = true;
      h += '<details class="card read" style="margin-top:10px"><summary>' + esc(V[n].name) + '</summary><div>' + readHtml(n) +
        '<button class="btn soft" data-kid="' + n + '">이 마을 문장 불러 주기</button></div></details>';
    }
    h += any ? '<p class="fine" style="margin:10px 4px 0">연습한 문장을 아이에게 천천히 불러 주세요. 엄마가 선생님이에요!' +
      (S.ex.kid.length ? ' · 함께 한 날 ' + S.ex.kid.length + '일' : '') + '</p>'
      : '<p class="fine" style="margin:8px 4px 0">마을을 통과하면 그 마을의 문장 카드가 생겨요.</p>';
    // 우리 마을 친구
    h += '<p class="n-sec">우리 마을 친구</p>';
    var fr = Object.keys(FR).filter(function (k) { return S.fr[k]; });
    h += fr.length ? '<div class="n-friends">' + fr.map(function (k) { return '<div>' + Art.fr(k, 56) + k + '</div>'; }).join('') + '</div>'
      : '<p class="fine" style="margin:8px 4px 0">마을을 처음 통과하면 친구가 이사 와요.</p>';
    $('note-body').innerHTML = h;
    var go = $('note-go');
    if (go) go.addEventListener('click', startNote);
    Array.prototype.forEach.call($('note-body').querySelectorAll('[data-kid]'), function (b) {
      b.addEventListener('click', function () { startKid(+b.dataset.kid, 'note'); });
    });
  }

  // ═══════════ 서버와 맞추기 ═══════════
  var SYNC = null, syncOff = false, syncP = null, syncT = 0, syncing = false, syncedAt = 0, syncTries = 0, syncErr = '';
  var plainDoc = false;   // 서버 규칙이 예전 것이라 덧붙이는 기록(ex)을 받지 않을 때 true

  function startSync() {
    var cfg = window.FIREBASE_CONFIG;
    // 내 컴퓨터 미리보기(localhost)에서는 실제 서버에 보내지 않습니다. 꼭 보내 보려면 주소 끝에 ?sync
    var local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && !/[?&]sync\b/.test(location.search);
    if (!cfg || !cfg.apiKey || local) { syncOff = true; return; }
    syncTries++;
    syncP = import('./sync.js?v=' + (window.APP_V || ''))
      .then(function (mod) { return mod.create(cfg); })
      .then(function (s) { SYNC = s; syncTries = 0; if (S) syncNow(); return s; });
    syncP.catch(function () {
      syncP = null;
      if (syncTries < 5) setTimeout(startSync, syncTries * 20000);   // 접속이 안 되면 조금 뒤 다시
    });
  }
  function wait(p, ms) {
    return Promise.race([p, new Promise(function (_, rej) { setTimeout(function () { rej(new Error('timeout')); }, ms); })]);
  }
  // 들어갈 때: 서버에 이 열쇠의 기록이 있는지. { state: 'ok', data } | { state: 'off' } | { state: 'fail' }
  async function remoteGet(key) {
    if (syncOff) return { state: 'off' };
    try {
      if (!syncP) startSync();
      var s = SYNC || await wait(syncP, 9000);
      return { state: 'ok', data: await wait(s.open(key), 9000) };
    } catch (e) {
      // 서버가 열어 주지 않을 때(보안 규칙을 아직 게시하지 않았을 때)는 이 기기에서 먼저 시작합니다.
      return { state: e && e.code === 'permission-denied' ? 'off' : 'fail' };
    }
  }
  function scheduleSync(ms) {
    if (syncOff || syncT) return;
    syncT = setTimeout(function () { syncT = 0; syncNow(); }, ms);
  }
  // 서버에 보낼 모양(기기에만 두는 값은 뺍니다)
  function toDoc(mg) {
    var d = { v: 1, nick: mg.nick, lv: mg.lv, it: mg.it, wrong: mg.wrong, fr: mg.fr, days: mg.days, fin: mg.fin || 0, at: mg.at };
    if (mg.prog) d.prog = mg.prog;
    if (!plainDoc && mg.ex && (mg.ex.daily.length || mg.ex.kid.length)) d.ex = mg.ex;
    return d;
  }
  // 서버 기록과 이 기기 기록을 합쳐서 양쪽에 똑같이 적습니다.
  function syncNow() {
    if (syncOff || !S || !SYNC || syncing) return;
    syncing = true;
    var key = S.key, rev0 = rev, me = S, merged = null;
    SYNC.sync(key, function (remote) {
      merged = merge(S && S.key === key ? S : me, clean(remote, me.nick, key));
      return toDoc(merged);
    }).then(function () {
      syncing = false; syncErr = '';
      if (!S || S.key !== key) return;
      var st = merge(S, merged);
      st.dirty = rev !== rev0;
      S = st;
      saveLocal();
      syncedAt = now();
      if (view === 'home') renderHome();
      if (S.dirty) scheduleSync(20000);
    }).catch(function (e) {
      syncing = false;
      syncErr = (e && e.code) || 'fail';
      // 새 규칙을 아직 게시하지 않았으면 발자국·함께 한 날은 빼고 보냅니다(이 기기에는 그대로 남아 있음).
      if (syncErr === 'permission-denied' && !plainDoc && S && (S.ex.daily.length || S.ex.kid.length)) { plainDoc = true; syncNow(); return; }
      scheduleSync(45000);
    });
  }

  // ═══════════ 설정 ═══════════
  function pickOn(box, v) { Array.prototype.forEach.call($(box).children, function (b) { b.classList.toggle('on', b.dataset.v === String(v)); }); }
  function openSet() {
    var fs = 1;
    try { fs = +localStorage.getItem(LS_FS) || 1; } catch (e) {}
    pickOn('fs-pick', fs);
    pickOn('slow-pick', Snd.slow());
    pickOn('fx-pick', Snd.fxOn() ? 1 : 0);
    $('set-me').classList.toggle('hidden', !S);
    $('set-switch').classList.toggle('hidden', !S);
    if (S) {
      $('set-nick').textContent = S.nick + ' 님';
      $('set-sync').textContent = syncOff ? '지금은 이 기기에만 저장돼요.'
        : S.dirty ? (navigator.onLine === false ? '인터넷이 연결되면 서버에 저장돼요.' : syncErr === 'permission-denied' ? '아직 서버에 저장하지 못했어요. 이 기기에는 잘 저장되어 있어요.' : '서버에 저장하는 중이에요.')
          : syncedAt ? '서버에 저장됐어요. 다른 기기에서도 이어서 할 수 있어요.' : '서버와 맞추는 중이에요.';
    }
    $('set').classList.remove('hidden');
  }
  function closeSet() { $('set').classList.add('hidden'); }

  // ═══════════ 처음 한 번 ═══════════
  function init() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-ico]'), function (e) { e.innerHTML = Art.ico(e.dataset.ico, 22); });
    $('hero-art').innerHTML = Art.ddo('normal', 150, 'hop');
    $('q-quit').innerHTML = Art.ico('back');
    $('plate-x').innerHTML = Art.ico('close');
    $('k-quit').innerHTML = Art.ico('back');
    $('ico-play').innerHTML = Art.S(30, 38, 28, Art.speaker(false));
    $('ico-slow').innerHTML = Art.S(30, 38, 28, Art.speaker(true));
    $('hub-1').href = $('hub-2').href = $('hub-3').href = window.HUB_URL;
    $('ver').textContent = window.APP_V && window.APP_V.indexOf('__') < 0 ? window.APP_V : '미리보기';

    $('login-form').addEventListener('submit', function (e) { e.preventDefault(); submitLogin(); });
    $('q-input').addEventListener('input', function () {
      if (/[\r\n]/.test(this.value)) this.value = this.value.replace(/[\r\n]+/g, ' ');
      fit();
    });
    $('in-pin').addEventListener('input', function () { this.value = this.value.replace(/\D/g, '').slice(0, 4); });

    $('btn-go').addEventListener('click', function () { var p = prog(); startLevel(p ? p.lv : nextLv(), false); });
    $('daily').addEventListener('click', function (e) { if (e.target.closest && e.target.closest('#daily-go')) startDaily(); });
    $('k-quit').addEventListener('click', function () { leaveKid(); });
    $('k-body').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-k]') : null;
      if (!b) return;
      if (b.dataset.k === 'home' || b.dataset.k === 'note') leaveKid(b.dataset.k); else kidStep(b.dataset.k);
    });
    $('cert-close').addEventListener('click', closeCert);
    $('cert').addEventListener('click', function (e) { if (e.target === this) closeCert(); });
    function mapHit(t) {
      var g = t.closest ? t.closest('.hit') : null;
      if (!g) return false;
      if (g.dataset.friend) talk(g.dataset.friend);
      else openPlate(+g.dataset.n);
      return true;
    }
    $('map').addEventListener('click', function (e) { mapHit(e.target); });
    $('map').addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && mapHit(e.target)) e.preventDefault(); });

    $('plate-x').addEventListener('click', closePlate);
    $('plate').addEventListener('click', function (e) { if (e.target === this) closePlate(); });
    $('plate-btns').addEventListener('click', function (e) {
      var act = e.target.dataset && e.target.dataset.act;
      if (!act) return;
      closePlate();
      if (act === 'resume') startLevel(plateN, false);
      else if (act === 'fresh') startLevel(plateN, true);
      else if (act === 'finale') showFinale();
      else if (act === 'cert') showCert();
    });

    $('q-quit').addEventListener('click', quit);
    $('btn-play').addEventListener('click', function () { if (Q) play(false, false); });
    $('btn-slow').addEventListener('click', function () { if (Q) play(true, false); });
    $('btn-check').addEventListener('click', check);
    $('btn-next').addEventListener('click', function () { go(1); });
    $('btn-next2').addEventListener('click', function () { go(1); });
    $('btn-prev').addEventListener('click', function () { go(-1); });
    $('btn-hint').addEventListener('click', useHint);
    $('btn-skip').addEventListener('click', skip);
    // 쓰는 칸에서 엔터 → 확인, 맞힌 뒤 한 번 더 엔터 → 다음 문장
    $('q-input').addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' || e.isComposing) return;
      e.preventDefault(); e.stopPropagation();
      if (Q && Q.state === 'done') go(1); else check();
    });
    // 맞힌 뒤에는 쓰는 칸 밖에서도 엔터 → 다음 문장
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (!$('ask').classList.contains('hidden')) { if (!$('ask-no').classList.contains('hidden')) closeAsk(false); }
        else if (!$('cert').classList.contains('hidden')) closeCert();
        else if (!$('plate').classList.contains('hidden')) closePlate();
        else if (!$('set').classList.contains('hidden')) closeSet();
        return;
      }
      if (e.key !== 'Enter' || e.isComposing) return;
      if (view !== 'quiz' || !Q || Q.state !== 'done') return;
      if (!$('ask').classList.contains('hidden')) return;
      e.preventDefault();
      go(1);
    });

    $('r-btns').addEventListener('click', function (e) {
      var act = e.target.dataset && e.target.dataset.act, r = lastRes;
      if (!act || !r) return;
      if (act === 'home') showHome();
      else if (act === 'note') showNote();
      else if (act === 'again') startLevel(r.lv, true);
      else if (act === 'retry') startRetry(r.lv, r.wrong);
      else if (act === 'again-note') startNote();
      else if (act === 'kid') startKid(r.lv, 'home');
    });

    $('nav').addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.go === 'home') showHome();
      else if (b.dataset.go === 'note') showNote();
      else openSet();
    });

    $('ask-yes').addEventListener('click', function () { closeAsk(true); });
    $('ask-no').addEventListener('click', function () { closeAsk(false); });

    $('fs-pick').addEventListener('click', function (e) {
      var v = +(e.target.dataset && e.target.dataset.v);
      if (!v) return;
      document.documentElement.className = v > 1 ? 'fs' + v : '';
      try { localStorage.setItem(LS_FS, String(v)); } catch (x) {}
      pickOn('fs-pick', v);
    });
    $('slow-pick').addEventListener('click', function (e) {
      var v = +(e.target.dataset && e.target.dataset.v);
      if (!v) return;
      Snd.setSlow(v); pickOn('slow-pick', v);
    });
    $('fx-pick').addEventListener('click', function (e) {
      var v = e.target.dataset && e.target.dataset.v;
      if (v == null) return;
      Snd.setFx(v === '1'); pickOn('fx-pick', v);
      if (v === '1') Snd.good();
    });
    $('set-close').addEventListener('click', closeSet);
    $('set').addEventListener('click', function (e) { if (e.target === this) closeSet(); });
    $('set-switch').addEventListener('click', async function () {
      closeSet();
      var yes = await ask({ title: '다른 사람으로 들어갈까요?', msg: '지금까지의 기록은 그대로 저장되어 있어요.\n별명과 숫자를 다시 쓰면 이어서 할 수 있어요.', yes: '네, 바꿀게요', no: '아니요' });
      if (yes) { syncNow(); leave(); }
    });

    document.addEventListener('visibilitychange', function () { if (document.hidden && S && S.dirty) syncNow(); });
    window.addEventListener('online', function () { if (!SYNC && !syncP) startSync(); else if (S && S.dirty) syncNow(); });

    startSync();
    // 이 기기에서 하던 사람이면 바로 지도로
    var key = null;
    try { key = localStorage.getItem(LS_CUR); } catch (e) {}
    var st = key ? loadUser(key) : null;
    if (st) { S = st; showHome(true); syncNow(); }
    else show('login');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
