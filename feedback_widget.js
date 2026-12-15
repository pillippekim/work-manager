/* =====================================================================
   feedback_widget.js — 개선 요청(의견 접수) 위젯  (2026-12-15 v7, 양 저장소 공통 파일)
   · v7: 스레드형 — 문의 1건 아래 대화(feedback_messages)가 말풍선으로 쌓임. 요청자는 [내 요청]에서 답글을 보낼 수 있고,
         답글을 보내면 문의 상태가 '접수'로 돌아가 Claude 가 다음 예약 세션에서 이어서 답함.
   · v6: 요청자 알림 — 답변뿐 아니라 상태 변경(배포완료 등)도 배지에 셈(feedback.status_changed_at, 문의 관리에서 기록).
         읽음은 DB(feedback.reply_seen_at)에 저장 → 태블릿·PC 어디서 봐도 같음(권한 없으면 브라우저 저장으로 폴백). 5분마다 다시 보고 새로 생기면 토스트 1회.
         [내 요청] 목록에 아직 안 본 항목 NEW 표시
   · v5: 관리자(user_type admin/super) 알림 — 🎧 배지가 "미처리(접수) 문의 수"로 바뀌고 5분마다 다시 셈(화면이 보일 때만).
         새 문의가 늘어나면 토스트 1회(누르면 문의 관리로), 모달 상단에 "미처리 N건 · 문의 관리 열기" 줄, 포털 사이드바 '개선 요청 관리' 메뉴 옆 숫자(#sb-fb-cnt)
   · v4: 사진 첨부 3가지 추가 — 📷 카메라 바로 촬영(태블릿) · Ctrl+V 붙여넣기(PC 캡처) · 🖥 이 화면 캡처(vendor/html2canvas-1.4.1.min.js, 버튼 누를 때만 로드)
         어떤 경로든 같은 축소 함수(긴 변 1280px·JPEG 0.8·2MB 제한)를 거침 → 저장 용량 정책 동일
   · auth_guard.js 가 로드하는 모든 페이지 상단 헤더(날짜/사용자 왼쪽)에 🎧 버튼 — 2026-11-04 v2: 우하단 떠 있는 버튼 → 헤더 고정(사용자 의견: 페이지 버튼 가림)
   · 답변이 새로 달리면 🎧 에 빨간 배지 숫자 → [내 요청] 열면 사라짐
   · 모달: [요청하기] 유형·내용·스크린샷(자동 축소 ≤1280px·JPEG) / [내 요청] 상태·회신 확인
   · 페이지명·사용자·출처(portal/field)는 자동 기록
   · 언어: localStorage.hkht_lang (ko/id/en, 현장 i18n 과 동일 키)
   · 의존: window.supabase (supabase-js v2). agClient() 있으면 재사용, 없으면 자체 생성
   ===================================================================== */
