// 또박또박 받아쓰기 — 녹음 도우미
// 문장을 하나씩 녹음해서 "1-1.wav" 같은 이름의 파일 묶음(zip)으로 내려받습니다.
// 서버로는 아무것도 보내지 않습니다. 녹음은 이 기기(브라우저)에만 남습니다.
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var ITEMS = window.ITEMS, V = window.VILLAGES, Art = window.Art;
  var RATE = 22050;                 // 파일의 소리 촘촘함(목소리에는 넉넉함)
  var list = [], n, i;
  for (n = 1; n <= 10; n++) for (i = 0; i < ITEMS[n].length; i++) {
    var raw = ITEMS[n][i];
    list.push({ id: n + '-' + (i + 1), lv: n, no: i + 1, a: Array.isArray(raw) ? raw[0] : raw });
  }
  var recs = {};                    // id → { blob, url, sec }
  var cur = 0, stream = null, rec = null, chunks = [], busy = false, t0 = 0, tick = 0;
  var player = new Audio();
  var AC = window.AudioContext || window.webkitAudioContext;

  // ── 이 기기에 보관(새로 고침해도 남게) ──
  var db = null;
  function openDb() {
    return new Promise(function (res) {
      try {
        var q = indexedDB.open('ddobak-record', 1);
        q.onupgradeneeded = function () { q.result.createObjectStore('wav'); };
        q.onsuccess = function () { db = q.result; res(); };
        q.onerror = function () { res(); };
      } catch (e) { res(); }
    });
  }
  function dbDo(mode, fn) {
    return new Promise(function (res) {
      if (!db) { res(null); return; }
      try {
        var tx = db.transaction('wav', mode), out = fn(tx.objectStore('wav'));
        tx.oncomplete = function () { res(out && out.result); };
        tx.onerror = tx.onabort = function () { res(null); };
      } catch (e) { res(null); }
    });
  }
  function loadAll() {
    return new Promise(function (res) {
      if (!db) { res(); return; }
      try {
        var tx = db.transaction('wav', 'readonly'), c = tx.objectStore('wav').openCursor();
        c.onsuccess = function () {
          var k = c.result;
          if (!k) return;
          if (k.value && k.value.blob) keep(k.key, k.value.blob, k.value.sec, true);
          k.continue();
        };
        tx.oncomplete = tx.onerror = function () { res(); };
      } catch (e) { res(); }
    });
  }
  function keep(id, blob, sec, loaded) {
    if (recs[id]) URL.revokeObjectURL(recs[id].url);
    recs[id] = { blob: blob, url: URL.createObjectURL(blob), sec: sec };
    if (!loaded) dbDo('readwrite', function (st) { return st.put({ blob: blob, sec: sec }, id); });
  }

  // ── 소리 다듬기: 한 줄(모노)로 합치기 → 촘촘함 맞추기 → 앞뒤 조용한 곳 자르기 → 크기 맞추기 ──
  function resample(buf) {
    var len = Math.max(1, Math.ceil(buf.duration * RATE));
    var OC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    var oc = new OC(1, len, RATE), src = oc.createBufferSource();
    src.buffer = buf; src.connect(oc.destination); src.start(0);
    return new Promise(function (res, rej) {
      var p;
      oc.oncomplete = function (e) { res(e.renderedBuffer.getChannelData(0)); };
      try { p = oc.startRendering(); } catch (e) { rej(e); }
      if (p && p.then) p.then(function (b) { res(b.getChannelData(0)); }, rej);
    });
  }
  function polish(x) {
    var peak = 0, k;
    for (k = 0; k < x.length; k++) { var v = Math.abs(x[k]); if (v > peak) peak = v; }
    if (peak < 0.005) return null;                                   // 거의 아무 소리도 없음
    var thr = Math.max(0.012, peak * 0.07), a = 0, b = x.length - 1;
    while (a < b && Math.abs(x[a]) < thr) a++;
    while (b > a && Math.abs(x[b]) < thr) b--;
    a = Math.max(0, a - Math.round(RATE * 0.15));                    // 앞에 0.15초, 뒤에 0.3초 남김
    b = Math.min(x.length - 1, b + Math.round(RATE * 0.3));
    var out = x.slice(a, b + 1), g = Math.min(6, 0.9 / peak), f = Math.min(Math.round(RATE * 0.012), out.length >> 1);
    for (k = 0; k < out.length; k++) out[k] *= g;
    for (k = 0; k < f; k++) { out[k] *= k / f; out[out.length - 1 - k] *= k / f; }
    return out;
  }
  function wav(x) {
    var buf = new ArrayBuffer(44 + x.length * 2), d = new DataView(buf), k;
    function str(o, s) { for (var j = 0; j < s.length; j++) d.setUint8(o + j, s.charCodeAt(j)); }
    str(0, 'RIFF'); d.setUint32(4, 36 + x.length * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
    d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true);
    d.setUint32(24, RATE, true); d.setUint32(28, RATE * 2, true); d.setUint16(32, 2, true); d.setUint16(34, 16, true);
    str(36, 'data'); d.setUint32(40, x.length * 2, true);
    for (k = 0; k < x.length; k++) { var s = Math.max(-1, Math.min(1, x[k])); d.setInt16(44 + k * 2, s < 0 ? s * 0x8000 : s * 0x7FFF, true); }
    return new Blob([buf], { type: 'audio/wav' });
  }
  // 녹음한 것(브라우저마다 모양이 다름) → 다듬은 wav
  function toWav(blob) {
    var ctx = new AC();
    return blob.arrayBuffer()
      .then(function (ab) { return new Promise(function (res, rej) { var p = ctx.decodeAudioData(ab, res, rej); if (p && p.catch) p.catch(rej); }); })
      .then(resample)
      .then(function (x) {
        try { ctx.close(); } catch (e) {}
        var y = polish(x);
        return y ? { blob: wav(y), sec: y.length / RATE } : null;
      });
  }

  // ── 묶음 파일(zip, 줄이지 않고 그대로 담기) ──
  var CRC = (function () {
    var t = [], c, k, j;
    for (k = 0; k < 256; k++) { c = k; for (j = 0; j < 8; j++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[k] = c >>> 0; }
    return t;
  })();
  function crc32(u) { var c = 0xFFFFFFFF; for (var k = 0; k < u.length; k++) c = CRC[(c ^ u[k]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function zip(files) {                 // [{ name(영문·숫자), data: Uint8Array }]
    var parts = [], central = [], off = 0;
    files.forEach(function (f) {
      var name = new TextEncoder().encode(f.name), crc = crc32(f.data), h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
      h.setUint16(10, 0, true); h.setUint16(12, 0x21, true);
      h.setUint32(14, crc, true); h.setUint32(18, f.data.length, true); h.setUint32(22, f.data.length, true);
      h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
      parts.push(h.buffer, name, f.data);
      var c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
      c.setUint16(12, 0, true); c.setUint16(14, 0x21, true);
      c.setUint32(16, crc, true); c.setUint32(20, f.data.length, true); c.setUint32(24, f.data.length, true);
      c.setUint16(28, name.length, true); c.setUint32(42, off, true);
      central.push(c.buffer, name);
      off += 30 + name.length + f.data.length;
    });
    var size = 0;
    central.forEach(function (p) { size += p.byteLength; });
    var e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
    e.setUint32(12, size, true); e.setUint32(16, off, true);
    return new Blob(parts.concat(central, [e.buffer]), { type: 'application/zip' });
  }
  function download(blob, name) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  }

  // ── 화면 ──
  function count() { return Object.keys(recs).length; }
  function setState(t, on) { var e = $('r-state'); e.textContent = t; e.className = 'state' + (on ? ' on' : ''); }
  function draw() {
    var it = list[cur], r = recs[it.id];
    $('r-where').textContent = it.lv + '단계 · ' + V[it.lv].name + ' · ' + it.no + '번';
    $('r-where').style.background = V[it.lv].color;
    $('r-text').textContent = it.a;
    $('r-rec').textContent = rec ? '녹음 끝' : (r ? '다시 녹음' : '녹음 시작');
    $('r-rec').classList.toggle('on', !!rec);
    $('r-play').disabled = !r || !!rec;
    $('r-prev').disabled = cur === 0 || !!rec;
    $('r-next').disabled = cur === list.length - 1 || !!rec;
    if (!rec && !busy) setState(r ? '녹음했어요 (' + r.sec.toFixed(1) + '초). 들어 보고 괜찮으면 다음 문장으로 가요.' : '아직 녹음하지 않은 문장이에요.');
    $('r-count').textContent = list.length + '문장 중 ' + count() + '문장';
    var h = '';
    for (var lv = 1; lv <= 10; lv++) {
      h += '<div class="g-row"><em>' + lv + '단계</em>';
      list.forEach(function (x, k) {
        if (x.lv === lv) h += '<button data-k="' + k + '" class="' + (recs[x.id] ? 'done' : '') + (k === cur ? ' cur' : '') + '" aria-label="' + x.id + '">' + x.no + '</button>';
      });
      h += '</div>';
    }
    $('r-grid').innerHTML = h;
  }
  function go(k) {
    if (rec || busy) return;
    player.pause();
    cur = Math.max(0, Math.min(list.length - 1, k));
    draw();
  }

  function startRec() {
    player.pause();
    var want = stream ? Promise.resolve(stream)
      : navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: true, autoGainControl: true } });
    want.then(function (s) {
      stream = s; chunks = [];
      rec = new MediaRecorder(s);
      rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
      rec.onstop = finishRec;
      rec.start();
      t0 = Date.now();
      setState('녹음하고 있어요… 0초', true);
      tick = setInterval(function () { setState('녹음하고 있어요… ' + Math.round((Date.now() - t0) / 1000) + '초', true); }, 500);
      draw();
    }).catch(function () {
      warn('마이크를 쓸 수 없어요. 브라우저에서 마이크 허용을 눌러 주세요.');
    });
  }
  function finishRec() {
    clearInterval(tick);
    var type = rec && rec.mimeType, id = list[cur].id, blob = new Blob(chunks, type ? { type: type } : {});
    rec = null; busy = true;
    setState('다듬고 있어요…');
    draw();
    toWav(blob).then(function (r) {
      busy = false;
      if (!r) { setState('소리가 거의 들리지 않았어요. 마이크에 조금 더 가까이에서 다시 해 볼까요?'); draw(); $('r-state').className = 'state on'; return; }
      keep(id, r.blob, r.sec);
      draw();
    }).catch(function () {
      busy = false; draw();
      setState('녹음을 다듬지 못했어요. 다시 한 번 해 주세요.', true);
    });
  }
  function warn(t) { var w = $('r-warn'); w.textContent = t; w.classList.remove('hidden'); }

  function makeZip() {
    var ids = list.map(function (x) { return x.id; }).filter(function (id) { return recs[id]; });
    if (!ids.length) { setState('아직 녹음한 문장이 없어요.', true); return; }
    $('r-zip').disabled = true;
    Promise.all(ids.map(function (id) { return recs[id].blob.arrayBuffer(); })).then(function (bufs) {
      var files = bufs.map(function (b, k) { return { name: 'audio/' + ids[k] + '.wav', data: new Uint8Array(b) }; });
      var note = '또박또박 받아쓰기 녹음 묶음\n\n' +
        '녹음한 문장: ' + ids.length + '개 / ' + list.length + '개\n\n' +
        '넣는 방법\n1. audio 폴더 안의 파일을 앱의 public/audio 폴더에 넣습니다.\n' +
        '2. public/js/data.js 맨 아래 AUDIO 를 아래처럼 바꿉니다.\n\n' +
        "window.AUDIO = { ext: 'wav', ids: [" + ids.map(function (id) { return "'" + id + "'"; }).join(', ') + '] };\n';
      files.push({ name: 'ids.txt', data: new TextEncoder().encode(note) });
      download(zip(files), '또박또박_녹음.zip');
      $('r-zip').disabled = false;
      $('r-out-msg').textContent = ids.length + '문장을 묶어 내려받았어요. 이 파일(또박또박_녹음.zip)을 앱 만드는 Claude에게 건네주면 앱에 넣어 드립니다.';
    });
  }

  function init() {
    $('r-ddo').innerHTML = Art.ddo('listen', 84);
    if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder && AC)) {
      warn('이 브라우저에서는 녹음을 할 수 없어요. 크롬이나 사파리의 새 버전으로 열어 주세요. (주소가 https:// 로 시작해야 해요)');
      $('r-rec').disabled = true;
    }
    $('r-rec').addEventListener('click', function () { if (busy) return; if (rec) rec.stop(); else startRec(); });
    $('r-play').addEventListener('click', function () {
      var r = recs[list[cur].id];
      if (!r) return;
      player.src = r.url; player.currentTime = 0;
      var p = player.play(); if (p && p.catch) p.catch(function () {});
    });
    $('r-prev').addEventListener('click', function () { go(cur - 1); });
    $('r-next').addEventListener('click', function () { go(cur + 1); });
    $('r-grid').addEventListener('click', function (e) { var k = e.target.dataset && e.target.dataset.k; if (k != null) { go(+k); window.scrollTo({ top: 0, behavior: 'smooth' }); } });
    $('r-zip').addEventListener('click', makeZip);
    $('r-clear').addEventListener('click', function () {
      if (rec || busy || !count()) return;
      if (!window.confirm('이 기기에 있는 녹음 ' + count() + '개를 모두 지울까요? 되돌릴 수 없어요.')) return;
      Object.keys(recs).forEach(function (id) { URL.revokeObjectURL(recs[id].url); });
      recs = {};
      dbDo('readwrite', function (st) { return st.clear(); });
      draw();
    });
    window.addEventListener('pagehide', function () { if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); });
    draw();
    openDb().then(loadAll).then(function () {
      // 이어서 할 수 있게, 아직 녹음하지 않은 첫 문장으로
      for (var k = 0; k < list.length; k++) if (!recs[list[k].id]) { cur = k; break; }
      draw();
    });
  }

  // 시험용(소리 다듬기·파일 만들기를 마이크 없이 확인)
  window.__rec = { polish: polish, wav: wav, zip: zip, crc32: crc32, keep: keep, draw: draw, list: list, toWav: toWav, RATE: RATE, recs: function () { return recs; } };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
