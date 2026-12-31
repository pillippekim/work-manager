/* ===== HKHT 메뉴 정의 — menu.js (work-manager · project-moon 두 저장소 동일 파일) =====
 * 리디자인 1차 (2026-12-16, REDESIGN_PHASE1.md 1절)
 *  · 메뉴 항목 문구·순서를 바꿀 때 고치는 곳은 이 파일 한 곳.
 *  · 권한 판정은 auth_guard.js 의 함수(canShowMenuLink / canAccessPage)를 부른다 — 이 파일은 "무엇을 그릴지"만 안다.
 *  · 2단 항목: { id, label, href, icon?, repo:'wm'|'pm', external?, hide?, children? }  (repo 기본 'wm')
 *  · 1단 묶음: { id, label, items, roles?:['super','admin'] }
 */
(function () {
  var WM = 'https://pillippekim.github.io/work-manager/';
  var PM = 'https://pillippekim.github.io/project-moon/';

  window.HKHT_MENU = {
    groups: [
      { id: 'work', label: '업무관리', items: [
          { id: 'home',     label: '내 업무 (홈)', href: 'index.html',    icon: '🏠' },
          { id: 'calendar', label: '일정관리',     href: 'calendar.html', icon: '📅' },  // 12/16 2차: 달력 전체 화면
          { id: 'eappr', label: '전자결재', icon: '🗂️', children: [   // 2026-12-23 사장님 '②로 가자': 전자결재 부모 + 결재 신청·결재·보고함 형제 탭(renderPageHead), 결재·보고함 탭에 '결재할 것 N' 배지
              { id: 'my_requests', label: '결재 신청',   href: 'my_requests.html', icon: '📝' },   // 12/17 셀프서비스 P1-b: 휴가·지출결의·구매신청·증명서·보고
              { id: 'approvals',   label: '결재·보고함', href: 'approvals.html',   icon: '✅' } ] },   // 12/17 셀프서비스 P1-c: 결재 역할·참조 지정자만 (auth_guard)
          { id: 'vehicle_log', label: '차량 운행일지', href: 'vehicle_log.html', icon: '🚗' },   // 12/29 법인차량 운행·주유·운행기록부(별지 29호) — 전 직원, 월 마감은 전자결재 보고
        ] },
      { id: 'prod', label: '생산관리', items: [
          { id: 'mold', label: '금형', icon: '🔧', children: [
              { id: 'mold_dashboard', label: '금형 대시보드 / 이력', href: 'mold_dashboard.html', icon: '📊' },
              { id: 'mold_detail',    label: '금형 상세관리',         href: 'mold_detail.html',    icon: '📋' },
              { id: 'mold_layout',    label: '금형 적치대 현황',       href: 'mold_layout.html',    icon: '🗄️' } ] },
          { id: 'equip', label: '설비', icon: '🛠️', children: [
              { id: 'safety_viewer', label: '설비 점검 조회', href: 'safety_viewer.html', icon: '🔍' } ] },
          { id: 'molding_condition', label: '성형조건 조회', href: 'molding_condition.html', icon: '🌡️' },
          { id: 'pm_link', label: '현장 작업일지 프로그램 ↗', href: PM + 'index.html', repo: 'pm', external: true, icon: '📝' } ] },
      { id: 'qa', label: '품질관리', items: [
          { id: 'insp', label: '공정검사', icon: '📋', children: [   // 2026-12-17 2차 ④: 금형처럼 하위 묶음 → 페이지 머리에 작성·조회·리포트 형제 탭
              { id: 'inspection_round',        label: '공정검사 작성 ↗', href: PM + 'inspection_round.html', repo: 'pm', external: true, icon: '📝' },
              { id: 'inspection_round_viewer', label: '공정검사 조회',   href: 'inspection_round_viewer.html', icon: '📂' },
              { id: 'inspection_report',       label: '공정검사 리포트', href: 'inspection_report.html', icon: '📑' } ] },
          { id: 'quality_issue',           label: '품질이슈 · 품질회의', href: 'quality_issue.html', icon: '🛠️' },   // 2026-12-31 8D 보고서·주간 품질회의·실패손실액 (DB 016)
          { id: 'lot_trace',               label: 'LOT 추적',        href: 'lot_trace.html', icon: '🔎' },
          { id: 'docs_manager',            label: '문서 관리',       href: 'docs_manager.html', icon: '📄' } ] },   // 12/16 사장님: 경영지원 → 품질관리 (개선 업무 진행 예정)
      { id: 'logi', label: '물류관리', items: [
          { id: 'inventory_master',  label: '물류 기준정보',   href: 'inventory_master.html',  icon: '📐' },   // 2026-12-21 물류 기준정보 1단계(대표님: 맨 앞): 품번별 슬롯당 최대 적입량·박스당·안전재고 — 랙 상세 나눠 담기 제안의 근거
          { id: 'inventory_io',      label: '입출고 관리',     href: 'inventory_io.html',      icon: '📤' },
          { id: 'inventory_viewer',  label: '재고 조회',       href: 'inventory_viewer.html',  icon: '📊' },
          { id: 'lot_upload',        label: 'MES 자료 업로드', href: 'lot_upload.html',        icon: '📥' },
          { id: 'rack', label: '적재대', icon: '🗺️', children: [   // 2026-12-17 2차 ⑤: 하위 묶음 → 페이지 머리에 배치도·랙 상세·대차 형제 탭 (REDESIGN 4절 "세 페이지를 탭 3개로")
              { id: 'inventory_layout',  label: '적재대 배치도',   href: 'inventory_layout.html',  icon: '🗺️' },
              { id: 'inventory_rack',    label: '랙 상세',         href: 'inventory_rack.html',    icon: '🗄️' },
              { id: 'inventory_zone',    label: '대차 현황',       href: 'inventory_zone.html',    icon: '🛒' } ] },
          { id: 'inventory_special', label: '특별관리 품목',   href: 'inventory_special.html', icon: '⭐', hide: true } ] },   // 저조: 메뉴 숨김, URL 유지
      { id: 'biz', label: '경영지원', items: [
          { id: 'notices',        label: '공지사항', href: 'notices.html',        icon: '📢' },
          { id: 'hr_admin',       label: '인사관리', href: 'hr_admin.html',       icon: '🧑‍💼' },   // 12/17 셀프서비스: 휴가 전체·연차 관리·증명서 발급·조직·결재 역할
          { id: 'finance_admin',  label: '회계지원', href: 'finance_admin.html',  icon: '🧾' },     // 12/17 셀프서비스 P1-d: 지출결의·구매신청 전체·환급·이카운트 기록
          { id: 'asset_manage',   label: '자산 관리', href: 'asset_manage.html',   icon: '📦' } ] },     // 12/16 결정: 경영지원 (문서 관리→품질, 개선 요청→시스템 으로 이동 12/16 15:40)
      { id: 'data', label: '데이터', items: [
          { id: 'data_viewer',    label: '데이터 조회 및 추출',       href: 'data_viewer.html',    icon: '📊' },
          { id: 'process_report', label: '공정별 생산보고서',         href: 'process_report.html', icon: '📈' },
          { id: 'mes_data',       label: 'MES 자료 (재단·혼련·평량)', href: 'mes_data.html',       icon: '📥' } ] },
      // 시스템: 지시서의 roles:['super','admin'] 대신 기존 권한 판정 그대로 둔다 — 역할로 막으면 '변경 이력'(audit.html, 권한 분류 외)이
      //        권한 레코드가 있는 작업자에게 예전엔 보였다가 사라져 권한 집합 비교 차이가 생김. 묶음은 허용 항목이 없으면 자동으로 숨는다.
      { id: 'sys', label: '시스템', items: [
          { id: 'master_data',   label: '기준정보 관리', href: 'master_data.html',   icon: '🗂️' },
          { id: 'users',         label: '사용자 관리',   href: 'users.html',         icon: '👥' },
          { id: 'permissions',   label: '권한 관리',     href: 'permissions.html',   icon: '🔐' },
          { id: 'audit',         label: '변경 이력',     href: 'audit.html',         icon: '📋' },
          { id: 'change_master', label: '수정 관리',     href: 'change_master.html', icon: '🛠️' },
          { id: 'feedback_admin', label: '개선 요청',    href: 'feedback_admin.html', icon: '💬' } ] }   // 12/16 사장님: 경영지원 → 시스템 (상단 오른쪽 버튼은 그대로)
    ],
    // 현장 프로그램 공정 탭 (흐름 순). 더보기에 들어가는 것은 more:true, 공정이 아니지만 탭 줄에 고정하는 것은 pin:true (short = 탭 짧은 이름)
    field: [
      { id: 'coating',    label: '도포',    href: 'coating.html',    process: '도포',    icon: '🔫' },
      { id: 'molding',    label: '성형',    href: 'molding.html',    process: '성형',    icon: '🏭' },
      { id: 'postcure',   label: '2차가류', href: 'postcure.html',   process: '2차가류', icon: '🫕' },
      { id: 'shot',       label: '쇼트',    href: 'shot.html',       process: '쇼트',    icon: '🪨' },
      { id: 'sasang',     label: '사상',    href: 'sasang.html',     process: '사상',    icon: '🪚' },
      { id: 'assembly',   label: '조립',    href: 'assembly.html',   process: '조립',    icon: '🔩' },
      { id: 'inspection', label: '검사',    href: 'inspection.html', process: '검사',    icon: '🔍' },
      { id: 'packaging',  label: '포장',    href: 'packaging.html',  process: '포장',    icon: '📦' },
      // 플랜 D (사장님 12/18 확정, FIELD_TOPNAV_PLAN_D.md): 탭 6개 고정 — ★즐겨찾기▾ · 공정▾(위 8개) · 통합일지 · 공정검사 · 조회▾ · 전자결재. 더보기 없음.
      { id: 'unified',    label: '통합 작업일지', short: '통합일지', href: 'unified.html', pin: true, icon: '🗒️' },
      { id: 'inspection_round', label: '공정검사 CHECK SHEET', short: '공정검사', href: 'inspection_round.html', pin: true, icon: '📋' },   // 12/16 사장님: 자주 써서 탭 줄 고정
      { id: 'view', label: '조회', more: true, icon: '🔎', children: [   // hint: 패널 칸 오른쪽 작은 글자(권한 힌트는 topnav 가 PAGE_PERMISSIONS 로 덧붙임)
          { id: 'pm_my_work',       label: '내 작업 기록',   href: 'my_work.html', hint: '모든 공정 · 날짜별' },   // 12/18 모드리치 배포(401c413) — 모든 사용자
          { id: 'pm_docs_viewer',   label: '문서 조회',      href: 'docs_viewer.html', hint: '검사기준서 · 작업표준서' },
          { id: 'pm_safety_viewer', label: '설비점검 조회',  href: 'safety_viewer.html' },
          { id: 'pm_data_viewer',   label: '데이터 조회',    href: 'data_viewer.html' },
          { id: 'pm_round_viewer',  label: '공정검사 조회',  href: 'inspection_round_viewer.html' } ] },
      { id: 'pm_requests', label: '전자결재', href: 'my_requests.html', eapproval: true, icon: '✅' }   // 현장 전자결재(모드리치 12/18 배포, 한·인니·영)
      // cmb.html · cutting.html 은 탭에 넣지 않음(MES 연동 비활성). users/audit/change_password 는 프로필 메뉴
    ],
    common: { notices: 'notices.html', feedback: 'feedback_admin.html' },   // 상단 오른쪽 공통
    WM: WM, PM: PM
  };

  // ── 권한 분류(page_permissions.perms.categories 의 키 ↔ 페이지) ──
  // auth_guard.js 에서 이전(1차). canAccessPage / permissions.html 이 읽는다. 저장된 권한 데이터와 맞물리므로 메뉴 묶음과 별개로 유지한다.
  window.MENU_STRUCTURE = {
    production: { name: '생산관리', pages: ['mold_dashboard.html', 'mold_layout.html', 'mold_detail.html'] },
    quality:    { name: '품질관리', pages: ['inspection_round_viewer.html', 'inspection_report.html', 'quality_issue.html', 'quality_issue_detail.html', 'quality_issue_8d.html', 'lot_trace.html', 'lot_upload.html'] },
    logistics:  { name: '물류관리', pages: ['inventory_layout.html', 'inventory_rack.html', 'inventory_zone.html', 'inventory_io.html', 'inventory_viewer.html', 'inventory_special.html', 'inventory_master.html'] },
    management: { name: '경영지원', pages: ['asset_manage.html', 'hr_admin.html', 'finance_admin.html'], sensitive: true },   // 12/17 셀프서비스: 인사관리·회계지원
    data:       { name: '데이터 관리', pages: ['data_viewer.html', 'safety_viewer.html', 'docs_manager.html', 'process_report.html', 'molding_condition.html'] },
    system:     { name: '시스템 관리', pages: ['master_data.html', 'users.html', 'permissions.html', 'change_master.html'] }
  };
  if (typeof window.getPageCategory !== 'function') {
    window.getPageCategory = function (page) {
      var ms = window.MENU_STRUCTURE;
      for (var key in ms) { if (ms[key].pages.indexOf(page) !== -1) return key; }
      return null;
    };
  }

  // ── 어느 저장소에서 실행 중인가 ('wm' 포털 / 'pm' 현장) ──
  window.HKHT_REPO = (function () {
    var el = document.getElementById('topnav');
    if (el && el.hasAttribute('data-field')) return 'pm';
    if (location.pathname.indexOf('/project-moon/') !== -1) return 'pm';
    if (typeof window.checkPageAccess === 'function' && typeof window.checkAuth !== 'function') return 'pm';
    return 'wm';
  })();

  // 항목의 실제 링크 (현재 저장소 기준). 외부·절대 주소는 그대로.
  window.hkhtHref = function (item) {
    var h = item.href || '#';
    if (/^https?:\/\//.test(h)) return h;
    var repo = item.repo || 'wm';
    if (repo === window.HKHT_REPO) return h;
    return (repo === 'pm' ? PM : WM) + h;
  };
  // 비교용 페이지 파일명 (쿼리·해시 제거)
  window.hkhtPageName = function (href) {
    return String(href || '').split('/').pop().split('?')[0].split('#')[0];
  };

  // 모든 2단 항목(하위 포함)을 평평하게
  window.hkhtAllItems = function () {
    var out = [];
    function walk(items, group) {
      for (var i = 0; i < items.length; i++) {
        var it = items[i];
        if (it.children) { walk(it.children, group); }
        else if (it.href) { out.push({ id: it.id, label: it.label, href: window.hkhtHref(it), icon: it.icon || '', group: group ? group.id : null, groupLabel: group ? group.label : '' }); }
      }
    }
    var g = window.HKHT_MENU.groups;
    for (var k = 0; k < g.length; k++) walk(g[k].items, g[k]);
    // 현장 탭(공정 일지)도 즐겨찾기 후보로
    for (var f = 0; f < window.HKHT_MENU.field.length; f++) {
      var it = window.HKHT_MENU.field[f];
      if (it.href) out.push({ id: it.id, label: it.label + (it.process ? ' 작업일지' : ''), href: window.hkhtHref({ href: it.href, repo: it.repo || 'pm' }), icon: it.icon || '', group: 'field', groupLabel: '현장' });   // 12/18: '작업일지'는 공정 항목에만, repo 지정 가능
      else if (it.children) { for (var c = 0; c < it.children.length; c++) { var ch = it.children[c]; out.push({ id: ch.id, label: ch.label, href: window.hkhtHref({ href: ch.href, repo: 'pm' }), icon: ch.icon || it.icon || '', group: 'field', groupLabel: '현장' }); } }
    }
    return out;
  };
  window.hkhtFindItem = function (id) {
    var all = window.hkhtAllItems();
    for (var i = 0; i < all.length; i++) if (all[i].id === id) return all[i];
    return null;
  };

  // ── 메뉴 항목 허용 여부 (포털) ──
  // 판정은 auth_guard.js 의 canShowMenuLink(예전 sidebar.js 가 그리던 결과와 동일) 한 벌을 쓴다.
  // user 가 없으면(로그인 전) 모두 허용, auth_guard 가 없으면(현장 프로그램 등) 모두 허용.
  window.hkhtItemAllowed = function (user, perms, item) {
    var href = window.hkhtHref(item);
    if (item.id === 'home') return true;
    if (typeof window.canShowMenuLink === 'function') return window.canShowMenuLink(user, perms, href);
    return true;
  };

  // 묶음·항목에 allowed 를 붙인 트리. 묶음은 허용된 2단이 하나라도 있으면 visible.
  // 숨김(hide) 항목은 트리에 남기되 hidden:true (비교·즐겨찾기 복원용).
  window.hkhtBuildMenu = function (user, perms) {
    var ut = user ? user.user_type : null;
    var groups = window.HKHT_MENU.groups;
    var out = [];
    for (var g = 0; g < groups.length; g++) {
      var grp = groups[g];
      var roleOk = !grp.roles || !user || grp.roles.indexOf(ut) !== -1;
      var items = [];
      var anyAllowed = false;
      for (var i = 0; i < grp.items.length; i++) {
        var it = grp.items[i];
        if (it.children) {
          var kids = [];
          for (var c = 0; c < it.children.length; c++) {
            var ch = it.children[c];
            var okc = roleOk && window.hkhtItemAllowed(user, perms, ch);
            if (okc && !ch.hide) anyAllowed = true;
            kids.push({ id: ch.id, label: ch.label, href: window.hkhtHref(ch), icon: ch.icon || '', external: !!ch.external, hidden: !!ch.hide, allowed: okc });
          }
          items.push({ id: it.id, label: it.label, icon: it.icon || '', children: kids, allowed: kids.some(function (k) { return k.allowed && !k.hidden; }) });
        } else {
          var ok = roleOk && window.hkhtItemAllowed(user, perms, it);
          if (ok && !it.hide) anyAllowed = true;
          items.push({ id: it.id, label: it.label, href: window.hkhtHref(it), icon: it.icon || '', external: !!it.external, hidden: !!it.hide, allowed: ok });
        }
      }
      out.push({ id: grp.id, label: grp.label, items: items, visible: roleOk && anyAllowed });
    }
    return out;
  };

  // 현재 페이지가 속한 묶음 id / 항목 id
  window.hkhtCurrent = function () {
    var page = window.hkhtPageName(location.pathname) || 'index.html';
    var all = window.hkhtAllItems();
    for (var i = 0; i < all.length; i++) {
      var it = all[i];
      if (it.group === 'field') continue;
      if (window.hkhtPageName(it.href) === page && (window.HKHT_REPO === 'wm' ? !/project-moon/.test(it.href) : /project-moon/.test(it.href))) return { group: it.group, id: it.id };
    }
    // 12/18 플랜 D: 현장 프로그램에서는 현장 탭 항목(공정 일지·조회 등)도 현재 페이지로 — 제목 옆 ★ 즐겨찾기용
    if (window.HKHT_REPO === 'pm') {
      for (var j = 0; j < all.length; j++) { var f = all[j]; if (f.group === 'field' && !/work-manager/.test(f.href) && window.hkhtPageName(f.href) === page) return { group: 'field', id: f.id }; }   // 현장에서는 현장 항목 href 가 상대 주소
    }
    return { group: null, id: null };
  };

  // ── 즐겨찾기 기본값 (부서별) — 항목 id 목록. 허용되지 않는 항목은 topnav 가 걸러낸다. ──
  window.hkhtDefaultFavIds = function (user) {
    if (!user) return [];
    if (user.user_type === 'super') return ['change_master', 'feedback_admin', 'data_viewer', 'inventory_io'];
    var d = String(user.department || '');
    if (user.user_type === 'worker') return ['pm_link', 'inspection_round', 'inspection_round_viewer'];
    if (d.indexOf('생산') !== -1) return ['mold_dashboard', 'safety_viewer', 'data_viewer', 'process_report'];
    if (d.indexOf('품질') !== -1) return ['inspection_round_viewer', 'inspection_report', 'lot_trace'];
    if (d.indexOf('물류') !== -1) return ['inventory_io', 'inventory_viewer', 'lot_upload', 'inventory_layout'];
    if (d.indexOf('경영') !== -1) return ['notices', 'feedback_admin', 'asset_manage'];
    return ['data_viewer', 'process_report', 'notices'];
  };
})();
