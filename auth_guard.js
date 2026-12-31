/* ===== work-manager 권한 체크 모듈 ===== */
/* 각 페이지 <script> 시작 부분에서 checkAuth() 호출 */

var SUPABASE_URL_AG = 'https://vpaixxlhzkwtgcllimvn.supabase.co';
var SUPABASE_KEY_AG = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZwYWl4eGxoemt3dGdjbGxpbXZuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYzNzk4NjMsImV4cCI6MjA5MTk1NTg2M30.V8Bj0cMbM0E2TFhklYYa7TM-vO6Fi70ctACA7uUf4Ig';

// =============================================
// 세션 토큰 공유 (2026-10-23, 보안 2단계 ①)
//  · raw fetch로 Supabase REST를 부르는 페이지(mold_*)가 anon key 대신
//    로그인 세션 토큰(access_token)을 Authorization에 싣도록 한다.
//  · window.agReady  : 세션 확인이 끝나면 resolve (토큰 또는 null)
//  · window.AG_TOKEN : 현재 세션 토큰 (갱신 시 onAuthStateChange로 자동 교체)
//  · window.agHeaders(extra) : {apikey, Authorization(세션 토큰, 없으면 anon)} + extra
//  · 이 클라이언트 1개를 checkAuth/logout도 함께 사용
// =============================================
var _agClient = null;
function agClient() {
    if (!_agClient) _agClient = window.supabase.createClient(SUPABASE_URL_AG, SUPABASE_KEY_AG);
    return _agClient;
}
window.AG_TOKEN = null;
window.agReady = (async function () {
    try {
        // supabase-js가 auth_guard보다 늦게 로드되는 페이지 대비 (최대 3초 대기)
        for (var i = 0; i < 30 && !window.supabase; i++) { await new Promise(function (r) { setTimeout(r, 100); }); }
        if (!window.supabase) return null;
        var c = agClient();
        var s = await c.auth.getSession();
        window.AG_TOKEN = (s.data && s.data.session && s.data.session.access_token) || null;
        c.auth.onAuthStateChange(function (ev, session) {
            window.AG_TOKEN = (session && session.access_token) || null;
        });
    } catch (e) { window.AG_TOKEN = null; }
    return window.AG_TOKEN;
})();
window.agHeaders = function (extra) {
    var h = { 'apikey': SUPABASE_KEY_AG, 'Authorization': 'Bearer ' + (window.AG_TOKEN || SUPABASE_KEY_AG) };
    if (extra) { for (var k in extra) { h[k] = extra[k]; } }
    return h;
};

// =============================================
// 메뉴 구조 정의 (권한 분류 → 페이지 매핑) — 2026-12-16 리디자인 1차: menu.js 로 이전 (window.MENU_STRUCTURE · window.getPageCategory)
//  · menu.js 는 모든 페이지에서 auth_guard.js 바로 다음에 로드된다 (permissions.html 도 menu.js 의 값을 읽음)
// =============================================

// 기본 접근 권한 (명시적 권한 레코드가 없을 때 — 기존 동작 유지 + 민감 페이지 보호)
window.getDefaultAccess = function(userInfo, category) {
    var ut = userInfo.user_type;
    var dept = userInfo.department || '';

    if (ut === 'super') return true;            // 마스터: 전체 허용
    if (!category) return true;                  // 분류 외 페이지(index 등): 허용

    // 시스템관리: 관리자 이상만
    if (category === 'system') return (ut === 'admin');
    // 경영지원(민감): 관리자 + 경영지원팀만
    if (category === 'management') return (ut === 'admin' && dept === '경영지원팀');
    // 나머지: 허용 (기존 동작)
    return true;
};

// 페이지 접근 가능 여부 판별
// userInfo: users 레코드, perms: page_permissions.perms JSONB (없으면 null)
window.canAccessPage = function(userInfo, perms, page) {
    if (!userInfo) return false;
    if (userInfo.user_type === 'super') return true;   // 마스터 항상 허용

    var category = window.getPageCategory(page);

    if (perms) {
        // 1) 개별 페이지 설정이 우선
        if (perms.pages && perms.pages[page] !== undefined) return !!perms.pages[page];
        // 1.5) 12/17 셀프서비스: 인사관리·회계지원은 결재 역할(경영지원팀장·대표이사)·경영 부서·참조 지정자에게 열림(대분류 설정보다 우선, 개별 페이지 차단은 존중)
        if ((page === 'hr_admin.html' || page === 'finance_admin.html') && window.hkhtSelfServiceAdmin(userInfo)) return true;
        // 2) 대분류 설정
        if (perms.categories && category && perms.categories[category] !== undefined) return !!perms.categories[category];
    }
    if ((page === 'hr_admin.html' || page === 'finance_admin.html') && window.hkhtSelfServiceAdmin(userInfo)) return true;   // 권한 레코드 없을 때도 동일
    // 3) 명시 설정 없으면 기본 권한
    return window.getDefaultAccess(userInfo, category);
};
// 12/17 셀프서비스: 인사관리·회계지원 열람 자격 (편집 가능 여부는 각 화면 + DB 함수 hkht_is_hr 가 가름)
window.hkhtSelfServiceAdmin = function (u) {
    if (!u) return false;
    return ['경영지원팀장','대표이사'].indexOf(u.role_title) !== -1 || String(u.department || '').indexOf('경영') === 0 || (Array.isArray(u.cc_kinds) && u.cc_kinds.length > 0) || u.cc_all === true;
};

