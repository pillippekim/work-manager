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
// 메뉴 구조 정의 (대분류 → 페이지 매핑)
// =============================================
window.MENU_STRUCTURE = {
    production: { name: '생산관리', pages: ['mold_dashboard.html', 'mold_layout.html', 'mold_detail.html'] }, // 2026-10-26 mold_admin.html(구) 삭제
    quality:    { name: '품질관리', pages: ['inspection_round_viewer.html', 'inspection_report.html', 'lot_trace.html', 'lot_upload.html'] },   // 2026-11-16 LOT 관리
    logistics:  { name: '물류관리', pages: ['inventory_layout.html', 'inventory_rack.html', 'inventory_zone.html', 'inventory_io.html', 'inventory_viewer.html', 'inventory_special.html'] },
    management: { name: '경영지원', pages: ['asset_manage.html'], sensitive: true },
    data:       { name: '데이터 관리', pages: ['data_viewer.html', 'safety_viewer.html', 'docs_manager.html', 'process_report.html', 'molding_condition.html'] },
    system:     { name: '시스템 관리', pages: ['master_data.html', 'users.html', 'permissions.html', 'change_master.html'] } // 2026-12-15 수정 관리 (개선 요청 feedback_admin.html 은 모두 접근 → 분류 외)
};

// 페이지가 속한 대분류 코드 반환
window.getPageCategory = function(page) {
    var ms = window.MENU_STRUCTURE;
    for (var key in ms) {
        if (ms[key].pages.indexOf(page) !== -1) return key;
    }
    return null;
};

// 기본 접근 권한 (명시적 권한 레코드가 없을 때 — 기존 동작 유지 + 민감 페이지 보호)
window.getDefaultAccess = function(userInfo, category) {
    var ut = userInfo.user_type;
    var dept = userInfo.department || '';

    if (ut === 'super') return true;            // 슈퍼관리자: 전체 허용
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
    if (userInfo.user_type === 'super') return true;   // 슈퍼관리자 항상 허용

    var category = window.getPageCategory(page);

    if (perms) {
        // 1) 개별 페이지 설정이 우선
        if (perms.pages && perms.pages[page] !== undefined) return !!perms.pages[page];
        // 2) 대분류 설정
        if (perms.categories && category && perms.categories[category] !== undefined) return !!perms.categories[category];
    }
    // 3) 명시 설정 없으면 기본 권한
    return window.getDefaultAccess(userInfo, category);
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
        if (u.user_type === 'super') return true;  // 슈퍼관리자: 제한 없음
        href = String(href || '');
        var pageName = href.split('/').pop().split('?')[0].split('#')[0];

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
            return true;
        }
        var allowedPages;
        if (isLogistics) {
            allowedPages = ['inventory_layout.html', 'inventory_rack.html', 'inventory_io.html', 'inventory_viewer.html', 'inventory_zone.html'];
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
    var s = document.createElement('script'); s.id = 'fbw-loader'; s.src = 'feedback_widget.js?v=20261215'; s.defer = true;
    (document.head || document.documentElement).appendChild(s);
})();
