// 또박또박 받아쓰기 — 채점
// 내가 쓴 글과 바른 글을 "글자끼리 짝을 맞춰" 비교합니다.
// 한 글자가 빠지거나 더 들어가도 뒤 글자가 밀려서 모두 틀린 것으로 보이지 않습니다.
//
// Grade.check(내가 쓴 글, 바른 글, 단계) →
//   { ok, kind: 'ok' | 'punct' | 'space' | 'wrong', msg, cells: [{ c, t }] }
//   cells 의 t: ok(맞은 글자) miss(다시 볼 글자) gap(빠진 글자) extra(더 쓴 글자)
//               sp(띄어 쓴 자리) spx(띄지 않아도 되는 자리) v(띄어야 하는 자리)
//               p(문장부호) pmiss(다른 문장부호) pgap(빠진 문장부호)
(function (root) {
  var PUNCT = /[.,!?…·:;"“”‘’'~()\[\]\-]/;
  var CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';

  function rule() { return root.RULE || { spaceFrom: 9, punctFrom: 10 }; }

  function decompose(ch) {
    var c = ch.charCodeAt(0) - 0xAC00;
    if (c < 0 || c > 11171) return null;
    return { cho: Math.floor(c / 588), jung: Math.floor(c / 28) % 21, jong: c % 28 };
  }

  // 글을 글자(L)·띄어쓰기(S)·문장부호(P)로 나눕니다. 앞뒤 빈칸은 버리고 여러 칸은 한 칸으로.
  function tokens(s) {
    var out = [], str = String(s || '').replace(/\s+/g, ' ').trim();
    for (var i = 0; i < str.length; i++) {
      var c = str[i];
      out.push({ c: c, k: c === ' ' ? 'S' : PUNCT.test(c) ? 'P' : 'L' });
    }
    return out;
  }
  // 글자만 뽑고, 글자마다 "뒤에 띄었는지(sp)"와 "뒤에 붙은 문장부호(pu)"를 적어 둡니다.
  function shape(tok) {
    var L = [], sp = [], pu = [];
    for (var i = 0; i < tok.length; i++) {
      var t = tok[i];
      if (t.k === 'L') { L.push(t.c); sp.push(false); pu.push(''); }
      else if (L.length) {
        if (t.k === 'S') sp[L.length - 1] = true;
        else pu[L.length - 1] += t.c;
      }
    }
    return { L: L, sp: sp, pu: pu };
  }

  function subCost(a, b) {
    if (a === b) return 0;
    var x = decompose(a), y = decompose(b);
    if (!x || !y) return 1;
    var d = (x.cho !== y.cho) + (x.jung !== y.jung) + (x.jong !== y.jong);
    return 0.55 + 0.15 * d;   // 닮은 글자일수록 "같은 자리의 글자"로 봅니다
  }

  // 글자 짝 맞추기 → [{ op: 'm'(같음) | 's'(다름) | 'd'(빠짐) | 'i'(더 씀), u, a }]
  function align(U, A) {
    var n = U.length, m = A.length, i, j;
    var D = [];
    for (i = 0; i <= n; i++) { D.push(new Array(m + 1)); D[i][0] = i; }
    for (j = 0; j <= m; j++) D[0][j] = j;
    for (i = 1; i <= n; i++) {
      for (j = 1; j <= m; j++) {
        D[i][j] = Math.min(D[i - 1][j - 1] + subCost(U[i - 1], A[j - 1]), D[i - 1][j] + 1, D[i][j - 1] + 1);
      }
    }
    var ops = [];
    i = n; j = m;
    while (i > 0 || j > 0) {
      if (i > 0 && j > 0 && Math.abs(D[i][j] - (D[i - 1][j - 1] + subCost(U[i - 1], A[j - 1]))) < 1e-9) {
        ops.push({ op: U[i - 1] === A[j - 1] ? 'm' : 's', u: U[i - 1], a: A[j - 1], ui: i - 1, ai: j - 1 });
        i--; j--;
      } else if (j > 0 && Math.abs(D[i][j] - (D[i][j - 1] + 1)) < 1e-9) {
        ops.push({ op: 'd', a: A[j - 1], ai: j - 1 });
        j--;
      } else {
        ops.push({ op: 'i', u: U[i - 1], ui: i - 1 });
        i--;
      }
    }
    return ops.reverse();
  }

  function sameArr(a, b) {
    if (a.length !== b.length) return false;
    for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
    return true;
  }

  function why(u, a) {
    var x = decompose(u), y = decompose(a);
    if (!x || !y) return '';
    if (x.cho === y.cho && x.jung === y.jung) return '받침을 확인해요';
    if (x.cho === y.cho) return '가운데 모음을 확인해요';
    if (x.jung === y.jung && x.jong === y.jong) return '첫소리를 확인해요';
    return '';
  }

  function punctMsg(missing) {
    if (missing.indexOf(',') >= 0 && missing.indexOf('.') >= 0) return '쉼표(,)와 마침표(.)도 찍어 볼까요?';
    if (missing.indexOf(',') >= 0) return '쉼표(,)도 찍어 볼까요?';
    if (missing.indexOf('.') >= 0) return '마침표(.)도 찍어 볼까요?';
    if (missing.indexOf('?') >= 0) return '물음표(?)도 찍어 볼까요?';
    return '문장부호도 살펴볼까요?';
  }

  function check(input, answer, level) {
    var R = rule();
    var strict = level >= R.spaceFrom, punct = level >= R.punctFrom;
    var ut = tokens(input), at = tokens(answer);
    var u = shape(ut), a = shape(at);
    var lettersOk = sameArr(u.L, a.L);
    var n = u.L.length;
    var spaceOk = lettersOk && sameArr(u.sp.slice(0, n - 1), a.sp.slice(0, n - 1));
    var punctOk = lettersOk && sameArr(u.pu, a.pu);

    var ops = align(u.L, a.L);
    var cells = [], msg = '', k = 0, o, i;

    // 내가 쓴 글 순서대로 칸을 놓습니다. k = 내가 쓴 글에서 지금 보고 있는 자리
    var tail = 0;   // 마지막 글자 뒤에 놓은 띄어쓰기·문장부호가 시작되는 자리
    function flushNonLetters(ai, checkable, spaceCheck) {
      // 글자 바로 뒤에 내가 쓴 문장부호·띄어쓰기를 놓고, 필요한 표시를 더합니다.
      var uPu = '', spaced = false, start = cells.length;
      tail = start;
      while (k < ut.length && ut[k].k !== 'L') {
        if (ut[k].k === 'P') { uPu += ut[k].c; cells.push({ c: ut[k].c, t: 'p' }); }
        else { spaced = true; cells.push({ c: '', t: 'sp' }); }
        k++;
      }
      if (!checkable) return;
      var last = ai === a.L.length - 1;
      if (punct && lettersOk && uPu !== a.pu[ai]) {
        if (!uPu) cells.splice(start, 0, { c: '', t: 'pgap' });
        else for (var q = start; q < cells.length; q++) if (cells[q].t === 'p') cells[q].t = 'pmiss';
      }
      if (strict && !last && spaceCheck) {
        if (a.sp[ai] && !spaced) cells.push({ c: '', t: 'v' });
        if (!a.sp[ai] && spaced) for (var z = start; z < cells.length; z++) if (cells[z].t === 'sp') cells[z].t = 'spx';
      }
    }
    // 맨 앞에 쓴 문장부호
    while (k < ut.length && ut[k].k !== 'L') { cells.push({ c: ut[k].c, t: ut[k].k === 'P' ? 'p' : 'sp' }); k++; }

    var nSub = 0, nDel = 0, nIns = 0, firstWhy = '', firstCh = '';
    for (i = 0; i < ops.length; i++) {
      o = ops[i];
      if (o.op === 'd') {
        // 빠진 글자: 앞 낱말에 붙는 글자면 띄어쓰기 앞에, 새 낱말의 첫 글자면 띄어쓰기 뒤에 빈칸을 둡니다.
        if (o.ai > 0 && !a.sp[o.ai - 1] && tail < cells.length) { cells.splice(tail, 0, { c: '', t: 'gap' }); tail++; }
        else cells.push({ c: '', t: 'gap' });
        nDel++; continue;
      }
      k++;   // 이 글자를 놓습니다
      if (o.op === 'm') cells.push({ c: o.u, t: 'ok' });
      else if (o.op === 's') {
        cells.push({ c: o.u, t: 'miss' }); nSub++;
        if (!firstCh) { firstCh = o.u; firstWhy = why(o.u, o.a); }
      } else { cells.push({ c: o.u, t: 'extra' }); nIns++; }
      // 바로 뒤에 빠진 글자가 있으면 띄어쓰기 표시는 하지 않습니다(어느 자리인지 알 수 없어서).
      flushNonLetters(o.ai, o.op !== 'i', !(ops[i + 1] && ops[i + 1].op !== 'm' && ops[i + 1].op !== 's'));
    }

    if (lettersOk && (!strict || spaceOk)) {
      if (punct && !punctOk) {
        var miss = '';
        for (i = 0; i < a.pu.length; i++) if (a.pu[i] !== u.pu[i]) miss += a.pu[i];
        return { ok: true, kind: 'punct', msg: punctMsg(miss), cells: cells };
      }
      return { ok: true, kind: 'ok', msg: '', cells: cells };
    }
    if (lettersOk) return { ok: false, kind: 'space', msg: '띄어쓰기만 확인! 한 번 더 써 볼까요?', cells: cells };

    var total = nSub + nDel + nIns;
    if (nSub === 0 && nIns === 0) msg = nDel >= 3 ? '조금 더 길게 들려요! 다시 들어 볼까요?' : '빠진 글자가 있어요. 다시 들어 볼까요?';
    else if (nSub === 0 && nDel === 0) msg = '글자가 더 들어갔어요. 다시 들어 볼까요?';
    else if (total === 1) msg = firstWhy ? '한 글자만 더! ‘' + firstCh + '’ — ' + firstWhy : '한 글자만 더! ‘' + firstCh + '’ 글자를 다시 들어 봐요';
    else if (firstWhy) msg = '‘' + firstCh + '’ — ' + firstWhy;
    else msg = '글자를 다시 잘 들어 봐요';
    return { ok: false, kind: 'wrong', msg: msg, cells: cells };
  }

  // 힌트: 1 = 글자 수, 2 = 첫 글자, 3 = 첫소리들
  function hint(answer, step) {
    var t = tokens(answer), out = '', first = true, i, d;
    for (i = 0; i < t.length; i++) {
      if (t[i].k === 'P') continue;
      if (t[i].k === 'S') { out += ' '; continue; }
      if (step >= 3) { d = decompose(t[i].c); out += d ? CHO[d.cho] : t[i].c; }
      else if (step === 2 && first) out += t[i].c;
      else out += '□';
      first = false;
    }
    return out;
  }

  function isEmpty(input) { return shape(tokens(input)).L.length === 0; }
  // 문장부호·띄어쓰기를 뺀 글자만
  function flat(s) { return shape(tokens(s)).L.join(''); }

  root.Grade = { check: check, hint: hint, isEmpty: isEmpty, flat: flat, decompose: decompose };
})(typeof window !== 'undefined' ? window : globalThis);
