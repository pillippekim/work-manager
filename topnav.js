/* ===== HKHT 상단 메뉴 — topnav.js (work-manager · project-moon 두 저장소 동일 파일) =====
 * 리디자인 1차 (2026-12-16, REDESIGN_PHASE1.md 2·3·6절)
 *  · <header id="topnav"></header> 에 상단바를 그린다. 현장 프로그램은 <header id="topnav" data-field> → 공정 탭 줄.
 *  · 메뉴 정의는 menu.js(HKHT_MENU), 권한 판정은 auth_guard.js(canShowMenuLink) — 이 파일은 그리기·즐겨찾기·서랍만.
 *  · ★ 즐겨찾기 / ★ 나의 공정: users.favorites · users.my_processes (DB, 기기 공통). 저장은 rpc set_my_prefs (본인 행 두 열만).
 *  · 되돌리기: localStorage.hkht_menu_legacy = '1' 이면 예전 사이드바(sidebar.css/js)를 그린다 (2주 뒤 삭제 예정).
 *  · 의존: window.supabase(vendor), agClient()(auth_guard), menu.js. 없으면 그릴 수 있는 만큼만 그린다.
 *  · 2026-12-21 전자결재 알림 1단계(대표님): rpc hkht_appr_counts(DB 008) 로 '결재할 N · 참조 새 N · 내 신청 결과 N' 을 5분마다 세어
 *    포털은 오른쪽 묶음 📋 전자결재 배지, 현장은 전자결재 탭 배지에 합계를 보이고, 늘면 토스트 1회(누르면 결재·보고함/전자결재). 읽음은 그 페이지가 rpc hkht_appr_seen 으로.
 *    페이지가 window.hkhtApprRefresh() 를 부르면 즉시 다시 센다. 008 전(함수 없음)이면 현장 탭은 예전 '내 신청 대기 N' 으로.
 */