// 대분류 접근 가능 여부 (사이드바 메뉴 표시용)
window.canAccessCategory = function(userInfo, perms, category) {
    if (!userInfo) return false;
    if (userInfo.user_type === 'super') return true;
    if (perms && perms.categories && perms.categories[category] !== undefined) return !!perms.categories[category];
    return window.getDefaultAccess(userInfo, category);
};

// =============================================
// 2026-12-16 리디자인 1차: 메뉴 링크 허용 판정 — 한 벌
//  · 예전 sidebar.js applyAccessRestrictions 가 링크마다 내리던 판정을 그대로 옮긴 것 (결과 동일, 4역할 시뮬로 확인)
//  · menu.js(topnav) 가 2단 항목마다 이 함수를 부른다. href 는 상대·절대 모두 가능.
//  · 반환 true = 활성 링크, false = 비활성(흐림·클릭 불가)
// =============================================
window.canShowMenuLink = function (u, perms, href) {
    try {
        if (!u) return true;                       // 사용자 정보가 없으면 제한 없음(예전과 동일)
        if (u.user_type === 'super') return true;  // 마스터: 제한 없음
        href = String(href || '');
        var pageName = href.split('/').pop().split('?')[0].split('#')[0];
        if (pageName === 'calendar.html') return true;   // 12/16 2차: 일정관리는 홈처럼 전 직원(회사 일정 공통). 쓰기 권한은 DB RLS 가 가름
        if (pageName === 'my_requests.html') return true;   // 12/17 셀프서비스 P1-b: 내 신청은 전 직원(본인 것만 — DB RLS·함수가 가름)
        if (pageName === 'quality_issue.html' || pageName === 'quality_issue_detail.html' || pageName === 'quality_issue_8d.html') return true;   // 12/31 품질이슈: 열람 전 직원, 등록·수정은 품질관리팀·관리자(DB 함수가 가름)
        if (pageName === 'overtime_print.html') return true;   // 12/30 잔업계획서 인쇄: 결재 건을 볼 수 있는 사람(RLS)만 내용이 보임
        if (pageName === 'vehicle_log.html') return true;   // 12/29 차량 운행일지: 운전한 사람 누구나(본인 기록만 — DB 함수가 가름, 차량 등록은 경영지원)
        // 12/17 셀프서비스 P1-c: 결재·보고함은 결재 역할·참조 지정자·경영지원·super 만 (실제 결재 권한은 DB 함수 decide_approval 이 판정)
        if (pageName === 'approvals.html') return !!(u.role_title || (Array.isArray(u.cc_kinds) && u.cc_kinds.length) || u.cc_all === true || u.user_type === 'super' || String(u.department || '').indexOf('경영') === 0);
        // 12/17 셀프서비스 P1-d: 인사관리·회계지원은 결재 역할(경영지원팀장·대표이사)·참조 지정자도 열람(편집은 화면·DB 함수 hkht_is_hr 가 가름). 그 외는 아래 기존 규칙(경영지원팀·권한 설정)대로
        if ((pageName === 'hr_admin.html' || pageName === 'finance_admin.html') && window.hkhtSelfServiceAdmin(u)) return true;

        // ── 권한 레코드가 있으면: page_permissions 기반 ──
        if (perms && (perms.categories || perms.pages)) {
            if (href.indexOf('project-moon') !== -1 || href === '#' || href.indexOf('index.html') !== -1) return true;
            if (!pageName) return true;
            return !!window.canAccessPage(u, perms, pageName);
        }

        // ── 권한 레코드가 없으면: 기존 하드코딩 동작 ──
        var isMonitor = (u.process === '모니터');
        var isWorker = (u.user_type === 'worker');
        var logisticsIds = ['25120901', '24010201'];
        var empId = String(u.emp_code || u.employee_id || u.id || '');
        var isLogistics = logisticsIds.indexOf(empId) !== -1;
        var mgmtAllowed = (u.user_type === 'admin' && u.department === '경영지원팀');

        if (!isMonitor && !isWorker && !isLogistics) {
            // 일반 사용자: 경영지원(자산 관리)만 기본 보호
            if (!mgmtAllowed && pageName === 'asset_manage.html') return false;
            // 12/17 셀프서비스: 인사관리·회계지원은 경영지원팀(직급 무관)·super 만 (DB 쪽은 hkht_is_hr 가 다시 판정)
            if ((pageName === 'hr_admin.html' || pageName === 'finance_admin.html') && !(String(u.department || '').indexOf('경영') === 0)) return false;
            return true;
        }
        var allowedPages;
        if (isLogistics) {
            allowedPages = ['inventory_layout.html', 'inventory_rack.html', 'inventory_io.html', 'inventory_viewer.html', 'inventory_zone.html', 'inventory_master.html'];   // 2026-12-21 물류 기준정보
        } else {
            allowedPages = ['mold_layout.html', 'mold_dashboard.html', 'mes_data.html'];
            if (isWorker) { allowedPages.push('inspection_round.html'); allowedPages.push('inspection_round_viewer.html'); }
        }
        if (isWorker && href.indexOf('project-moon/index.html') !== -1) return true;
        return allowedPages.indexOf(pageName) !== -1;
    } catch (e) { return true; }
};

