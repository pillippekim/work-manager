/* ===== appr_line.js — 전자결재 자유 결재선 + 참조 칸 (포털 공통, 2026-12-22 대표님 컨펌 design/free_line_report) =====
 * 사용:
 *   var HL = HkhtLine.mount(document.getElementById('lineBox'), { db: db, me: me, kind: 'leave', prefill: { line: [...], cc: [...] } });
 *   HL.getPayload()  → { line: [{emp_code, absent}], cc: [emp_code] }   (line 이 기본 양식과 같아도 전체를 보냄 — 서버가 다시 검증)
 *   HL.summary()     → '결재선 3단계 · 참조 1명'  /  HL.note() → '제외: … · 추가: … · 부재: …' 또는 ''
 * 규칙(화면 가림막 — 서버 submit_request 가 최종): 본인 제외 · 같은 사람 연속 불가 · 1~5단계 · 부재 = 대결자(인사관리)에게, 없으면 건너뜀(대표이사는 복귀 후 확인)
 * DB: hkht_resolve_approvers(기본 양식) · hkht_approver_candidates(같은 역할 후보) · hkht_cc_candidates(전 직원 검색) · hkht_deputy_info(대결자)
 */
(function () {
  var CSS = '.hl{border:1px solid #cbd5e1;border-radius:12px;padding:12px 14px;background:#f8fafc;margin-bottom:14px;font-size:13px;position:relative}'
    + '.hl .hd{display:flex;align-items:center;gap:8px;margin-bottom:8px;flex-wrap:wrap}.hl .hd b{font-size:13.5px;color:#334155}.hl .tag{background:#eef2ff;color:#243bb2;border-radius:999px;padding:2px 9px;font-size:11px;font-weight:700}'
    + '.hl .guide{margin-left:auto;font-size:12px;color:#64748b;display:flex;align-items:center;gap:6px}.hl .guide button{height:24px;padding:0 8px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;font-size:11px;cursor:pointer;font-family:inherit;color:#334155}'
    + '.hl .steps{display:flex;align-items:center;gap:6px;flex-wrap:wrap}'
    + '.hl .st{display:inline-flex;align-items:center;gap:6px;border:1px solid #cbd5e1;background:#fff;border-radius:10px;padding:5px 8px 5px 6px}'
    + '.hl .st .h{color:#94a3b8;cursor:grab;font-size:14px;letter-spacing:-2px;user-select:none}.hl .st.drag{opacity:.4}.hl .st.over{outline:2px dashed #243bb2}'
    + '.hl .st .role{font-size:11px;color:#64748b}.hl .st b{font-weight:700}.hl .st .orig{font-size:11px;color:#9a3412}'
    + '.hl .st .bt{display:inline-flex;gap:3px;margin-left:2px}.hl .st .bt button{height:24px;padding:0 7px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;font-size:11px;color:#334155;cursor:pointer;font-family:inherit}.hl .st .bt button.x{color:#b91c1c;border-color:#fecaca}.hl .st .bt button:disabled{opacity:.4;cursor:default}'
    + '.hl .st.abs{border-color:#f97316;background:#fff7ed}.hl .st.new{border-color:#243bb2;background:#eef2ff}.hl .st.chg{border-color:#f59e0b;background:#fffbeb}.hl .st.on{box-shadow:0 0 0 2px #e0e7ff}'
    + '.hl .add{height:34px;padding:0 12px;border:1px dashed #94a3b8;border-radius:10px;background:#fff;font-size:12.5px;color:#243bb2;font-weight:700;cursor:pointer;font-family:inherit}.hl .add:disabled{opacity:.4;cursor:default}'
    + '.hl .arrow{color:#94a3b8;font-weight:700}'
    + '.hl .diff{margin-top:8px;font-size:12px;color:#92400e;background:#fffbeb;border:1px solid #fde68a;border-radius:8px;padding:6px 10px}'
    + '.hl .note{margin-top:8px;font-size:11.5px;color:#64748b;line-height:1.6}'
    + '.hl .cc{display:flex;align-items:center;gap:8px;margin-top:10px;flex-wrap:wrap}.hl .cc .lbl{font-size:12px;font-weight:700;color:#475569}.hl .chip{border:1px solid #cbd5e1;border-radius:999px;padding:3px 10px;font-size:12px;background:#fff;display:inline-flex;align-items:center;gap:5px}.hl .chip.auto{background:#f1f5f9;color:#64748b}.hl .chip i{cursor:pointer;font-style:normal;color:#94a3b8;font-size:11px}.hl .chip i:hover{color:#b91c1c}'
    + '.hl .q{position:relative}.hl .q input{height:30px;border:1px solid #cbd5e1;border-radius:8px;padding:0 10px;font-size:12.5px;font-family:inherit;width:230px}'
    + '.hl .pop{position:absolute;background:#fff;border:1px solid #cbd5e1;border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.12);padding:6px;width:300px;font-size:12.5px;z-index:6;left:0;top:34px}'
    + '.hl .pop .t{font-size:11px;color:#64748b;padding:4px 10px 6px}.hl .pop .o{padding:7px 10px;border-radius:7px;cursor:pointer;display:flex;justify-content:space-between;gap:8px}.hl .pop .o:hover{background:#f1f5f9}.hl .pop .o.now{background:#eef2ff;color:#243bb2}.hl .pop .o .sm{font-size:11px;color:#64748b}.hl .pop .o.ab{border-top:1px dashed #e2e8f0;margin-top:4px;padding-top:9px;color:#9a3412}.hl .pop .o.dis{opacity:.5;cursor:default}'
    + '.hl .pop input{width:100%;height:30px;border:1px solid #cbd5e1;border-radius:7px;padding:0 8px;margin-bottom:4px;font-family:inherit;font-size:12.5px}.hl .spop{position:relative}'
    + '@media(max-width:768px){.hl .q input{width:100%}.hl .guide{margin-left:0}}';
  var GUIDE = { leave: '부서팀장 → 부문장 → 대표이사', expense: '부문장 → 대표이사', purchase: '부문장 → 대표이사', certificate: '경영지원팀장 → 대표이사', report: '부서팀장 → 부문장 → 대표이사', overtime: '부서팀장 → 부문장 → 대표이사' };   // 2026-12-30 잔업계획서
  var CIRC = ['①', '②', '③', '④', '⑤'];
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ensureCss() { if (document.getElementById('hlCss')) return; var st = document.createElement('style'); st.id = 'hlCss'; st.textContent = CSS; document.head.appendChild(st); }

  function mount(root, opt) {
    ensureCss();
    var db = opt.db, me = opt.me, kind = opt.kind, CC_MAX = opt.ccMax || 5, noAutoCc = !!opt.noAutoCc;   // 2026-12-23: 참조 최대 5 · 보고는 경영지원팀장 자동 참조 없음
    var def = [];          // 기본 양식 [{emp_code,name,role_title,deputy_of}]
    var line = [];         // 현재 줄 [{emp_code,name,role_title,absent,deputy_name,info}]
    var cc = (opt.prefill && opt.prefill.cc ? opt.prefill.cc.slice(0, CC_MAX) : []);
    var hrAuto = [], pop = null, popStep = null, candCache = {}, depCache = {}, timer = null, loaded = false, dragFrom = null;
    var uid = 'hl' + Math.random().toString(36).slice(2, 7);
    root.className = (root.className || '').replace(/\bhl\b/, '') + ' hl'; root.setAttribute('data-hl', uid);
    root.innerHTML = '<div class="hd"><b>결재선</b><span class="tag">자유 설정</span><span class="guide">기본 양식: <span class="g">' + esc(GUIDE[kind] || '') + '</span><button type="button" data-act="reset">기본 양식으로</button></span></div>'
      + '<div class="steps" data-r="steps"><span style="color:#94a3b8">확인 중…</span></div><div data-r="diff"></div>'
      + '<div class="cc"><span class="lbl">참조</span><span data-r="chips"></span><span class="q"><input type="text" data-r="ccq" placeholder="이름·사번으로 검색해 추가 (최대 5명)" autocomplete="off"><div class="pop" data-r="ccpop" style="display:none"></div></span></div>'
      + '<div class="note">기본 양식에서 시작합니다 · 사람 바꾸기(같은 역할 먼저, 전 직원 검색 가능)·단계 추가/삭제·순서(⋮⋮ 끌기 또는 ↑↓) 자유 · 본인 제외 · 같은 사람 연속 불가 · 최대 5단계 · 부재는 대결자(인사관리)에게, 대결자 없으면 건너뜀(대표이사는 복귀 후 확인) · 기본 양식과 다르면 결재자와 경영지원팀장에게 표시 · 참조는 볼 수만 있음' + (noAutoCc ? ' · 보고는 자동 참조 없음 — 참조는 직접 고르고, 다음 상신 때 같은 참조가 미리 채워져요' : '') + '</div>';
    var $ = function (r) { return root.querySelector('[data-r="' + r + '"]'); };

    function fromDef() { line = def.map(function (a) { return { emp_code: a.approver_emp_code, name: a.approver_name, role_title: a.role_title, deputy_of: a.deputy_of || null, absent: false, deputy_name: null }; }); }
    function render() {
      var el = $('steps');
      if (!loaded) return;
      var h = line.map(function (s, i) {
        var defAt = def[i], inDef = def.some(function (d) { return d.approver_emp_code === s.emp_code; });
        var replaced = !inDef && defAt && !line.some(function (x) { return x.emp_code === defAt.approver_emp_code; });   // 그 자리의 기본 결재자가 줄에서 빠졌으면 "교체"
        var cls = 'st' + (s.absent ? ' abs' : (inDef ? '' : (replaced ? ' chg' : ' new'))) + (popStep === i ? ' on' : '');
        var tag = s.absent ? '<span class="orig">→ ' + (s.deputy_name ? esc(s.deputy_name) + ' 대결' : (s.role_title === '대표이사' ? '복귀 후 확인' : '이 단계 건너뜀')) + '</span>'
          : (inDef ? (s.deputy_of ? '<span class="orig">(대결)</span>' : '') : (replaced ? '<span class="orig">(원 ' + esc(defAt.approver_name) + ')</span>' : '<span class="orig" style="color:#243bb2">추가</span>'));
        return '<span class="' + cls + '" draggable="true" data-i="' + i + '"><span class="h" title="끌어서 순서 바꾸기">⋮⋮</span><span class="role">' + CIRC[i] + ' ' + esc(s.role_title || '지정') + '</span><b>' + esc(s.name) + (s.absent ? ' 부재' : '') + '</b>' + tag
          + '<span class="bt">' + (s.absent ? '<button type="button" data-act="unabs" data-i="' + i + '">되돌리기</button>' : '<button type="button" data-act="pick" data-i="' + i + '">변경 ▾</button><button type="button" data-act="abs" data-i="' + i + '">부재</button>')
          + '<button type="button" data-act="up" data-i="' + i + '" title="앞으로"' + (i === 0 ? ' disabled' : '') + '>↑</button><button type="button" data-act="down" data-i="' + i + '" title="뒤로"' + (i === line.length - 1 ? ' disabled' : '') + '>↓</button><button type="button" class="x" data-act="del" data-i="' + i + '" title="단계 삭제"' + (line.length <= 1 ? ' disabled' : '') + '>✕</button></span></span>';
      }).join('<span class="arrow">→</span>');
      h += (line.length ? '<span class="arrow">→</span>' : '') + '<span class="spop"><button type="button" class="add" data-act="add"' + (line.length >= 5 ? ' disabled' : '') + '>+ 단계 추가</button></span>';
      if (!line.length) h = '<span style="color:#b91c1c;font-size:12px">결재자가 없어요 — 단계를 추가하거나 [기본 양식으로]</span>' + h;
      el.innerHTML = h;
      var n = note(); $('diff').innerHTML = n ? '<div class="diff">⚠ 기본 양식과 다름 — ' + esc(n) + ' · 결재자와 경영지원팀장에게 이 표시가 같이 보입니다</div>' : '';
      if (pop && popStep !== null) { var host = popStep === 'add' ? el.querySelector('.spop') : el.querySelector('.st[data-i="' + popStep + '"]'); if (host) { host.style.position = 'relative'; host.appendChild(pop); } }
      renderCc();
      if (opt.onChange) opt.onChange();
    }
    function note() {
      var defCodes = def.map(function (d) { return d.approver_emp_code; }), cur = line.map(function (s) { return s.emp_code; });
      var out = [];
      var removed = def.filter(function (d) { return cur.indexOf(d.approver_emp_code) === -1; }).map(function (d) { return d.approver_name; });
      var added = line.filter(function (s) { return defCodes.indexOf(s.emp_code) === -1; }).map(function (s) { return s.name; });
      var abs = line.filter(function (s) { return s.absent; }).map(function (s) { return s.name; });
      if (removed.length) out.push('제외: ' + removed.join(', ')); if (added.length) out.push('추가: ' + added.join(', ')); if (abs.length) out.push('부재: ' + abs.join(', '));
      if (!out.length && defCodes.join(',') !== cur.join(',')) out.push('순서 변경');
      return out.join(' · ');
    }
    function renderCc() {
      var h = cc.map(function (c, i) { return '<span class="chip">' + esc(c.name) + (c.org ? ' · ' + esc(c.org) : '') + '<i data-act="rmcc" data-i="' + i + '" title="빼기">✕</i></span>'; }).join('');
      if (!noAutoCc) hrAuto.forEach(function (u) { if (u.emp_code === me.emp_code) return; if (cc.some(function (c) { return c.emp_code === u.emp_code; })) return; if (line.some(function (s) { return s.emp_code === u.emp_code; })) return; h += '<span class="chip auto" title="모든 신청에 자동 참조">' + esc(u.name) + ' · 경영지원팀장 (자동)</span>'; });
      $('chips').innerHTML = h; var q = $('ccq'); q.disabled = cc.length >= CC_MAX; q.placeholder = cc.length >= CC_MAX ? '참조는 최대 ' + CC_MAX + '명' : '이름·사번으로 검색해 추가 (최대 ' + CC_MAX + '명)';
    }
    function closePop() { if (pop && pop.parentNode) pop.parentNode.removeChild(pop); pop = null; popStep = null; render(); }
    function openPop(i) {   // i = 단계 번호 또는 'add'
      popStep = i; pop = document.createElement('div'); pop.className = 'pop';
      var s = i === 'add' ? null : line[i];
      pop.innerHTML = '<div class="t">' + (s ? CIRC[i] + ' ' + esc(s.role_title || '지정') + ' 단계 — 사람 바꾸기' : '단계 추가 — 결재자 고르기') + '</div><input type="text" data-r="pq" placeholder="이름·사번 검색 (전 직원)" autocomplete="off"><div data-r="plist"><div class="t">불러오는 중…</div></div>';
      render();
      var pq = pop.querySelector('[data-r="pq"]'); setTimeout(function () { pq.focus(); }, 30);
      pq.addEventListener('input', function () { clearTimeout(timer); var q = this.value.trim(); timer = setTimeout(function () { fillPop(i, q); }, 220); });
      pq.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.stopPropagation(); closePop(); } });
      fillPop(i, '');
    }
    async function fillPop(i, q) {
      if (popStep !== i || !pop) return; var list = pop.querySelector('[data-r="plist"]'); if (!list) return;
      var s = i === 'add' ? null : line[i], rows = [], hd = '';
      try {
        if (q) { var r = await db.rpc('hkht_cc_candidates', { p_q: q }); if (r.error) throw r.error; rows = r.data || []; hd = '검색 "' + esc(q) + '"'; }
        else if (s && s.role_title && s.role_title !== '지정') { var key = kind + '|' + s.role_title; if (!candCache[key]) { var r2 = await db.rpc('hkht_approver_candidates', { p_kind: kind, p_step_role: s.role_title }); if (r2.error) throw r2.error; candCache[key] = r2.data || []; } rows = candCache[key]; hd = '같은 역할(' + esc(s.role_title) + ') — 다른 사람은 위 칸에서 검색'; }
        else { var r3 = await db.rpc('hkht_approver_candidates', { p_kind: kind, p_step_role: '부서팀장' }); rows = r3.error ? [] : (r3.data || []); hd = '결재 역할 있는 사람 — 다른 사람은 위 칸에서 검색'; }
      } catch (e) { list.innerHTML = '<div class="t">후보를 불러오지 못했어요: ' + esc(e.message || e) + '</div>'; return; }
      if (popStep !== i || !pop) return;
      var prevCode = s ? (i > 0 ? line[i - 1].emp_code : null) : (line.length ? line[line.length - 1].emp_code : null), nextCode = s && i < line.length - 1 ? line[i + 1].emp_code : null;
      rows = rows.filter(function (u) { return u.emp_code !== me.emp_code; });
      var h = '<div class="t">' + hd + '</div>';
      h += rows.length ? rows.map(function (u) { var dup = u.emp_code === prevCode || u.emp_code === nextCode, inLine = line.some(function (x, k) { return x.emp_code === u.emp_code && k !== i; }); var dis = dup || (inLine && !s);
        return '<div class="o' + (s && u.emp_code === s.emp_code ? ' now' : '') + (dis ? ' dis' : '') + '" data-act="choose" data-code="' + esc(u.emp_code) + '" data-name="' + esc(u.name) + '" data-role="' + esc(u.role_title || '') + '"' + (dis ? ' data-dis="1"' : '') + '><span>' + esc(u.name) + ' <span class="sm">' + esc(u.role_title || '') + (u.org ? ' · ' + esc(u.org) : '') + '</span></span><span class="sm">' + (dup ? '앞뒤 단계와 같은 사람' : (inLine ? '이미 결재선에 있음' : (u.absent ? '부재 중' : (s && u.emp_code === s.emp_code ? '지금' : '')))) + '</span></div>'; }).join('')
        : '<div class="t">' + (q ? '찾는 사람이 없어요' : '고를 수 있는 사람이 없어요 — 위 칸에서 검색') + '</div>';
      list.innerHTML = h;
    }
    async function setAbsent(i) {
      var s = line[i]; if (!s) return; s.absent = true; s.deputy_name = null; render();
      var d = depCache[s.emp_code]; if (!d) { var r = await db.rpc('hkht_deputy_info', { p_emp_code: s.emp_code }); d = (r.error ? {} : (r.data || {})); depCache[s.emp_code] = d; }
      if (line[i] === s && s.absent) { s.deputy_name = d.deputy_name || null; render(); }
    }
    function move(i, j) { if (j < 0 || j >= line.length || i === j) return; var x = line.splice(i, 1)[0]; line.splice(j, 0, x); render(); }
    function dupWarn(code, at) { var p = at > 0 ? line[at - 1] : null, n = at < line.length - 1 ? line[at + 1] : null; return (p && p.emp_code === code) || (n && n.emp_code === code); }

    root.addEventListener('click', function (e) {
      var t = e.target.closest('[data-act]'); if (!t || !root.contains(t)) return;
      var act = t.getAttribute('data-act'), i = Number(t.getAttribute('data-i'));
      if (act === 'reset') { fromDef(); closePop(); return; }
      if (act === 'pick') { if (popStep === i) { closePop(); return; } if (pop) { pop.parentNode && pop.parentNode.removeChild(pop); pop = null; } openPop(i); return; }
      if (act === 'add') { if (line.length >= 5) return; if (popStep === 'add') { closePop(); return; } if (pop) { pop.parentNode && pop.parentNode.removeChild(pop); pop = null; } openPop('add'); return; }
      if (act === 'abs') { setAbsent(i); return; }
      if (act === 'unabs') { line[i].absent = false; line[i].deputy_name = null; render(); return; }
      if (act === 'up') { move(i, i - 1); return; } if (act === 'down') { move(i, i + 1); return; }
      if (act === 'del') { if (line.length <= 1) return; line.splice(i, 1); if (popStep !== null) closePop(); else render(); return; }
      if (act === 'rmcc') { cc.splice(i, 1); renderCc(); return; }
      if (act === 'choose') {
        if (t.getAttribute('data-dis')) return; var code = t.getAttribute('data-code'), name = t.getAttribute('data-name'), role = t.getAttribute('data-role');
        if (popStep === 'add') { if (dupWarn(code, line.length)) return; line.push({ emp_code: code, name: name, role_title: role || '지정', absent: false, deputy_name: null }); }
        else { var at = popStep; if (dupWarn(code, at)) return; var defAt = def[at]; line[at] = { emp_code: code, name: name, role_title: role || (defAt && defAt.approver_emp_code === code ? defAt.role_title : '지정'), deputy_of: defAt && defAt.approver_emp_code === code ? defAt.deputy_of : null, absent: false, deputy_name: null }; }
        closePop(); return;
      }
      if (act === 'addcc') { if (cc.length >= CC_MAX) return; cc.push({ emp_code: t.getAttribute('data-code'), name: t.getAttribute('data-name'), org: t.getAttribute('data-org') || '' }); $('ccq').value = ''; $('ccpop').style.display = 'none'; renderCc(); return; }
    });
    // 끌어서 순서 바꾸기
    root.addEventListener('dragstart', function (e) { var st = e.target.closest('.st'); if (!st) return; dragFrom = Number(st.getAttribute('data-i')); st.classList.add('drag'); try { e.dataTransfer.setData('text/plain', String(dragFrom)); } catch (x) {} });
    root.addEventListener('dragover', function (e) { var st = e.target.closest('.st'); if (!st || dragFrom === null) return; e.preventDefault(); root.querySelectorAll('.st.over').forEach(function (x) { x.classList.remove('over'); }); st.classList.add('over'); });
    root.addEventListener('drop', function (e) { var st = e.target.closest('.st'); if (!st || dragFrom === null) return; e.preventDefault(); var to = Number(st.getAttribute('data-i')); var from = dragFrom; dragFrom = null; move(from, to); });
    root.addEventListener('dragend', function () { dragFrom = null; root.querySelectorAll('.st.over,.st.drag').forEach(function (x) { x.classList.remove('over'); x.classList.remove('drag'); }); });
    // 참조 검색
    $('ccq').addEventListener('input', function () { clearTimeout(timer); var q = this.value.trim(), p = $('ccpop'); if (!q) { p.style.display = 'none'; return; } timer = setTimeout(async function () {
      var r = await db.rpc('hkht_cc_candidates', { p_q: q }); if (r.error) { p.style.display = ''; p.innerHTML = '<div class="t">' + esc(r.error.message) + '</div>'; return; }
      var rows = (r.data || []).filter(function (u) { return u.emp_code !== me.emp_code && !cc.some(function (c) { return c.emp_code === u.emp_code; }) && !hrAuto.some(function (x) { return x.emp_code === u.emp_code; }) && !line.some(function (s) { return s.emp_code === u.emp_code; }); });
      p.style.display = ''; p.innerHTML = rows.length ? rows.map(function (u) { return '<div class="o" data-act="addcc" data-code="' + esc(u.emp_code) + '" data-name="' + esc(u.name) + '" data-org="' + esc(u.org || '') + '"><span>' + esc(u.name) + ' <span class="sm">' + esc(u.emp_code) + (u.org ? ' · ' + esc(u.org) : '') + '</span></span></div>'; }).join('') : '<div class="t">찾는 사람이 없어요</div>';
    }, 250); });
    document.addEventListener('click', function (e) { if (!e.target.isConnected || !root.isConnected) return; if (!e.target.closest('[data-hl="' + uid + '"] .q')) { var p = $('ccpop'); if (p) p.style.display = 'none'; } if (popStep !== null && !e.target.closest('[data-hl="' + uid + '"]')) closePop(); });

    // 불러오기: 기본 양식 + 경영지원팀장 자동 참조 + 재상신 prefill
    (async function load() {
      var hrList = []; try { var hr = await db.rpc('hkht_approver_candidates', { p_kind: 'certificate', p_step_role: '경영지원팀장' }); hrList = hr.error ? [] : (hr.data || []); } catch (e) {}
      if (!noAutoCc) hrAuto = hrList;
      else { var skip = hrList.map(function (u) { return u.emp_code; }); cc = cc.filter(function (c) { return skip.indexOf(c.emp_code) === -1; }); }   // 2026-12-30 대표님: 보고(생산보고서·공정검사·차량)에는 경영지원팀장 참조 없음 — 지난 상신에서 기억된 참조에 있어도 뺌
      var r = await db.rpc('hkht_resolve_approvers', { p_emp_code: me.emp_code, p_kind: kind });
      if (!root.isConnected) return;
      if (r.error) { loaded = true; def = []; line = []; render(); $('steps').innerHTML = '<span style="color:#b91c1c;font-size:12px">기본 양식을 불러오지 못했어요: ' + esc(r.error.message) + '</span>'; return; }
      def = Array.isArray(r.data) ? r.data : []; loaded = true; fromDef();
      if (opt.prefill && Array.isArray(opt.prefill.line) && opt.prefill.line.length) {   // 재상신: 이전 건의 줄 그대로 (사람·부재)
        line = opt.prefill.line.slice(0, 5).map(function (o) { var d = def.filter(function (x) { return x.approver_emp_code === o.emp_code; })[0]; return { emp_code: o.emp_code, name: o.name, role_title: o.role_title || (d ? d.role_title : '지정'), deputy_of: d ? d.deputy_of : null, absent: !!o.absent, deputy_name: o.deputy_name || null }; });
      }
      render();
    })();

    return {
      getPayload: function () { return { line: line.map(function (s) { var e = { emp_code: s.emp_code }; if (s.absent) e.absent = true; return e; }), cc: cc.map(function (c) { return c.emp_code; }) }; },
      note: note, cc: function () { return cc; }, line: function () { return line; }, loaded: function () { return loaded; }, hasAutoCc: function () { return !noAutoCc && hrAuto.length > 0; },
      summary: function () { var n = note(); return '결재선 ' + line.length + '단계' + (n ? ' (기본 양식과 다름)' : '') + (cc.length ? ' · 참조 ' + cc.length + '명' : ''); },
      destroy: function () { closePop(); root.innerHTML = ''; }
    };
  }
  window.HkhtLine = { mount: mount, GUIDE: GUIDE };
})();