(function () {
  var LEGACY_KEY = 'hkht_menu_legacy';
  var OLD_FAV_KEY = 'hkht_portal_favs';
  var CACHE_KEY = 'hkht_tn_user';          // 현장 프로그램용 사용자 캐시 (포털은 sessionStorage.userInfo)
  var FIELD_PROCS = ['도포', '성형', '2차가류', '쇼트', '사상', '조립', '검사', '포장'];
  var STAR_SVG = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/></svg>';
  var BURGER_SVG = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';

  var state = { user: null, perms: null, favs: null, myProcs: null, workerProcs: null, favEditing: false, favAdding: false, ready: false };
  var header = null, isField = false, REPO = 'wm';

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function qs(sel, root) { return (root || document).querySelector(sel); }
  function qsa(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function pageName() { return (location.pathname.split('/').pop() || 'index.html').split('?')[0].split('#')[0] || 'index.html'; }
  function isCoarse() { try { return window.matchMedia('(pointer:coarse)').matches; } catch (e) { return false; } }
  function client() {
    try { if (typeof window.agClient === 'function') return window.agClient(); } catch (e) {}
    try { if (typeof db !== 'undefined' && db && typeof db.from === 'function') return db; } catch (e) {}          // 현장 홈(index/pm_index): 페이지의 db 클라이언트
    try { if (typeof supabase !== 'undefined' && supabase && typeof supabase.from === 'function') return supabase; } catch (e) {}
    return null;
  }
  function legacyOn() { try { return localStorage.getItem(LEGACY_KEY) === '1'; } catch (e) { return false; } }

  // ── 사용자 ──
  function readCachedUser() {
    try { var s = sessionStorage.getItem('userInfo'); if (s) return JSON.parse(s); } catch (e) {}
    try { var t = sessionStorage.getItem(CACHE_KEY); if (t) return JSON.parse(t); } catch (e) {}
    return null;
  }
  function readPerms() { try { return JSON.parse(sessionStorage.getItem('userPerms') || 'null'); } catch (e) { return null; } }
  function cacheUserPatch(patch) {
    try {
      var k = sessionStorage.getItem('userInfo') ? 'userInfo' : CACHE_KEY;
      var u = JSON.parse(sessionStorage.getItem(k) || 'null') || state.user || {};
      for (var p in patch) u[p] = patch[p];
      sessionStorage.setItem(k, JSON.stringify(u));
    } catch (e) {}
  }
  async function fetchUserFromDb() {
    var c = client(); if (!c) return null;
    try {
      var s = await c.auth.getSession();
      var uid = s && s.data && s.data.session && s.data.session.user && s.data.session.user.id;
      if (!uid) return null;
      var r = await c.from('users').select('*').eq('auth_user_id', uid).single();
      if (r.error || !r.data) return null;
      try { sessionStorage.setItem(CACHE_KEY, JSON.stringify(r.data)); } catch (e) {}
      return r.data;
    } catch (e) { return null; }
  }
  // 즐겨찾기·나의 공정은 DB 값이 기준(기기 공통) — 캐시가 오래됐을 수 있어 매 페이지 한 번 가볍게 다시 읽는다
  async function fetchPrefs() {
    var c = client(); if (!c || !state.user) return null;
    try {
      var r = await c.from('users').select('favorites,my_processes').eq('auth_user_id', state.user.auth_user_id).maybeSingle();
      if (r.error || !r.data) return null;
      return r.data;
    } catch (e) { return null; }
  }
  async function savePrefs(patch) {
    var c = client(); if (!c) return false;
    try {
      var args = { p_favorites: patch.favorites === undefined ? null : patch.favorites, p_my_processes: patch.my_processes === undefined ? null : patch.my_processes };
      var r = await c.rpc('set_my_prefs', args);
      if (r.error) { console.warn('set_my_prefs 실패', r.error); return false; }
      if (r.data === 0) { console.warn('set_my_prefs: 반영 0건'); return false; }
      cacheUserPatch(patch);
      return true;
    } catch (e) { console.warn('set_my_prefs 예외', e); return false; }
  }
  // 포털 홈: 로그인 직후 한 번 page_permissions 를 최신으로 (예전 index.html 자체 처리 → menu.js/topnav 로 이전)
  async function refreshPermsOnHome() {
    if (REPO !== 'wm' || pageName() !== 'index.html') return;
    if (!state.user || state.user.user_type === 'super' || state.user.process === '모니터') return;
    var c = client(); if (!c) return;
    try {
      var pr = await c.from('page_permissions').select('perms').eq('emp_code', state.user.emp_code).maybeSingle();
      if (pr.error) return;
      var perms = (pr.data && pr.data.perms) ? pr.data.perms : null;
      sessionStorage.setItem('userPerms', JSON.stringify(perms));
      if (JSON.stringify(perms) !== JSON.stringify(state.perms)) { state.perms = perms; renderMenu(); }
    } catch (e) {}
  }

  // ── 즐겨찾기 ──
  function favList() { return Array.isArray(state.favs) ? state.favs : []; }
  function favHas(id) { return favList().some(function (f) { return f.id === id; }); }
  function allowedItemMap() {
    var map = {};
    var tree = window.hkhtBuildMenu(state.user, state.perms);
    tree.forEach(function (g) { g.items.forEach(function (it) { if (it.children) it.children.forEach(function (c) { map[c.id] = c.allowed; }); else map[it.id] = it.allowed; }); });
    return map;
  }
  function normalizeFavs(arr) {
    // id 기준으로 현재 메뉴의 최신 문구·주소로 교정, 메뉴에 없는 항목 제거
    var out = [], seen = {};
    (arr || []).forEach(function (f) {
      var id = f && f.id; if (!id || seen[id]) return;
      var it = window.hkhtFindItem(id); if (!it) return;
      seen[id] = true; out.push({ id: it.id, label: it.label, href: it.href });
    });
    return out;
  }
  function migrateOldFavs() {
    // 예전 홈 즐겨찾기(localStorage.hkht_portal_favs: {icon,name,url}) → 메뉴 항목 id 로 (주소 기준)
    var old = null; try { old = JSON.parse(localStorage.getItem(OLD_FAV_KEY) || 'null'); } catch (e) {}
    if (!Array.isArray(old) || !old.length) return [];
    var all = window.hkhtAllItems(), out = [];
    old.forEach(function (o) {
      var url = window.hkhtPageName(o && o.url);
      var isPm = /project-moon/.test(String(o && o.url));
      for (var i = 0; i < all.length; i++) {
        var it = all[i];
        if (window.hkhtPageName(it.href) === url && (/project-moon/.test(it.href) === isPm)) { out.push({ id: it.id }); break; }
      }
    });
    return normalizeFavs(out);
  }
  async function initFavs() {
    if (!state.user) return;
    var fresh = await fetchPrefs();
    var dbFavs = fresh ? fresh.favorites : state.user.favorites;
    var dbProcs = fresh ? fresh.my_processes : state.user.my_processes;
    if (fresh) cacheUserPatch({ favorites: fresh.favorites, my_processes: fresh.my_processes });
    state.myProcs = Array.isArray(dbProcs) ? dbProcs : [];
    if (Array.isArray(dbFavs) && dbFavs.length) {
      state.favs = normalizeFavs(dbFavs);
    } else if (fresh && !sessionStorage.getItem('hkht_fav_seeded')) {
      // 비어 있을 때만 한 번: 예전 홈 즐겨찾기 → 없으면 부서별 기본값 (허용된 것만)
      var allow = allowedItemMap();
      var seed = migrateOldFavs();
      if (!seed.length && isField) {   // 12/18 플랜 D: 현장 즐겨찾기 기본값 = 나의 공정 작업일지 (예전 ★ 나의 공정 탭 역할)
        var mineP = effectiveProcs(false);
        seed = normalizeFavs(fieldItems().procs.filter(function (it) { return mineP.indexOf(it.process) !== -1; }).map(function (it) { return { id: it.id }; }));
      }
      if (!seed.length) seed = normalizeFavs(window.hkhtDefaultFavIds(state.user).map(function (id) { return { id: id }; }));
      seed = seed.filter(function (f) { return allow[f.id] !== false; });
      state.favs = seed;
      try { sessionStorage.setItem('hkht_fav_seeded', '1'); } catch (e) {}
      if (seed.length) await savePrefs({ favorites: seed });
    } else {
      state.favs = normalizeFavs(dbFavs || []);
    }
    renderFavs(); renderPageStar(); renderFieldTabs(); emitFavChange();
  }
  async function setFavs(list) {
    state.favs = normalizeFavs(list);
    renderFavs(); renderPageStar(); emitFavChange();
    var ok = await savePrefs({ favorites: state.favs });
    if (!ok) toast('즐겨찾기를 저장하지 못했어요 (새로고침 후 다시 시도)');
    return ok;
  }
  function toggleFav(id) {
    var it = window.hkhtFindItem(id); if (!it) return;
    var list = favList().slice();
    if (favHas(id)) list = list.filter(function (f) { return f.id !== id; });
    else list.push({ id: it.id, label: it.label, href: it.href });
    setFavs(list);
  }
  var favListeners = [];
  function emitFavChange() { favListeners.forEach(function (fn) { try { fn(favList()); } catch (e) {} }); }
  window.hkhtFavs = {
    list: favList, has: favHas, toggle: toggleFav, set: setFavs,
    onChange: function (fn) { favListeners.push(fn); if (state.favs) { try { fn(favList()); } catch (e) {} } },
    items: function () { var allow = allowedItemMap(); return window.hkhtAllItems().filter(function (it) { return allow[it.id] !== false; }); }
  };

  function toast(msg, href) {   // href 가 있으면 누르면 이동 (전자결재 알림)
    var t = document.getElementById('tn-toast');
    if (!t) { t = document.createElement('div'); t.id = 'tn-toast'; t.setAttribute('style', 'position:fixed;left:50%;bottom:28px;transform:translateX(-50%);background:#1e293b;color:#fff;padding:10px 16px;border-radius:10px;font-size:13px;z-index:999;box-shadow:0 8px 24px rgba(0,0,0,.2);font-family:inherit;max-width:92vw'); document.body.appendChild(t); }
    t.textContent = msg; t.style.display = 'block'; t.style.cursor = href ? 'pointer' : ''; t.onclick = href ? function () { location.href = href; } : null;
    clearTimeout(t._h); t._h = setTimeout(function () { t.style.display = 'none'; }, href ? 8000 : 4000);
  }

  // ── 그리기: 상단바 뼈대 ──
  function roleLabel(u) { if (!u) return ''; return u.user_type === 'super' ? '마스터' : (u.department || u.process || (u.user_type === 'admin' ? '관리자' : '작업자')); }
  function dateStr() { var n = new Date(), d = ['일', '월', '화', '수', '목', '금', '토']; return n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0') + '-' + String(n.getDate()).padStart(2, '0') + ' (' + d[n.getDay()] + ')'; }
  function homeHref() { return REPO === 'wm' ? 'index.html' : 'index.html'; }

  // ── 2026-12-21 사장님: 언어 선택은 상단바 한 자리(현장만) + 상단 메뉴 글자 번역 — hkht-ops FIELD_TOPNAV_PLAN_D.md 6절 · 용어 I18N_GLOSSARY.md 1절. 포털(wm)은 항상 한국어 ──
  var LANGS = [{ code: 'ko', flag: '🇰🇷', name: '한국어', short: 'KO' }, { code: 'en', flag: '🇬🇧', name: 'English', short: 'EN' }, { code: 'id', flag: '🇮🇩', name: 'Bahasa Indonesia', short: 'ID' }];
  if (window.HKHT_LANG_VI !== false) LANGS.push({ code: 'vi', flag: '🇻🇳', name: 'Tiếng Việt', short: 'VI' });   // 2026-12-22 크로스(사장님 12/22 '진행'): i18n.js 가 vi 사전을 갖춰 기본 켬 — 스크립트 순서(topnav.js 가 i18n.js 보다 앞인 페이지)·i18n.js 없는 조회 페이지와 무관하게 vi 를 인정, 글자는 TN_I18N vi 없으면 영어. 끄려면 topnav.js 앞에서 window.HKHT_LANG_VI = false
  function lang() { if (!isField) return 'ko'; try { var l = localStorage.getItem('hkht_lang') || 'ko'; return LANGS.some(function (x) { return x.code === l; }) ? l : 'ko'; } catch (e) { return 'ko'; } }
  // 상단바 글자 사전 — 영어(12/18) + 인니·베트남(12/22 사장님: 로그인·홈·상단바 네 언어, 현지 직원 검토 전). 없는 언어는 영어로
  var TN_I18N = {
    '언어': { en: 'Language', id: 'Bahasa', vi: 'Ngôn ngữ' }, '현장': { en: 'Field', id: 'Lapangan', vi: 'Hiện trường' }, '포털': { en: 'Portal', id: 'Portal', vi: 'Cổng' }, '개선 요청': { en: 'Feedback', id: 'Masukan', vi: 'Góp ý' },
    '즐겨찾기': { en: 'Favorites', id: 'Favorit', vi: 'Yêu thích' }, '기기 공통 저장': { en: 'Saved for all devices', id: 'Tersimpan di semua perangkat', vi: 'Lưu cho mọi thiết bị' }, '불러오는 중…': { en: 'Loading…', id: 'Memuat…', vi: 'Đang tải…' },
    '★ 를 눌러 자주 쓰는 화면을 넣어 보세요': { en: 'Press ★ to add screens you use often', id: 'Tekan ★ untuk menambah layar yang sering dipakai', vi: 'Nhấn ★ để thêm màn hình hay dùng' }, '▲▼ 순서 · ✕ 빼기': { en: '▲▼ order · ✕ remove', id: '▲▼ urutan · ✕ hapus', vi: '▲▼ thứ tự · ✕ bỏ' },
    '화면 제목 옆 ★ 로 넣고 빼요': { en: 'Add or remove with ★ next to the page title', id: 'Tambah/hapus dengan ★ di samping judul layar', vi: 'Thêm/bỏ bằng ★ cạnh tiêu đề màn hình' }, '추가 닫기': { en: 'Close', id: 'Tutup', vi: 'Đóng' }, '＋ 추가': { en: '＋ Add', id: '＋ Tambah', vi: '＋ Thêm' }, '완료': { en: 'Done', id: 'Selesai', vi: 'Xong' }, '편집': { en: 'Edit', id: 'Ubah', vi: 'Sửa' }, '추가됨': { en: 'Added', id: 'Ditambahkan', vi: 'Đã thêm' }, '권한 없음': { en: 'No permission', id: 'Tidak ada akses', vi: 'Không có quyền' },
    '공정': { en: 'Process', id: 'Proses', vi: 'Công đoạn' }, '공정 작업일지': { en: 'Process reports', id: 'Laporan proses', vi: 'Báo cáo công đoạn' }, '공정 흐름 순 · ★ 나의 공정': { en: 'Flow order · ★ my processes', id: 'Urutan alur · ★ proses saya', vi: 'Theo dòng chảy · ★ công đoạn của tôi' }, '{p} 공정은 권한이 없어요 (관리자에게 요청)': { en: 'No permission for {p} (ask your supervisor)', id: 'Tidak ada akses ke {p} (minta ke atasan)', vi: 'Không có quyền vào {p} (hỏi quản lý)' },
    '통합일지': { en: 'Combined', id: 'Gabungan', vi: 'Tổng hợp' }, '통합 작업일지': { en: 'Combined report', id: 'Laporan gabungan', vi: 'Báo cáo tổng hợp' }, '공정검사': { en: 'Patrol', id: 'Patroli', vi: 'Tuần tra' }, '공정검사 CHECK SHEET': { en: 'Patrol CHECK SHEET', id: 'CHECK SHEET patroli', vi: 'CHECK SHEET tuần tra' },
    '조회': { en: 'View', id: 'Lihat', vi: 'Tra cứu' }, '보기 전용': { en: 'View only', id: 'Hanya lihat', vi: 'Chỉ xem' }, '{p}는 {w}만 볼 수 있어요': { en: '{p}: {w} only', id: '{p}: hanya {w}', vi: '{p}: chỉ {w}' }, '관리자': { en: 'Admin', id: 'Admin', vi: 'Quản lý' },
    '모든 공정 · 날짜별': { en: 'All processes · by date', id: 'Semua proses · per tanggal', vi: 'Mọi công đoạn · theo ngày' }, '검사기준서 · 작업표준서': { en: 'Inspection & work standards', id: 'Standar inspeksi & kerja', vi: 'Tiêu chuẩn kiểm tra & làm việc' },
    '내 작업 기록': { en: 'My work log', id: 'Catatan kerja saya', vi: 'Nhật ký của tôi' }, '문서 조회': { en: 'Documents', id: 'Dokumen', vi: 'Tài liệu' }, '설비점검 조회': { en: 'Machine check records', id: 'Riwayat pemeriksaan mesin', vi: 'Lịch sử kiểm tra máy' }, '데이터 조회': { en: 'Data lookup', id: 'Lihat data', vi: 'Tra cứu dữ liệu' }, '공정검사 조회': { en: 'Inspection records', id: 'Riwayat inspeksi', vi: 'Lịch sử kiểm tra' },
    '전자결재': { en: 'Approvals', id: 'Persetujuan', vi: 'Phê duyệt' }, '대기': { en: 'Pending', id: 'Menunggu', vi: 'Chờ duyệt' },
    '성형': { en: 'Molding', id: 'Molding', vi: 'Ép khuôn' }, '재단': { en: 'Cutting', id: 'Pemotongan', vi: 'Cắt' }, '혼련': { en: 'Mixing', id: 'Mixing', vi: 'Trộn' }, '사상': { en: 'Finishing', id: 'Finishing', vi: 'Mài bavia' }, '조립': { en: 'Assembly', id: 'Perakitan', vi: 'Lắp ráp' }, '검사': { en: 'Inspection', id: 'Inspeksi', vi: 'Kiểm tra' }, '포장': { en: 'Packaging', id: 'Pengemasan', vi: 'Đóng gói' }, '쇼트': { en: 'Shot', id: 'Shot', vi: 'Phun bi' }, '2차가류': { en: 'Post-cure', id: 'Post-cure', vi: 'Lưu hóa 2' }, '도포': { en: 'Coating', id: 'Coating', vi: 'Phủ keo' }, '작업일지': { en: 'report', id: 'laporan', vi: 'báo cáo' },
    '작업자': { en: 'Worker', id: 'Pekerja', vi: 'Công nhân' }, '마스터': { en: 'Master', id: 'Master', vi: 'Master' }, '업무관리 포털 ↗': { en: 'Work portal ↗', id: 'Portal kerja ↗', vi: 'Cổng công việc ↗' }, '비밀번호 변경': { en: 'Change password', id: 'Ubah kata sandi', vi: 'Đổi mật khẩu' }, '새 메뉴로 돌아가기': { en: 'Back to new menu', id: 'Kembali ke menu baru', vi: 'Về menu mới' }, '이전 메뉴 보기': { en: 'Show old menu', id: 'Lihat menu lama', vi: 'Xem menu cũ' }, '로그아웃': { en: 'Log out', id: 'Keluar', vi: 'Đăng xuất' },
    '★ 나의 공정 — 탭 줄 맨 앞에 고정': { en: '★ My processes — pinned first', id: '★ Proses saya — disematkan di depan', vi: '★ Công đoạn của tôi — ghim đầu' }, '저장': { en: 'Save', id: 'Simpan', vi: 'Lưu' }, '← 돌아가기': { en: '← Back', id: '← Kembali', vi: '← Quay lại' }, '나의 공정을 저장했어요': { en: 'My processes saved', id: 'Proses saya tersimpan', vi: 'Đã lưu công đoạn của tôi' }, '저장하지 못했어요': { en: 'Could not save', id: 'Gagal menyimpan', vi: 'Không lưu được' }, '권한이 없어요': { en: 'No permission', id: 'Tidak ada akses', vi: 'Không có quyền' }, '공정순회': { en: 'Patrol', id: 'Patroli', vi: 'Tuần tra' }, '비밀번호': { en: 'Password', id: 'Kata sandi', vi: 'Mật khẩu' }
  };
  function L(s) { var l = lang(); if (l === 'ko' || s == null) return s; var m = TN_I18N[s]; if (m) return m[l] || m.en || s; var p = /^(.+) 작업일지$/.exec(s); return p ? procReport(p[1]) : s; }
  function procReport(proc) { var l = lang(), w = L('작업일지'); return (l === 'id' || l === 'vi') ? w.charAt(0).toUpperCase() + w.slice(1) + ' ' + L(proc) : L(proc) + ' ' + w; }   // 12/22: 인니·베트남 어순   // '검사 작업일지'(즐겨찾기 이름) → 'Inspection report'
  function setLang(code) {
    try { if (typeof window.setLanguage === 'function') window.setLanguage(code); else localStorage.setItem('hkht_lang', code); } catch (e) { try { localStorage.setItem('hkht_lang', code); } catch (e2) {} }
    setTimeout(function () { location.reload(); }, 150);   // i18n.js setLanguage 의 users.language 저장(비동기)에 잠깐 틈
  }
  function langItemHtml() {
    var cur = lang(), cl = LANGS.filter(function (x) { return x.code === cur; })[0] || LANGS[0];
    var h = '<div class="tn-item tn-fitem tn-langitem" id="tn-langitem"><button type="button" class="tn-fb tn-langbtn" data-act="toggle" aria-haspopup="true" title="' + esc(L('언어')) + '"><span class="tn-fbico" aria-hidden="true">🌐</span><span class="tn-lbl">' + esc(cl.short) + '</span></button>';
    h += '<div class="tn-dd tn-langdd"><div class="tn-ph">' + esc(L('언어')) + '<span>' + (cur === 'ko' ? 'Language' : '언어') + '</span></div>';
    LANGS.forEach(function (x) { h += '<a href="#" class="' + (x.code === cur ? 'on' : '') + '" data-act="lang" data-lang="' + x.code + '"><span class="tn-ico">' + x.flag + '</span>' + esc(x.name) + (x.code === cur ? '<span class="tn-ar">✓</span>' : '') + '</a>'; });
    return h + '</div></div>';
  }
  function drawerLangHtml() {
    var cur = lang(), h = '<div class="tn-dlang">';
    LANGS.forEach(function (x) { h += '<button type="button" class="tn-dlangbtn' + (x.code === cur ? ' on' : '') + '" data-act="lang" data-lang="' + x.code + '">' + x.flag + ' ' + esc(x.name) + '</button>'; });
    return h + '</div>';
  }

  function renderShell() {
    var M = window.HKHT_MENU;
    var fbHref = REPO === 'wm' ? M.common.feedback : M.WM + M.common.feedback;
    var h = '<div class="tn-bar">';
    h += '<button type="button" class="tn-burger" aria-label="메뉴 열기" data-act="drawer">' + BURGER_SVG + '</button>';   // 12/18 플랜 D: 현장도 ≤1023 은 ☰ 서랍
    h += '<a class="tn-logo" href="' + homeHref() + '"><img src="hkht_logo.png" alt="HKHT">' + (isField ? '<span class="tn-field-tag">' + esc(L('현장')) + '</span>' : '<span class="tn-brand">㈜한국하이테크</span>') + '</a>';
    if (isField) {
      h += '<nav class="tn-tabs" id="tn-tabs" aria-label="공정"></nav>';
    } else {
      h += '<nav class="tn-nav" id="tn-nav" aria-label="주 메뉴"></nav>';
    }
    h += '<div class="tn-right">';
    if (isField) h += langItemHtml();   // 12/21 사장님: 🌐 언어 — 오른쪽 묶음 맨 앞(현장만)
    if (REPO === 'pm') h += '<a class="tn-fb tn-portal" href="' + esc(M.WM + 'index.html') + '" title="업무관리 포털로"><span aria-hidden="true">🏠</span><span class="tn-lbl"> ' + esc(L('포털')) + '</span></a>';   // 12/16 사장님: 현장 → 포털 돌아가는 버튼
    if (REPO === 'wm') h += '<a class="tn-fb tn-fieldlink" href="' + esc(M.PM + 'index.html') + '" title="현장 작업일지 프로그램으로"><span aria-hidden="true">📝</span><span class="tn-lbl"> 현장</span></a>';   // 12/17 사장님: 포털 → 현장 바로가기 (현장의 '🏠 포털' 과 짝)
    if (REPO === 'wm') h += '<a class="tn-fb tn-appr" id="tn-appr" href="my_requests.html" title="전자결재"><span class="tn-fbico" aria-hidden="true">📋</span><span class="tn-lbl">전자결재</span><span class="tn-badge" style="display:none"></span></a>';   // 2026-12-21 알림 1단계: 결재할·참조 새·내 신청 결과 합계
    h += '<a class="tn-fb" href="' + esc(fbHref) + '"' + (REPO === 'pm' ? ' target="_blank" rel="noopener"' : '') + '><span class="tn-fbico" aria-hidden="true">💬</span><span class="tn-lbl">' + esc(L('개선 요청')) + '</span><span class="tn-badge" id="sb-fb-cnt" style="display:none"></span></a>';
    if (!isField) h += '<span class="tn-date">' + dateStr() + '</span>';
    h += '<div class="tn-user" id="tn-user"></div>';
    h += '</div></div>';
    header.innerHTML = h;
    header.setAttribute('data-tn', '1');
    renderUser();
  }

  function renderUser() {
    var box = qs('#tn-user', header); if (!box) return;
    var u = state.user;
    if (!u) { box.innerHTML = ''; return; }
    if (!isField) setTimeout(renderApprCount, 0);   // 포털 배지 (현장은 renderFieldTabs → renderReqCount)
    var name = u.name || '-';
    var h = '<button type="button" class="tn-chip" data-act="user" aria-haspopup="true"><span class="tn-avatar">' + esc(name.charAt(0)) + '</span><span><span class="tn-uname">' + esc(name) + '</span> <span class="tn-urole">' + esc(L(roleLabel(u))) + '</span></span><span class="tn-caret">▾</span></button>';
    h += '<div class="tn-dd"><div class="tn-uhead">' + esc(name) + ' · ' + esc(L(roleLabel(u))) + '</div>';
    if (REPO === 'pm') h += '<button type="button" data-act="go" data-href="' + esc(window.HKHT_MENU.WM + 'index.html') + '">' + esc(L('업무관리 포털 ↗')) + '</button>';
    h += '<button type="button" data-act="go" data-href="' + esc(REPO === 'pm' ? 'change_password.html' : window.HKHT_MENU.PM + 'change_password.html') + '">' + esc(L('비밀번호 변경')) + '</button>';
    h += '<button type="button" data-act="legacy">' + esc(L(legacyOn() ? '새 메뉴로 돌아가기' : '이전 메뉴 보기')) + '</button>';
    h += '<div class="tn-hr"></div><button type="button" class="tn-logout" data-act="logout">' + esc(L('로그아웃')) + '</button></div>';
    box.innerHTML = h;
  }

  // ── 그리기: 1단·펼침 (포털) ──
  function renderMenu() {
    var nav = qs('#tn-nav', header); if (!nav) return;
    var tree = window.hkhtBuildMenu(state.user, state.perms);
    var cur = window.hkhtCurrent();
    var h = '';
    // ★ 즐겨찾기
    h += '<div class="tn-item tn-favitem" id="tn-favitem"><button type="button" class="tn-top tn-favbtn" data-act="toggle" aria-haspopup="true">' + STAR_SVG + esc(L('즐겨찾기')) + ' <span class="tn-caret">▾</span></button><div class="tn-dd tn-favdd" id="tn-favdd"></div></div>';
    tree.forEach(function (g) {
      if (!g.visible) return;
      var isOn = cur.group === g.id;
      var single = (g.items.length === 1 && !g.items[0].children && !g.items[0].hidden);
      if (single) {
        var it0 = g.items[0];
        h += '<div class="tn-item' + (isOn ? ' on' : '') + '"><a class="tn-top' + (it0.allowed ? '' : ' off') + '" href="' + esc(it0.href) + '">' + esc(g.label) + '</a></div>';
        return;
      }
      h += '<div class="tn-item' + (isOn ? ' on' : '') + '" data-group="' + g.id + '"><button type="button" class="tn-top" data-act="toggle" aria-haspopup="true">' + esc(g.label) + ' <span class="tn-caret">▾</span></button><div class="tn-dd">';
      g.items.forEach(function (it) {
        if (it.hidden) return;
        if (it.children) {
          h += '<div class="tn-subwrap"><div class="tn-sub' + (it.allowed ? '' : ' off') + '"><span class="tn-ico">' + esc(it.icon) + '</span>' + esc(it.label) + '<span class="tn-ar">▸</span></div><div class="tn-dd2">';
          it.children.forEach(function (c) { if (c.hidden) return; h += itemHtml(c, cur); });
          h += '</div></div>';
        } else {
          if (it.external) h += '<div class="tn-hr"></div>';
          h += itemHtml(it, cur);
        }
      });
      h += '</div></div>';
    });
    nav.innerHTML = h;
    renderFavs();
  }
  function itemHtml(it, cur) {
    var cls = (cur.id === it.id ? ' on' : '') + (it.allowed ? '' : ' off') + (it.external ? ' tn-ext' : '');
    return '<a class="' + cls.trim() + '" href="' + esc(it.href) + '"' + (it.external ? ' target="_blank" rel="noopener"' : '') + '><span class="tn-ico">' + esc(it.icon) + '</span>' + esc(it.label) + (favHas(it.id) ? '<span class="tn-ar" style="color:#b45309">★</span>' : '') + '</a>';
  }
  function renderFavs() {
    var dd = qs('#tn-favdd', header); if (!dd) return;
    var list = favList();
    var allow = state.user ? allowedItemMap() : {};
    var h = '', curId = window.hkhtCurrent().id;
    if (isField) h += '<div class="tn-ph">★ ' + esc(L('즐겨찾기')) + '<span>' + esc(L('기기 공통 저장')) + '</span></div>';   // 12/18 패널 일원화
    if (!state.favs) h += '<div class="tn-favempty">' + esc(L('불러오는 중…')) + '</div>';
    else if (!list.length) h += '<div class="tn-favempty">' + (isField ? esc(L('★ 를 눌러 자주 쓰는 화면을 넣어 보세요')) : '아직 즐겨찾기가 없어요.<br>페이지 제목 옆 ★ 을 누르면 여기에 담겨요.') + '</div>';
    list.forEach(function (f, i) {
      var off = allow[f.id] === false, cur = f.id === curId;
      h += '<div class="tn-favrow"><button type="button" class="tn-favmv" data-act="favup" data-i="' + i + '" title="위로">▲</button><button type="button" class="tn-favmv" data-act="favdn" data-i="' + i + '" title="아래로">▼</button>'
        + '<a class="' + (off ? 'off' : '') + (cur ? ' on' : '') + '" href="' + esc(f.href) + '"' + (/^https?:/.test(f.href) && REPO === 'wm' && /project-moon/.test(f.href) ? ' target="_blank" rel="noopener"' : '') + '>' + (isField ? '<span class="tn-cstar' + (cur ? ' cur' : '') + '">★</span>' : '') + esc(L(f.label)) + (off ? '<span class="tn-ar">' + esc(L('권한 없음')) + '</span>' : '') + '</a>'
        + '<button type="button" class="tn-favx" data-act="favdel" data-id="' + esc(f.id) + '" title="빼기">✕</button></div>';
    });
    h += '<div class="tn-favfoot"><span class="tn-favhint">' + esc(L(state.favEditing ? '▲▼ 순서 · ✕ 빼기' : (isField ? '화면 제목 옆 ★ 로 넣고 빼요' : '기기 공통 저장'))) + '</span><span><button type="button" data-act="favaddtoggle">' + esc(L(state.favAdding ? '추가 닫기' : '＋ 추가')) + '</button><button type="button" data-act="favedit">' + esc(L(state.favEditing ? '완료' : '편집')) + '</button></span></div>';
    // ＋ 추가: 허용된 메뉴 중 아직 없는 것 (묶음별)
    if (state.favAdding) {
      var items = window.hkhtAllItems().filter(function (it) { return it.id !== 'home' && allow[it.id] !== false; });
      var byGroup = {}, order = [];
      items.forEach(function (it) { if (!byGroup[it.groupLabel]) { byGroup[it.groupLabel] = []; order.push(it.groupLabel); } byGroup[it.groupLabel].push(it); });
      if (isField && order.indexOf('현장') > 0) { order.splice(order.indexOf('현장'), 1); order.unshift('현장'); }   // 12/18: 현장에서는 현장 묶음 먼저
      h += '<div class="tn-favadd">';
      order.forEach(function (g) {
        h += '<div class="tn-sub">' + esc(L(g)) + '</div>';
        byGroup[g].forEach(function (it) {
          var has = favHas(it.id);
          h += '<button type="button" class="tn-favadditem' + (has ? ' has' : '') + '" data-act="favadd" data-id="' + esc(it.id) + '"' + (has ? ' disabled' : '') + '><span class="tn-ico">' + esc(it.icon) + '</span>' + esc(L(it.label)) + (has ? '<span class="tn-ar">' + esc(L('추가됨')) + '</span>' : '<span class="tn-ar">＋</span>') + '</button>';
        });
      });
      h += '</div>';
    }
    dd.innerHTML = h;
    dd.classList.toggle('editing', state.favEditing);
  }
  // 페이지 제목(<h1>) 옆 ★ 토글
  function renderPageStar() {
    if (legacyOn()) return;
    var cur = window.hkhtCurrent();
    var old = qs('.tn-pagestar'); if (old) old.remove();
    if (!cur.id || cur.id === 'home' || !state.user) return;
    var h1 = qsa('h1').filter(function (el) { return !header.contains(el); })[0];
    if (!h1) return;
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'tn-pagestar' + (favHas(cur.id) ? ' on' : ''); b.innerHTML = '★';
    b.title = favHas(cur.id) ? '즐겨찾기에서 빼기' : '즐겨찾기에 넣기';
    b.setAttribute('aria-label', b.title);
    b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); toggleFav(cur.id); });
    h1.appendChild(b);
  }

  // ── 페이지 머리: 경로(묶음 › 하위) + 형제 탭 + 설명을 한 줄로 (2026-12-16 2차, 포털 .page-header 에 자동 삽입) ──
  function renderPageHead() {
    if (REPO !== 'wm' || legacyOn()) return;
    var ph = qs('.page-header'); if (!ph || ph.getAttribute('data-ph')) return;
    var cur = window.hkhtCurrent(); if (!cur.id || cur.id === 'home') return;
    var grp = null, parent = null;
    window.HKHT_MENU.groups.forEach(function (g) { g.items.forEach(function (it) {
      if (it.children) { it.children.forEach(function (c) { if (c.id === cur.id) { grp = g; parent = it; } }); }
      else if (it.id === cur.id) { grp = g; }
    }); });
    if (!grp) return;
    var row = qs('.header-row', ph), box = row ? row.firstElementChild : null, h1 = qs('h1', ph);
    if (!row || !box || !h1) return;
    box.classList.add('ph-title');
    if (!qs('.ph-crumb', ph)) {
      var crumb = document.createElement('span'); crumb.className = 'ph-crumb';
      crumb.textContent = grp.label + (parent ? ' › ' + parent.label : '') + ' ›';
      box.insertBefore(crumb, h1);
    }
    var after = box;   // 탭 → 설명 순으로 제목 상자 뒤에 끼운다
    if (parent && parent.children.length > 1) {
      var tree = window.hkhtBuildMenu(state.user, state.perms), kids = [];
      tree.forEach(function (g) { g.items.forEach(function (it) { if (it.id === parent.id && it.children) kids = it.children; }); });
      var tabs = kids.filter(function (k) { return !k.hidden && k.allowed; });
      if (tabs.length > 1) {
        var nav = document.createElement('nav'); nav.className = 'ph-tabs'; nav.setAttribute('aria-label', parent.label);
        nav.innerHTML = tabs.map(function (k) { return '<a class="ph-tab' + (k.id === cur.id ? ' on' : '') + '" href="' + esc(k.href) + '">' + esc(k.label.indexOf(parent.label + ' ') === 0 ? k.label.slice(parent.label.length + 1) : k.label) + (k.id === 'approvals' ? '<span class="ph-tabn" id="ph-apprn" style="display:none"></span>' : '') + '</a>'; }).join('');   // 2026-12-17: '금형 상세관리'→'상세관리', '공정검사 조회'→'조회'
        row.insertBefore(nav, after.nextSibling); after = nav;
      }
    }
    var sub = qs('.sub', box);
    if (sub) { sub.classList.add('ph-desc'); sub.classList.remove('sub'); row.insertBefore(sub, after.nextSibling); h1.title = sub.textContent.trim(); }
    ph.setAttribute('data-ph', '1');
    if (apprLast) showApprBadge(apprLast);   // 탭 배지에 이미 센 숫자 반영
  }

  // ── 그리기: 현장 공정 탭 줄 ──
  // 현장 홈(index/pm_index)엔 auth_guard 매트릭스가 없어 조회 4장의 규칙을 여기 한 벌 더 둔다 (auth_guard.js PAGE_PERMISSIONS 와 같게 유지)
  var FIELD_VIEW_PERMS = { 'docs_viewer.html': { admin: ['all'], worker: ['all'] }, 'safety_viewer.html': { admin: ['all'] }, 'data_viewer.html': { admin: ['all'], worker: [] }, 'inspection_round_viewer.html': { admin: ['all'], worker: ['공정순회'] } };
  function permOf(href) { var pa = (typeof PAGE_PERMISSIONS !== 'undefined') ? PAGE_PERMISSIONS[href] : null; return pa || FIELD_VIEW_PERMS[href] || null; }
  function fieldAllowed(it) {
    var u = state.user; if (!u) return true;
    if (u.user_type === 'super' || u.user_type === 'admin') {
      if (it.href === 'unified.html') return true;
      var pa = permOf(it.href);
      if (pa && u.user_type === 'admin' && !((pa.admin || []).indexOf('all') !== -1 || (pa.admin || []).indexOf(u.department) !== -1)) return false;
      return true;
    }
    if (it.href === 'unified.html') return !!u.use_unified;
    var perm = permOf(it.href);
    // 현장 홈(index/pm_index)은 auth_guard 가 없어 매트릭스가 없다 → 공정 탭은 공정 이름으로 판정(일지 페이지의 worker:[공정] 과 동일)
    if (!perm && it.process) return effectiveProcs(true).indexOf(it.process) !== -1;
    if (!perm) return true;
    var wk = perm.worker || [];
    if (wk.indexOf('all') !== -1) return true;
    var mine = effectiveProcs(true);
    return wk.some(function (p) { return mine.indexOf(p) !== -1; });
  }
  // 나의 공정: DB my_processes 가 비어 있으면 users.process + workers 공정 (기본값)
  function effectiveProcs(forPerm) {
    var u = state.user; if (!u) return [];
    if (!forPerm && Array.isArray(state.myProcs) && state.myProcs.length) return state.myProcs;
    var set = [];
    if (u.process && set.indexOf(u.process) === -1) set.push(u.process);
    (state.workerProcs || []).forEach(function (p) { if (set.indexOf(p) === -1) set.push(p); });
    return set;
  }
  async function loadWorkerProcs() {
    var u = state.user, c = client(); if (!u || !c || !u.name) return;
    try {
      var r = await c.from('workers').select('process').eq('name', u.name).eq('active', true);
      if (!r.error && Array.isArray(r.data)) { state.workerProcs = r.data.map(function (w) { return w.process; }); renderFieldTabs(); }
    } catch (e) {}
  }
  // 2026-12-18 플랜 D (FIELD_TOPNAV_PLAN_D.md, 사장님 확정): 탭 6개 고정 — ★즐겨찾기▾ · 공정▾(현재 공정 표시) · 통합일지 · 공정검사 · 조회▾ · 전자결재(대기 N). 더보기 없음.
  function fieldItems() { var F = window.HKHT_MENU.field; return { procs: F.filter(function (x) { return x.process && FIELD_PROCS.indexOf(x.process) !== -1; }), unified: F.filter(function (x) { return x.id === 'unified'; })[0], round: F.filter(function (x) { return x.id === 'inspection_round'; })[0], view: F.filter(function (x) { return x.id === 'view'; })[0], req: F.filter(function (x) { return x.eapproval; })[0] }; }
  function viewHint(it) {   // 조회 패널 오른쪽 작은 글자: 누가 볼 수 있나 (auth_guard PAGE_PERMISSIONS 기준)
    var perm = permOf(it.href); if (!perm) return '';
    var wk = perm.worker || []; if (wk.indexOf('all') !== -1) return '';
    return wk.length ? L('관리자') + ' · ' + wk.map(L).join('·') : L('관리자');
  }
  function curProcess() { var page = pageName(), it = fieldItems().procs.filter(function (x) { return x.href === page; })[0]; return it ? it.process : null; }
  function fieldHref(it) { return window.hkhtHref({ href: it.href, repo: it.repo || 'pm' }); }   // 12/18 사장님 발견: 현장 항목은 repo 기본값이 'pm' — hkhtHref 의 기본값('wm')을 그대로 쓰면 전자결재 탭이 포털로 갔음
  function tabLink(it, label, extraCls) { var page = pageName(), href = fieldHref(it); return '<a class="tn-tab' + (extraCls || '') + (page === window.hkhtPageName(href) && !/^https?:/.test(it.href) && (it.repo || 'pm') === REPO ? ' on' : '') + (fieldAllowed(it) ? '' : ' off') + '" href="' + esc(href) + '" title="' + esc(L(it.label)) + '">' + label + '</a>'; }
  function renderFieldTabs() {
    var nav = qs('#tn-tabs', header); if (!nav) return;
    var I = fieldItems(), page = pageName(), cp = curProcess(), h = '';
    // 1 ★ 즐겨찾기 ▾
    h += '<div class="tn-item tn-fitem tn-favitem" id="tn-favitem"><button type="button" class="tn-tab tn-favbtn" data-act="toggle" aria-haspopup="true">' + STAR_SVG + esc(L('즐겨찾기')) + ' <span class="tn-caret">▾</span></button><div class="tn-dd tn-favdd" id="tn-favdd"></div></div>';
    h += '<span class="tn-tabsep" aria-hidden="true"></span>';
    // 2 공정 ▾ (현재 공정을 탭 글자에 작게)
    var mineP = effectiveProcs(false);
    h += '<div class="tn-item tn-fitem tn-procitem' + (cp ? ' on' : '') + '"><button type="button" class="tn-tab" data-act="toggle" aria-haspopup="true">' + esc(L('공정')) + ' <span class="tn-caret">▾</span>' + (cp ? '<span class="tn-tabcur">' + esc(L(cp)) + '</span>' : '') + '</button><div class="tn-dd tn-procdd">';
    h += '<div class="tn-ph">' + esc(L('공정 작업일지')) + '<span>' + esc(L('공정 흐름 순 · ★ 나의 공정')) + '</span></div>';   // 12/18 패널 일원화(플랜 D 5절)
    I.procs.forEach(function (it) { var ok = fieldAllowed(it), mine = mineP.indexOf(it.process) !== -1; h += '<a class="' + (page === it.href ? 'on' : '') + (ok ? '' : ' off') + '" href="' + esc(it.href) + '"' + (ok ? '' : ' data-act="offmsg" data-msg="' + esc(L('{p} 공정은 권한이 없어요 (관리자에게 요청)').replace('{p}', L(it.label))) + '"') + '>' + (mine ? '<span class="tn-cstar">★</span>' : '') + esc(L(it.label)) + (ok ? '' : '<span class="tn-ar">' + esc(L('권한 없음')) + '</span>') + '</a>'; });
    h += '</div></div>';
    // 3 통합일지 · 4 공정검사
    if (I.unified) h += tabLink(I.unified, esc(L(I.unified.short || I.unified.label)));
    if (I.round) h += tabLink(I.round, esc(L(I.round.short || I.round.label)));
    h += '<span class="tn-tabsep" aria-hidden="true"></span>';
    // 5 조회 ▾
    if (I.view) {
      var vOn = (I.view.children || []).some(function (c) { return c.href === page; });
      h += '<div class="tn-item tn-fitem tn-viewitem' + (vOn ? ' on' : '') + '"><button type="button" class="tn-tab" data-act="toggle" aria-haspopup="true">' + esc(L('조회')) + ' <span class="tn-caret">▾</span></button><div class="tn-dd tn-viewdd">';
      h += '<div class="tn-ph">' + esc(L('조회')) + '<span>' + esc(L('보기 전용')) + '</span></div>';
      (I.view.children || []).forEach(function (c) { var ok = fieldAllowed(c), ph = viewHint(c), hint = ph || c.hint || ''; h += '<a class="' + (page === c.href ? 'on' : '') + (ok ? '' : ' off') + '" href="' + esc(c.href) + '"' + (ok ? '' : ' data-act="offmsg" data-msg="' + esc(L('{p}는 {w}만 볼 수 있어요').replace('{p}', L(c.label)).replace('{w}', ph || L('관리자'))) + '"') + '>' + esc(L(c.label)) + (hint ? '<span class="tn-ar">' + esc(L(hint)) + '</span>' : '') + '</a>'; });
      h += '</div></div>';
    }
    // 6 전자결재 (대기 N)
    if (I.req) h += tabLink(I.req, esc(L(I.req.label)) + '<span class="tn-tabn" id="tn-reqn" style="display:none"></span>', ' tn-reqtab');
    nav.innerHTML = h;
    renderFavs(); renderReqCount();
  }
  // ── 전자결재 알림 1단계 (2026-12-21 대표님 결정) ──
  //  rpc hkht_appr_counts → {todo: 내가 지금 결재할 건, cc_new: 읽음 뒤 생긴 참조 건, mine_new: 읽음 뒤 승인·반려된 내 신청}
  //  포털: #tn-appr 배지(합계) · 현장: 전자결재 탭 #tn-reqn(합계). 5분마다(화면 보일 때) 다시 세고, 늘어난 항목이 있으면 토스트 1회.
  var APPRN_KEY = 'hkht_apprn', apprTimer = null, apprLast = null;
  function apprHref(c) {
    var M = window.HKHT_MENU || {};
    if (c.todo > 0 || c.cc_new > 0) return REPO === 'wm' ? 'approvals.html' : (M.WM || '') + 'approvals.html';   // 결재·참조는 포털 결재·보고함 (결재는 1단계 포털 한정)
    return 'my_requests.html';
  }
  function showApprBadge(c) {
    var total = (c.todo || 0) + (c.cc_new || 0) + (c.mine_new || 0);
    var title = '결재할 ' + (c.todo || 0) + ' · 참조 새 ' + (c.cc_new || 0) + ' · 내 신청 결과 ' + (c.mine_new || 0);
    var a = qs('#tn-appr', header); if (a) { var b = qs('.tn-badge', a); if (b) { b.textContent = total; b.style.display = total ? '' : 'none'; } a.title = '전자결재 — ' + title; a.href = apprHref(c); }
    var e2 = qs('#tn-reqn', header); if (e2) { e2.textContent = total; e2.style.display = total ? '' : 'none'; e2.title = title; }
    var e3 = document.getElementById('ph-apprn'); if (e3) { e3.textContent = '결재할 것 ' + (c.todo || 0); e3.style.display = c.todo ? '' : 'none'; }   // 2026-12-23 전자결재 묶음 탭 배지(결재·보고함)
  }
  function scheduleAppr() { clearTimeout(apprTimer); apprTimer = setTimeout(function () { if (document.hidden) scheduleAppr(); else renderApprCount(true); }, 5 * 60 * 1000); }
  async function renderApprCount(force) {
    var u = state.user; if (!u || !u.emp_code) return;
    var cached = null; try { cached = JSON.parse(sessionStorage.getItem(APPRN_KEY) || 'null'); } catch (e) {}
    if (cached && cached.emp !== u.emp_code) cached = null;
    if (!force && cached && Date.now() - cached.t < 5 * 60 * 1000) { showApprBadge(cached.c); if (!apprLast) apprLast = cached.c; scheduleAppr(); return; }
    var c = client(); if (!c) return;
    try {
      var r = await c.rpc('hkht_appr_counts');
      if (r.error || !r.data || typeof r.data !== 'object' || Array.isArray(r.data)) { if (isField) renderReqCountLegacy(); return; }   // 008 전(함수 없음): 현장은 예전 '내 신청 대기 N'
      var cnt = { todo: Number(r.data.todo) || 0, cc_new: Number(r.data.cc_new) || 0, mine_new: Number(r.data.mine_new) || 0 };
      showApprBadge(cnt);
      var prev = apprLast || (cached ? cached.c : null), msgs = [];
      if (prev) {
        if (cnt.todo > prev.todo) msgs.push('결재할 신청 ' + (cnt.todo - prev.todo) + '건');
        if (cnt.cc_new > prev.cc_new) msgs.push('참조 ' + (cnt.cc_new - prev.cc_new) + '건');
        if (cnt.mine_new > prev.mine_new) msgs.push('내 신청 결과 ' + (cnt.mine_new - prev.mine_new) + '건');
        if (msgs.length) toast('전자결재 — ' + msgs.join(' · ') + '이 새로 왔어요. 눌러서 열기', apprHref(cnt));
      }
      apprLast = cnt; try { sessionStorage.setItem(APPRN_KEY, JSON.stringify({ emp: u.emp_code, c: cnt, t: Date.now() })); } catch (e) {}
    } catch (e) {}
    scheduleAppr();
  }
  window.hkhtApprRefresh = function () { try { sessionStorage.removeItem(APPRN_KEY); } catch (e) {} renderApprCount(true); };   // apprLast 는 유지 → 늘어난 것만 토스트   // 전자결재·결재보고함이 읽음 처리한 뒤 부름
  document.addEventListener('visibilitychange', function () { if (!document.hidden) renderApprCount(false); });
  function renderReqCount() { renderApprCount(false); }   // 현장 전자결재 탭 — 그릴 때마다
  // (008 전 폴백) 전자결재 탭 "대기 N" — 내 신청 중 status=대기 (requests 본인 행, RLS) · 5분 캐시
  var REQN_KEY = 'hkht_reqn';
  async function renderReqCountLegacy() {
    var el = qs('#tn-reqn', header), u = state.user; if (!el || !u || !u.emp_code) return;
    function show(n) { var e2 = qs('#tn-reqn', header); if (!e2) return; e2.textContent = n > 0 ? L('대기') + ' ' + n : ''; e2.style.display = n > 0 ? '' : 'none'; }
    var cached = null; try { cached = JSON.parse(sessionStorage.getItem(REQN_KEY) || 'null'); } catch (e) {}
    if (cached && cached.emp === u.emp_code && Date.now() - cached.t < 5 * 60 * 1000) { show(cached.n); return; }
    var c = client(); if (!c) return;
    try {
      var r = await c.from('requests').select('id').eq('emp_code', u.emp_code).eq('status', '대기').limit(100);
      var n = (!r.error && Array.isArray(r.data)) ? r.data.length : 0;
      show(n); try { sessionStorage.setItem(REQN_KEY, JSON.stringify({ emp: u.emp_code, n: n, t: Date.now() })); } catch (e) {}
    } catch (e) {}
  }
  function openProcPicker() {
    var box = qs('#tn-user .tn-dd', header); if (!box) return;
    var cur = effectiveProcs(false);
    var h = '<div class="tn-uhead">' + esc(L('★ 나의 공정 — 탭 줄 맨 앞에 고정')) + '</div><div class="tn-procpick">';
    FIELD_PROCS.forEach(function (p) { var on = cur.indexOf(p) !== -1; h += '<label class="' + (on ? 'on' : '') + '"><input type="checkbox" value="' + esc(p) + '"' + (on ? ' checked' : '') + '>' + esc(L(p)) + '</label>'; });
    h += '</div><div class="tn-hr"></div><button type="button" data-act="procsave">' + esc(L('저장')) + '</button><button type="button" data-act="procback">' + esc(L('← 돌아가기')) + '</button>';
    box.innerHTML = h;
    qsa('.tn-procpick input', box).forEach(function (inp) { inp.addEventListener('change', function () { inp.parentNode.classList.toggle('on', inp.checked); }); });
  }

  // ── 그리기: ☰ 서랍 (모바일) ──
  function renderDrawer() {
    var bg = qs('.tn-drawer-bg'), dr = qs('.tn-drawer');
    if (!bg) { bg = document.createElement('div'); bg.className = 'tn-drawer-bg'; bg.addEventListener('click', closeDrawer); document.body.appendChild(bg); }
    if (!dr) { dr = document.createElement('nav'); dr.className = 'tn-drawer'; dr.setAttribute('aria-label', '전체 메뉴'); document.body.appendChild(dr); dr.addEventListener('click', onDrawerClick); }
    var M = window.HKHT_MENU, u = state.user, cur = window.hkhtCurrent();
    var tree = window.hkhtBuildMenu(u, state.perms);
    var h = '<div class="tn-dhead"><img src="hkht_logo.png" alt="HKHT"><span class="tn-brand">㈜한국하이테크</span><button type="button" class="tn-dclose" data-act="close" aria-label="닫기">✕</button></div>';
    if (u) h += '<div class="tn-duser"><span class="tn-avatar">' + esc((u.name || '-').charAt(0)) + '</span><div><div class="tn-dname">' + esc(u.name || '-') + '</div><div class="tn-drole">' + esc(L(roleLabel(u))) + '</div></div><a class="tn-dpw" href="' + esc(REPO === 'pm' ? 'change_password.html' : M.PM + 'change_password.html') + '">' + esc(L('비밀번호')) + '</a></div>';
    h += '<div class="tn-dbody">';
    if (isField) { h += renderFieldDrawerBody(); h += '</div>'; h += drawerFoot(u, M); dr.innerHTML = h; return; }
    if (favList().length) {
      h += '<div class="tn-dgroup open"><button type="button" class="tn-dg" data-act="dg" style="color:#b45309">★ ' + esc(L('즐겨찾기')) + '<span class="tn-dcaret">▾</span></button><div class="tn-dgbody">';
      favList().forEach(function (f) { h += '<a class="tn-di" href="' + esc(f.href) + '">' + esc(L(f.label)) + '</a>'; });
      h += '</div></div>';
    }
    tree.forEach(function (g) {
      if (!g.visible) return;
      var single = (g.items.length === 1 && !g.items[0].children && !g.items[0].hidden);
      if (single) { h += '<a class="tn-dg' + (cur.group === g.id ? ' on' : '') + '" href="' + esc(g.items[0].href) + '">' + esc(g.label) + '</a>'; return; }
      h += '<div class="tn-dgroup' + (cur.group === g.id ? ' open' : '') + '"><button type="button" class="tn-dg' + (cur.group === g.id ? ' on' : '') + '" data-act="dg">' + esc(g.label) + '<span class="tn-dcaret">▾</span></button><div class="tn-dgbody">';
      g.items.forEach(function (it) {
        if (it.hidden) return;
        if (it.children) { it.children.forEach(function (c) { if (!c.hidden) h += '<a class="tn-di' + (cur.id === c.id ? ' on' : '') + (c.allowed ? '' : ' off') + '" href="' + esc(c.href) + '"><span class="tn-dsub">' + esc(it.label) + ' ›</span>' + esc(c.label) + '</a>'; }); }
        else h += '<a class="tn-di' + (cur.id === it.id ? ' on' : '') + (it.allowed ? '' : ' off') + '" href="' + esc(it.href) + '"' + (it.external ? ' target="_blank" rel="noopener"' : '') + '>' + esc(it.label) + '</a>';
      });
      h += '</div></div>';
    });
    h += '</div>';
    h += drawerFoot(u, M);
    dr.innerHTML = h;
  }
  function drawerFoot(u, M) {
    var h = '<div class="tn-dfoot"><a class="tn-dfb" href="' + esc(REPO === 'wm' ? M.common.feedback : M.WM + M.common.feedback) + '">' + esc(L('개선 요청')) + '</a>';
    if (u) h += '<button type="button" class="tn-dlogout" data-act="logout">' + esc(L('로그아웃')) + '</button>';
    if (isField) h += drawerLangHtml();   // 12/21 사장님: 서랍 발(항상 보임) 맨 아래 언어 칩
    h += '<button type="button" class="tn-dlegacy" data-act="legacy">' + esc(L(legacyOn() ? '새 메뉴로 돌아가기' : '이전 메뉴 보기')) + '</button></div>';
    return h;
  }
  // 현장 서랍(≤1023): 탭 1~6 과 같은 순서
  function renderFieldDrawerBody() {
    var I = fieldItems(), page = pageName(), h = '';
    function di(it, label) { var href = fieldHref(it); return '<a class="tn-di' + (page === window.hkhtPageName(href) && (it.repo || 'pm') === REPO ? ' on' : '') + (fieldAllowed(it) ? '' : ' off') + '" href="' + esc(href) + '">' + esc(label || it.label) + '</a>'; }
    if (favList().length) {
      h += '<div class="tn-dgroup open"><button type="button" class="tn-dg" data-act="dg" style="color:#b45309">★ ' + esc(L('즐겨찾기')) + '<span class="tn-dcaret">▾</span></button><div class="tn-dgbody">';
      favList().forEach(function (f) { h += '<a class="tn-di" href="' + esc(f.href) + '">' + esc(L(f.label)) + '</a>'; });
      h += '</div></div>';
    }
    h += '<div class="tn-dgroup' + (curProcess() ? ' open' : '') + '"><button type="button" class="tn-dg' + (curProcess() ? ' on' : '') + '" data-act="dg">' + esc(L('공정')) + '<span class="tn-dcaret">▾</span></button><div class="tn-dgbody">';
    I.procs.forEach(function (it) { h += di(it, procReport(it.label)); });
    h += '</div></div>';
    if (I.unified) h += '<a class="tn-dg' + (page === I.unified.href ? ' on' : '') + (fieldAllowed(I.unified) ? '' : ' off') + '" href="' + esc(I.unified.href) + '">' + esc(L(I.unified.label)) + '</a>';
    if (I.round) h += '<a class="tn-dg' + (page === I.round.href ? ' on' : '') + (fieldAllowed(I.round) ? '' : ' off') + '" href="' + esc(I.round.href) + '">' + esc(L(I.round.label)) + '</a>';
    if (I.view) {
      var vOn = (I.view.children || []).some(function (c) { return c.href === page; });
      h += '<div class="tn-dgroup' + (vOn ? ' open' : '') + '"><button type="button" class="tn-dg' + (vOn ? ' on' : '') + '" data-act="dg">' + esc(L('조회')) + '<span class="tn-dcaret">▾</span></button><div class="tn-dgbody">';
      (I.view.children || []).forEach(function (c) { h += di(c, L(c.label)); });
      h += '</div></div>';
    }
    if (I.req) h += '<a class="tn-dg" href="' + esc(fieldHref(I.req)) + '">' + esc(L(I.req.label)) + '</a>';
    return h;
  }
  function openDrawer() { renderDrawer(); document.body.classList.add('tn-drawer-open'); }
  function closeDrawer() { document.body.classList.remove('tn-drawer-open'); }
  function onDrawerClick(e) {
    var b = e.target.closest('[data-act]'); if (!b) return;
    var act = b.getAttribute('data-act');
    if (act === 'close') closeDrawer();
    else if (act === 'dg') b.parentNode.classList.toggle('open');
    else if (act === 'logout') doLogout();
    else if (act === 'legacy') toggleLegacy();
    else if (act === 'lang') setLang(b.getAttribute('data-lang'));
  }

  // ── 동작 ──
  function closeAll(except) { qsa('.tn-item.open, .tn-user.open, .tn-more.open, .tn-subwrap.open', header).forEach(function (el) { if (el !== except) el.classList.remove('open'); }); }
  var hoverTimer = null, leaveTimer = null;
  function bind() {
    header.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]');
      if (!b) { return; }
      var act = b.getAttribute('data-act');
      e.preventDefault(); e.stopPropagation();
      if (act === 'toggle') { var it = b.parentNode; var was = it.classList.contains('open'); closeAll(); if (!was) it.classList.add('open'); }
      else if (act === 'user') { var ub = qs('#tn-user', header); var wasU = ub.classList.contains('open'); closeAll(); if (!wasU) { renderUser(); ub.classList.add('open'); } }
      else if (act === 'drawer') openDrawer();
      else if (act === 'lang') setLang(b.getAttribute('data-lang'));
      else if (act === 'go') location.href = b.getAttribute('data-href');
      else if (act === 'logout') doLogout();
      else if (act === 'legacy') toggleLegacy();
      else if (act === 'favedit') { state.favEditing = !state.favEditing; renderFavs(); }
      else if (act === 'favaddtoggle') { state.favAdding = !state.favAdding; renderFavs(); }
      else if (act === 'favadd') { if (!favHas(b.getAttribute('data-id'))) toggleFav(b.getAttribute('data-id')); }
      else if (act === 'favdel') { var l = favList().filter(function (f) { return f.id !== b.getAttribute('data-id'); }); setFavs(l); }
      else if (act === 'favup' || act === 'favdn') {
        var i = parseInt(b.getAttribute('data-i'), 10), l2 = favList().slice(), j = act === 'favup' ? i - 1 : i + 1;
        if (j < 0 || j >= l2.length) return; var t = l2[i]; l2[i] = l2[j]; l2[j] = t; setFavs(l2);
      }
      else if (act === 'offmsg') { toast(b.getAttribute('data-msg') || L('권한이 없어요')); }
      else if (act === 'procs') openProcPicker();
      else if (act === 'procback') { renderUser(); qs('#tn-user', header).classList.add('open'); }
      else if (act === 'procsave') {
        var sel = qsa('#tn-user .tn-procpick input:checked', header).map(function (x) { return x.value; });
        savePrefs({ my_processes: sel }).then(function (ok) { if (ok) { state.myProcs = sel; renderFieldTabs(); toast(L('나의 공정을 저장했어요')); } else toast(L('저장하지 못했어요')); closeAll(); renderUser(); });
      }
    });
    // PC: 올림(hover) 150ms 뒤 열림 — 펼침 메뉴와 즐겨찾기 (터치 기기는 클릭만)
    if (!isCoarse()) {
      header.addEventListener('mouseover', function (e) {
        var it = e.target.closest('.tn-item'); if (!it || !qs('.tn-dd', it)) return;
        clearTimeout(leaveTimer); clearTimeout(hoverTimer);
        hoverTimer = setTimeout(function () { if (!it.classList.contains('open')) { closeAll(it); it.classList.add('open'); } }, 150);
      });
      header.addEventListener('mouseout', function (e) {
        var it = e.target.closest('.tn-item'); if (!it) return;
        var to = e.relatedTarget; if (to && it.contains(to)) return;
        clearTimeout(hoverTimer);
        leaveTimer = setTimeout(function () { it.classList.remove('open'); }, 200);
      });
    }
    document.addEventListener('click', function (e) { if (!header.contains(e.target)) closeAll(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closeAll(); closeDrawer(); } });
  }
  async function doLogout() {
    if (typeof window.logout === 'function' && REPO === 'wm') { window.logout(); return; }
    try { var c = client(); if (c) await c.auth.signOut(); } catch (e) {}
    try { sessionStorage.clear(); } catch (e) {}
    location.href = 'login.html';
  }
  function toggleLegacy() {
    try { if (legacyOn()) localStorage.removeItem(LEGACY_KEY); else localStorage.setItem(LEGACY_KEY, '1'); } catch (e) {}
    location.reload();
  }

  // ── 되돌리기: 예전 사이드바 (포털, 2주) ──
  function renderLegacy() {
    document.body.classList.add('hkht-legacy');
    if (REPO !== 'wm') return;   // 현장은 자체 상단띠가 그대로 있으므로 topnav 만 숨긴다
    if (!qs('link[href^="sidebar.css"]')) { var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'sidebar.css'; document.head.appendChild(l); }
    var top = document.getElementById('top-header'), nav = document.getElementById('sidebar-nav');
    if (!top) { top = document.createElement('div'); top.id = 'top-header'; top.className = 'top-header'; header.parentNode.insertBefore(top, header); }
    if (!nav) { nav = document.createElement('nav'); nav.id = 'sidebar-nav'; nav.className = 'sidebar'; nav.setAttribute('data-init', 'manual'); header.parentNode.insertBefore(nav, header); }
    function go() {
      try { if (typeof initSidebar === 'function') initSidebar(); if (typeof applyAccessRestrictions === 'function') applyAccessRestrictions(); } catch (e) {}
      var right = qs('#top-header .top-header-right');
      if (right && !qs('#tn-legacy-back')) {
        var b = document.createElement('button'); b.id = 'tn-legacy-back'; b.className = 'top-header-logout'; b.textContent = '새 메뉴로 돌아가기'; b.style.color = '#243bb2';
        b.addEventListener('click', toggleLegacy); right.insertBefore(b, right.firstChild);
      }
    }
    if (typeof initSidebar === 'function') go();
    else { var s = document.createElement('script'); s.src = 'sidebar.js'; s.onload = go; document.head.appendChild(s); }
  }

  // ── 시작 ──
  async function start() {
    header = document.getElementById('topnav');
    if (!header || !window.HKHT_MENU) return;
    isField = header.hasAttribute('data-field');
    if (isField && window.HKHT_REPO !== 'pm') window.HKHT_REPO = 'pm';   // 12/18: menu.js 가 <head> 에서 먼저 돌아 data-field 를 못 봤을 때(경로에 project-moon 이 없는 환경) 보정 — hkhtHref 도 이 값을 쓴다
    REPO = window.HKHT_REPO || 'wm';
    if (isField) {
      document.body.classList.add('tn-field');
      // 페이지 body 여백(예: padding:20px) 안에 들어가므로 상단바를 가장자리까지 당긴다
      try { var cs = getComputedStyle(document.body), pl = parseFloat(cs.paddingLeft) || 0, pr = parseFloat(cs.paddingRight) || 0, pt = parseFloat(cs.paddingTop) || 0;
        header.style.margin = (-pt) + 'px ' + (-pr) + 'px ' + (pt || 16) + 'px ' + (-pl) + 'px'; } catch (e) {}
    }
    if (legacyOn()) { renderLegacy(); return; }

    state.user = readCachedUser();
    state.perms = readPerms();
    renderShell(); bind();
    if (isField) renderFieldTabs(); else { renderMenu(); if (state.user) renderPageHead(); }
    state.ready = true;

    // 첫 로그인 직후: 페이지의 checkAuth 가 캐시를 채울 때까지 잠시 기다렸다가 다시 그린다
    if (!state.user) {
      // 2026-12-17 2차 ⑨-4: 현장은 캐시 대기(최대 5초)와 동시에 DB 조회를 시작해 먼저 오는 쪽을 쓴다 — 첫 진입에 상단바가 5초 뒤 다시 그려지던 것.
      //  DB 조회가 null 이면(로그인 전 등) 그 약속은 끝나지 않게 두어, 캐시 대기가 전과 같이 이어진다.
      var cacheWait = (async function () {
        for (var i = 0; i < 25; i++) {
          await new Promise(function (r) { setTimeout(r, 200); });
          var u = readCachedUser(); if (u) return u;
        }
        return null;
      })();
      var dbWait = (REPO === 'pm') ? new Promise(function (res) { fetchUserFromDb().then(function (u) { if (u) res(u); }).catch(function () {}); }) : null;
      state.user = await (dbWait ? Promise.race([cacheWait, dbWait]) : cacheWait);
      state.perms = readPerms();
      if (!state.user && REPO === 'pm') state.user = await fetchUserFromDb();
      if (!state.user) return;
      renderUser(); if (isField) renderFieldTabs(); else { renderMenu(); renderPageHead(); }
    } else if (REPO === 'pm' && !sessionStorage.getItem('userInfo')) {
      // 현장: 캐시가 오래됐을 수 있어 조용히 갱신
      fetchUserFromDb().then(function (u) { if (u) { state.user = u; renderUser(); renderFieldTabs(); } });
    }
    await refreshPermsOnHome();
    if (isField) loadWorkerProcs();
    await initFavs();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