// 로그인 확인 함수 — 미로그인 시 login.html로 이동, 로그인 시 사용자 정보 반환
async function checkAuth() {
    var dbAuth = agClient();

    var sessionResult = await dbAuth.auth.getSession();
    if (!sessionResult.data.session) {
        location.href = 'login.html';
        return null;
    }

    // sessionStorage 캐시 확인
    var cached = sessionStorage.getItem('userInfo');
    if (cached) {
        try {
            var userInfo = JSON.parse(cached);
            if (userInfo && userInfo.auth_user_id === sessionResult.data.session.user.id) {
                // 캐시된 권한으로 페이지 접근 체크
                var cachedPerms = null;
                try { cachedPerms = JSON.parse(sessionStorage.getItem('userPerms') || 'null'); } catch (e) {}
                userInfo._perms = cachedPerms;

                // 모니터 계정 체크
                if (userInfo.process === '모니터') {
                    var mp = location.pathname.split('/').pop();
                    var mAllowed = ['mold_layout.html', 'mold_dashboard.html', 'index.html', 'login.html'];
                    if (mAllowed.indexOf(mp) === -1) { location.href = 'mold_layout.html'; return null; }
                }

                var cp = location.pathname.split('/').pop();
                var skip = ['index.html', 'login.html', '', 'change_password.html'];
                if (skip.indexOf(cp) === -1 && !window.canAccessPage(userInfo, cachedPerms, cp)) {
                    alert('이 페이지에 접근할 권한이 없습니다.');
                    location.href = 'index.html';
                    return null;
                }
                return userInfo;
            }
        } catch (e) {}
    }

    // DB에서 사용자 정보 조회
    var userResult = await dbAuth.from('users')
        .select('*')
        .eq('auth_user_id', sessionResult.data.session.user.id)
        .single();

    if (!userResult.data) {
        alert('사용자 정보를 찾을 수 없어요.');
        await dbAuth.auth.signOut();
        location.href = 'login.html';
        return null;
    }

    if (!userResult.data.active) {
        alert('비활성화된 계정이에요.');
        await dbAuth.auth.signOut();
        location.href = 'login.html';
        return null;
    }

    // 비밀번호 미변경 시
    if (!userResult.data.password_changed) {
        location.href = 'https://pillippekim.github.io/project-moon/change_password.html';
        return null;
    }

    // 캐시 저장
    sessionStorage.setItem('userInfo', JSON.stringify(userResult.data));

    // 페이지 권한 로드 (page_permissions)
    var perms = null;
    try {
        var permResult = await dbAuth.from('page_permissions')
            .select('perms')
            .eq('emp_code', userResult.data.emp_code)
            .maybeSingle();
        if (permResult.data && permResult.data.perms) {
            perms = permResult.data.perms;
        }
    } catch (e) { perms = null; }
    sessionStorage.setItem('userPerms', JSON.stringify(perms));
    userResult.data._perms = perms;

    // 모니터 전용 계정: 적치대 + 대시보드만 접근 허용
    if (userResult.data.process === '모니터') {
        var currentPage = location.pathname.split('/').pop();
        var monitorAllowed = ['mold_layout.html', 'mold_dashboard.html', 'index.html', 'login.html'];
        var isAllowed = false;
        for (var i = 0; i < monitorAllowed.length; i++) {
            if (currentPage === monitorAllowed[i]) { isAllowed = true; break; }
        }
        if (!isAllowed) {
            location.href = 'mold_layout.html';
            return null;
        }
    }

    // 페이지 접근 권한 체크 (page_permissions 기반)
    var curPage = location.pathname.split('/').pop();
    var skipCheck = ['index.html', 'login.html', '', 'change_password.html'];
    if (skipCheck.indexOf(curPage) === -1) {
        if (!window.canAccessPage(userResult.data, perms, curPage)) {
            alert('이 페이지에 접근할 권한이 없습니다.');
            location.href = 'index.html';
            return null;
        }
    }

    return userResult.data;
}

// 로그아웃
async function logout() {
    var dbAuth = agClient();
    await dbAuth.auth.signOut();
    sessionStorage.removeItem('userInfo');
    sessionStorage.removeItem('userPerms');
    location.href = 'login.html';
}

// =============================================
// 2026-11-04 개선 요청(의견 접수) 위젯 로드 — 이 파일을 쓰는 모든 페이지 우하단에 💬 버튼 (login·change_password 는 위젯이 스스로 제외)
// =============================================
(function () {
    if (document.getElementById('fbw-loader')) return;
    var s = document.createElement('script'); s.id = 'fbw-loader'; s.src = 'feedback_widget.js?v=20261223'; s.defer = true;
    (document.head || document.documentElement).appendChild(s);
})();
