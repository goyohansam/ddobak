// 또박또박 받아쓰기 — 선생님용 화면 (보기 전용)
//   학생별 진도 · 많이 틀린 문장(학생들이 실제로 쓴 틀린 답) · 글자 갈래별(받침·모음·첫소리·빠진 글자·띄어쓰기) · 엑셀로 받기
//   주소 끝에 ?demo 를 붙이거나 내 컴퓨터 미리보기(localhost)에서 열면 서버에 접속하지 않고 지어낸 기록을 보여 줍니다.
(function () {
  'use strict';
  var ITEMS = window.ITEMS, V = window.VILLAGES, RULE = window.RULE || { pass: 6, stars: { 8: 3, 7: 2, 6: 1 }, spaceFrom: 9 };
  var Art = window.Art, Grade = window.Grade;
  var LAST = 10;
  var $ = function (id) { return document.getElementById(id); };

  var LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var DEMO = /[?&]demo\b/.test(location.search) || (LOCAL && !/[?&]sync\b/.test(location.search));

  var API = null, first = false;
  var rows = [], sen = {}, kinds = null;
  var sort = 'recent', tab = 'stu', lvSel = 'all', openStu = '', openSen = '';

  // ═══════════ 작은 도구 ═══════════
  function view(id) { ['t-gate', 't-main'].forEach(function (v) { $(v).classList.toggle('on', v === id); }); window.scrollTo(0, 0); }
  function sub(t) { $('gate-sub').textContent = t; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function arr(x) { return Array.isArray(x) ? x : []; }
  function num(x) { return typeof x === 'number' && isFinite(x) ? x : 0; }
  async function sha256(text) {
    var buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.prototype.map.call(new Uint8Array(buf), function (b) { return (b < 16 ? '0' : '') + b.toString(16); }).join('');
  }
  function when(ms) {
    if (!ms) return '-';
    var d = new Date(ms);
    return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
  }
  function dateStr(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function monday() { var d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)); }
  function weekDates() {
    var m = monday(), out = [];
    for (var i = 0; i < 7; i++) out.push(dateStr(new Date(m.getFullYear(), m.getMonth(), m.getDate() + i)));
    return out;
  }
  function sentence(id) {
    var p = String(id).split('-'), raw = (ITEMS[+p[0]] || [])[+p[1] - 1];
    return raw == null ? null : (Array.isArray(raw) ? raw[0] : raw);
  }
  function lvOf(id) { return +String(id).split('-')[0]; }
  function allIds() {
    var out = [];
    for (var n = 1; n <= LAST; n++) (ITEMS[n] || []).forEach(function (_, i) { out.push(n + '-' + (i + 1)); });
    return out;
  }
  function tidy(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }

  // ═══════════ 학생 한 명의 기록을 표에 쓰기 좋은 모양으로 ═══════════
  function norm(d) {
    var lv = d.lv || {}, it = d.it || {}, wrong = d.wrong || {}, ex = d.ex || {};
    var days = arr(d.days), v = [null], cleared = 0, stars = 0, over = 0, review = 0, next = 0, n;
    for (n = 1; n <= LAST; n++) {
      var x = lv[n] || {}, c = num(+x.c);
      v.push({ s: Math.min(3, num(+x.s)), c: c, o: x.o ? 1 : 0, b: num(+x.b), h: x.h ? 1 : 0 });
      if (c > 0) { cleared++; review += c - 1; } else if (!next) next = n;
      stars += Math.min(3, num(+x.s)); over += x.o ? 1 : 0;
    }
    var note = Object.keys(wrong).filter(function (id) { return wrong[id] && wrong[id].on && sentence(id) != null; })
      .sort(function (a, b) { return lvOf(a) - lvOf(b) || (+a.split('-')[1]) - (+b.split('-')[1]); });
    var wk = weekDates(), at = +d.seenAt || +d.at || 0;
    return {
      id: d.id, nick: String(d.nick || '?'), v: v, cleared: cleared, next: next, stars: stars, over: over, review: review,
      days: days.length, daily: arr(ex.daily).length, kid: arr(ex.kid).length, note: note, it: it, fin: num(+d.fin), at: at,
      week: days.some(function (s) { return wk.indexOf(s) >= 0; }) || at >= monday().getTime()
    };
  }
  // 같은 별명이 여럿이면 미영(1), 미영(2)
  function nameThem(list) {
    var by = {};
    list.forEach(function (r) { (by[r.nick] = by[r.nick] || []).push(r); });
    Object.keys(by).forEach(function (k) {
      var g = by[k].sort(function (a, b) { return a.id < b.id ? -1 : 1; });
      g.forEach(function (r, i) { r.name = g.length > 1 ? k + '(' + (i + 1) + ')' : k; });
    });
  }

  // ═══════════ 틀린 답을 바른 답과 맞대어 갈래 나누기 ═══════════
  var PUNCT = /[.,!?…·:;"“”‘’'~()\[\]\-]/;
  // 글자만 뽑고, 글자마다 "뒤에 띄었는지"를 적어 둡니다(문장부호는 보지 않음).
  function parse(s) {
    var L = [], sp = [], str = tidy(s);
    for (var i = 0; i < str.length; i++) {
      var c = str[i];
      if (c === ' ') { if (L.length) sp[L.length - 1] = true; }
      else if (!PUNCT.test(c)) { L.push(c); sp.push(false); }
    }
    return { L: L, sp: sp };
  }
  function subCost(a, b) {
    if (a === b) return 0;
    var x = Grade.decompose(a), y = Grade.decompose(b);
    if (!x || !y) return 1;
    return 0.55 + 0.15 * ((x.cho !== y.cho) + (x.jung !== y.jung) + (x.jong !== y.jong));
  }
  // 글자끼리 짝 맞추기(채점과 같은 방법) → [{ op: 'm' 같음 | 's' 다름 | 'd' 빠짐 | 'i' 더 씀 }]
  function align(U, A) {
    var n = U.length, m = A.length, i, j, D = [];
    for (i = 0; i <= n; i++) { D.push(new Array(m + 1)); D[i][0] = i; }
    for (j = 0; j <= m; j++) D[0][j] = j;
    for (i = 1; i <= n; i++) for (j = 1; j <= m; j++) {
      D[i][j] = Math.min(D[i - 1][j - 1] + subCost(U[i - 1], A[j - 1]), D[i - 1][j] + 1, D[i][j - 1] + 1);
    }
    var ops = [];
    i = n; j = m;
    while (i > 0 || j > 0) {
      if (i > 0 && j > 0 && Math.abs(D[i][j] - (D[i - 1][j - 1] + subCost(U[i - 1], A[j - 1]))) < 1e-9) {
        ops.push({ op: U[i - 1] === A[j - 1] ? 'm' : 's', u: U[i - 1], a: A[j - 1], ui: i - 1, ai: j - 1 }); i--; j--;
      } else if (j > 0 && Math.abs(D[i][j] - (D[i][j - 1] + 1)) < 1e-9) { ops.push({ op: 'd', a: A[j - 1] }); j--; }
      else { ops.push({ op: 'i', u: U[i - 1] }); i--; }
    }
    return ops.reverse();
  }
  // 틀린 답 하나가 어느 갈래에 드는지. 한 답이 여러 갈래에 들 수 있습니다.
  //   jong 받침 / jung 가운데 모음 / cho 첫소리 → [쓴 글자, 바른 글자] 짝들
  //   len 글자가 빠지거나 더 들어가거나 아주 다른 글자 / space 띄어쓰기(띄어쓰기를 보는 단계에서만)
  function classify(input, answer, lv) {
    var u = parse(input), a = parse(answer), ops = align(u.L, a.L);
    var out = { jong: [], jung: [], cho: [], len: false, space: false };
    ops.forEach(function (o) {
      if (o.op === 'd' || o.op === 'i') { out.len = true; return; }
      if (o.op === 's') {
        var x = Grade.decompose(o.u), y = Grade.decompose(o.a);
        var dj = x && y && x.jong !== y.jong, dv = x && y && x.jung !== y.jung, dc = x && y && x.cho !== y.cho;
        if (!x || !y || (dj && dv && dc)) out.len = true;
        else {
          if (dj) out.jong.push([o.u, o.a]);
          if (dv) out.jung.push([o.u, o.a]);
          if (dc) out.cho.push([o.u, o.a]);
        }
      }
      if (lv >= RULE.spaceFrom && o.ui < u.L.length - 1 && o.ai < a.L.length - 1 && !!u.sp[o.ui] !== !!a.sp[o.ai]) out.space = true;
    });
    return out;
  }

  var KINDS = [
    ['jong', '받침', '글자 아래 받침을 다르게 씀'],
    ['jung', '가운데 모음', 'ㅐ/ㅔ, ㅚ/ㅙ처럼 모음을 다르게 씀'],
    ['cho', '첫소리', '글자의 첫 자음을 다르게 씀'],
    ['len', '빠진 글자 · 더 쓴 글자', '글자가 빠지거나 더 들어가거나 아주 다른 글자'],
    ['space', '띄어쓰기', RULE.spaceFrom + '단계부터 봅니다'],
    ['skip', '쓰지 않고 건너뜀', '답을 쓰지 않고 넘어감']
  ];

  // ═══════════ 모든 학생의 기록을 문장별·갈래별로 모으기 ═══════════
  function compute() {
    sen = {};
    allIds().forEach(function (id) { sen[id] = { id: id, lv: lvOf(id), text: sentence(id), tried: 0, wrongStu: 0, wrongSum: 0, hint: 0, skip: 0, ans: {} }; });
    kinds = { total: 0, n: {}, ex: {} };
    KINDS.forEach(function (k) { kinds.n[k[0]] = 0; kinds.ex[k[0]] = {}; });
    function bump(kind, key) { kinds.ex[kind][key] = (kinds.ex[kind][key] || 0) + 1; }

    rows.forEach(function (r) {
      Object.keys(r.it).forEach(function (id) {
        var s = sen[id], x = r.it[id];
        if (!s || !x || typeof x !== 'object') return;
        if (num(+x.t) > 0) s.tried++;
        if (x.h) s.hint++;
        if (!(num(+x.w) > 0)) return;
        s.wrongStu++; s.wrongSum += num(+x.w);
        kinds.total++;
        var last = tidy(typeof x.last === 'string' ? x.last : '');
        if (!last) { s.skip++; kinds.n.skip++; return; }
        s.ans[last] = (s.ans[last] || 0) + 1;
        var c = classify(last, s.text, s.lv);
        ['jong', 'jung', 'cho'].forEach(function (k) {
          if (!c[k].length) return;
          kinds.n[k]++;
          c[k].forEach(function (p) { bump(k, p[0] + '\t' + p[1]); });
        });
        if (c.len) { kinds.n.len++; bump('len', last + '\t' + s.text); }
        if (c.space) { kinds.n.space++; bump('space', last + '\t' + s.text); }
      });
    });
  }

  // ═══════════ 그리기 ═══════════
  function sortedStu() {
    var a = rows.slice();
    if (sort === 'name') a.sort(function (x, y) { return x.name.localeCompare(y.name, 'ko'); });
    else if (sort === 'walk') a.sort(function (x, y) { return y.cleared - x.cleared || y.stars - x.stars || y.at - x.at; });
    else a.sort(function (x, y) { return y.at - x.at; });
    return a;
  }
  function whereText(r) { return r.cleared >= LAST ? '완주' : V[r.next || 1].name; }
  function starsHtml(v) {
    var h = '';
    for (var i = 0; i < 3; i++) h += i < v.s ? '<b>★</b>' : '★';
    return h + (v.o ? '<u>★</u>' : '');
  }
  function pairHtml(id, mine) {
    return '<div class="pair"><em>' + lvOf(id) + '단계 · ' + esc(V[lvOf(id)].name) + '</em>'
      + (mine ? '<div class="mine"><span>내 답</span><b>' + esc(mine) + '</b></div>' : '<div class="mine"><span>내 답</span>(쓰지 않고 건너뜀)</div>')
      + '<div><span>바른 답</span><b>' + esc(sentence(id)) + '</b></div></div>';
  }
  function stuMore(r) {
    var h = '<h3>마을별 별과 통과 횟수</h3><div class="vgrid">', n;
    for (n = 1; n <= LAST; n++) {
      var v = r.v[n];
      h += '<div class="vcell' + (v.c > 0 ? ' done' : '') + '"><span class="vn" style="background:' + V[n].color + '" title="' + esc(V[n].name) + '">' + n + '. ' + esc(V[n].name) + '</span>'
        + '<span class="vs">' + starsHtml(v) + '</span>'
        + '<span class="vc">' + (v.c > 0 ? '통과 ' + v.c + '번' : v.b > 0 ? '가장 많이 ' + v.b + '문장' : '아직') + '</span></div>';
    }
    h += '</div><h3>내 공책에 남은 문장 ' + r.note.length + '개</h3>';
    h += r.note.length ? '<div class="pairs">' + r.note.map(function (id) { return pairHtml(id, tidy((r.it[id] || {}).last)); }).join('') + '</div>'
      : '<p class="t-legend" style="margin:0">다시 볼 문장이 없어요.</p>';
    return h;
  }
  function renderStu() {
    var head = '<tr><th class="nm">별명</th><th class="l">어느 마을까지</th><th>별</th><th>복습</th><th>걸은 날</th><th>오늘의 받아쓰기</th><th>아이와 함께</th><th>내 공책</th><th>마지막으로 온 날</th></tr>';
    $('tb-stu').innerHTML = head + sortedStu().map(function (r) {
      var open = r.id === openStu;
      return '<tr class="row' + (open ? ' open' : '') + '" data-id="' + esc(r.id) + '" tabindex="0">'
        + '<td class="nm" title="' + esc(r.name) + '">' + esc(r.name) + '</td>'
        + '<td class="l"><span class="pbar"><i style="width:' + (r.cleared * 10) + '%"></i></span><b>' + r.cleared + '</b>/10 '
        + '<span class="vchip" style="background:' + (r.cleared >= LAST ? 'var(--good-soft)' : V[r.next || 1].color) + '">' + esc(whereText(r)) + '</span></td>'
        + '<td><b>' + r.stars + '</b>' + (r.over ? '<small>극복 ' + r.over + '</small>' : '') + '</td>'
        + '<td>' + r.review + '번</td><td>' + r.days + '일</td><td>' + r.daily + '일</td><td>' + r.kid + '일</td>'
        + '<td class="' + (r.note.length ? 'hot' : '') + '"><b>' + r.note.length + '</b>문장</td>'
        + '<td class="dim">' + when(r.at) + '</td></tr>'
        + (open ? '<tr class="more"><td colspan="9"><div class="more">' + stuMore(r) + '</div></td></tr>' : '');
    }).join('');
    $('empty-stu').classList.toggle('hidden', rows.length > 0);
  }

  // 틀린 답을 채점 공책처럼: 다른 글자는 밑줄, 빠진 글자 □, 띄어야 하는 자리 ∨, 붙여야 하는 자리 ⌒
  function markHtml(ans, text, lv) {
    var g = Grade.check(ans, text, lv), h = '';
    g.cells.forEach(function (c) {
      if (c.t === 'ok' || c.t === 'p' || c.t === 'pmiss') h += esc(c.c);
      else if (c.t === 'miss' || c.t === 'extra') h += '<span class="x">' + esc(c.c) + '</span>';
      else if (c.t === 'gap') h += '<span class="x">□</span>';
      else if (c.t === 'sp') h += ' ';
      else if (c.t === 'spx') h += '<span class="x">⌒</span>';
      else if (c.t === 'v') h += '<span class="x">∨</span>';
    });
    return h;
  }
  function answersOf(s) {
    return Object.keys(s.ans).sort(function (a, b) { return s.ans[b] - s.ans[a] || (a < b ? -1 : 1); });
  }
  function senMore(s) {
    var list = answersOf(s), h = '<h3>학생들이 실제로 쓴 틀린 답</h3>';
    if (!list.length && !s.skip) return h + '<p class="t-legend" style="margin:0">아직 틀린 답이 없어요.</p>';
    h += '<div class="wchips">' + list.map(function (a) { return '<span class="wchip"><span>' + markHtml(a, s.text, s.lv) + '</span><small>×' + s.ans[a] + '</small></span>'; }).join('')
      + (s.skip ? '<span class="wchip skip">건너뜀<small>×' + s.skip + '</small></span>' : '') + '</div>';
    return h + '<p class="t-legend" style="margin:10px 0 0">밑줄은 다른 글자, □는 빠진 글자' + (s.lv >= RULE.spaceFrom ? ', ∨는 띄어야 하는 자리, ⌒는 붙여야 하는 자리' : '') + '예요.</p>';
  }
  function senList() {
    var list = allIds().map(function (id) { return sen[id]; });
    if (lvSel !== 'all') list = list.filter(function (s) { return s.lv === +lvSel; });
    else list = list.filter(function (s) { return s.wrongStu > 0; });
    list.sort(function (a, b) { return b.wrongStu - a.wrongStu || b.wrongSum - a.wrongSum || a.lv - b.lv || (a.id < b.id ? -1 : 1); });
    return lvSel === 'all' ? list.slice(0, 20) : list;
  }
  function renderSen() {
    var tabs = '<button class="' + (lvSel === 'all' ? 'on' : '') + '" data-lv="all">전체(많이 틀린 20문장)</button>';
    for (var n = 1; n <= LAST; n++) tabs += '<button class="' + (+lvSel === n ? 'on' : '') + '" data-lv="' + n + '">' + n + '. ' + esc(V[n].name) + '</button>';
    $('t-lv').innerHTML = tabs;
    var list = senList();
    var head = '<tr><th></th><th class="l">문장</th><th>틀린 학생</th><th>틀린 횟수</th><th>쓴 학생</th><th>힌트 쓴 학생</th></tr>';
    $('tb-sen').innerHTML = head + list.map(function (s, i) {
      var open = s.id === openSen;
      return '<tr class="row' + (open ? ' open' : '') + '" data-id="' + s.id + '" tabindex="0"><td class="rk">' + (i + 1) + '</td>'
        + '<td class="sen">' + esc(s.text) + '<small>' + s.lv + '단계 · ' + esc(V[s.lv].name) + ' · ' + s.id.split('-')[1] + '번</small></td>'
        + '<td class="' + (s.wrongStu ? 'hot' : '') + '"><b>' + s.wrongStu + '</b>명</td><td>' + s.wrongSum + '번</td><td>' + s.tried + '명</td><td>' + s.hint + '명</td></tr>'
        + (open ? '<tr class="more"><td colspan="6"><div class="more">' + senMore(s) + '</div></td></tr>' : '');
    }).join('');
    $('empty-sen').classList.toggle('hidden', list.length > 0);
    $('tb-sen').classList.toggle('hidden', !list.length);
  }

  function renderKinds() {
    var total = kinds.total, max = 1;
    KINDS.forEach(function (k) { max = Math.max(max, kinds.n[k[0]]); });
    $('kind-legend').textContent = total
      ? '학생들이 남긴 틀린 답 ' + total + '개를 바른 답과 맞대어 본 것이에요. 한 답이 여러 갈래에 들 수 있어요. 막대가 긴 갈래를 수업에서 더 다뤄 보세요.'
      : '아직 틀린 기록이 없어요.';
    $('t-kinds').innerHTML = !total ? '' : KINDS.map(function (k) {
      var key = k[0], n = kinds.n[key], pct = Math.round(n / total * 100), exs = kinds.ex[key];
      var top = Object.keys(exs).sort(function (a, b) { return exs[b] - exs[a] || (a < b ? -1 : 1); }).slice(0, key === 'len' || key === 'space' ? 3 : 6);
      var ex = top.map(function (t) {
        var p = t.split('\t');
        return '<span><b>' + esc(p[0]) + '</b> → <i>' + esc(p[1]) + '</i>' + (exs[t] > 1 ? ' ×' + exs[t] : '') + '</span>';
      }).join('');
      return '<div class="krow' + (key === 'skip' ? ' soft' : '') + '"><span class="kn">' + esc(k[1]) + '<small>' + esc(k[2]) + '</small></span>'
        + '<span class="kbar"><i style="width:' + Math.round(n / max * 100) + '%"></i></span>'
        + '<span class="kc"><b>' + n + '개</b> · ' + pct + '%</span>'
        + (ex ? '<span class="kex">쓴 것 → 바른 것: ' + ex + '</span>' : '') + '</div>';
    }).join('');
  }

  function render() {
    var done = rows.filter(function (r) { return r.cleared >= LAST; }).length, week = rows.filter(function (r) { return r.week; }).length;
    $('t-sum').innerHTML = '학생 <b>' + rows.length + '</b>명<i>|</i>완주한 사람 <b>' + done + '</b>명<i>|</i>이번 주에 온 사람 <b>' + week + '</b>명';
    renderStu(); renderSen(); renderKinds();
    fitMore();
    $('t-time').textContent = when(Date.now()) + ' 기준';
  }
  // 표가 옆으로 길어도 펼친 칸은 화면에 보이는 너비 안에 머물게 합니다.
  function fitMore() {
    Array.prototype.forEach.call(document.querySelectorAll('.t-pane.on .t-scroll'), function (sc) {
      sc.style.setProperty('--mw', Math.max(240, sc.clientWidth - 24) + 'px');
    });
  }
  function showTab(t) {
    tab = t;
    Array.prototype.forEach.call($('t-tabs').children, function (b) { b.classList.toggle('on', b.dataset.tab === t); });
    ['stu', 'sen', 'kind'].forEach(function (k) { $('pane-' + k).classList.toggle('on', k === t); });
    fitMore();
  }

  // ═══════════ 엑셀로 받기(CSV) ═══════════
  function q(v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; }
  function stamp() { var d = new Date(); return d.getFullYear() + ('0' + (d.getMonth() + 1)).slice(-2) + ('0' + d.getDate()).slice(-2); }
  function download(name, lines) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    a.download = name + '_' + stamp() + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
  }
  function csvStu() {
    var cols = ['별명', '통과한 마을 수', '지금 가는 마을', '별', '극복 별', '복습 횟수', '걸은 날', '오늘의 받아쓰기 한 날', '아이와 함께 한 날', '내 공책에 남은 문장', '마지막으로 온 날'], n;
    for (n = 1; n <= LAST; n++) cols.push(n + '. ' + V[n].name + ' (별/통과)');
    var lines = [cols.map(q).join(',')];
    sortedStu().forEach(function (r) {
      var cells = [r.name, r.cleared, whereText(r), r.stars, r.over, r.review, r.days, r.daily, r.kid, r.note.length, when(r.at)];
      for (n = 1; n <= LAST; n++) cells.push(r.v[n].c > 0 ? '별 ' + r.v[n].s + (r.v[n].o ? '+극복' : '') + ' / 통과 ' + r.v[n].c + '번' : '');
      lines.push(cells.map(q).join(','));
    });
    return lines;
  }
  function csvSen() {
    var lines = [['단계', '번호', '마을', '문장', '틀린 학생', '틀린 횟수', '쓴 학생', '힌트 쓴 학생', '건너뜀', '학생들이 쓴 틀린 답'].map(q).join(',')];
    allIds().map(function (id) { return sen[id]; })
      .sort(function (a, b) { return b.wrongStu - a.wrongStu || b.wrongSum - a.wrongSum || a.lv - b.lv || (a.id < b.id ? -1 : 1); })
      .forEach(function (s) {
        var ans = answersOf(s).map(function (a) { return a + ' ×' + s.ans[a]; }).join(' / ');
        lines.push([s.lv, s.id.split('-')[1], V[s.lv].name, s.text, s.wrongStu, s.wrongSum, s.tried, s.hint, s.skip, ans].map(q).join(','));
      });
    return lines;
  }

  // ═══════════ 체험 화면용 지어낸 기록 ═══════════
  var BANK = {
    '토끼와 다람쥐': ['토끼와 다람지', '토기와 다람쥐'], '수박과 참외': ['수박과 차뫼', '수박과 참왜'], '김밥과 만두': ['김밥과 만드'], '구름과 바람': ['구룸과 바람'],
    '닭이 울어요': ['닥이 울어요', '달기 울어요'], '달이 밝아요': ['달이 발가요', '달이 박아요'], '여덟 살이에요': ['여덜 살이에요', '여덟 살이예요'],
    '삶은 감자': ['살믄 감자', '삼은 감자'], '책을 읽어요': ['책을 일거요', '책을 익어요'], '바지가 짧아요': ['바지가 짤바요', '바지가 짭아요'],
    '의자에 앉아요': ['의자에 안자요', '의자에 않아요'], '들판이 넓어요': ['들판이 널버요', '들판이 넙어요'],
    '예쁜 꽃이 피었어요.': ['예쁜 꼬치 피었어요.', '이쁜 꽃이 피었어요.'], '맛있는 밥을 먹어요.': ['마신는 밥을 먹어요.', '맛잇는 밥을 먹어요.'],
    '깨끗한 옷을 입어요.': ['깨끄탄 옷을 입어요.', '깨끗한 오슬 입어요.'], '따뜻한 손을 잡아요.': ['따뜨탄 손을 잡아요.'], '높은 산에 올라가요.': ['노픈 산에 올라가요.'],
    '책을 많이 읽어요.': ['책을 마니 읽어요.', '책을 많이 일거요.'], '물이 깊어서 무서워요.': ['물이 기퍼서 무서워요.'], '값이 너무 비싸요.': ['갑시 너무 비싸요.', '갑이 너무 비싸요.'],
    '웃음소리가 들려요.': ['우슴소리가 들려요.', '웃음소리가 들여요.'], '친구와 놀이터에서 놀아요.': ['친구와 놀이터서 놀아요.', '친구와 노리터에서 놀아요.'],
    '손톱을 깨끗이 깎아요.': ['손톱을 깨끗이 깍아요.', '손톱을 깨끗히 깎아요.'], '무릎이 아파서 앉을게요.': ['무릅이 아파서 앉을게요.', '무릎이 아파서 앉을께요.'],
    '그러면 안 돼요.': ['그러면 안 되요.', '그러면 안 되요.', '그러면 않 돼요.'], '이제 가도 돼요.': ['이제 가도 되요.'], '밥을 먹지 않아요.': ['밥을 먹지 안아요.', '밥을 먹지 않하요.'],
    '저는 가지 않을래요.': ['저는 가지 안을래요.'], '아직 다 안 됐어요.': ['아직 다 안 됬어요.', '아직 다 않 됐어요.'], '공부가 잘 안 되네요.': ['공부가 잘 안 돼네요.'],
    '내일 다시 봬요.': ['내일 다시 뵈요.', '내일 다시 베요.'], '정말 오랜만이에요.': ['정말 오랫만이에요.', '정말 오랜만이예요.', '정말 오랜만이요.'],
    '약속은 반드시 지켜요.': ['약속은 반듯이 지켜요.'], '허리를 반듯이 펴세요.': ['허리를 반드시 펴세요.', '허리를 반듯히 펴세요.'], '손발을 깨끗이 씻어요.': ['손발을 깨끗히 씻어요.', '손발을 깨끗이 씼어요.'],
    '감기가 빨리 나았어요.': ['감기가 빨리 낳았어요.', '감기가 빨리 나앗어요.'], '선생님께 솔직히 말해요.': ['선생님께 솔직이 말해요.'], '문제를 곰곰이 생각해요.': ['문제를 곰곰히 생각해요.'],
    '시간을 틈틈이 아껴요.': ['시간을 틈틈히 아껴요.'], '아기가 가만히 자요.': ['아기가 가만이 자요.', '아기가 가마니 자요.'],
    '웬일이니?': ['왠일이니?'], '왠지 기분이 좋아요.': ['웬지 기분이 좋아요.'], '내일 만날 거예요.': ['내일 만날 거에요.', '내일 만날 꺼예요.'], '오늘이 며칠이에요?': ['오늘이 몇일이에요?'],
    '이제 어떡해?': ['이제 어떻해?', '이제 어떻게?'], '어떻게 왔어요?': ['어떠케 왔어요?', '어떻게 와써요?'], '금세 끝났어요.': ['금새 끝났어요.', '금세 끝낫어요.'], '맛있게 먹었습니다.': ['맛있게 먹었읍니다.', '마싰게 먹었습니다.'],
    '엄마가 맛있는 밥을 지어요.': ['엄마가 맛있는 밥을 지워요.'], '나는 매일 물을 마셔요.': ['나는 메일 물을 마셔요.', '나는 매일 물을 마시어요.'], '정원에 예쁜 꽃이 피었어요.': ['정원에 예쁜 꽃이 피어요.'],
    '나는 책을 읽을 수 있어요.': ['나는 책을 읽을수 있어요.', '나는 책을 읽을 수있어요.', '나는 책을 읽을수 있어요.'], '아이가 그린 그림이 정말 예뻐요.': ['아이가 그린그림이 정말 예뻐요.', '아이가 그린 그림이 정말 이뻐요.'],
    '동생이 자는 동안 책을 읽었어요.': ['동생이 자는동안 책을 읽었어요.'], '열심히 공부한 만큼 자랐어요.': ['열심히 공부한만큼 자랐어요.', '열심이 공부한 만큼 자랐어요.'],
    '아빠는 신문을 읽고 계세요.': ['아빠는 신문을 읽고 게세요.', '아빠는 신문을 읽고계세요.'], '엄마와 함께 시장에 다녀왔어요.': ['엄마와 함께 시장에 다녀 왔어요.'], '우리 가족은 저녁을 함께 먹어요.': ['우리 가족은 저녁을 함께 먹었어요.', '우리가족은 저녁을 함께 먹어요.'],
    '열심히 공부하면 꿈을 이룰 수 있어요.': ['열심히 공부하면 꿈을 이룰수 있어요.'], '힘들어도 포기하지 않으면, 좋은 날이 옵니다.': ['힘들어도 포기하지 안으면, 좋은 날이 옵니다.', '힘들어도 포기 하지 않으면, 좋은 날이 옵니다.'],
    '엄마가 정성껏 지은 밥을 맛있게 먹었어요.': ['엄마가 정성것 지은 밥을 맛있게 먹었어요.'], '아이와 함께 도서관에 가서 책을 읽었어요.': ['아이와 함께 도서관에 가 책을 읽었어요.', '아이와 함께 도서관에가서 책을 읽었어요.'], '오늘은 날씨가 맑아서 기분이 참 좋아요.': ['오늘은 날씨가 말가서 기분이 참 좋아요.']
  };
  function rng(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function demoDocs() {
    var rnd = rng(20261221), now = Date.now(), DAY = 86400000;
    var names = ['봄바람', '해바라기', '달님', '은하수', '민들레', '초록별', '구름빵', '솔바람', '하늬', '꽃길', '단비', '새벽'];
    var clearedOf = [10, 10, 9, 8, 7, 7, 6, 5, 4, 3, 2, 0], lastOff = [0, 2, 0, 1, 0, 3, 9, 1, 0, 16, 5, 0];
    var HARD = [0, .08, .24, .16, .2, .42, .36, .36, .12, .4, .3];
    return names.map(function (nick, i) {
      var cleared = clearedOf[i], lv = {}, it = {}, wrong = {}, n, k;
      var skill = 0.5 + rnd() * 0.45;
      var upto = Math.min(LAST, cleared + (cleared < LAST && rnd() < 0.7 ? 1 : 0));
      for (n = 1; n <= upto; n++) {
        var passed = n <= cleared, c = passed ? 1 + Math.floor(rnd() * (n <= 4 ? 3 : 2)) : 0, wrongs = 0, on = 0, seen = 0;
        for (k = 1; k <= 8; k++) {
          var id = n + '-' + k, text = sentence(id);
          if (text == null || (!passed && rnd() < 0.4)) continue;
          seen++;
          var w = 0, last = '', bank = BANK[text];
          if (rnd() < HARD[n] * (1.55 - skill)) {
            if (bank && rnd() > 0.12) { w = 1 + (rnd() < 0.3 ? 1 : 0); last = bank[Math.floor(rnd() * bank.length)]; }
            else if (rnd() < 0.6) w = 1;          // 건너뜀
          }
          if (w) {
            wrongs++;
            var keep = rnd() < 0.55 ? 1 : 0;
            on += keep;
            wrong[id] = { on: keep, at: now - Math.floor(rnd() * 12 * DAY) };
          }
          it[id] = { t: Math.max(1, c) + w, w: w, last: last, at: now - Math.floor(rnd() * 12 * DAY), h: rnd() < 0.16 ? 1 : 0 };
        }
        if (passed) {
          var b = Math.max(RULE.pass, 8 - wrongs);
          lv[n] = { b: b, s: RULE.stars[b] || 1, c: c, h: wrongs ? 1 : 0, o: wrongs && !on ? 1 : 0 };
        } else if (seen) {
          lv[n] = { b: Math.max(0, Math.min(RULE.pass - 1, seen - wrongs)), s: 0, c: 0, h: 1, o: 0 };
        }
      }
      var cnt = cleared ? cleared + Math.floor(rnd() * cleared * 0.8) : (upto ? 1 : 0), set = {}, days = [];
      if (cnt) set[lastOff[i]] = 1;
      for (k = 0; k < 60 && Object.keys(set).length < cnt; k++) set[lastOff[i] + Math.floor(rnd() * 28)] = 1;
      Object.keys(set).forEach(function (o) { days.push(dateStr(new Date(now - o * DAY))); });
      days.sort();
      var seenAt = now - lastOff[i] * DAY - Math.floor(rnd() * 5 * 3600000);
      return {
        id: 'demo' + ('0' + i).slice(-2), v: 1, nick: nick, lv: lv, it: it, wrong: wrong, fr: {}, days: days,
        fin: cleared >= LAST ? seenAt - 2 * DAY : 0, at: seenAt, seenAt: cnt ? seenAt : now - 3600000,
        ex: { daily: days.filter(function () { return cleared > 0 && rnd() < 0.45; }), kid: days.filter(function () { return cleared > 1 && rnd() < 0.18; }) }
      };
    });
  }

  // ═══════════ 불러오기 · 들어가기 ═══════════
  async function load() {
    $('t-refresh').disabled = true;
    try {
      var docs = DEMO ? demoDocs() : await API.listTravelers();
      rows = docs.map(norm);
      nameThem(rows);
      compute();
      render();
      view('t-main');
      fitMore();
    } catch (e) {
      view('t-gate'); sub('기록을 불러오지 못했어요. 새로 고쳐 주세요.');
    }
    $('t-refresh').disabled = false;
  }

  async function gate() {
    if (DEMO) {               // 체험 화면: 서버에 접속하지 않습니다(파이어베이스 파일도 불러오지 않음)
      $('t-demo').classList.remove('hidden');
      $('t-leave').classList.add('hidden');
      load();
      return;
    }
    try {
      var mod = await import('./teacher-api.js?v=' + (window.APP_V || ''));
      API = await mod.create(window.FIREBASE_CONFIG);
      if (await API.isTeacher()) { load(); return; }
      var r = await API.ready();
      if (r === 'norules') { sub('보안 규칙을 아직 게시하지 않았어요. 파이어베이스 콘솔의 규칙 탭에 firestore.rules 를 붙여 넣고 게시한 뒤 다시 열어 주세요.'); return; }
      first = r === 'no';
      sub(first ? '처음 오셨어요. 선생님 번호를 정해 주세요.' : '선생님 번호를 넣어 주세요.');
      $('gate-label').textContent = first ? '새 선생님 번호 (8글자 이상)' : '선생님 번호';
      $('gate-again').classList.toggle('hidden', !first);
      $('gate-note').classList.toggle('hidden', !first);
      $('gate-note').textContent = '이 번호를 아는 사람만 학생들의 기록을 볼 수 있어요. 한 번 정하면 이 화면에서는 바꿀 수 없으니 잊지 않게 적어 두세요.';
      $('t-enter').textContent = first ? '이 번호로 정하기' : '들어가기';
      $('gate-card').classList.remove('hidden');
    } catch (e) {
      sub('연결하지 못했어요. 인터넷을 확인하고 새로 고쳐 주세요.');
    }
  }

  async function enter() {
    var code = $('t-code').value.trim(), msg = $('gate-msg');
    msg.textContent = '';
    if (!API) return;
    if (first) {
      if (code.length < 8) { msg.textContent = '8글자 이상으로 정해 주세요.'; return; }
      if (code !== $('t-code2').value.trim()) { msg.textContent = '두 번 쓴 번호가 서로 달라요.'; return; }
    } else if (!code) { msg.textContent = '선생님 번호를 써 주세요.'; return; }
    $('t-enter').disabled = true;
    try {
      var hash = await sha256('ddobak-teacher|' + code);
      if (first) await API.setSecret(hash);
      if (await API.enter(hash)) { $('t-code').value = $('t-code2').value = ''; await load(); }
      else msg.textContent = '번호가 맞지 않아요.';
    } catch (e) {
      msg.textContent = first ? '정하지 못했어요. 이미 번호가 정해졌을 수 있어요. 새로 고쳐 주세요.' : '잠깐 문제가 생겼어요. 다시 눌러 주세요.';
    }
    $('t-enter').disabled = false;
  }

  // ═══════════ 누르기 ═══════════
  function rowOf(e) { return e.target.closest ? e.target.closest('tr.row') : null; }
  function toggleStu(e) { var r = rowOf(e); if (!r) return; openStu = openStu === r.dataset.id ? '' : r.dataset.id; renderStu(); fitMore(); }
  function toggleSen(e) { var r = rowOf(e); if (!r) return; openSen = openSen === r.dataset.id ? '' : r.dataset.id; renderSen(); fitMore(); }
  function onKey(fn) { return function (e) { if ((e.key === 'Enter' || e.key === ' ') && rowOf(e)) { e.preventDefault(); fn(e); } }; }

  $('gate-art').innerHTML = Art ? Art.ddo('normal', 110) : '';
  $('top-art').innerHTML = Art ? Art.ddo('happy', 40) : '';
  $('t-enter').onclick = enter;
  $('t-code').addEventListener('keydown', function (e) { if (e.key === 'Enter' && !first) enter(); });
  $('t-code2').addEventListener('keydown', function (e) { if (e.key === 'Enter') enter(); });
  $('t-refresh').onclick = load;
  $('t-leave').onclick = async function () { try { if (API) await API.leave(); } catch (e) {} location.reload(); };
  $('t-tabs').onclick = function (e) { var b = e.target.closest('button'); if (b) showTab(b.dataset.tab); };
  $('t-sort').onclick = function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    sort = b.dataset.sort;
    Array.prototype.forEach.call($('t-sort').children, function (x) { x.classList.toggle('on', x === b); });
    renderStu();
  };
  $('t-lv').onclick = function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    lvSel = b.dataset.lv; openSen = '';
    renderSen();
  };
  $('tb-stu').addEventListener('click', toggleStu);
  $('tb-stu').addEventListener('keydown', onKey(toggleStu));
  $('tb-sen').addEventListener('click', toggleSen);
  $('tb-sen').addEventListener('keydown', onKey(toggleSen));
  $('csv-stu').onclick = function () { download('또박또박받아쓰기_학생별', csvStu()); };
  $('csv-sen').onclick = function () { download('또박또박받아쓰기_문장별', csvSen()); };

  window.addEventListener('resize', fitMore);

  gate();
})();
