// 또박또박 받아쓰기 — 그림(모두 직접 그린 SVG: 또박이 · 마을 열 곳 · 친구 · 그림 힌트 · 별 · 꽃 · 단추)
// 그림체 규칙: 얼굴 틀 하나(점 눈 + 분홍 볼 + 작은 입), 동글동글, 테두리 없이 색면, 이모지를 섞지 않음
(function () {
  var INK = '#2E2A35', CHEEK = '#F7B4B4', EDGE = '#D3DEEC', WOOD = '#C8925F';

  function S(w, vw, vh, inner, cls) {
    return '<svg ' + (cls ? 'class="' + cls + '" ' : '') + 'width="' + w + '" height="' + Math.round(w * vh / vw) +
      '" viewBox="0 0 ' + vw + ' ' + vh + '" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' + inner + '</svg>';
  }
  function G(inner, x, y, s, cls) {
    return '<g ' + (cls ? 'class="' + cls + '" ' : '') + 'transform="translate(' + x + ' ' + y + ') scale(' + s + ')">' + inner + '</g>';
  }
  function LN(d, c, w) {
    return '<path class="ln" d="' + d + '" stroke="' + c + '" stroke-width="' + w + '" fill="none" stroke-linecap="round" stroke-linejoin="round"/>';
  }
  function T(x, y, t, sz, c) {
    return '<text x="' + x + '" y="' + y + '" font-family="Jua,sans-serif" font-size="' + sz + '" text-anchor="middle" fill="' + (c || INK) + '">' + t + '</text>';
  }

  // 얼굴 틀: 모든 그림이 이 얼굴을 씁니다
  function face(x, y, s, mood, o) {
    s = s || 1; o = o || {};
    var e = (o.e || 6) * s, eyes, mouth = '';
    if (mood === 'smile') {
      eyes = LN('M' + (x - e - 2.6 * s) + ' ' + (y + s) + ' q' + (2.6 * s) + ' ' + (-3.6 * s) + ' ' + (5.2 * s) + ' 0 M' +
        (x + e - 2.6 * s) + ' ' + (y + s) + ' q' + (2.6 * s) + ' ' + (-3.6 * s) + ' ' + (5.2 * s) + ' 0', INK, 1.7 * s);
    } else {
      eyes = '<circle cx="' + (x - e) + '" cy="' + y + '" r="' + (1.9 * s) + '" fill="' + INK + '"/><circle cx="' + (x + e) + '" cy="' + y + '" r="' + (1.9 * s) + '" fill="' + INK + '"/>';
    }
    if (o.mouth !== false) {
      if (mood === 'smile') mouth = LN('M' + (x - 3 * s) + ' ' + (y + 4.6 * s) + ' q' + (3 * s) + ' ' + (3.6 * s) + ' ' + (6 * s) + ' 0', INK, 1.6 * s);
      else if (mood === 'o') mouth = '<circle cx="' + x + '" cy="' + (y + 6 * s) + '" r="' + (1.7 * s) + '" fill="' + INK + '"/>';
      else mouth = LN('M' + (x - 2.2 * s) + ' ' + (y + 5 * s) + ' q' + (2.2 * s) + ' ' + (2 * s) + ' ' + (4.4 * s) + ' 0', INK, 1.5 * s);
    }
    var ch = '<circle cx="' + (x - e - 4.6 * s) + '" cy="' + (y + 4.6 * s) + '" r="' + (2.9 * s) + '" fill="' + CHEEK + '" opacity=".85"/>' +
      '<circle cx="' + (x + e + 4.6 * s) + '" cy="' + (y + 4.6 * s) + '" r="' + (2.9 * s) + '" fill="' + CHEEK + '" opacity=".85"/>';
    return ch + eyes + mouth;
  }

  function star(x, y, r, c) {
    c = c || '#FFC93C';
    var p = [];
    for (var i = 0; i < 10; i++) {
      var a = i * 36 * Math.PI / 180 - Math.PI / 2, rr = i % 2 ? r * 0.5 : r;
      p.push((x + Math.cos(a) * rr).toFixed(1) + ',' + (y + Math.sin(a) * rr).toFixed(1));
    }
    return '<polygon points="' + p.join(' ') + '" fill="' + c + '" stroke="' + c + '" stroke-width="' + (r * 0.3).toFixed(1) + '" stroke-linejoin="round"/>';
  }
  function flower(x, y, r, c) {
    c = c || '#FBCFE0';
    var s = '';
    for (var i = 0; i < 5; i++) {
      var a = i * 72 * Math.PI / 180 - Math.PI / 2;
      s += '<circle cx="' + (x + Math.cos(a) * r).toFixed(1) + '" cy="' + (y + Math.sin(a) * r).toFixed(1) + '" r="' + (r * 0.78).toFixed(1) + '" fill="' + c + '"/>';
    }
    return s + '<circle cx="' + x + '" cy="' + y + '" r="' + (r * 0.62).toFixed(1) + '" fill="#FFD76A"/>';
  }
  function spark(x, y, r) {
    return '<path d="M' + x + ' ' + (y - r) + ' Q' + x + ' ' + y + ' ' + (x + r) + ' ' + y + ' Q' + x + ' ' + y + ' ' + x + ' ' + (y + r) +
      ' Q' + x + ' ' + y + ' ' + (x - r) + ' ' + y + ' Q' + x + ' ' + y + ' ' + x + ' ' + (y - r) + 'Z" fill="#FFC93C"/>';
  }
  function roof(d, c) { return '<path d="' + d + '" fill="' + c + '" stroke="' + c + '" stroke-width="5" stroke-linejoin="round"/>'; }
  function pencil() {
    return '<rect x="-4.5" y="-4" width="9" height="8" rx="2.6" fill="#F4A6B8"/><rect x="-4.5" y="2.5" width="9" height="3.2" fill="#C9D3DF"/>' +
      '<rect x="-4.5" y="5.5" width="9" height="30" fill="#FFD76A"/><rect x="-1.2" y="5.5" width="2.4" height="30" fill="#F6C544"/>' +
      '<path d="M-4.5 35.3 L4.5 35.3 L0 46 Z" fill="#F3D2A8"/><path d="M-1.7 42 L1.7 42 L0 46 Z" fill="' + INK + '"/>';
  }

  // ───────── 또박이 (100×112) — mood: normal · listen · happy · tilt · cheer ─────────
  function ddobak(mood) {
    mood = mood || 'normal';
    var tL = { tilt: 'rotate(-62 38 42)', cheer: 'rotate(-14 38 42)', happy: 'rotate(-10 38 42)' }[mood] || 'rotate(-5 38 42)';
    var tR = { listen: 'rotate(38 62 42)', cheer: 'rotate(14 62 42)', happy: 'rotate(10 62 42)' }[mood] || 'rotate(5 62 42)';
    function ear(cx, t) {
      return '<g transform="' + t + '"><ellipse cx="' + cx + '" cy="21" rx="8.5" ry="21" fill="#fff" stroke="' + EDGE + '" stroke-width="1.5"/>' +
        '<ellipse cx="' + cx + '" cy="22" rx="4" ry="14" fill="' + CHEEK + '"/></g>';
    }
    var fm = { normal: 'dot', listen: 'dot', happy: 'smile', tilt: 'o', cheer: 'smile' }[mood];
    var W = 'fill="#fff" stroke="' + EDGE + '" stroke-width="1.5"';
    var s = ear(38, tL) + ear(62, tR) +
      '<ellipse cx="40" cy="107" rx="9" ry="4.5" ' + W + '/><ellipse cx="60" cy="107" rx="9" ry="4.5" ' + W + '/>' +
      '<ellipse cx="50" cy="93" rx="19" ry="15" ' + W + '/>' +
      '<ellipse cx="50" cy="57" rx="30" ry="25" ' + W + '/>' +
      '<rect x="31" y="77" width="38" height="9.5" rx="4.7" fill="#8CC8F2"/><rect x="55" y="81" width="8.5" height="15" rx="4.2" fill="#8CC8F2"/>' +
      face(50, 56, 1.15, fm);
    if (mood === 'cheer') {
      s += '<g transform="translate(84 22) rotate(-16)">' + pencil() + '</g>' +
        '<ellipse cx="76" cy="66" rx="5.5" ry="7" ' + W + ' transform="rotate(-28 76 66)"/>' + star(14, 28, 6);
    } else {
      s += '<g transform="translate(83 60) rotate(9)">' + pencil() + '</g><ellipse cx="74" cy="89" rx="6.5" ry="5" ' + W + '/>';
    }
    if (mood === 'listen') s += LN('M84 22 q6 6 0 12 M90 17 q10 11 0 22', '#8CC8F2', 2.4);
    return s + '<ellipse cx="27" cy="89" rx="6.5" ry="5" ' + W + '/>';
  }

  // ───────── 마을 (120×90) ─────────
  function village(n) {
    var col = (window.VILLAGES && window.VILLAGES[n] && window.VILLAGES[n].color) || '#FFE9A8';
    var gr = '<ellipse cx="60" cy="79" rx="54" ry="10" fill="' + col + '"/>';
    switch (n) {
      case 1: return gr + '<rect x="33" y="36" width="13" height="43" rx="5.5" fill="#F3D2A8"/><rect x="74" y="36" width="13" height="43" rx="5.5" fill="#F3D2A8"/>' +
        '<path d="M27 44 Q60 4 93 44 L93 51 Q60 17 27 51 Z" fill="#F2A58B"/><rect x="58.8" y="2" width="2.6" height="19" rx="1.3" fill="' + WOOD + '"/>' +
        '<path d="M61.4 3 L77 8 L61.4 13 Z" fill="#FFD76A" stroke="#FFD76A" stroke-width="2" stroke-linejoin="round"/>' + flower(22, 74, 3.2) + flower(100, 75, 3.2, '#C6DDFA');
      case 2: return gr + '<rect x="12" y="48" width="36" height="31" rx="5" fill="#fff"/>' + roof('M9 50 L30 28 L51 50 Z', '#F2A58B') + '<rect x="25" y="60" width="10" height="19" rx="4" fill="#F3D2A8"/>' +
        '<rect x="54" y="60" width="22" height="19" rx="4" fill="#fff"/>' + roof('M52 61 L65 47 L78 61 Z', '#FFD76A') + '<rect x="61" y="66" width="8" height="7" rx="2" fill="#C6DDFA"/>' +
        '<rect x="82" y="54" width="27" height="25" rx="5" fill="#fff"/>' + roof('M80 56 L95.5 39 L111 56 Z', '#8CC8F2') + '<rect x="91" y="62" width="9" height="8" rx="2" fill="#FFE9A8"/>';
      case 3: return gr + '<rect x="41" y="24" width="5.5" height="34" rx="2.5" fill="' + WOOD + '"/><rect x="73.5" y="24" width="5.5" height="34" rx="2.5" fill="' + WOOD + '"/>' + roof('M34 27 L60 10 L86 27 Z', '#F2A58B') +
        '<rect x="36" y="52" width="48" height="27" rx="9" fill="#C9D3DF"/><ellipse cx="60" cy="55" rx="20" ry="5.5" fill="#8CC8F2"/>' +
        '<path d="M102 36 q-9 12 0 17 q9 -5 0 -17Z" fill="#8CC8F2"/>' + face(102, 47, .55, 'dot', { mouth: false });
      case 4: return gr + '<rect x="12" y="52" width="96" height="27" rx="8" fill="#F3E3C3"/>' +
        LN('M12 65 H108 M36 53 V65 M62 53 V65 M88 53 V65 M24 65 V78 M50 65 V78 M76 65 V78 M100 65 V78', '#E4CFA3', 1.6) +
        LN('M26 52 V42 M48 52 V38 M72 52 V40 M94 52 V43', '#7CC79A', 2.4) + flower(26, 39, 4.6) + flower(48, 34, 5.4, '#FFD8BF') + flower(72, 36, 5, '#DDD8FB') + flower(94, 40, 4.6, '#FBCFE0');
      case 5: return gr + '<rect x="57" y="18" width="6.5" height="61" rx="3.2" fill="' + WOOD + '"/>' +
        '<path d="M57 24 H31 L21 32 L31 40 H57 Z" fill="#9ADBB0" stroke="#9ADBB0" stroke-width="4" stroke-linejoin="round"/>' +
        '<path d="M63.5 44 H89 L99 52 L89 60 H63.5 Z" fill="#FFD76A" stroke="#FFD76A" stroke-width="4" stroke-linejoin="round"/>' + T(41, 37, '되', 13) + T(79, 57, '돼', 13);
      case 6: return gr + LN('M16 80 C38 58 66 86 90 62', '#F3E3C3', 12) + '<rect x="42" y="30" width="5.5" height="49" rx="2.7" fill="#5A667A"/><circle cx="44.7" cy="22" r="14" fill="#FFE9A8"/>' + T(44.7, 28, '?', 18) +
        '<rect x="78" y="40" width="26" height="24" rx="5" fill="#fff"/>' + roof('M76 42 L91 27 L106 42 Z', '#B7ADF0') + '<rect x="87" y="48" width="8" height="8" rx="2" fill="#FFE9A8"/>';
      case 7: {
        var a = '';
        for (var i = 0; i < 5; i++) a += '<path d="M' + (22 + i * 15.2) + ' 24 h15.2 v15 a7.6 7.6 0 0 1 -15.2 0 Z" fill="' + (i % 2 ? '#fff' : '#F2A58B') + '"/>';
        return gr + '<rect x="25" y="38" width="4.5" height="26" fill="' + WOOD + '"/><rect x="90.5" y="38" width="4.5" height="26" fill="' + WOOD + '"/>' +
          '<rect x="20" y="56" width="80" height="23" rx="6" fill="#F3D2A8"/>' + a + '<rect x="20" y="20" width="80" height="6" rx="3" fill="#E8866B"/>' +
          '<circle cx="38" cy="52" r="6" fill="#F0705A"/><circle cx="51" cy="53" r="5.5" fill="#FFC93C"/><circle cx="64" cy="52" r="6" fill="#9ADBB0"/><circle cx="77" cy="53" r="5.5" fill="#FF9A3C"/>';
      }
      case 8: return gr + '<rect x="27" y="44" width="10" height="35" rx="4.5" fill="' + WOOD + '"/><circle cx="32" cy="30" r="23" fill="#9ADBB0"/><circle cx="50" cy="40" r="13" fill="#9ADBB0"/>' +
        '<circle cx="24" cy="26" r="3" fill="#F0705A"/><circle cx="42" cy="22" r="3" fill="#F0705A"/><circle cx="50" cy="40" r="3" fill="#F0705A"/>' +
        '<rect x="62" y="68" width="5" height="11" rx="2" fill="' + WOOD + '"/><rect x="99" y="68" width="5" height="11" rx="2" fill="' + WOOD + '"/><rect x="57" y="60" width="52" height="9.5" rx="4.5" fill="#F3D2A8"/>' +
        '<path d="M72 60 v-9 q8 -4 11 0 q3 -4 11 0 v9 Z" fill="#fff" stroke="' + EDGE + '" stroke-width="1.2"/>' + LN('M83 51 v9', '#B9C3D0', 1.2);
      case 9: return '<rect x="4" y="54" width="112" height="30" rx="15" fill="#A9D6F5"/>' + LN('M14 62 q4 -3 8 0 M92 78 q4 -3 8 0 M40 80 q4 -3 8 0', '#fff', 2) +
        '<ellipse cx="22" cy="70" rx="10" ry="6" fill="#E6EBF2"/><ellipse cx="48" cy="67" rx="10" ry="6" fill="#E6EBF2"/><ellipse cx="74" cy="71" rx="10" ry="6" fill="#E6EBF2"/><ellipse cx="100" cy="67" rx="10" ry="6" fill="#E6EBF2"/>' +
        T(22, 56, '나', 12) + T(48, 53, '는', 12) + T(74, 57, '할', 12) + T(100, 53, '수', 12) + LN('M57 34 l4 6 l4 -6', '#F0705A', 2.2);
      default: return '<circle cx="60" cy="44" r="23" fill="#FFB86B"/>' + face(60, 36, .85, 'smile') + '<path d="M3 86 Q60 18 117 86 Z" fill="#9ADBB0"/>' +
        '<rect x="58.7" y="28" width="2.6" height="26" rx="1.3" fill="' + WOOD + '"/><path d="M61.3 29 L78 34.5 L61.3 40 Z" fill="#F0705A" stroke="#F0705A" stroke-width="2" stroke-linejoin="round"/>' +
        flower(34, 76, 3.4) + flower(86, 77, 3.4, '#FFE9A8');
    }
  }

  // ───────── 친구 (80×80) ─────────
  function friend(name) {
    switch (name) {
      case '삐약이': return LN('M40 21 q-5 -8 2 -11', '#FFC93C', 3) + '<ellipse cx="17" cy="48" rx="6" ry="9" fill="#FFD24D"/><ellipse cx="63" cy="48" rx="6" ry="9" fill="#FFD24D"/><circle cx="40" cy="45" r="24" fill="#FFE27A"/>' +
        '<path d="M36 48 L44 48 L40 53 Z" fill="#FF9A3C" stroke="#FF9A3C" stroke-width="2" stroke-linejoin="round"/>' + face(40, 42, 1, 'dot', { e: 8, mouth: false });
      case '오물이': return '<circle cx="22" cy="25" r="8" fill="#F6C48C"/><circle cx="22" cy="25" r="4" fill="' + CHEEK + '"/><circle cx="58" cy="25" r="8" fill="#F6C48C"/><circle cx="58" cy="25" r="4" fill="' + CHEEK + '"/>' +
        '<circle cx="40" cy="45" r="25" fill="#F6C48C"/><ellipse cx="26" cy="53" rx="12" ry="10" fill="#FFF6E8"/><ellipse cx="54" cy="53" rx="12" ry="10" fill="#FFF6E8"/>' + face(40, 41, 1, 'dot');
      case '파랑이': return LN('M36 24 v-8 M36 16 q-6 -5 -9 1 M36 16 q6 -5 9 1', '#8CC8F2', 2.6) + '<path d="M60 46 q9 -3 10 -14 q6 9 1 19 q4 6 0 12 q-6 -2 -11 -9 Z" fill="#8CC8F2"/>' +
        '<ellipse cx="36" cy="47" rx="28" ry="21" fill="#8CC8F2"/><path d="M12 55 a26 14 0 0 0 46 3 Z" fill="#EAF4FD"/>' + face(30, 45, 1, 'smile');
      case '붕붕이': return LN('M30 26 q-5 -10 -11 -9 M42 25 q2 -11 9 -11', '#8E5E3A', 2) + '<ellipse cx="52" cy="24" rx="10" ry="14" fill="#DCEEFB" transform="rotate(24 52 24)"/>' +
        '<ellipse cx="64" cy="30" rx="8" ry="12" fill="#DCEEFB" transform="rotate(48 64 30)"/><ellipse cx="40" cy="47" rx="25" ry="21" fill="#FFD76A"/>' +
        LN('M52 30 q7 17 0 34', '#8E5E3A', 5) + LN('M61 38 q3 9 0 18', '#8E5E3A', 4.5) + face(32, 45, 1, 'smile');
      case '살랑이': return '<path d="M17 32 L20 9 L37 22 Z" fill="#F7A866" stroke="#F7A866" stroke-width="4" stroke-linejoin="round"/><path d="M63 32 L60 9 L43 22 Z" fill="#F7A866" stroke="#F7A866" stroke-width="4" stroke-linejoin="round"/>' +
        '<ellipse cx="40" cy="45" rx="26" ry="22" fill="#F7A866"/><path d="M15 50 q12 -7 25 4 q13 -11 25 -4 q-4 17 -25 17 q-21 0 -25 -17Z" fill="#FFF6E8"/>' + face(40, 42, 1, 'dot');
      case '몽실이': return '<circle cx="16" cy="30" r="12" fill="#B9C3D0"/><circle cx="16" cy="30" r="6" fill="' + CHEEK + '"/><circle cx="64" cy="30" r="12" fill="#B9C3D0"/><circle cx="64" cy="30" r="6" fill="' + CHEEK + '"/>' +
        '<circle cx="40" cy="45" r="25" fill="#C9D2DD"/>' + face(40, 41, 1, 'dot', { e: 9, mouth: false }) + '<ellipse cx="40" cy="48" rx="5" ry="6.5" fill="#5A667A"/>';
      case '뒤뚱이': return '<ellipse cx="31" cy="72" rx="7" ry="3.5" fill="#FF9A3C"/><ellipse cx="49" cy="72" rx="7" ry="3.5" fill="#FF9A3C"/>' +
        '<ellipse cx="15" cy="50" rx="5" ry="11" fill="#4E5D78" transform="rotate(14 15 50)"/><ellipse cx="65" cy="50" rx="5" ry="11" fill="#4E5D78" transform="rotate(-14 65 50)"/>' +
        '<ellipse cx="40" cy="43" rx="23" ry="27" fill="#4E5D78"/><ellipse cx="40" cy="49" rx="16" ry="20" fill="#fff"/>' +
        '<path d="M36 45 L44 45 L40 50 Z" fill="#FF9A3C" stroke="#FF9A3C" stroke-width="2" stroke-linejoin="round"/>' + face(40, 39, 1, 'dot', { e: 7, mouth: false });
      case '느림보': return '<ellipse cx="24" cy="64" rx="7" ry="5" fill="#CDEBB0"/><ellipse cx="46" cy="64" rx="7" ry="5" fill="#CDEBB0"/><circle cx="60" cy="46" r="13" fill="#CDEBB0"/>' +
        '<path d="M8 60 a27 27 0 0 1 54 0 Z" fill="#7CC79A" stroke="#7CC79A" stroke-width="4" stroke-linejoin="round"/>' +
        LN('M22 58 l6 -12 h14 l6 12 M28 46 l-4 -8 M42 46 l4 -8', '#5FB583', 2.2) + face(62, 44, .7, 'smile', { e: 5 });
      default: return '<circle cx="27" cy="29" r="10" fill="#9ADBB0"/><circle cx="53" cy="29" r="10" fill="#9ADBB0"/><ellipse cx="40" cy="49" rx="27" ry="21" fill="#9ADBB0"/>' +
        '<circle cx="27" cy="29" r="6.5" fill="#fff"/><circle cx="53" cy="29" r="6.5" fill="#fff"/><circle cx="27" cy="29.5" r="2.6" fill="' + INK + '"/><circle cx="53" cy="29.5" r="2.6" fill="' + INK + '"/>' +
        '<circle cx="20" cy="50" r="3.2" fill="' + CHEEK + '" opacity=".85"/><circle cx="60" cy="50" r="3.2" fill="' + CHEEK + '" opacity=".85"/>' + LN('M30 52 q10 8 20 0', INK, 1.8);
    }
  }

  // ───────── 그림 힌트 (80×80) ─────────
  function pic(k) {
    switch (k) {
      case '닭': return '<circle cx="34" cy="13" r="5.5" fill="#F0705A"/><circle cx="42" cy="11" r="6" fill="#F0705A"/><circle cx="50" cy="14" r="5" fill="#F0705A"/>' +
        '<path d="M58 48 q14 -6 14 -20 q6 16 -4 30 Z" fill="#fff" stroke="' + EDGE + '" stroke-width="1.5"/><ellipse cx="40" cy="44" rx="25" ry="27" fill="#fff" stroke="' + EDGE + '" stroke-width="1.5"/>' +
        '<path d="M35 44 L45 44 L40 50 Z" fill="#FFC93C" stroke="#FFC93C" stroke-width="2" stroke-linejoin="round"/><ellipse cx="40" cy="55" rx="3" ry="4.5" fill="#F0705A"/>' +
        face(40, 38, 1, 'dot', { e: 8, mouth: false }) + LN('M32 71 v6 M48 71 v6', '#FF9A3C', 3);
      case '달': return '<circle cx="40" cy="42" r="26" fill="#FFE27A"/><circle cx="52" cy="30" r="4" fill="#F6CF55"/><circle cx="28" cy="56" r="3" fill="#F6CF55"/>' + face(40, 40, 1.1, 'smile') + star(10, 16, 4) + star(70, 14, 3) + star(68, 68, 3.5);
      case '케이크': return '<rect x="38.5" y="14" width="3" height="16" rx="1.5" fill="#8CC8F2"/><path d="M40 6 q-4 5 0 8 q4 -3 0 -8Z" fill="#FF9A3C"/><rect x="14" y="40" width="52" height="30" rx="7" fill="#FBCFE0"/>' +
        '<path d="M14 44 q0 -14 26 -14 q26 0 26 14 q-4 7 -9 0 q-4 7 -9 0 q-4 7 -8 0 q-4 7 -9 0 q-4 7 -9 0 q-4 6 -8 0Z" fill="#fff" stroke="' + EDGE + '" stroke-width="1.2"/>' +
        T(40, 66, '8', 15) + '<circle cx="24" cy="36" r="3.5" fill="#F0705A"/><circle cx="56" cy="36" r="3.5" fill="#F0705A"/>';
      case '감자': return LN('M30 20 q-4 -5 0 -10 M40 18 q-4 -5 0 -10 M50 20 q-4 -5 0 -10', '#C9D3DF', 2.6) + '<ellipse cx="40" cy="50" rx="27" ry="20" fill="#E8C692" transform="rotate(-8 40 50)"/>' +
        '<circle cx="22" cy="46" r="1.6" fill="#C8A26A"/><circle cx="58" cy="58" r="1.6" fill="#C8A26A"/><circle cx="54" cy="40" r="1.6" fill="#C8A26A"/>' + face(40, 48, 1, 'smile');
      case '책': return '<path d="M8 26 q16 -8 32 0 v40 q-16 -8 -32 0 Z" fill="#8CC8F2"/><path d="M72 26 q-16 -8 -32 0 v40 q16 -8 32 0 Z" fill="#8CC8F2"/>' +
        '<path d="M12 24 q14 -7 28 0 v37 q-14 -7 -28 0 Z" fill="#fff" stroke="' + EDGE + '" stroke-width="1.2"/><path d="M68 24 q-14 -7 -28 0 v37 q14 -7 28 0 Z" fill="#fff" stroke="' + EDGE + '" stroke-width="1.2"/>' +
        LN('M18 32 q8 -3 16 0 M18 40 q8 -3 16 0 M18 48 q8 -3 16 0 M46 32 q8 -3 16 0 M46 40 q8 -3 16 0 M46 48 q8 -3 16 0', '#B9C3D0', 1.8);
      case '바지': return '<path d="M16 16 H64 L67 52 H44 L40 34 L36 52 H13 Z" fill="#8CC8F2" stroke="#8CC8F2" stroke-width="5" stroke-linejoin="round"/><rect x="14" y="14" width="52" height="8" rx="4" fill="#6FB2E3"/>' +
        LN('M10 66 h24 M46 66 h24 M10 62 v8 M34 62 v8 M46 62 v8 M70 62 v8', '#F0705A', 2);
      case '의자': return '<rect x="22" y="10" width="36" height="30" rx="8" fill="#E2B985"/><rect x="29" y="17" width="22" height="16" rx="5" fill="#F3D2A8"/>' +
        '<rect x="24" y="48" width="6" height="26" rx="3" fill="' + WOOD + '"/><rect x="50" y="48" width="6" height="26" rx="3" fill="' + WOOD + '"/><rect x="17" y="38" width="46" height="12" rx="6" fill="#F0705A"/>';
      case '들판': return '<rect x="6" y="12" width="68" height="60" rx="12" fill="#C6DDFA"/><circle cx="58" cy="26" r="8" fill="#FFD76A"/>' +
        '<path d="M6 46 q34 -10 68 0 v14 a12 12 0 0 1 -12 12 h-44 a12 12 0 0 1 -12 -12 Z" fill="#C9EDD6"/>' + LN('M16 62 v-9 M26 66 v-10 M38 62 v-10 M50 66 v-10 M62 62 v-9', '#7CC79A', 2.4) + LN('M10 54 h60', '#9ADBB0', 1.6);
      default: return '';
    }
  }

  function paw(c) {
    c = c || '#FFD76A';
    return '<ellipse cx="20" cy="26" rx="10" ry="9" fill="' + c + '"/><circle cx="9" cy="14" r="4" fill="' + c + '"/><circle cx="20" cy="9" r="4.4" fill="' + c + '"/><circle cx="31" cy="14" r="4" fill="' + c + '"/>';
  }
  function speaker(slow) {
    return '<path d="M4 10 h6 l8 -6 v20 l-8 -6 h-6 Z" fill="' + INK + '" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/>' +
      (slow ? LN('M22 14 q3 -4 6 0 q3 4 6 0', INK, 2.2) : LN('M22 8 q5 6 0 12 M27 4 q9 10 0 20', INK, 2.2));
  }
  function stamp(l1, l2, c) {
    c = c || '#F0705A';
    return '<g transform="rotate(-10 30 30)"><circle cx="30" cy="30" r="25" fill="#fff" fill-opacity=".7" stroke="' + c + '" stroke-width="3"/><circle cx="30" cy="30" r="20" fill="none" stroke="' + c + '" stroke-width="1.2"/>' +
      T(30, 27, l1, 11, c) + T(30, 40, l2, 11, c) + '</g>';
  }

  // 작은 단추 그림(24×24)
  var ICO = {
    back: LN('M15 5 L8 12 L15 19', INK, 2.6),
    home: '<path d="M4 12 L12 4.5 L20 12 V19 a1.5 1.5 0 0 1 -1.5 1.5 H5.5 A1.5 1.5 0 0 1 4 19 Z" fill="#FFD76A" stroke="#FFD76A" stroke-width="2" stroke-linejoin="round"/><rect x="10" y="13.5" width="4" height="7" rx="1.2" fill="#fff"/>',
    map: '<path d="M3.5 6.5 L9 4.5 L15 6.5 L20.5 4.5 V17.5 L15 19.5 L9 17.5 L3.5 19.5 Z" fill="#9ADBB0" stroke="#9ADBB0" stroke-width="2" stroke-linejoin="round"/>' + LN('M9 5 V17 M15 7 V19', '#fff', 1.6),
    note: '<rect x="5" y="3.5" width="14" height="17" rx="3" fill="#8CC8F2"/><rect x="7.5" y="6" width="9" height="12" rx="1.5" fill="#fff"/>' + LN('M9.5 9.5 h5 M9.5 12.5 h5 M9.5 15.5 h3', '#B9C3D0', 1.4),
    gear: '<circle cx="12" cy="12" r="6" fill="#B9C3D0"/>' + LN('M12 3 v3 M12 18 v3 M3 12 h3 M18 12 h3 M5.6 5.6 l2.1 2.1 M16.3 16.3 l2.1 2.1 M18.4 5.6 l-2.1 2.1 M7.7 16.3 l-2.1 2.1', '#B9C3D0', 3) + '<circle cx="12" cy="12" r="2.6" fill="#fff"/>',
    close: LN('M6 6 L18 18 M18 6 L6 18', INK, 2.6),
    bulb: '<path d="M12 3 a6.5 6.5 0 0 1 4 11.6 V17 H8 v-2.4 A6.5 6.5 0 0 1 12 3 Z" fill="#FFD76A"/><rect x="9" y="18" width="6" height="3" rx="1.5" fill="#B9C3D0"/>',
    skip: LN('M6 6 L12 12 L6 18 M13 6 L19 12 L13 18', INK, 2.4),
    prev: '<path d="M15 6 L8 12 L15 18 Z" fill="' + INK + '" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/>'
  };
  function ico(name, size) { return S(size || 24, 24, 24, ICO[name] || ''); }

  window.Art = {
    S: S, G: G, LN: LN, T: T, face: face, star: star, flower: flower, spark: spark, pencil: pencil,
    ddobak: ddobak, village: village, friend: friend, pic: pic, paw: paw, speaker: speaker, stamp: stamp, ico: ico,
    // 자주 쓰는 모양
    ddo: function (mood, w, cls) { return S(w || 96, 100, 112, ddobak(mood), cls); },
    vil: function (n, w, sketch) { return S(w || 132, 120, 90, sketch ? '<g class="sketch">' + village(n) + '</g>' : village(n)); },
    fr: function (name, w) { return S(w || 64, 80, 80, friend(name)); },
    hint: function (k, w) { return S(w || 84, 80, 80, pic(k)); },
    starIco: function (w, c) { return S(w || 24, 40, 40, star(20, 21, 14, c)); }
  };
})();