(function () {
  if (window.__fbWidgetLoaded) return;
  window.__fbWidgetLoaded = true;

  var SU = 'https://vpaixxlhzkwtgcllimvn.supabase.co';
  var SK = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZwYWl4eGxoemt3dGdjbGxpbXZuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYzNzk4NjMsImV4cCI6MjA5MTk1NTg2M30.V8Bj0cMbM0E2TFhklYYa7TM-vO6Fi70ctACA7uUf4Ig';
  var BUCKET = 'feedback-shots';
  var PAGE = (location.pathname.split('/').pop() || 'index.html');
  var SOURCE = location.pathname.indexOf('/project-moon/') !== -1 ? 'field' : 'portal';
  if (/^(login|change_password)\.html$/.test(PAGE)) return;

  // ── 다국어 ──
  var LANG = (function () { try { var l = localStorage.getItem('hkht_lang'); return (l === 'id' || l === 'en') ? l : 'ko'; } catch (e) { return 'ko'; } })();
  var T = {
    btn:        { ko: '문의·요청',           id: 'Bantuan',              en: 'Support' },
    title:      { ko: '💬 개선 요청 · 문의',  id: '💬 Saran / Laporan',   en: '💬 Feedback / Request' },
    tabNew:     { ko: '요청하기',            id: 'Kirim',                en: 'New' },
    tabMine:    { ko: '내 요청',             id: 'Laporan saya',         en: 'My requests' },
    page:       { ko: '화면',                id: 'Halaman',              en: 'Page' },
    category:   { ko: '유형',                id: 'Jenis',                en: 'Type' },
    catBug:     { ko: '오류 (안 됨·틀림)',    id: 'Error (tidak jalan/salah)', en: 'Bug (broken / wrong)' },
    catImprove: { ko: '개선 (이렇게 되면 좋겠다)', id: 'Saran perbaikan',   en: 'Improvement' },
    catAsk:     { ko: '문의 (사용법·질문)',   id: 'Pertanyaan',           en: 'Question' },
    content:    { ko: '내용',                id: 'Isi',                  en: 'Details' },
    contentPh:  { ko: '무엇이, 어느 화면에서, 어떻게 되어야 하는지 적어주세요.', id: 'Apa masalahnya, di halaman mana, seharusnya bagaimana.', en: 'What happened, on which screen, and what should happen.' },
    shot:       { ko: '사진·스크린샷 (선택, 1장)', id: 'Foto / screenshot (opsional, 1)', en: 'Photo / screenshot (optional, 1)' },
    shotHint:   { ko: '자동으로 줄여서 올라갑니다 · PC는 캡처 후 이 창에 Ctrl+V 붙여넣기도 돼요', id: 'Otomatis diperkecil · PC: Ctrl+V untuk tempel', en: 'Automatically resized · On PC you can paste (Ctrl+V)' },
    btnCam:     { ko: '📷 사진 촬영',          id: '📷 Ambil foto',         en: '📷 Take photo' },
    btnFile:    { ko: '🖼 파일 선택',          id: '🖼 Pilih file',         en: '🖼 Choose file' },
    btnShot:    { ko: '🖥 이 화면 캡처',       id: '🖥 Tangkap layar ini',  en: '🖥 Capture this screen' },
    capturing:  { ko: '화면을 캡처하는 중...',  id: 'Menangkap layar...',   en: 'Capturing...' },
    capFail:    { ko: '화면 캡처에 실패했어요. 사진 촬영이나 파일 선택을 이용해 주세요.', id: 'Gagal menangkap layar.', en: 'Screen capture failed. Use photo or file instead.' },
    pasted:     { ko: '붙여넣은 이미지를 첨부했어요.', id: 'Gambar ditempel.', en: 'Pasted image attached.' },
    remove:     { ko: '첨부 지우기',           id: 'Hapus',                en: 'Remove' },
    submit:     { ko: '보내기',              id: 'Kirim',                en: 'Send' },
    sending:    { ko: '보내는 중...',        id: 'Mengirim...',          en: 'Sending...' },
    cancel:     { ko: '닫기',                id: 'Tutup',                en: 'Close' },
    needContent:{ ko: '내용을 입력해 주세요.', id: 'Isi dulu ya.',        en: 'Please enter details.' },
    done:       { ko: '접수되었습니다. 처리되면 [내 요청]에서 확인할 수 있어요.', id: 'Terkirim. Cek status di [Laporan saya].', en: 'Sent. Check status under [My requests].' },
    fail:       { ko: '전송 실패: ',         id: 'Gagal: ',              en: 'Failed: ' },
    noMine:     { ko: '아직 보낸 요청이 없어요.', id: 'Belum ada laporan.', en: 'No requests yet.' },
    reply:      { ko: '답변',                id: 'Jawaban',              en: 'Reply' },
    toastReply: { ko: '문의 답변 도착',       id: 'Ada jawaban',          en: 'Reply received' },
    toastStatus:{ ko: '요청 상태 변경',       id: 'Status berubah',       en: 'Status updated' },
    toastSub:   { ko: '누르면 [내 요청]이 열려요', id: 'Ketuk untuk membuka [Laporan saya]', en: 'Tap to open [My requests]' },
    noReply:    { ko: '(아직 답변 없음)',     id: '(belum ada jawaban)',  en: '(no reply yet)' },
    replyPh:    { ko: '답글을 남기면 Claude 가 이어서 답해요 (평일 09:10·14:10 처리)', id: 'Tulis balasan…', en: 'Write a reply…' },
    replyBtn:   { ko: '답글 보내기',          id: 'Kirim balasan',        en: 'Send reply' },
    replySent:  { ko: '답글을 보냈어요. 다음 처리 시간에 답이 와요.', id: 'Balasan terkirim.', en: 'Reply sent.' },
    me:         { ko: '나',                  id: 'Saya',                 en: 'Me' },
    tooBig:     { ko: '이미지가 너무 큽니다(2MB 초과).', id: 'Gambar terlalu besar (>2MB).', en: 'Image too large (>2MB).' },
    notLogin:   { ko: '로그인 정보를 찾을 수 없어요. 다시 로그인해 주세요.', id: 'Belum login.', en: 'Not logged in.' }
  };
  var t = function (k) { return (T[k] && (T[k][LANG] || T[k].ko)) || k; };
  var STATUS = { '접수': {ko:'접수', id:'Diterima', en:'Received', c:'#b45309', bg:'#fef3c7'},
                 '검토중': {ko:'검토중', id:'Ditinjau', en:'Reviewing', c:'#1d4ed8', bg:'#dbeafe'},
                 '배포완료': {ko:'배포완료', id:'Sudah diperbaiki', en:'Deployed', c:'#15803d', bg:'#dcfce7'},
                 '확인완료': {ko:'확인완료', id:'Selesai', en:'Closed', c:'#6b7280', bg:'#f3f4f6'},
                 '보류': {ko:'보류', id:'Ditunda', en:'On hold', c:'#7c3aed', bg:'#ede9fe'} };

  // ── 스타일 ──
  var css = ''
    + '#fbw-btn{display:inline-flex;align-items:center;gap:6px;background:#fff;color:#243bb2;border:1px solid #c7d2fe;border-radius:999px;padding:5px 12px;font-size:12.5px;font-weight:700;cursor:pointer;font-family:inherit;line-height:1;position:relative;white-space:nowrap}'
    + '#fbw-btn:hover{background:#eef2ff}'
    + '#fbw-btn .ic{font-size:15px}'
    + '#fbw-btn.fbw-fixed{position:fixed;top:10px;right:14px;z-index:99990;box-shadow:0 2px 8px rgba(0,0,0,.12)}'
    + '#fbw-badge{position:absolute;top:-6px;right:-6px;min-width:17px;height:17px;padding:0 4px;border-radius:999px;background:#dc2626;color:#fff;font-size:10.5px;font-weight:800;display:none;align-items:center;justify-content:center;box-sizing:border-box}'
    + '#fbw-badge.on{display:inline-flex}'
    + '#fbw-badge.adm{background:#ea580c}'
    + '.fbw-new{display:inline-block;background:#dc2626;color:#fff;font-size:10px;font-weight:800;padding:1px 6px;border-radius:999px;margin-left:6px;vertical-align:middle}'
    + '#fbw-admbar{display:none;align-items:center;gap:8px;padding:9px 14px;background:#fff7ed;border-bottom:1px solid #fed7aa;font-size:12.5px;color:#9a3412;font-weight:600}#fbw-admbar.on{display:flex}#fbw-admbar a{margin-left:auto;color:#fff;background:#ea580c;padding:5px 10px;border-radius:6px;text-decoration:none;font-size:12px;white-space:nowrap}'
    + '#fbw-toast{position:fixed;right:18px;bottom:18px;z-index:100000;background:#1e293b;color:#fff;padding:12px 16px;border-radius:10px;font-size:13px;font-weight:600;box-shadow:0 8px 24px rgba(0,0,0,.25);cursor:pointer;display:none;max-width:320px;line-height:1.4}#fbw-toast.on{display:block}#fbw-toast small{display:block;font-weight:400;opacity:.8;margin-top:2px}'
    + '@media (max-width:640px){#fbw-btn .lb{display:none}#fbw-btn{padding:5px 9px}}'
    + '@media print{#fbw-btn,#fbw-ov{display:none!important}}'
    + '#fbw-ov{position:fixed;inset:0;background:rgba(15,23,42,.45);z-index:99991;display:none;align-items:center;justify-content:center;padding:16px}'
    + '#fbw-ov.show{display:flex}'
    + '#fbw-box{background:#fff;border-radius:14px;width:100%;max-width:520px;max-height:92vh;overflow:auto;box-shadow:0 20px 60px rgba(0,0,0,.3);font-family:inherit;color:#111}'
    + '#fbw-box h3{margin:0;padding:14px 18px;font-size:15px;border-bottom:1px solid #e5e7eb;display:flex;justify-content:space-between;align-items:center}'
    + '#fbw-box h3 button{background:none;border:none;font-size:18px;cursor:pointer;color:#888}'
    + '.fbw-tabs{display:flex;border-bottom:1px solid #e5e7eb}'
    + '.fbw-tab{flex:1;padding:10px;text-align:center;font-size:13px;font-weight:600;color:#64748b;cursor:pointer;border-bottom:2px solid transparent}'
    + '.fbw-tab.on{color:#243bb2;border-bottom-color:#243bb2}'
    + '.fbw-body{padding:14px 18px}'
    + '.fbw-row{margin-bottom:12px}.fbw-row label{display:block;font-size:12px;color:#555;margin-bottom:4px;font-weight:600}'
    + '.fbw-row input[type=text],.fbw-row select,.fbw-row textarea{width:100%;box-sizing:border-box;padding:9px 10px;border:1px solid #d1d5db;border-radius:8px;font-size:13px;font-family:inherit}'
    + '.fbw-row textarea{min-height:110px;resize:vertical}'
    + '.fbw-page{font-size:12px;color:#243bb2;background:#eef2ff;padding:6px 10px;border-radius:6px;display:inline-block}'
    + '.fbw-hint{font-size:11px;color:#888;margin-top:3px}'
    + '.fbw-prev{max-width:100%;max-height:160px;border-radius:8px;border:1px solid #e5e7eb;margin-top:6px;display:none}'
    + '.fbw-shotbtns{display:flex;gap:6px;flex-wrap:wrap}.fbw-shotbtns button{padding:7px 10px;border-radius:8px;font-size:12.5px;font-weight:600;cursor:pointer;border:1px solid #c7d2fe;background:#eef2ff;color:#243bb2;font-family:inherit}'
    + '.fbw-shotbtns button:disabled{opacity:.5;cursor:default}'
    + '.fbw-rm{display:none;margin-top:4px;font-size:11.5px;color:#b91c1c;background:none;border:none;cursor:pointer;padding:0;font-family:inherit}.fbw-rm.on{display:inline-block}'
    + '.fbw-act{display:flex;gap:8px;justify-content:flex-end;padding:0 18px 16px}'
    + '.fbw-act button{padding:9px 16px;border-radius:8px;font-size:13px;font-weight:600;cursor:pointer;border:1px solid #d1d5db;background:#fff;font-family:inherit}'
    + '.fbw-act .pri{background:#243bb2;color:#fff;border-color:#243bb2}.fbw-act .pri:disabled{opacity:.6;cursor:default}'
    + '.fbw-item{border:1px solid #e5e7eb;border-radius:10px;padding:10px 12px;margin-bottom:10px;font-size:12.5px}'
    + '.fbw-item .top{display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;color:#666;font-size:11.5px}'
    + '.fbw-st{display:inline-block;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700}'
    + '.fbw-item .txt{white-space:pre-wrap;line-height:1.5}'
    + '.fbw-item .rep{margin-top:8px;padding:8px 10px;background:#f8fafc;border-left:3px solid #243bb2;border-radius:6px;white-space:pre-wrap}'
    + '.fbw-thread{margin-top:8px;display:flex;flex-direction:column;gap:6px}'
    + '.fbw-bub{max-width:88%;padding:7px 10px;border-radius:10px;font-size:12.5px;line-height:1.5;white-space:pre-wrap;position:relative}'
    + '.fbw-bub.them{align-self:flex-start;background:#eef2ff;border:1px solid #c7d2fe;border-bottom-left-radius:3px}'
    + '.fbw-bub.me{align-self:flex-end;background:#f3f4f6;border:1px solid #e5e7eb;border-bottom-right-radius:3px}'
    + '.fbw-bub.master{background:#fff7ed;border-color:#fed7aa}'
    + '.fbw-bub small{display:block;font-size:10.5px;color:#777;margin-bottom:2px;font-weight:600}'
    + '.fbw-replybox{display:flex;gap:6px;margin-top:8px}.fbw-replybox textarea{flex:1;min-height:38px;padding:7px 9px;border:1px solid #d1d5db;border-radius:8px;font-size:12.5px;font-family:inherit;resize:vertical}'
    + '.fbw-replybox button{flex:0 0 auto;padding:0 12px;border:none;border-radius:8px;background:#243bb2;color:#fff;font-weight:700;font-size:12px;cursor:pointer;font-family:inherit}.fbw-replybox button:disabled{opacity:.5}'
    + '.fbw-msg{font-size:12.5px;padding:10px;border-radius:8px;margin-bottom:10px;display:none}.fbw-msg.ok{background:#dcfce7;color:#166534;display:block}.fbw-msg.err{background:#fee2e2;color:#991b1b;display:block}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  // ── DOM ──
  function el(tag, attrs, html) { var e = document.createElement(tag); for (var k in (attrs || {})) e.setAttribute(k, attrs[k]); if (html != null) e.innerHTML = html; return e; }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }

  var btn = el('button', { id: 'fbw-btn', type: 'button', title: t('btn') }, '<span class="ic">🎧</span><span class="lb">' + esc(t('btn')) + '</span><span id="fbw-badge"></span>');
  var ov = el('div', { id: 'fbw-ov' });
  ov.innerHTML = ''
    + '<div id="fbw-box">'
    + '  <h3><span>' + esc(t('title')) + '</span><button type="button" id="fbw-x" aria-label="close">✕</button></h3>'
    + '  <div id="fbw-admbar"><span>📥 <span id="fbw-admn">0</span>건 미처리 문의 (접수 상태)</span><a id="fbw-admlink" href="#">문의 관리 열기 →</a></div>'
    + '  <div class="fbw-tabs"><div class="fbw-tab on" data-tab="new">' + esc(t('tabNew')) + '</div><div class="fbw-tab" data-tab="mine">' + esc(t('tabMine')) + '</div></div>'
    + '  <div class="fbw-body" id="fbw-new">'
    + '    <div class="fbw-msg" id="fbw-msg"></div>'
    + '    <div class="fbw-row"><label>' + esc(t('page')) + '</label><span class="fbw-page" id="fbw-page"></span></div>'
    + '    <div class="fbw-row"><label>' + esc(t('category')) + '</label><select id="fbw-cat"><option value="오류">' + esc(t('catBug')) + '</option><option value="개선" selected>' + esc(t('catImprove')) + '</option><option value="문의">' + esc(t('catAsk')) + '</option></select></div>'
    + '    <div class="fbw-row"><label>' + esc(t('content')) + '</label><textarea id="fbw-txt" placeholder="' + esc(t('contentPh')) + '"></textarea></div>'
    + '    <div class="fbw-row"><label>' + esc(t('shot')) + '</label>'
    + '      <div class="fbw-shotbtns"><button type="button" id="fbw-bcam">' + esc(t('btnCam')) + '</button><button type="button" id="fbw-bfile">' + esc(t('btnFile')) + '</button><button type="button" id="fbw-bshot">' + esc(t('btnShot')) + '</button></div>'
    + '      <input type="file" id="fbw-file" accept="image/*" style="display:none"><input type="file" id="fbw-cam" accept="image/*" capture="environment" style="display:none">'
    + '      <div class="fbw-hint">' + esc(t('shotHint')) + '</div><img class="fbw-prev" id="fbw-prev" alt=""><br><button type="button" class="fbw-rm" id="fbw-rm">✕ ' + esc(t('remove')) + '</button></div>'
    + '  </div>'
    + '  <div class="fbw-body" id="fbw-mine" style="display:none"></div>'
    + '  <div class="fbw-act"><button type="button" id="fbw-cancel">' + esc(t('cancel')) + '</button><button type="button" class="pri" id="fbw-send">' + esc(t('submit')) + '</button></div>'
    + '</div>';

  // 헤더에 끼워 넣기: 포털 top-header(날짜 왼쪽) → 현장 .top-bar(사용자 정보 왼쪽) → .header-row → 폴백(상단 우측 고정)
  function place() {
    var hr = document.querySelector('.top-header-right');
    if (hr) { var dt = hr.querySelector('.top-header-date'); hr.insertBefore(btn, dt || hr.firstChild); return true; }
    // 포털(#top-header 자리가 있는 페이지)은 사이드바가 헤더를 그릴 때까지 기다림 — 페이지 자체 header-row 에 먼저 꽂히는 것 방지(위치 통일)
    if (document.getElementById('top-header')) return false;
    var ui = document.querySelector('.top-bar #userInfo, .top-bar .user-info');
    if (ui) {
      // 2026-11-09 수정: 헤더(.top-bar)의 "직계 자식" 블록을 찾아 그 안/앞에 넣는다 — 이전 코드는 .user-info 가 직계 자식인 페이지(현장 홈)에서 헤더 자체를 감싸 레이아웃을 깨뜨렸음
      var bar = ui.closest ? ui.closest('.top-bar') : null;
      var rb = ui; while (bar && rb.parentElement && rb.parentElement !== bar) rb = rb.parentElement;
      if (rb === bar) { bar.appendChild(btn); return true; }                       // 예외: .top-bar 자체면 끝에 추가
      if (getComputedStyle(rb).display.indexOf('flex') !== -1) { rb.insertBefore(btn, rb.firstChild); return true; }   // 가로 flex 블록 → 맨 앞
      var wrap = el('div'); wrap.style.cssText = 'display:flex;align-items:center;gap:12px'; rb.parentNode.insertBefore(wrap, rb); wrap.appendChild(btn); wrap.appendChild(rb); return true;  // 세로 블록 → 감싸서 왼쪽
    }
    var row = document.querySelector('.page-header .header-row');
    if (row) { var acts = row.querySelector('.header-actions'); if (acts) acts.insertBefore(btn, acts.firstChild); else row.appendChild(btn); return true; }
    return false;
  }
  function mount() {
    if (!document.body) { return setTimeout(mount, 50); }
    document.body.appendChild(ov);
    var tries = 0;
    (function tryPlace() {
      if (place()) return;
      if (++tries < 60) return setTimeout(tryPlace, 100);   // 사이드바가 헤더를 늦게 그리는 페이지 대비(최대 6초)
      btn.classList.add('fbw-fixed'); document.body.appendChild(btn);
    })();
    setTimeout(loadBadge, 1500);
    document.getElementById('fbw-page').textContent = PAGE + (document.title ? ' · ' + document.title.replace(/\s*[-·|].*$/, '') : '');
    btn.onclick = function () { ov.classList.add('show'); showTab('new'); };
    document.getElementById('fbw-x').onclick = close; document.getElementById('fbw-cancel').onclick = close;
    ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
    var tabs = ov.querySelectorAll('.fbw-tab'); for (var i = 0; i < tabs.length; i++) tabs[i].onclick = function () { showTab(this.getAttribute('data-tab')); };
    document.getElementById('fbw-file').onchange = onFile;
    document.getElementById('fbw-cam').onchange = onFile;
    document.getElementById('fbw-bfile').onclick = function () { document.getElementById('fbw-file').click(); };
    document.getElementById('fbw-bcam').onclick = function () { document.getElementById('fbw-cam').click(); };
    document.getElementById('fbw-bshot').onclick = captureScreen;
    document.getElementById('fbw-rm').onclick = clearShot;
    document.addEventListener('paste', onPaste);   // v4: 모달이 열려 있을 때 Ctrl+V 이미지 첨부
    document.getElementById('fbw-send').onclick = send;
  }
  function close() { ov.classList.remove('show'); }
  function showTab(name) {
    var tabs = ov.querySelectorAll('.fbw-tab'); for (var i = 0; i < tabs.length; i++) tabs[i].classList.toggle('on', tabs[i].getAttribute('data-tab') === name);
    document.getElementById('fbw-new').style.display = name === 'new' ? '' : 'none';
    document.getElementById('fbw-mine').style.display = name === 'mine' ? '' : 'none';
    document.getElementById('fbw-send').style.display = name === 'new' ? '' : 'none';
    if (name === 'mine') { loadMine().then(markSeen); }   // v6: 목록을 그린 뒤 읽음 처리 (NEW 표시가 보이도록)
  }
  // ── 새 답변 배지: 마지막으로 [내 요청]을 본 시각 이후에 달린 답변 수 ──
  var _uidForSeen = null;
  function seenKey() { return 'fbw_seen_' + (_uidForSeen || 'x'); }
  // ── v6 요청자: 답변·상태변경 중 아직 안 본 것 ──
  var _unseen = [], _userTimer = null;
  function lastChange(x) { var a = x.replied_at || '', b = x.status_changed_at || ''; return a > b ? a : b; }
  function isUnseen(x) {
    var lc = lastChange(x); if (!lc) return false;
    var seen = x.reply_seen_at || '';
    if (!seen) { try { seen = localStorage.getItem(seenKey()) || ''; } catch (e) {} }   // DB 읽음이 없으면 브라우저 기록으로 폴백(구버전 호환)
    return !seen || lc > seen;
  }
  async function loadUserUnseen(silent) {
    try {
      var u = await me(); if (!u) return;
      var r = await client().from('feedback').select('id, status, replied_at, status_changed_at, reply_seen_at').eq('reporter_uid', u.uid).or('replied_at.not.is.null,status_changed_at.not.is.null').limit(100);
      if (r.error || !r.data) return;
      var prevIds = {}; _unseen.forEach(function (x) { prevIds[x.id] = lastChange(x); });
      var now = r.data.filter(isUnseen);
      if (!silent) {
        var fresh = now.filter(function (x) { return prevIds[x.id] !== lastChange(x); });
        if (fresh.length) {
          fresh.sort(function (a, b) { return lastChange(b) > lastChange(a) ? 1 : -1; });
          var f = fresh[0], st = STATUS[f.status] || STATUS['접수'];
          var isReply = (f.replied_at || '') >= (f.status_changed_at || '');
          toast((isReply ? '💬 ' + t('toastReply') : (f.status === '배포완료' ? '✅ ' : '🔔 ') + t('toastStatus')) + ' · #' + f.id + ' ' + (st[LANG] || st.ko) + (fresh.length > 1 ? ' (+' + (fresh.length - 1) + ')' : ''),
                t('toastSub'), function () { ov.classList.add('show'); showTab('mine'); });
        }
      }
      _unseen = now; setBadge(now.length);
    } catch (e) {}
  }
  function startUserPoll() {
    if (_userTimer) return;
    _userTimer = setInterval(function () { if (document.visibilityState === 'visible') loadUserUnseen(false); }, 5 * 60 * 1000);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') loadUserUnseen(false); });
  }
  async function markSeen() {
    try { localStorage.setItem(seenKey(), new Date().toISOString()); } catch (e) {}
    if (ADMIN) return;
    var ids = _unseen.map(function (x) { return x.id; });
    _unseen = []; setBadge(0);
    if (!ids.length) return;
    try {   // DB 에 읽음 저장 (요청자 본인 행만 — 권한이 없으면 0건이지만 브라우저 기록으로 동작)
      var r = await client().from('feedback').update({ reply_seen_at: new Date().toISOString() }).in('id', ids).select('id');
      if (r.error || !r.data || !r.data.length) console.warn('feedback reply_seen_at 저장 안 됨(권한?)', r.error);
    } catch (e) {}
  }
  function setBadge(n) { var b = document.getElementById('fbw-badge'); if (!b) return; b.textContent = n > 99 ? '99+' : String(n); b.classList.toggle('on', n > 0); }
  // ── v5 관리자: 미처리(접수) 문의 수 배지 + 5분 폴링 + 새 문의 토스트 ──
  var ADMIN = false, _admLast = null, _admTimer = null;
  var ADMIN_URL = SOURCE === 'portal' ? 'feedback_admin.html' : 'https://pillippekim.github.io/work-manager/feedback_admin.html';
  function setAdminCount(n) {
    var b = document.getElementById('fbw-badge'); if (b) { b.classList.add('adm'); b.textContent = n > 99 ? '99+' : String(n); b.classList.toggle('on', n > 0); b.title = '미처리 문의 ' + n + '건'; }
    var bar = document.getElementById('fbw-admbar'); if (bar) { bar.classList.add('on'); document.getElementById('fbw-admn').textContent = String(n); document.getElementById('fbw-admlink').href = ADMIN_URL; }
    var sb = document.getElementById('sb-fb-cnt'); if (sb) { sb.textContent = n > 0 ? String(n) : ''; sb.style.display = n > 0 ? '' : 'none'; }   // 포털 사이드바 메뉴 숫자
  }
  function toast(text, sub, onclick) {
    var tt = document.getElementById('fbw-toast');
    if (!tt) { tt = el('div', { id: 'fbw-toast' }); document.body.appendChild(tt); }
    tt.innerHTML = esc(text) + (sub ? '<small>' + esc(sub) + '</small>' : '');
    tt.onclick = function () { tt.classList.remove('on'); if (onclick) onclick(); };
    tt.classList.add('on'); clearTimeout(tt._h); tt._h = setTimeout(function () { tt.classList.remove('on'); }, 10000);
  }
  async function loadAdminCount(silent) {
    try {
      var r = await client().from('feedback').select('id').eq('status', '접수').limit(500);
      if (r.error || !r.data) return;
      var n = r.data.length;
      if (!silent && _admLast !== null && n > _admLast) toast('📥 새 문의 ' + (n - _admLast) + '건 접수', '미처리 ' + n + '건 · 누르면 문의 관리로', function () { location.href = ADMIN_URL; });
      _admLast = n; setAdminCount(n);
    } catch (e) {}
  }
  function startAdminPoll() {
    if (_admTimer) return;
    _admTimer = setInterval(function () { if (document.visibilityState === 'visible') loadAdminCount(false); }, 5 * 60 * 1000);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') loadAdminCount(false); });
  }
  async function loadBadge() {
    try {
      var u = await me(); if (!u) return; _uidForSeen = u.uid;
      ADMIN = (u.user_type === 'admin' || u.user_type === 'super');
      if (ADMIN) { await loadAdminCount(true); startAdminPoll(); return; }   // v5: 관리자는 미처리 수 (본인 답변 배지는 [내 요청]에서 확인)
      await loadUserUnseen(true); startUserPoll();   // v6
    } catch (e) {}
  }
  function msg(text, kind) { var m = document.getElementById('fbw-msg'); m.textContent = text; m.className = 'fbw-msg' + (kind ? ' ' + kind : ''); }

  // ── Supabase ──
  var _c = null;
  function client() {
    if (_c) return _c;
    if (typeof window.agClient === 'function') { try { _c = window.agClient(); } catch (e) {} }
    if (!_c && window.supabase && window.supabase.createClient) _c = window.supabase.createClient(SU, SK);
    return _c;
  }
  async function me() {
    var c = client(); if (!c) return null;
    var s = await c.auth.getSession(); var u = s && s.data && s.data.session && s.data.session.user; if (!u) return null;
    var info = null;
    try { var cached = sessionStorage.getItem('userInfo'); if (cached) { var ci = JSON.parse(cached); if (ci && ci.auth_user_id === u.id) info = ci; } } catch (e) {}
    if (!info) { var r = await c.from('users').select('name, department, process, user_type').eq('auth_user_id', u.id).single(); info = r.data || {}; }
    return { uid: u.id, name: info.name || '', dept: info.department || info.process || '', user_type: info.user_type || '' };
  }

  // ── 사진 축소 (긴 변 1280px, JPEG 0.8, 2MB 제한) — 파일·카메라·붙여넣기·화면 캡처 모두 이 함수 하나를 거침 ──
  var shotBlob = null;
  function clearShot() {
    shotBlob = null;
    var prev = document.getElementById('fbw-prev'); prev.style.display = 'none'; prev.src = '';
    document.getElementById('fbw-rm').classList.remove('on');
    document.getElementById('fbw-file').value = ''; document.getElementById('fbw-cam').value = '';
  }
  function setShotFromCanvas(cv) {
    cv.toBlob(function (b) {
      if (!b) { msg(t('capFail'), 'err'); return; }
      if (b.size > 2 * 1024 * 1024) { msg(t('tooBig'), 'err'); clearShot(); return; }
      shotBlob = b;
      var prev = document.getElementById('fbw-prev'); prev.src = cv.toDataURL('image/jpeg', 0.6); prev.style.display = 'block';
      document.getElementById('fbw-rm').classList.add('on');
    }, 'image/jpeg', 0.8);
  }
  function shrinkToCanvas(src, w, h) {   // src: Image 또는 canvas
    var max = 1280, k = Math.min(1, max / Math.max(w, h));
    var cv = document.createElement('canvas'); cv.width = Math.round(w * k); cv.height = Math.round(h * k);
    cv.getContext('2d').drawImage(src, 0, 0, cv.width, cv.height);
    return cv;
  }
  function setShotFromFile(f) {
    if (!f || !/^image\//.test(f.type || '')) return;
    var img = new Image(); var url = URL.createObjectURL(f);
    img.onload = function () { var cv = shrinkToCanvas(img, img.width, img.height); URL.revokeObjectURL(url); setShotFromCanvas(cv); };
    img.onerror = function () { URL.revokeObjectURL(url); msg(t('capFail'), 'err'); };
    img.src = url;
  }
  function onFile(e) { var f = e.target.files && e.target.files[0]; if (f) setShotFromFile(f); }
  // Ctrl+V: 모달이 열려 있을 때 클립보드의 이미지(PC 캡처 도구 결과)를 첨부
  function onPaste(e) {
    if (!ov.classList.contains('show') || document.getElementById('fbw-new').style.display === 'none') return;
    var items = e.clipboardData && e.clipboardData.items; if (!items) return;
    for (var i = 0; i < items.length; i++) {
      if (items[i].kind === 'file' && /^image\//.test(items[i].type)) {
        var f = items[i].getAsFile(); if (!f) continue;
        e.preventDefault(); setShotFromFile(f); msg(t('pasted'), 'ok'); return;
      }
    }
  }
  // 🖥 이 화면 캡처: html2canvas(vendor, 처음 누를 때만 로드) 로 현재 페이지를 그림 → 같은 축소 경로. 모달은 잠시 숨기고 찍음
  var _h2cLoading = null;
  function loadH2C() {
    if (window.html2canvas) return Promise.resolve();
    if (_h2cLoading) return _h2cLoading;
    _h2cLoading = new Promise(function (res, rej) {
      var sc = document.createElement('script'); sc.src = 'vendor/html2canvas-1.4.1.min.js';
      sc.onload = function () { window.html2canvas ? res() : rej(new Error('html2canvas')); }; sc.onerror = function () { _h2cLoading = null; rej(new Error('vendor/html2canvas 로드 실패')); };
      document.head.appendChild(sc);
    });
    return _h2cLoading;
  }
  async function captureScreen() {
    var b = document.getElementById('fbw-bshot'); b.disabled = true; msg(t('capturing'), 'ok');
    try {
      await loadH2C();
      ov.classList.remove('show');
      await new Promise(function (r) { setTimeout(r, 120); });   // 모달이 사라진 뒤 그리기
      var vw = document.documentElement.clientWidth, vh = document.documentElement.clientHeight;
      var full = await window.html2canvas(document.documentElement, {
        x: window.scrollX, y: window.scrollY, width: vw, height: vh, windowWidth: vw, windowHeight: vh,   // 지금 보이는 영역만
        scale: Math.min(1, 1280 / Math.max(vw, vh)), useCORS: true, logging: false, backgroundColor: '#ffffff',
        ignoreElements: function (n) { return n.id === 'fbw-ov' || n.id === 'fbw-btn'; }
      });
      ov.classList.add('show');
      setShotFromCanvas(shrinkToCanvas(full, full.width, full.height));
      msg('', '');
    } catch (e) { ov.classList.add('show'); msg(t('capFail') + ' (' + (e.message || e) + ')', 'err'); }
    b.disabled = false;
  }

  // ── 전송 ──
  async function send() {
    var txt = document.getElementById('fbw-txt').value.trim();
    if (!txt) { msg(t('needContent'), 'err'); return; }
    var b = document.getElementById('fbw-send'); b.disabled = true; b.textContent = t('sending'); msg('', '');
    try {
      var u = await me(); if (!u) throw new Error(t('notLogin'));
      var c = client();
      var path = null;
      if (shotBlob) {
        path = new Date().toISOString().slice(0, 10) + '/' + u.uid.slice(0, 8) + '-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.jpg';
        var up = await c.storage.from(BUCKET).upload(path, shotBlob, { contentType: 'image/jpeg', upsert: false });
        if (up.error) throw new Error('screenshot: ' + up.error.message);
      }
      var ins = await c.from('feedback').insert({
        reporter_uid: u.uid, reporter_name: u.name, reporter_dept: u.dept, source: SOURCE,
        page: PAGE, page_title: (document.title || '').replace(/\s*[-·|]\s*HKHT.*$/, ''),
        category: document.getElementById('fbw-cat').value, content: txt, screenshot: path
      });
      if (ins.error) throw new Error(ins.error.message);
      document.getElementById('fbw-txt').value = ''; clearShot();
      msg(t('done'), 'ok');
    } catch (e) { msg(t('fail') + (e.message || e), 'err'); }
    b.disabled = false; b.textContent = t('submit');
  }

  // ── 내 요청 ──
  async function loadMine() {
    var box = document.getElementById('fbw-mine'); box.innerHTML = '<div style="color:#888;font-size:12px">...</div>';
    try {
      var u = await me(); if (!u) { box.innerHTML = '<div class="fbw-msg err">' + esc(t('notLogin')) + '</div>'; return; }
      var r = await client().from('feedback').select('id, created_at, page, category, content, status, admin_reply, replied_at, status_changed_at, reply_seen_at, screenshot').eq('reporter_uid', u.uid).order('created_at', { ascending: false }).limit(30);
      if (r.error) throw new Error(r.error.message);
      if (!r.data || !r.data.length) { box.innerHTML = '<div style="color:#888;font-size:12.5px;text-align:center;padding:20px">' + esc(t('noMine')) + '</div>'; return; }
      // v7 스레드 메시지
      var byFb = {};
      try {
        var mr = await client().from('feedback_messages').select('id, feedback_id, created_at, author_type, author_name, body').in('feedback_id', r.data.map(function (x) { return x.id; })).order('created_at', { ascending: true });
        if (!mr.error) (mr.data || []).forEach(function (m) { (byFb[m.feedback_id] = byFb[m.feedback_id] || []).push(m); });
      } catch (e) {}
      var h = '';
      r.data.forEach(function (x) {
        var s = STATUS[x.status] || STATUS['접수'];
        var nw = isUnseen(x) ? '<span class="fbw-new">NEW</span>' : '';   // v6
        var msgs = byFb[x.id] || [];
        var thread = msgs.length ? '<div class="fbw-thread">' + msgs.map(function (m) {
          var mine = m.author_type === 'reporter';
          var who = mine ? t('me') : (m.author_type === 'claude' ? 'Claude' : (m.author_type === 'master' ? '대표' : (m.author_name || t('reply'))));
          return '<div class="fbw-bub ' + (mine ? 'me' : 'them') + (m.author_type === 'master' ? ' master' : '') + '"><small>' + esc(who) + ' · ' + esc(fmtLocal(m.created_at)) + '</small>' + esc(m.body) + '</div>';
        }).join('') + '</div>' : '';
        var replyBox = (x.status === '확인완료') ? '' : '<div class="fbw-replybox"><textarea placeholder="' + esc(t('replyPh')) + '" data-fb="' + x.id + '"></textarea><button type="button" onclick="window.__fbwReply(' + x.id + ', this)">' + esc(t('replyBtn')) + '</button></div>';
        h += '<div class="fbw-item"><div class="top"><span>#' + x.id + nw + ' · ' + esc((x.created_at || '').slice(0, 10)) + ' · ' + esc(x.page || '') + ' · ' + esc(x.category) + '</span><span class="fbw-st" style="color:' + s.c + ';background:' + s.bg + '">' + esc(s[LANG] || s.ko) + '</span></div>'
           + '<div class="txt">' + esc(x.content) + '</div>'
           + (x.screenshot ? '<div style="margin-top:4px"><a href="' + SU + '/storage/v1/object/public/' + BUCKET + '/' + esc(x.screenshot) + '" target="_blank" style="font-size:11px;color:#243bb2">📎 screenshot</a></div>' : '')
           + (msgs.length ? thread : '<div class="rep"><span style="color:#999">' + esc(t('noReply')) + '</span></div>') + replyBox + '</div>';   // v7: 스레드 (구 admin_reply 는 002 에서 메시지로 이관됨)
      });
      box.innerHTML = h;
    } catch (e) { box.innerHTML = '<div class="fbw-msg err">' + esc(e.message || e) + '</div>'; }
  }

  function fmtLocal(iso) { var d = new Date(iso || ''); if (isNaN(d)) return ''; var z = function (n) { return String(n).padStart(2, '0'); }; return z(d.getMonth() + 1) + '-' + z(d.getDate()) + ' ' + z(d.getHours()) + ':' + z(d.getMinutes()); }
  // v7 요청자 답글: 메시지 저장 → 문의 상태 '접수'(Claude inbox 로) → 읽음 갱신
  window.__fbwReply = async function (fbId, btn) {
    var ta = btn.parentNode.querySelector('textarea'); var body = (ta.value || '').trim();
    if (!body) { ta.focus(); return; }
    btn.disabled = true;
    try {
      var u = await me(); if (!u) throw new Error(t('notLogin'));
      var ins = await client().from('feedback_messages').insert({ feedback_id: fbId, author_type: 'reporter', author_uid: u.uid, author_name: u.name, body: body }).select('id');
      if (ins.error) throw new Error(ins.error.message);
      if (!ins.data || !ins.data.length) throw new Error('권한 확인');
      var up = await client().from('feedback').update({ status: '접수', reply_seen_at: new Date().toISOString() }).eq('id', fbId).select('id');
      if (up.error) console.warn('feedback status', up.error);
      ta.value = '';
      toast('✉️ ' + t('replySent'), '', null);
      await loadMine(); loadUserUnseen(true);
    } catch (e) { alert((e && e.message) || e); }
    btn.disabled = false;
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
