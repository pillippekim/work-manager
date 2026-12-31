/* 2026-12-31 품질이슈(8D)·품질회의·실패손실액 공통 (DB 016) — quality_issue.html · quality_issue_detail.html · quality_issue_8d.html
   사진 축소(본문 1,600px JPEG 85% + 썸네일 320px) · Storage 버킷 quality 업로드 · 코드 목록 · 공통 상수·포맷 */
(function () {
  var Q = window.HkhtQ = {};
  Q.STAGES = ['불량내용', '1차조치', '원인분석', '최종조치', '완료보고'];
  Q.STAGE_TAGS = ['1차조치', '원인분석', '최종조치', '회의결정', '기타'];
  Q.LOSS_ITEMS = [
    { name: '거래처 라인 선별', side: 'ext', calc: 'rate' }, { name: '제품 교체', side: 'ext', calc: 'qty' }, { name: '고객 클레임', side: 'ext', calc: 'amount' }, { name: '출장·운송', side: 'ext', calc: 'amount' },
    { name: '사내 선별·재검사', side: 'int', calc: 'rate' }, { name: '외주 재검사', side: 'int', calc: 'amount_or_qty' }, { name: '폐기', side: 'int', calc: 'qty_or_amount' }, { name: '긴급 금형 수정', side: 'int', calc: 'amount' }, { name: '라인 정지·재작업', side: 'int', calc: 'rate' }];
  Q.GRADES = ['부장', '차장', '과장', '대리', '주임', '사원', '현장'];
  Q.PAYERS = ['사내', '외주', '고객', '면제'];
  Q.CLAIM_KO = { none: '해당 없음', planned: '청구 예정', claimed: '청구함', recovered: '회수 완료' };
  Q.PREVENTION = ['PFMEA', 'PCP', 'SOS', 'Drawing', 'Error proofing', '교육일지', '체크시트', '수평전개'];
  Q.esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  Q.md = function (s) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); if (!m) return s || ''; return (+m[2]) + '-' + m[3]; };
  Q.ymd = function (d) { d = d || new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); };
  Q.days = function (from, to) { var a = new Date(String(from).slice(0, 10) + 'T00:00:00'), b = to ? new Date(String(to).slice(0, 10) + 'T00:00:00') : new Date(); if (isNaN(a)) return null; return Math.max(0, Math.round((b - a) / 86400000)); };
  Q.won = function (n) { return (Math.round(Number(n) || 0)).toLocaleString('ko-KR'); };
  Q.ageCls = function (d) { return d == null ? '' : d >= 60 ? 'd' : d >= 30 ? 'w' : 'ok'; };
  Q.stageChip = function (q) { if (q.status === '종결') return '<span class="chip done">종결</span>'; if (q.status === '결재중') return '<span class="chip st5">결재 중</span>'; if (q.status === '반려') return '<span class="chip out">반려</span>'; return '<span class="chip st' + q.stage + '">' + Q.esc(Q.STAGES[q.stage - 1] || '') + '</span>'; };
  Q.stepsHtml = function (q) { var cur = q.status === '종결' ? 6 : q.stage; return '<span class="steps">' + [1, 2, 3, 4, 5].map(function (i) { return '<i class="' + (i < cur || q.status === '종결' ? 'on' : i === cur ? 'cur' : '') + '">' + i + '</i>'; }).join('') + '</span>'; };
  Q.kindChip = function (k) { var c = { '유출': 'out', '공정': 'proc', 'SQ레벨업': 'sq', '고객요구': 'cust' }[k] || 'st1'; return '<span class="chip ' + c + '">' + Q.esc(k) + '</span>'; };
  Q.codes = null;
  Q.loadCodes = async function (db) { if (Q.codes) return Q.codes; var r = await db.from('quality_codes').select('*').eq('active', true).order('kind').order('sort').order('name'); Q.codes = {}; (r.data || []).forEach(function (c) { (Q.codes[c.kind] = Q.codes[c.kind] || []).push(c.name); }); return Q.codes; };
  Q.codeList = function (kind) { return (Q.codes && Q.codes[kind]) || []; };
  // ── 사진: 긴 변 maxSide px · JPEG q ──
  Q.shrink = function (file, maxSide, q) {
    return new Promise(function (resolve) {
      if (!/^image\//.test(file.type)) return resolve(null);
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () { var w = img.naturalWidth, h = img.naturalHeight, s = Math.min(1, maxSide / Math.max(w, h)); var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * s)); c.height = Math.max(1, Math.round(h * s)); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); c.toBlob(function (b) { resolve(b); }, 'image/jpeg', q); };
      img.onerror = function () { URL.revokeObjectURL(url); resolve(null); };
      img.src = url;
    });
  };
  // 업로드: Q-0001/<stamp>_<rnd>.jpg + _t.jpg (썸네일). 반환 {path, thumb_path}
  Q.uploadPhoto = async function (db, no, file) {
    var full = await Q.shrink(file, 1600, 0.85), thumb = await Q.shrink(file, 320, 0.8);
    if (!full) throw new Error('사진 파일(JPG·PNG)만 올릴 수 있어요: ' + file.name);
    if (full.size > 5 * 1024 * 1024) throw new Error('사진이 너무 커요(5MB 초과): ' + file.name);
    var stamp = Date.now() + '_' + Math.random().toString(36).slice(2, 7), base = no + '/' + stamp;
    var r1 = await db.storage.from('quality').upload(base + '.jpg', full, { contentType: 'image/jpeg', upsert: false }); if (r1.error) throw new Error('업로드 실패: ' + r1.error.message);
    var r2 = await db.storage.from('quality').upload(base + '_t.jpg', thumb || full, { contentType: 'image/jpeg', upsert: false }); if (r2.error) throw new Error('썸네일 업로드 실패: ' + r2.error.message);
    return { path: base + '.jpg', thumb_path: base + '_t.jpg', bytes: full.size };
  };
  var urlCache = {};
  Q.signed = async function (db, path, sec) { if (!path) return ''; var k = path + '|' + (sec || 1800); if (urlCache[k] && urlCache[k].exp > Date.now()) return urlCache[k].url; var r = await db.storage.from('quality').createSignedUrl(path, sec || 1800); if (r.error || !r.data) return ''; urlCache[k] = { url: r.data.signedUrl, exp: Date.now() + ((sec || 1800) - 60) * 1000 }; return r.data.signedUrl; };
  Q.signedMany = async function (db, paths, sec) { var out = {}; var need = paths.filter(function (p) { return p && !(urlCache[p + '|' + (sec || 1800)] && urlCache[p + '|' + (sec || 1800)].exp > Date.now()); }); if (need.length) { var r = await db.storage.from('quality').createSignedUrls(need, sec || 1800); (r.data || []).forEach(function (x) { if (x.signedUrl) urlCache[x.path + '|' + (sec || 1800)] = { url: x.signedUrl, exp: Date.now() + ((sec || 1800) - 60) * 1000 }; }); } paths.forEach(function (p) { var c = urlCache[p + '|' + (sec || 1800)]; out[p] = c ? c.url : ''; }); return out; };
  // 라이트박스 (사진 크게 보기 · ← →)
  Q.lightbox = function (items, idx) {   // items: [{url, caption}]
    var ov = document.getElementById('hq-lb'); if (!ov) { ov = document.createElement('div'); ov.id = 'hq-lb'; ov.style.cssText = 'position:fixed;inset:0;background:rgba(2,6,23,.92);z-index:1200;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:10px'; ov.innerHTML = '<img style="max-width:94vw;max-height:84vh;object-fit:contain;border-radius:8px"><div style="color:#fff;font-size:13px"></div><button style="position:absolute;top:14px;right:16px;background:rgba(255,255,255,.9);border:none;border-radius:8px;padding:6px 12px;font-weight:700;cursor:pointer">닫기 Esc</button><button data-d="-1" style="position:absolute;left:14px;top:50%;width:40px;height:40px;border-radius:50%;border:none;background:rgba(255,255,255,.85);font-size:20px;cursor:pointer">‹</button><button data-d="1" style="position:absolute;right:14px;top:50%;width:40px;height:40px;border-radius:50%;border:none;background:rgba(255,255,255,.85);font-size:20px;cursor:pointer">›</button>'; document.body.appendChild(ov);
      ov.addEventListener('click', function (e) { if (e.target === ov || e.target.tagName === 'BUTTON' && !e.target.dataset.d) close(); if (e.target.dataset && e.target.dataset.d) show(cur + Number(e.target.dataset.d)); });
      document.addEventListener('keydown', function (e) { if (ov.style.display === 'none') return; if (e.key === 'Escape') close(); if (e.key === 'ArrowLeft') show(cur - 1); if (e.key === 'ArrowRight') show(cur + 1); }); }
    var cur = idx || 0, list = items;
    function show(i) { if (!list.length) return; cur = (i + list.length) % list.length; ov.querySelector('img').src = list[cur].url; ov.querySelector('div').textContent = (cur + 1) + ' / ' + list.length + (list[cur].caption ? ' · ' + list[cur].caption : ''); ov.style.display = 'flex'; }
    function close() { ov.style.display = 'none'; }
    show(cur);
  };
})();
