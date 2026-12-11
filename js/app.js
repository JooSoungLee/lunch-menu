'use strict';
/* 화면: 식단표 · 장보기 · 메뉴·레시피 · 재료·가격 · 설정 */
(function () {
  const Data = window.MenuData, { Dates, Calc, Store } = window, Gen = window.Generator;
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => [...(el || document).querySelectorAll(s)];
  const h = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const won = Calc.won;

  const ICON = {
    left: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5.5 8 12l6.5 6.5"/></svg>',
    right: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 5.5 16 12l-6.5 6.5"/></svg>',
    lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5.5" y="10.5" width="13" height="9" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></svg>',
    unlock: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5.5" y="10.5" width="13" height="9" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 6.6-1.6"/></svg>',
    book: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 7.2c-1.8-1.4-4.3-1.9-7-1.7v12.3c2.7-.2 5.2.3 7 1.7 1.8-1.4 4.3-1.9 7-1.7V5.5c-2.7-.2-5.2.3-7 1.7z"/><path d="M12 7.2v12.3"/></svg>',
    print: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 9V4.5h10V9"/><rect x="4" y="9" width="16" height="7.5" rx="2"/><path d="M7.5 14h9v5.5h-9z"/></svg>',
    auto: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12a7 7 0 1 1-2.05-4.95"/><path d="M19.2 4.6v3.6h-3.6"/></svg>',
    plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5.5v13M5.5 12h13"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5.5 12.5 4 4 9-9"/></svg>',
    more: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h.01M12 12h.01M18 12h.01" stroke-width="2.6"/></svg>',
    download: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4.5v10M7.5 10.5 12 15l4.5-4.5M5 19.5h14"/></svg>',
    upload: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V5M7.5 9.5 12 5l4.5 4.5M5 19.5h14"/></svg>',
    edit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19h3.5L18.5 9 15 5.5 5 15.5z"/><path d="m12.5 8 3.5 3.5"/></svg>',
    alert: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 8v5M12 16.5h.01"/><circle cx="12" cy="12" r="8.5"/></svg>',
  };
  const EFFORT = { 1: '간단', 2: '보통', 3: '손 많이 감' };
  const SPICY = { 0: '안 매움', 1: '약간 매움', 2: '매움' };
  const PROTEINS = ['고기', '생선', '해산물', '계란·두부', '가공', '채소'];
  const METHODS = ['볶음', '무침', '나물', '조림', '구이', '튀김', '찜', '부침', '전', '국', '탕', '찌개', '면', '밥', '김치'];
  const UNITS = ['g', 'ml', '개', '대', '마리', '모', '장', '뿌리', '봉', '통'];
  const ING_CATS = Calc.CAT_ORDER;
  const SLOTS = Data.SLOTS;
  const CAT = Data.CATEGORIES;

  /* ── 상태 ── */
  const loaded = Store.load();
  let S = loaded.state;
  if (loaded.error) {
    try { const raw = localStorage.getItem(Store.KEY); if (raw) localStorage.setItem(`${Store.KEY}.broken-${Date.now()}`, raw); } catch (e) { /* 무시 */ }
  }
  const now = new Date();
  const ui = { tab: 'calendar', y: now.getFullYear(), m: now.getMonth() + 1, menuCat: 'all', menuQuery: '', ingCat: 'all', ingMissing: false, editQty: null, dlg: null };
  (function readHash() {
    const [tab, month] = location.hash.replace('#', '').split('/');
    if (['calendar', 'shopping', 'menus', 'ingredients', 'settings'].includes(tab)) ui.tab = tab;
    if (/^\d{4}-\d{2}$/.test(month || '')) { ui.y = +month.slice(0, 4); ui.m = +month.slice(5); }
  })();

  const mk = () => Dates.monthKey(ui.y, ui.m);
  const curPlan = () => S.plans[mk()];
  const menuMap = () => Calc.menuMapOf(S);
  const menuById = (id) => S.menus.find((x) => x.id === id);
  const monthTitle = () => `${ui.y}년 ${ui.m}월`;
  const slotDef = (key) => SLOTS.find((s) => s.key === key);
  const slotName = (slot, mm) => {
    if (!slot) return '';
    if (slot.menuId) { const mn = (mm || menuMap())[slot.menuId]; return mn ? mn.name : '(지운 메뉴)'; }
    return slot.name || '';
  };
  const shoppingEdits = () => (S.shopping[mk()] = S.shopping[mk()] || { done: {}, qty: {}, extra: [] });

  function save() {
    try { Store.save(S); return true; } catch (e) {
      alert('저장하지 못했어요. 브라우저 저장 공간이 가득 찼을 수 있어요. 식단표 맨 아래 관리에서 백업 파일을 내려받아 두세요.');
      return false;
    }
  }
  function commit(msg) {
    save();
    render();
    if (ui.dlg && $('#dlg').open) refreshDialog();
    if (msg) toast(msg);
  }

  let toastTimer;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  }

  /* ── 대화상자 ── */
  function openDialog(html, kind, args, wide) {
    const dlg = $('#dlg');
    ui.dlg = kind ? { kind, args } : null;
    dlg.className = wide ? 'wide' : '';
    $('.dlg-body', dlg).innerHTML = html;
    if (!dlg.open) dlg.showModal();
    const first = $('[autofocus]', dlg);
    if (first) first.focus(); else $('.dlg-body', dlg).scrollTop = 0;
  }
  function closeDialog() { const d = $('#dlg'); if (d.open) d.close(); ui.dlg = null; }
  function refreshDialog() {
    const k = ui.dlg; if (!k) return;
    const body = $('.dlg-body', $('#dlg'));
    const top = body.scrollTop;
    const fn = { day: openDay, menu: openMenu, issues: openIssues }[k.kind];
    if (fn) { fn(...k.args); body.scrollTop = top; }
  }
  const closeBtn = '<button type="button" class="close-x" data-action="closeDialog" aria-label="닫기"></button>';
  let pendingConfirm = null;
  function confirmDialog({ title, body, ok, danger, onOk }) {
    pendingConfirm = onOk;
    openDialog(`
      <div class="dlg-head">${closeBtn}<h2>${h(title)}</h2></div>
      <div class="dlg-content"><p class="lead">${body}</p></div>
      <div class="dlg-foot">
        <button type="button" class="btn" data-action="closeDialog">취소</button>
        <button type="button" class="btn ${danger ? 'danger' : 'primary'}" data-action="confirmOk">${h(ok || '확인')}</button>
      </div>`);
  }

  /* ════════ 식단표 ════════ */
  function monthNav() {
    const isNow = ui.y === now.getFullYear() && ui.m === now.getMonth() + 1;
    return `
      <div class="month-nav">
        <button type="button" class="icon-btn" data-action="prevMonth" aria-label="이전 달">${ICON.left}</button>
        <h1 class="month-title">${monthTitle()}</h1>
        <button type="button" class="icon-btn" data-action="nextMonth" aria-label="다음 달">${ICON.right}</button>
        ${isNow ? '' : '<button type="button" class="text-btn" data-action="thisMonth">이번 달로</button>'}
      </div>`;
  }

  function viewCalendar() {
    const plan = curPlan();
    const mm = menuMap();
    const days = Dates.businessDays(S.settings, ui.y, ui.m);
    const issues = plan ? Gen.validatePlan(S, ui.y, ui.m) : [];
    const issueByDate = {};
    // 화면에는 꼭 고칠 것(빈 칸·같은 주 중복 등)만 띄우고, 다양성 조언은 점검 창 안에만 둠
    issues.forEach((i) => { if (i.date && i.level === 'error') (issueByDate[i.date] = issueByDate[i.date] || []).push(i); });
    const problems = issues.filter((i) => i.level === 'error');

    // 모르는 값(가격·인원)은 보여 주지 않음. 가격이 다 들어간 달만 원가 표시
    const chips = [];
    if (plan) {
      const mc = Calc.monthCost(S, ui.y, ui.m);
      if (mc.days && !mc.missing.length) {
        const budget = Number(S.settings.budgetPerPerson) || 0;
        chips.push(`<span class="chip${budget && mc.avgPerPerson > budget ? ' chip-over' : ''}">1인 평균 ${won(mc.avgPerPerson)}${budget ? ` · 목표 ${won(budget)}` : ''}</span>`);
        if (mc.total != null) chips.push(`<span class="chip">한 달 약 ${won(mc.total)}</span>`);
      }
      if (problems.length) chips.push(`<button type="button" class="chip chip-btn chip-warn" data-action="openIssues">${ICON.alert}고칠 곳 ${problems.length}개</button>`);
    }

    const backupOld = plan && (!S.lastBackupAt || Dates.diffDays(S.lastBackupAt.slice(0, 10), Dates.today()) > 30);
    const backupNote = backupOld
      ? `<div class="notice soft"><span>${S.lastBackupAt ? '마지막 백업이 30일이 넘었어요.' : '아직 백업 파일을 만든 적이 없어요.'} 브라우저 기록을 지우면 식단이 사라질 수 있어요.</span><button type="button" class="btn sm" data-action="exportBackup">${ICON.download}백업 내려받기</button></div>`
      : '';

    const head = `
      <div class="page-head">
        ${monthNav()}
        <div class="head-actions">
          ${plan ? `<button type="button" class="btn primary" data-action="generate">${ICON.auto}다시 만들기</button>` : ''}
          ${plan ? `<button type="button" class="btn" data-action="print">${ICON.print}인쇄</button>` : ''}
        </div>
      </div>
      ${chips.length ? `<div class="chips">${chips.join('')}</div>` : ''}
      ${backupNote}
      ${plan ? `<p class="cal-legend"><span>메뉴 이름을 누르면 바로 바꿀 수 있어요</span><span>${ICON.lock}고정</span><span>${ICON.book}레시피</span></p>` : ''}`;

    // 가끔 쓰는 것(다른 달 복사, 휴무일·백업, 메뉴 목록, 재료)은 맨 아래 조용한 링크 하나로
    const pageFoot = '<footer class="page-foot"><button type="button" class="foot-link" data-action="monthMore">관리</button></footer>';
    if (!plan) {
      const prevKey = Object.keys(S.plans).sort().reverse().find((k) => k < mk());
      return `<section class="page">${head}
        <div class="empty-card">
          <p class="empty-title">${ui.m}월 식단이 아직 없어요</p>
          <p class="empty-sub">영업일 ${days.length}일에 밥·국·메인·반찬 2가지·김치를 채워 드려요.</p>
          <div class="empty-actions">
            <button type="button" class="btn primary lg" data-action="generate">${ICON.auto}자동으로 만들기</button>
            ${prevKey ? `<button type="button" class="btn lg" data-action="copyFrom" data-from="${prevKey}">${+prevKey.slice(5)}월 식단 복사해 오기</button>` : ''}
          </div>
        </div>
        ${calendarGrid(null, mm, {})}${pageFoot}
      </section>`;
    }
    return `<section class="page">${head}${calendarGrid(plan, mm, issueByDate)}${pageFoot}</section>`;
  }

  function gridCols() {
    return [0, 1, 2, 3, 4, 5, 6].map((w) => (S.settings.closedWeekdays.includes(w) ? 'minmax(0, .46fr)' : 'minmax(0, 1fr)')).join(' ');
  }

  function calendarGrid(plan, mm, issueByDate, forPrint) {
    const first = Dates.iso(ui.y, ui.m, 1);
    const last = Dates.iso(ui.y, ui.m, Dates.daysInMonth(ui.y, ui.m));
    const todayIso = Dates.today();
    const budget = Number(S.settings.budgetPerPerson) || 0;
    const headCells = Dates.WEEKDAYS.map((w, i) => `<div class="cal-dow${S.settings.closedWeekdays.includes(i) ? ' is-closed' : ''}${i === 0 ? ' is-sun' : ''}">${w}</div>`).join('');
    let cells = '';
    let weeks = 0;
    for (let ws = Dates.weekStart(first); ws <= last; ws = Dates.addDays(ws, 7)) {
      weeks++;
      for (let i = 0; i < 7; i++) {
        const d = Dates.addDays(ws, i);
        if (d < first || d > last) { cells += '<div class="cell out" aria-hidden="true"></div>'; continue; }
        cells += dayCell(d, plan, mm, issueByDate, { todayIso, budget, forPrint });
      }
    }
    return `<div class="cal${plan ? '' : ' is-empty'}" style="--cols:${gridCols()}; --weeks:${weeks}">
      <div class="cal-head">${headCells}</div>
      <div class="cal-body">${cells}</div>
    </div>`;
  }

  function dayCell(d, plan, mm, issueByDate, o) {
    const p = Dates.parse(d);
    const wd = Dates.weekday(d);
    const top = `<span class="dnum">${p.d}</span><span class="dlong">${p.m}월 ${p.d}일</span><span class="dow">${Dates.WEEKDAYS[wd]}</span>`;
    if (Dates.isClosed(S.settings, d)) {
      const temp = (S.settings.closedDates || []).includes(d);
      return `<div class="cell closed${wd === 0 ? ' is-sun' : ''}">
        ${o.forPrint || !temp ? `<div class="cell-top">${top}</div>` : `<button type="button" class="cell-top" data-action="openDay" data-date="${d}">${top}</button>`}
        <span class="closed-label">${temp ? '임시 휴무' : '휴무'}</span></div>`;
    }
    const day = plan && plan.days[d];
    const issues = (issueByDate && issueByDate[d]) || [];
    const cls = ['cell', day && day.special ? 'is-special' : '', d === o.todayIso && !o.forPrint ? 'is-today' : '', issues.length && !o.forPrint ? 'has-issue' : '', wd === 0 ? 'is-sun' : ''].filter(Boolean).join(' ');
    const dot = issues.length && !o.forPrint ? `<span class="issue-dot" title="${h(issues.map((i) => i.message).join('\n'))}"></span>` : '';
    const topEl = o.forPrint ? `<div class="cell-top">${top}</div>` : `<button type="button" class="cell-top" data-action="openDay" data-date="${d}" aria-label="${p.m}월 ${p.d}일 식단 고치기">${top}${dot}</button>`;
    const badge = day && day.special ? `<span class="badge-special">${h(day.special.label || '특식')}</span>` : '';
    if (!plan) return `<div class="${cls}">${topEl}</div>`;
    if (!day) return `<div class="${cls}">${topEl}<button type="button" class="cell-empty" data-action="openDay" data-date="${d}">식단 비어 있음</button></div>`;

    // 메뉴 이름을 누르면 그 자리에서 고치고, 자물쇠는 고정, 책은 레시피
    const line = (key, label, extra) => {
      const slot = day.slots[key];
      const name = slotName(slot, mm);
      if (o.forPrint) return `<li class="dish ${extra || ''}"><span class="dish-lbl">${label}</span><span class="dish-name${slot ? '' : ' muted'}">${slot ? h(name) : '-'}</span></li>`;
      const at = `data-date="${d}" data-slot="${key}"`;
      const nameEl = `<button type="button" class="dish-name${slot ? '' : ' is-missing'}" data-action="editDish" ${at} aria-label="${p.m}월 ${p.d}일 ${label} ${slot ? `${h(name)}, 눌러서 바꾸기` : '비어 있음, 눌러서 넣기'}">${slot ? h(name) : '+ 넣기'}</button>`;
      // 밥·김치는 거의 안 바꾸니 고정했을 때만 자물쇠를 보임
      const base = key === 'rice' || key === 'kimchi';
      const tools = slot && (!base || slot.locked) ? `<span class="dish-tools">
          <button type="button" class="tool${slot.locked ? ' is-on' : ''}" data-action="toggleLock" ${at} aria-pressed="${!!slot.locked}" aria-label="${slot.locked ? '고정 풀기' : '고정하기'}" title="${slot.locked ? '고정됨: 다시 만들어도 안 바뀌어요' : '고정하기'}">${slot.locked ? ICON.lock : ICON.unlock}</button>
          ${slot.menuId && !base ? `<button type="button" class="tool" data-action="openMenu" ${at} aria-label="${h(name)} 레시피" title="레시피">${ICON.book}</button>` : ''}
        </span>` : '';
      return `<li class="dish ${extra || ''}${slot && slot.locked ? ' is-locked' : ''}"><span class="dish-lbl">${label}</span>${nameEl}${tools}</li>`;
    };
    let cost = '';
    if (!o.forPrint) {
      const c = Calc.dayCost(S, day.slots, mm);
      if (c.complete) cost = `<div class="cell-cost${o.budget && c.perPerson > o.budget ? ' over' : ''}">1인 ${won(c.perPerson)}</div>`;
    }
    // 인쇄는 칸이 좁아 밥·김치를 한 줄로
    const base = o.forPrint
      ? `<li class="dish dish-base"><span class="dish-lbl">밥·김치</span><span class="dish-name">${h([slotName(day.slots.rice, mm), slotName(day.slots.kimchi, mm)].filter(Boolean).join(' · ') || '-')}</span></li>`
      : '';
    return `<div class="${cls}">${topEl}${badge}
      <ul class="dishes">
        ${o.forPrint ? '' : line('rice', '밥', 'dish-base')}${line('soup', '국')}${line('main', '메인', 'dish-main')}${line('side1', '반찬')}${line('side2', '반찬')}${o.forPrint ? base : line('kimchi', '김치', 'dish-base')}
      </ul>${cost}</div>`;
  }

  /* 하루 고치기 */
  function openDay(d) {
    const label = Dates.label(d);
    if (Dates.isClosed(S.settings, d)) {
      const temp = (S.settings.closedDates || []).includes(d);
      openDialog(`
        <div class="dlg-head">${closeBtn}<p class="eyebrow">휴무일</p><h2>${label}</h2></div>
        <div class="dlg-content"><p class="lead">${temp ? '이 날은 임시 휴무로 정해 두었어요.' : `매주 ${Dates.WEEKDAYS[Dates.weekday(d)]}요일은 정기 휴무예요. 휴무 요일은 휴무일 설정에서 바꿀 수 있어요.`}</p></div>
        <div class="dlg-foot">${temp ? `<button type="button" class="btn primary" data-action="reopenDay" data-date="${d}">이 날 영업하기</button>` : '<button type="button" class="btn" data-action="tab" data-tab="settings">휴무일 설정</button>'}</div>`, 'day', [d]);
      return;
    }
    const plan = curPlan();
    const day = plan && plan.days[d];
    const mm = menuMap();
    const rows = SLOTS.map((s) => {
      const slot = day && day.slots[s.key];
      const name = slotName(slot, mm);
      return `<div class="slot-row">
        <span class="slot-lbl">${s.label}</span>
        <div class="slot-name">
          ${slot ? (slot.menuId ? `<button type="button" class="link-strong" data-action="openMenu" data-date="${d}" data-slot="${s.key}">${h(name)}</button>` : `<span>${h(name)}</span>`)
            + (slot.locked ? `<span class="pill">${ICON.lock}고정</span>` : '') : '<span class="muted">비어 있음</span>'}
        </div>
      </div>`;
    }).join('');
    const issues = plan ? Gen.validatePlan(S, ui.y, ui.m).filter((i) => i.date === d && i.level === 'error') : [];
    let costHtml = '';
    if (day) {
      const c = Calc.dayCost(S, day.slots, mm);
      costHtml = c.complete
        ? `<p class="day-cost">1인 예상 원가 <strong>${won(c.perPerson)}</strong>${c.total != null ? ` · ${S.settings.headcount}명 ${won(c.total)}` : ''}</p>`
        : '';
    }
    openDialog(`
      <div class="dlg-head">${closeBtn}<p class="eyebrow">${day && day.special ? h(day.special.label) : '점심 식단'}</p><h2>${label}</h2></div>
      <div class="dlg-content">
        ${issues.length ? `<ul class="issue-list">${issues.map((i) => `<li class="lv-${i.level}">${h(i.message)}</li>`).join('')}</ul>` : ''}
        <div class="slot-rows">${rows}</div>
        ${costHtml}
      </div>
      <div class="dlg-foot">
        <button type="button" class="btn ghost" data-action="closeDay" data-date="${d}">이 날 쉬기</button>
        <button type="button" class="btn primary" data-action="regenDay" data-date="${d}">${ICON.auto}${day ? '이 날만 다시 만들기' : '이 날 식단 만들기'}</button>
      </div>`, 'day', [d]);
  }

  /* 메뉴 상세(레시피) */
  function menuDetail(menu) {
    const it = Calc.scaledItems(S, menu);
    const hc = S.settings.headcount;
    const serves = menu.serves || 10;
    const f = it.factor;
    const chips = [CAT[menu.cat], menu.method, menu.time ? `약 ${menu.time}분` : '', EFFORT[menu.effort || 1], menu.spicy ? SPICY[menu.spicy] : '', menu.special ? Data.SPECIAL_LABEL[menu.special.kind] : '']
      .filter(Boolean).map((c) => `<span class="chip sm">${h(c)}</span>`).join('');
    const basis = `<strong>${hc || serves}인분</strong> 양이에요.`;
    const big = f >= 3 ? '<br>양이 많으면 똑같이 곱해도 맛이 달라질 수 있어요. 양념은 나눠 넣으며 맛을 보세요.' : '';
    const ingRows = it.ing.map((x) => `<tr><th scope="row">${h(x.name)}</th><td class="qty">${Calc.formatQty(x.qty, x.unit)}</td><td class="prep">${h(x.prep)}</td></tr>`).join('');
    const sauceRows = it.sauce.map((x) => `<tr><th scope="row">${h(x.name)}</th><td class="qty">${Calc.formatQty(x.qty, x.unit)}</td></tr>`).join('');
    const c = Calc.menuCost(S, menu);
    // 가격을 다 아는 메뉴만 원가 표시. 모르면 아예 안 보여 줌
    const costHtml = c.complete
      ? `<section class="rsec"><h3>예상 원가</h3><p>1인 <strong>${won(c.perServing)}</strong> · ${hc || serves}인분 ${won(c.perServing * (hc || serves))}</p></section>`
      : '';
    // 원본 글: 이 레시피의 재료·순서를 맞춰 적은 그 글로 바로 연결
    const src = menu.source;
    const sourceHtml = src && src.url ? `<section class="rsec source"><h3>원본 레시피</h3>
        <div class="btn-row">
          <a class="btn" href="${h(src.url)}" target="_blank" rel="noopener">${h(src.site || '원본 글')}에서 보기</a>
          ${src.video ? `<a class="btn" href="https://www.youtube.com/watch?v=${h(src.video)}" target="_blank" rel="noopener">영상으로 보기</a>` : ''}
        </div>
        <p class="hint">${h(src.author ? `${src.author} 님 글` : '')}${src.serves ? ` · 원본은 ${src.serves}인분이라 양을 늘려 적었어요` : ''}</p>
      </section>` : '';
    return `
      <div class="chips">${chips}</div>
      <p class="basis">${basis} 수량은 참고값이니 맛을 보며 조절하세요.${big}</p>
      ${menu.ing.length ? `<section class="rsec"><h3>재료와 손질</h3><table class="ing-table"><tbody>${ingRows}</tbody></table></section>` : ''}
      ${menu.sauce.length ? `<section class="rsec"><h3>양념</h3><table class="ing-table sauce"><tbody>${sauceRows}</tbody></table></section>` : ''}
      ${menu.steps.length ? `<section class="rsec"><h3>조리 순서</h3><ol class="steps">${menu.steps.map((s) => `<li>${h(s)}</li>`).join('')}</ol></section>` : '<p class="muted">조리 순서가 아직 없어요.</p>'}
      ${menu.tips.length ? `<section class="rsec"><h3>주의할 점</h3><ul class="tips">${menu.tips.map((s) => `<li>${h(s)}</li>`).join('')}</ul></section>` : ''}
      ${menu.memo ? `<section class="rsec"><h3>메모</h3><p class="memo">${h(menu.memo)}</p></section>` : ''}
      ${costHtml}
      ${sourceHtml}`;
  }

  function openMenu(d, slotKey, menuId) {
    let menu = null, slot = null;
    if (d) {
      const day = curPlan() && curPlan().days[d];
      slot = day && day.slots[slotKey];
      menu = slot && slot.menuId ? menuById(slot.menuId) : null;
    } else menu = menuById(menuId);
    const ctxLine = d ? `${slotDef(slotKey).label} · ${Dates.label(d)}` : (menu ? CAT[menu.cat] : '');
    const title = menu ? menu.name : (slot && (slot.name || '(지운 메뉴)')) || '';
    const body = menu ? menuDetail(menu)
      : '<p class="lead">직접 적은 메뉴라 레시피와 재료가 없어요. 장보기에서도 빠져요.</p>';
    openDialog(`
      <div class="dlg-head">${closeBtn}<p class="eyebrow">${h(ctxLine)}</p><h2>${h(title)}</h2></div>
      <div class="dlg-content recipe">${body}</div>`, 'menu', [d, slotKey, menuId], true);
  }

  function openIssues() {
    const issues = Gen.validatePlan(S, ui.y, ui.m);
    const order = { error: 0, warn: 1, info: 2 };
    issues.sort((a, b) => order[a.level] - order[b.level]);
    const lv = { error: '꼭 고칠 것', warn: '살펴볼 것', info: '참고' };
    openDialog(`
      <div class="dlg-head">${closeBtn}<p class="eyebrow">${monthTitle()}</p><h2>규칙 점검</h2></div>
      <div class="dlg-content">
        ${issues.length ? `<ul class="issue-list big">${issues.map((i) => `<li class="lv-${i.level}"><span class="pill">${lv[i.level]}</span>${i.date ? `<button type="button" class="link" data-action="openDay" data-date="${i.date}">${h(i.message)}</button>` : h(i.message)}</li>`).join('')}</ul>` : '<p class="lead">문제가 없어요.</p>'}
        <p class="hint">"꼭 고칠 것"은 휴무일·식단 구성·같은 주 중복이고, "살펴볼 것"은 다양성과 조합에 관한 거예요.</p>
      </div>`, 'issues', []);
  }

  /* 생성 */
  function runGenerate(allowWeeklyRepeat) {
    const r = Gen.generateMonth(S, ui.y, ui.m, { allowWeeklyRepeat });
    if (!r.ok) {
      const relaxable = r.conflicts.every((c) => c.relaxable);
      openDialog(`
        <div class="dlg-head">${closeBtn}<p class="eyebrow">${monthTitle()}</p><h2>식단을 만들 수 없어요</h2></div>
        <div class="dlg-content">
          <p class="lead">조건이 서로 맞지 않아서 무리하게 만들지 않았어요.</p>
          <ul class="conflicts">${r.conflicts.map((c) => `<li><p>${h(c.message)}</p><p class="fix">${h(c.fix)}</p></li>`).join('')}</ul>
        </div>
        <div class="dlg-foot">
          <button type="button" class="btn" data-action="tab" data-tab="${r.conflicts.some((c) => c.code === 'noMenu' || c.code === 'weekShort') ? 'menus' : 'settings'}">${r.conflicts.some((c) => c.cat) ? '메뉴 켜러 가기' : '휴무일·특식 설정'}</button>
          ${relaxable ? '<button type="button" class="btn primary" data-action="generateRelaxed">같은 주 중복 허용하고 만들기</button>' : ''}
        </div>`);
      return;
    }
    S.plans[mk()] = r.plan;
    save(); render();
    if (r.warnings.length) {
      openDialog(`
        <div class="dlg-head">${closeBtn}<p class="eyebrow">${monthTitle()}</p><h2>식단을 만들었어요</h2></div>
        <div class="dlg-content"><p class="lead">아래는 조건을 조금 완화했거나 알려 드릴 내용이에요.</p>
          <ul class="issue-list">${r.warnings.map((w) => `<li class="lv-warn">${h(w.message)}</li>`).join('')}</ul></div>
        <div class="dlg-foot"><button type="button" class="btn primary" data-action="closeDialog">확인</button></div>`);
    } else { closeDialog(); toast(`${ui.m}월 식단을 만들었어요.`); }
  }

  /* ════════ 장보기 ════════ */
  // 시장에서 도는 순서대로 묶기
  const SHOP_GROUPS = [['고기·생선', ['육류', '수산']], ['채소', ['채소']], ['두부·계란·가공품', ['가공']], ['건어물·곡물', ['건어물', '곡물']], ['양념·조미료', ['양념']]];
  const MONTHLY_GROUPS = [['양념·조미료', ['양념']], ['쌀·김치·국물 재료', ['곡물', '가공', '건어물', '채소', '육류', '수산']]];
  const needsBuy = (i) => i.packs > 0 || !!i.qtyEdit;

  function shopLists(sp) {
    const trips = sp.trips.map((t, i) => {
      const p = Dates.parse(t.date);
      return {
        key: t.date, items: t.items, extra: t.extra, days: t.days, groups: SHOP_GROUPS,
        tab: sp.byWeek ? `${i + 1}주차` : `${p.m}/${p.d} (${Dates.WEEKDAYS[Dates.weekday(t.date)]})`,
        title: sp.byWeek ? `${i + 1}주차 장보기` : `${Dates.label(t.date)} 장보기`,
        sub: `${t.days.map(Dates.shortLabel).join(', ')} 식단에 쓸 재료`,
      };
    });
    const monthly = {
      key: 'monthly', items: sp.monthly.items, extra: sp.monthly.extra, groups: MONTHLY_GROUPS, days: [],
      tab: '한 달치 장보기', title: `${ui.m}월 한 달치 장보기`, sub: '양념·조미료, 쌀·김치처럼 한 달에 한 번 사는 것',
    };
    return { trips, monthly };
  }

  function viewShopping() {
    const plan = curPlan();
    const head = `<div class="page-head">${monthNav()}<div class="head-actions">${plan ? `<button type="button" class="btn" data-action="print">${ICON.print}인쇄</button>` : ''}</div></div>`;
    if (!plan) return `<section class="page">${head}<div class="empty-card"><p class="empty-title">${ui.m}월 식단이 아직 없어요</p><p class="empty-sub">식단을 만들면 장보기 목록이 저절로 생겨요.</p><button type="button" class="btn primary lg" data-action="tab" data-tab="calendar">식단표로 가기</button></div></section>`;
    const sp = Calc.shoppingPlan(S, ui.y, ui.m);
    const { trips, monthly } = shopLists(sp);
    const all = [monthly, ...trips];
    let cur = all.find((l) => l.key === ui.shopKey);
    if (!cur) {
      const today = Dates.today();
      cur = trips.find((t) => t.days[t.days.length - 1] >= today) || trips[0] || monthly;
      ui.shopKey = cur.key;
    }
    const tabBtn = (l) => {
      const list = [...l.items.filter(needsBuy), ...l.extra];
      const done = list.filter((x) => x.done).length;
      const allDone = list.length && done === list.length;
      return `<button type="button" class="shop-tab${l === cur ? ' is-on' : ''}${allDone ? ' is-done' : ''}" data-action="shopTab" data-key="${l.key}" aria-pressed="${l === cur}">
        <span class="st-title">${h(l.tab)}</span><span class="st-sub">${allDone ? '다 샀어요' : `${list.length - done}개 남음`}</span></button>`;
    };
    const hc = S.settings.headcount;
    const wds = S.settings.shoppingWeekdays || [];
    const setup = `<div class="shop-setup">
        <label class="mini">몇 명 분<input class="input sm num" type="number" min="1" inputmode="numeric" data-change="setting" data-rerender="1" data-field="headcount" value="${h(hc || '')}" placeholder="10" aria-label="하루 점심 인원">명</label>
        <div class="mini">장 보는 요일<div class="seg wd sm" role="group" aria-label="장 보는 요일">${Dates.WEEKDAYS.map((w, i) => `<button type="button" data-action="toggleShopWd" data-wd="${i}" aria-pressed="${wds.includes(i)}">${w}</button>`).join('')}</div></div>
      </div>`;
    return `<section class="page shop-page">${head}${setup}
      <div class="shop-switch">
        <div class="shop-tabs-group"><p class="tabs-label">한 달에 한 번</p>${tabBtn(monthly)}</div>
        <div class="shop-tabs-group grow"><p class="tabs-label">${wds.length ? '장 볼 때마다' : '한 주씩'}</p><div class="tab-scroll">${trips.map(tabBtn).join('')}</div></div>
      </div>
      ${shopListCard(cur)}
    </section>`;
  }

  function shopRow(it) {
    const needTxt = Calc.formatQty(it.need, it.unit);
    const buyTxt = it.packs === 1 ? h(it.packLabel || '1개') : `${h(it.packLabel || '포장')} × ${it.packs}`;
    const editing = ui.editQty === it.key;
    const buy = editing
      ? `<form class="qty-form" data-submit="saveQty" data-key="${h(it.key)}"><input name="qty" class="input sm" value="${h(it.qtyEdit || (it.packs ? `${it.packLabel} × ${it.packs}` : ''))}" autofocus aria-label="살 양"><button class="btn sm primary">저장</button>${it.qtyEdit ? `<button type="button" class="btn sm ghost" data-action="resetQty" data-key="${h(it.key)}">원래대로</button>` : ''}</form>`
      : `<button type="button" class="buy-btn" data-action="editQty" data-key="${h(it.key)}" title="살 양 고치기">${it.qtyEdit ? h(it.qtyEdit) : buyTxt}</button>`;
    const menus = `${it.menus.slice(0, 2).join(', ')}${it.menus.length > 2 ? ` 외 ${it.menus.length - 2}개` : ''}`;
    return `<li class="shop-row${it.done ? ' is-done' : ''}">
      <button type="button" class="check" data-action="toggleDone" data-key="${h(it.key)}" aria-pressed="${it.done}" aria-label="${h(it.name)} 샀어요">${ICON.check}</button>
      <button type="button" class="shop-main" data-action="toggleDone" data-key="${h(it.key)}"><span class="shop-name">${h(it.name)}</span><span class="shop-sub">${needTxt} 필요 · ${h(menus)}</span></button>
      <div class="shop-buy">${buy}${it.cost ? `<span class="shop-cost">${won(it.cost)}</span>` : ''}</div>
    </li>`;
  }

  function shopListCard(l) {
    const toBuy = l.items.filter(needsBuy);
    const enough = l.items.filter((i) => !needsBuy(i));
    const sections = l.groups.map(([name, cats]) => {
      const rows = toBuy.filter((i) => cats.includes(i.cat));
      return rows.length ? `<h3 class="shop-sec">${name}</h3><ul class="shop-list">${rows.map(shopRow).join('')}</ul>` : '';
    }).join('');
    const extra = l.extra.length ? `<h3 class="shop-sec">직접 추가한 것</h3><ul class="shop-list">${l.extra.map((x) => `<li class="shop-row${x.done ? ' is-done' : ''}">
        <button type="button" class="check" data-action="toggleExtra" data-id="${x.id}" aria-pressed="${!!x.done}" aria-label="${h(x.name)} 샀어요">${ICON.check}</button>
        <button type="button" class="shop-main" data-action="toggleExtra" data-id="${x.id}"><span class="shop-name">${h(x.name)}</span></button>
        <div class="shop-buy"><span class="buy-static">${h(x.qty)}</span><button type="button" class="btn sm ghost" data-action="removeExtra" data-id="${x.id}">지우기</button></div>
      </li>`).join('')}</ul>` : '';
    const total = toBuy.length + l.extra.length;
    const done = toBuy.filter((i) => i.done).length + l.extra.filter((x) => x.done).length;
    // 가격을 모두 아는 경우에만 합계 표시
    const priced = toBuy.length && toBuy.every((i) => i.cost != null && !i.qtyEdit);
    const sum = priced ? toBuy.reduce((a, i) => a + i.cost, 0) : 0;
    return `<article class="shop-card">
      <header class="shop-head">
        <div><h2>${h(l.title)}</h2><p>${h(l.sub)}</p></div>
        <span class="shop-progress">${total ? `${done}/${total} 샀어요` : '살 것 없음'}${sum ? ` · 약 ${won(sum)}` : ''}</span>
      </header>
      ${sections || (l.extra.length ? '' : '<p class="shop-empty">이번에는 살 것이 없어요.</p>')}${extra}
      ${enough.length ? `<details class="shop-enough"><summary>안 사도 되는 것 ${enough.length}개 <small>지난번에 산 것이나 있는 것으로 충분해요</small></summary><ul class="shop-list">${enough.map((it) => `<li class="shop-row is-muted"><span></span><div class="shop-main"><span class="shop-name">${h(it.name)}</span><span class="shop-sub">${Calc.formatQty(it.need, it.unit)} 필요</span></div><div></div></li>`).join('')}</ul></details>` : ''}
      <form class="extra-form" data-submit="addExtra" data-trip="${l.key}">
        <input name="name" class="input sm" placeholder="더 살 것 적기" aria-label="더 살 것" required>
        <input name="qty" class="input sm qty" placeholder="양" aria-label="양">
        <button class="btn sm">${ICON.plus}추가</button>
      </form>
    </article>`;
  }

  /* ════════ 메뉴·레시피 ════════ */
  function viewMenus() {
    const cats = [['all', '전체'], ['soup', '국'], ['main', '메인'], ['side', '반찬'], ['special', '특식'], ['rice', '밥'], ['kimchi', '김치'], ['off', '안 쓰는 메뉴']];
    const q = ui.menuQuery.trim();
    const list = S.menus.filter((mn) => {
      if (q && !mn.name.includes(q)) return false;
      if (ui.menuCat === 'all') return true;
      if (ui.menuCat === 'special') return !!mn.special;
      if (ui.menuCat === 'off') return mn.enabled === false;
      if (ui.menuCat === 'main') return mn.cat === 'main' && !mn.special;
      return mn.cat === ui.menuCat;
    });
    const groups = [['main', '메인'], ['special', '특식'], ['soup', '국'], ['side', '반찬'], ['rice', '밥'], ['kimchi', '김치']].map(([k, label]) => {
      const items = list.filter((mn) => (k === 'special' ? !!mn.special : mn.cat === k && !mn.special));
      if (!items.length) return '';
      const on = items.filter((x) => x.enabled !== false).length;
      return `<section class="menu-group"><h2>${label}<span class="count">${on}/${items.length}개 사용</span></h2><ul class="menu-list">${items.map(menuRow).join('')}</ul></section>`;
    }).join('');
    return `<section class="page">
      <div class="page-head"><div><button type="button" class="text-btn back" data-action="tab" data-tab="calendar">${ICON.left}식단표로</button><h1 class="page-title">메뉴 목록</h1></div><div class="head-actions"><button type="button" class="btn primary" data-action="menuEdit" data-id="">${ICON.plus}메뉴 추가</button></div></div>
      <div class="filter-bar">
        <div class="seg" role="group" aria-label="분류">${cats.map(([k, l]) => `<button type="button" data-action="menuCat" data-cat="${k}" aria-pressed="${ui.menuCat === k}">${l}</button>`).join('')}</div>
        <input type="search" class="input search" placeholder="메뉴 찾기" value="${h(ui.menuQuery)}" data-input="menuQuery" aria-label="메뉴 찾기">
      </div>
      <p class="hint">끈 메뉴는 자동으로 만들 때 쓰지 않아요. 레시피 수량은 10인분 기준 참고값이에요.</p>
      ${groups || '<div class="empty-card"><p class="empty-title">찾는 메뉴가 없어요</p></div>'}
    </section>`;
  }
  function menuRow(mn) {
    const meta = [mn.method, mn.time ? `${mn.time}분` : '', (mn.tags || []).join('·'), mn.effort >= 3 ? '손 많이 감' : '', mn.spicy ? SPICY[mn.spicy] : '', mn.special ? (mn.special.kind === 'season' ? `${(mn.special.months || []).join('·')}월` : Data.SPECIAL_LABEL[mn.special.kind]) : ''].filter(Boolean).join(' · ');
    const on = mn.enabled !== false;
    return `<li class="menu-row${on ? '' : ' is-off'}">
      <button type="button" class="menu-open" data-action="openRecipe" data-id="${mn.id}"><span class="menu-name">${h(mn.name)}</span><span class="menu-meta">${h(meta)}</span></button>
      <button type="button" class="switch" role="switch" aria-checked="${on}" data-action="menuToggle" data-id="${mn.id}"><span class="switch-track"></span><span class="switch-text">${on ? '사용' : '안 씀'}</span></button>
    </li>`;
  }

  function ingOptions(selected) {
    const byCat = {};
    Object.values(S.ingredients).forEach((i) => { (byCat[i.cat] = byCat[i.cat] || []).push(i); });
    return Object.keys(byCat).sort((a, b) => ING_CATS.indexOf(a) - ING_CATS.indexOf(b)).map((c) => `<optgroup label="${h(c)}">${byCat[c].sort((a, b) => a.name.localeCompare(b.name, 'ko')).map((i) => `<option value="${i.id}"${i.id === selected ? ' selected' : ''}>${h(i.name)} (${h(i.unit)})</option>`).join('')}</optgroup>`).join('');
  }
  function ingRow(kind, it) {
    it = it || { id: '', qty: '', prep: '' };
    return `<div class="ing-row" data-kind="${kind}">
      <select class="input sm" name="ingId" aria-label="재료">${it.id ? '' : '<option value="">재료 고르기</option>'}${ingOptions(it.id)}</select>
      <input class="input sm qty" name="qty" type="number" step="any" min="0" value="${h(it.qty)}" placeholder="양" aria-label="양">
      ${kind === 'ing' ? `<input class="input sm" name="prep" value="${h(it.prep)}" placeholder="손질 방법" aria-label="손질 방법">` : ''}
      <button type="button" class="btn sm ghost" data-action="removeRow" aria-label="이 줄 지우기">빼기</button>
    </div>`;
  }

  function openMenuEdit(id, preset) {
    const isNew = !id;
    const mn = isNew ? Object.assign({ id: '', name: '', cat: 'side', serves: 10, enabled: true, tags: [], protein: '채소', method: '', spicy: 0, effort: 1, time: 30, similar: '', special: null, memo: '', ing: [], sauce: [], steps: [], tips: [] }, preset || {}) : menuById(id);
    const sp = mn.special ? mn.special.kind : '';
    const months = (mn.special && mn.special.months) || [6, 7, 8];
    const opt = (list, val) => list.map(([v, l]) => `<option value="${v}"${String(v) === String(val) ? ' selected' : ''}>${h(l)}</option>`).join('');
    openDialog(`
      <div class="dlg-head">${closeBtn}<p class="eyebrow">메뉴·레시피</p><h2>${isNew ? '새 메뉴' : `${h(mn.name)} 고치기`}</h2></div>
      <form id="menu-form" class="dlg-content form" data-submit="menuSave" data-id="${h(mn.id)}">
        <div class="form-grid">
          <label class="field span2">메뉴 이름<input class="input" name="name" value="${h(mn.name)}" required ${isNew ? 'autofocus' : ''}></label>
          <label class="field">분류<select class="input" name="cat">${opt(Object.entries(CAT), mn.cat)}</select></label>
          <label class="field">기준 인분<input class="input" name="serves" type="number" min="1" value="${h(mn.serves || 10)}"></label>
          <label class="field">주재료 <small>쉼표로 구분</small><input class="input" name="tags" value="${h((mn.tags || []).join(', '))}" placeholder="예: 감자, 돼지고기"></label>
          <label class="field">재료 종류<select class="input" name="protein">${opt(PROTEINS.map((p) => [p, p]), mn.protein)}</select></label>
          <label class="field">조리 방식<input class="input" name="method" list="methods" value="${h(mn.method)}"></label>
          <label class="field">조리 시간(분)<input class="input" name="time" type="number" min="0" value="${h(mn.time)}"></label>
          <label class="field">매운 정도<select class="input" name="spicy">${opt([[0, '안 매움'], [1, '약간 매움'], [2, '매움']], mn.spicy || 0)}</select></label>
          <label class="field">손 가는 정도<select class="input" name="effort">${opt([[1, '간단'], [2, '보통'], [3, '손 많이 감']], mn.effort || 1)}</select></label>
          <label class="field">비슷한 메뉴 묶음 <small>같은 이름끼리 이어서 안 나와요</small><input class="input" name="similar" value="${h(mn.similar)}" placeholder="예: 생선구이"></label>
          <label class="field check-field"><input type="checkbox" name="enabled" ${mn.enabled !== false ? 'checked' : ''}> 자동으로 만들 때 쓰기</label>
        </div>
        <datalist id="methods">${METHODS.map((m) => `<option value="${m}">`).join('')}</datalist>
        <fieldset class="fset" data-show-when-main>
          <legend>특식 <small>메인 메뉴만</small></legend>
          <select class="input" name="special">${opt([['', '일반 메뉴'], ['monthly', '이달의 특식'], ['season', '계절 특식'], ['boknal', '복날 특식']], sp)}</select>
          <div class="months">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((x) => `<label><input type="checkbox" name="month" value="${x}" ${months.includes(x) ? 'checked' : ''}>${x}월</label>`).join('')}</div>
          <p class="hint">계절 특식은 고른 달에만 나와요.</p>
        </fieldset>
        <fieldset class="fset"><legend>재료와 손질 <small>기준 인분 분량</small></legend>
          <div class="rows" data-rows="ing">${mn.ing.map((it) => ingRow('ing', it)).join('')}</div>
          <button type="button" class="btn sm" data-action="addRow" data-kind="ing">${ICON.plus}재료 추가</button>
        </fieldset>
        <fieldset class="fset"><legend>양념</legend>
          <div class="rows" data-rows="sauce">${mn.sauce.map((it) => ingRow('sauce', it)).join('')}</div>
          <button type="button" class="btn sm" data-action="addRow" data-kind="sauce">${ICON.plus}양념 추가</button>
          <p class="hint">목록에 없는 재료는 재료·가격 화면에서 먼저 추가해 주세요.</p>
        </fieldset>
        <label class="field">조리 순서 <small>한 줄에 한 단계</small><textarea class="input" name="steps" rows="7">${h(mn.steps.join('\n'))}</textarea></label>
        <label class="field">주의할 점 <small>한 줄에 하나</small><textarea class="input" name="tips" rows="3">${h(mn.tips.join('\n'))}</textarea></label>
        <label class="field">메모 <small>대량 조리 때 고친 양념 비율 등</small><textarea class="input" name="memo" rows="2">${h(mn.memo)}</textarea></label>
        <div class="form-grid">
          <label class="field">원본 사이트 이름 <small>예: 만개의레시피</small><input class="input" name="sourceLabel" value="${h(mn.source ? mn.source.site || mn.source.label || '' : '')}"></label>
          <label class="field">원본 레시피 주소 <small>https://로 시작</small><input class="input" name="sourceUrl" type="url" value="${h(mn.source ? mn.source.url : '')}" placeholder="https://"></label>
        </div>
        <div class="dlg-foot in-form">
          ${isNew ? '' : `<button type="button" class="btn danger ghost" data-action="menuDelete" data-id="${mn.id}">메뉴 지우기</button>`}
          <button type="button" class="btn" data-action="closeDialog">취소</button>
          <button class="btn primary">저장</button>
        </div>
      </form>`, 'menuEdit', [id], true);
  }

  function saveMenuForm(form) {
    const el = form.elements;
    const val = (n) => (el[n] ? el[n].value.trim() : '');
    const name = val('name');
    if (!name) { toast('메뉴 이름을 적어 주세요.'); return; }
    const cat = val('cat');
    const rows = (kind) => $$(`.ing-row[data-kind="${kind}"]`, form).map((r) => ({
      id: $('[name=ingId]', r).value, qty: Number($('[name=qty]', r).value) || 0, prep: kind === 'ing' ? $('[name=prep]', r).value.trim() : undefined,
    })).filter((x) => x.id).map((x) => (kind === 'ing' ? x : { id: x.id, qty: x.qty }));
    const spKind = val('special');
    const months = $$('[name=month]:checked', form).map((x) => +x.value);
    const data = {
      name, cat, serves: Math.max(1, Number(val('serves')) || 10),
      tags: val('tags').split(/[,，]/).map((t) => t.trim()).filter(Boolean),
      protein: val('protein'), method: val('method'), time: Number(val('time')) || 0,
      spicy: Number(val('spicy')) || 0, effort: Number(val('effort')) || 1, similar: val('similar'),
      enabled: el.enabled.checked,
      special: cat === 'main' && spKind ? (spKind === 'season' ? { kind: 'season', months: months.length ? months : [6, 7, 8] } : { kind: spKind }) : null,
      ing: rows('ing'), sauce: rows('sauce'),
      steps: val('steps').split('\n').map((s) => s.trim()).filter(Boolean),
      tips: val('tips').split('\n').map((s) => s.trim()).filter(Boolean),
      memo: val('memo'),
      edited: true, // 직접 고친 메뉴는 기본 레시피가 바뀌어도 덮어쓰지 않음
    };
    const id = form.dataset.id;
    // 주소가 같으면 작성자·영상 같은 원본 정보는 그대로 둠
    const oldSrc = id && menuById(id) ? menuById(id).source : null;
    const url = val('sourceUrl');
    data.source = /^https?:\/\//.test(url) ? Object.assign({}, oldSrc && oldSrc.url === url ? oldSrc : {}, { site: val('sourceLabel') || '원본 글', url }) : null;
    if (id) Object.assign(menuById(id), data);
    else S.menus.push(Object.assign({ id: `u_${Date.now().toString(36)}` }, data));
    closeDialog();
    commit(id ? '저장했어요. 식단표·장보기·원가에 바로 반영돼요.' : '메뉴를 추가했어요.');
  }

  /* ════════ 재료·가격 ════════ */
  function viewIngredients() {
    const all = Object.values(S.ingredients);
    const priced = all.filter((i) => i.price != null && i.price !== '').length;
    const usedBy = {};
    S.menus.forEach((mn) => [...mn.ing, ...mn.sauce].forEach((it) => { (usedBy[it.id] = usedBy[it.id] || new Set()).add(mn.name); }));
    const list = all.filter((i) => (ui.ingCat === 'all' || i.cat === ui.ingCat) && (!ui.ingMissing || i.price == null || i.price === ''))
      .sort((a, b) => (ING_CATS.indexOf(a.cat) - ING_CATS.indexOf(b.cat)) || a.name.localeCompare(b.name, 'ko'));
    const opt = (arr, v) => arr.map((x) => `<option${x === v ? ' selected' : ''}>${h(x)}</option>`).join('');
    const rows = list.map((i) => {
      const used = usedBy[i.id] ? usedBy[i.id].size : 0;
      const up = Calc.unitPrice(i);
      return `<tr data-id="${i.id}">
        <td><input class="input sm" data-change="ingField" data-field="name" value="${h(i.name)}" aria-label="재료 이름"><span class="sub">${used ? `메뉴 ${used}개에 씀` : '쓰는 메뉴 없음'}</span></td>
        <td><select class="input sm" data-change="ingField" data-field="cat" aria-label="분류">${opt(ING_CATS, i.cat)}</select></td>
        <td><select class="input sm" data-change="ingField" data-field="unit" aria-label="사용 단위">${opt(UNITS, i.unit)}</select></td>
        <td class="pack"><input class="input sm num" type="number" step="any" min="0" data-change="ingField" data-field="packSize" value="${h(i.packSize)}" aria-label="포장 크기"><span class="unit">${h(i.unit)}</span><input class="input sm" data-change="ingField" data-field="packLabel" value="${h(i.packLabel)}" placeholder="포장 이름" aria-label="포장 이름"></td>
        <td><input class="input sm num price" type="number" step="10" min="0" data-change="ingField" data-field="price" value="${h(i.price == null ? '' : i.price)}" placeholder="미입력" aria-label="포장 가격(원)"><span class="sub">${up != null ? `${i.unit}당 ${up < 10 ? Math.round(up * 10) / 10 : Math.round(up)}원` : ''}</span></td>
        <td><input class="input sm" type="date" data-change="ingField" data-field="priceCheckedAt" value="${h(i.priceCheckedAt || '')}" aria-label="가격 확인일"></td>
        <td><input class="input sm num" type="number" min="0" data-change="ingField" data-field="shelfDays" value="${h(i.shelfDays)}" aria-label="보관 일수"></td>
        <td class="center"><input type="checkbox" data-change="ingField" data-field="monthly" ${i.monthly ? 'checked' : ''} aria-label="한 달에 한 번 사기"></td>
        <td><input class="input sm num" type="number" step="any" min="0" data-change="ingField" data-field="stock" value="${h(i.stock || '')}" placeholder="0" aria-label="보유량"></td>
        <td><button type="button" class="btn sm ghost" data-action="ingDelete" data-id="${i.id}">지우기</button></td>
      </tr>`;
    }).join('');
    return `<section class="page">
      <div class="page-head"><div><button type="button" class="text-btn back" data-action="tab" data-tab="calendar">${ICON.left}식단표로</button><h1 class="page-title">재료·가격</h1></div><div class="head-actions"><button type="button" class="btn primary" data-action="ingAdd">${ICON.plus}재료 추가</button></div></div>
      <div class="notice soft"><span>가격은 직접 확인해 적는 <strong>예상 금액</strong>이에요. 온라인 쇼핑몰 가격을 자동으로 가져오지는 않아요(공식 연동 수단이 없어서). 가격을 고치면 확인일이 오늘로 바뀌어요.</span></div>
      <div class="filter-bar">
        <div class="seg" role="group" aria-label="분류">${[['all', '전체'], ...ING_CATS.map((c) => [c, c])].map(([k, l]) => `<button type="button" data-action="ingCat" data-cat="${k}" aria-pressed="${ui.ingCat === k}">${l}</button>`).join('')}</div>
        <button type="button" class="chip chip-btn${ui.ingMissing ? ' is-on' : ''}" data-action="ingMissing" aria-pressed="${ui.ingMissing}">가격 없는 것만 (${all.length - priced}개)</button>
      </div>
      <div class="table-wrap">
        <table class="ing-admin">
          <thead><tr><th>재료</th><th>분류</th><th>단위</th><th>구매 포장</th><th>포장 가격(원)</th><th>가격 확인일</th><th>보관(일)</th><th>월 1회</th><th>보유량</th><th></th></tr></thead>
          <tbody>${rows || '<tr><td colspan="10" class="muted center">해당하는 재료가 없어요.</td></tr>'}</tbody>
        </table>
      </div>
      <p class="hint">구매 포장: 한 번에 사는 묶음 크기(예: 양파 15개 = 1망). 보관(일): 산 뒤 쓸 수 있는 기간으로, 식단을 짤 때 빨리 상하는 재료를 장 본 직후에 쓰도록 참고해요. 월 1회: 기본 양념처럼 한 달에 한 번 사는 재료. 보유량: 지금 있는 양(사용 단위)으로, 장보기에서 빼고 계산해요.</p>
    </section>`;
  }

  /* ════════ 설정 ════════ */
  function viewSettings() {
    const st = S.settings;
    const wdToggle = (action, list) => `<div class="seg wd" role="group">${Dates.WEEKDAYS.map((w, i) => `<button type="button" data-action="${action}" data-wd="${i}" aria-pressed="${list.includes(i)}">${w}</button>`).join('')}</div>`;
    const b = Dates.boknal(ui.y);
    const riceOpts = S.menus.filter((x) => x.cat === 'rice').map((x) => `<option value="${x.id}"${x.id === st.defaultRice ? ' selected' : ''}>${h(x.name)}</option>`).join('');
    const kimOpts = S.menus.filter((x) => x.cat === 'kimchi').map((x) => `<option value="${x.id}"${x.id === st.defaultKimchi ? ' selected' : ''}>${h(x.name)}</option>`).join('');
    const counter = (field, v) => `<div class="counter"><button type="button" class="icon-btn sm" data-action="count" data-field="${field}" data-d="-1" aria-label="줄이기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12"/></svg></button><span>${v}번</span><button type="button" class="icon-btn sm" data-action="count" data-field="${field}" data-d="1" aria-label="늘리기">${ICON.plus}</button></div>`;
    const closedList = (st.closedDates || []).slice().sort().map((d) => `<li>${Dates.label(d)}<button type="button" class="btn sm ghost" data-action="removeClosedDate" data-date="${d}">지우기</button></li>`).join('');
    const sizeKB = Math.round(JSON.stringify(S).length / 1024);
    return `<section class="page settings">
      <div class="page-head"><div><button type="button" class="text-btn back" data-action="tab" data-tab="calendar">${ICON.left}식단표로</button><h1 class="page-title">휴무일·특식·백업</h1></div></div>
      <div class="set-grid">
        <section class="set-card"><h2>인원·예산 <small>선택</small></h2>
          <label class="field">하루 점심 인원<span class="with-unit"><input class="input" type="number" min="1" data-change="setting" data-field="headcount" value="${h(st.headcount || '')}" placeholder="미정"><span>명</span></span></label>
          <p class="hint">비워 두면 레시피 기준 인분(10인분)으로 재료량을 보여 드려요.</p>
          <label class="field">1인당 목표 식재료비<span class="with-unit"><input class="input" type="number" min="0" step="100" data-change="setting" data-field="budgetPerPerson" value="${h(st.budgetPerPerson || '')}" placeholder="미정"><span>원</span></span></label>
          <p class="hint">정하면 넘는 날을 표시하고, 식단을 만들 때 예산 안쪽 조합을 고르려고 해요.</p>
        </section>
        <section class="set-card"><h2>휴무일</h2>
          <p class="label">매주 쉬는 요일</p>${wdToggle('toggleClosedWd', st.closedWeekdays)}
          <p class="label">임시 휴무일</p>
          <form class="row" data-submit="addClosedDate"><input class="input" type="date" name="date" required aria-label="임시 휴무일"><button class="btn">${ICON.plus}추가</button></form>
          ${closedList ? `<ul class="plain-list">${closedList}</ul>` : '<p class="hint">명절처럼 하루만 쉬는 날을 넣어요. 식단표에서 날짜를 눌러 "이 날 쉬기"로도 정할 수 있어요.</p>'}
        </section>
        <section class="set-card"><h2>장보기 요일</h2>
          ${wdToggle('toggleShopWd', st.shoppingWeekdays || [])}
          <p class="hint">${(st.shoppingWeekdays || []).length ? `장보기 날마다 다음 장보기 전까지 쓸 재료를 묶어요.` : '아직 정하지 않았어요. 주 2회 장 보는 요일을 골라 주세요. 정하기 전에는 한 주씩 묶어요.'}</p>
        </section>
        <section class="set-card"><h2>특식</h2>
          <div class="set-row"><span>이달의 특식 <small>깐풍기·아구찜·부대찌개 등</small></span>${counter('monthlySpecialCount', st.monthlySpecialCount)}</div>
          <div class="set-row"><span>계절 특식 <small>콩국수(6~8월) 등</small></span>${counter('seasonalSpecialCount', st.seasonalSpecialCount)}</div>
          <label class="set-row"><span>복날에 삼계탕 <small>${ui.y}년 초복 ${Dates.shortLabel(b.chobok)} · 중복 ${Dates.shortLabel(b.jungbok)} · 말복 ${Dates.shortLabel(b.malbok)}</small></span><input type="checkbox" class="toggle" data-change="setting" data-field="boknal" ${st.boknal ? 'checked' : ''}></label>
          <p class="hint">복날이 휴무일이면 가장 가까운 영업일에 넣어요. 특식 메뉴 종류는 메뉴·레시피 화면에서 바꿔요.</p>
        </section>
        <section class="set-card"><h2>기본 밥·김치</h2>
          <label class="field">밥<select class="input" data-change="setting" data-field="defaultRice">${riceOpts}</select></label>
          <label class="field">김치<select class="input" data-change="setting" data-field="defaultKimchi">${kimOpts}</select></label>
        </section>
        <section class="set-card"><h2>인쇄</h2>
          <label class="field">식당 이름 <small>식단표 제목에 들어가요</small><input class="input" data-change="setting" data-field="restaurantName" value="${h(st.restaurantName)}" placeholder="예: 행복식당"></label>
        </section>
        <section class="set-card wide"><h2>백업</h2>
          <p>모든 데이터(식단·메뉴·레시피·가격)는 <strong>이 브라우저 안에만</strong> 저장돼요. 새로고침하거나 다시 열어도 남아 있지만, 브라우저 기록을 지우거나 다른 기기에서 열면 보이지 않아요.</p>
          <p class="hint">마지막 백업: ${S.lastBackupAt ? Dates.label(S.lastBackupAt.slice(0, 10)) : '없음'} · 데이터 크기 약 ${sizeKB}KB</p>
          <div class="btn-row">
            <button type="button" class="btn primary" data-action="exportBackup">${ICON.download}백업 파일 내려받기</button>
            <button type="button" class="btn" data-action="importBackup">${ICON.upload}백업 파일 불러오기</button>
          </div>
          <p class="hint">다른 기기에서 쓰려면 백업 파일을 그 기기로 옮겨 "불러오기" 하세요. 한 달에 한 번쯤 내려받아 두면 안전해요.</p>
        </section>
        <section class="set-card wide quiet"><h2>처음 상태로</h2>
          <p class="hint">모든 식단·메뉴·가격을 지우고 처음 상태로 돌아가요. 먼저 백업을 내려받아 두세요.</p>
          <button type="button" class="btn danger ghost" data-action="resetAll">모두 지우고 처음 상태로</button>
        </section>
      </div>
    </section>`;
  }

  /* ════════ 인쇄 ════════ */
  function preparePrint(kind) {
    const root = $('#print-root');
    const page = $('#page-size');
    if (kind === 'shopping') {
      page.textContent = '@page { size: A4 portrait; margin: 12mm; }';
      const sp = Calc.shoppingPlan(S, ui.y, ui.m);
      const list = (title, sub, items, extra) => `<section class="p-shop"><h2>${h(title)}<small>${h(sub)}</small></h2><table><tbody>
        ${items.filter((i) => i.packs || i.qtyEdit).map((i) => `<tr class="${i.done ? 'done' : ''}"><td class="box">${i.done ? '✓' : ''}</td><td>${h(i.name)}</td><td>${h(i.qtyEdit || `${i.packLabel} × ${i.packs}`)}</td><td class="need">필요 ${Calc.formatQty(i.need, i.unit)}</td><td class="r">${i.cost == null ? '' : won(i.cost)}</td></tr>`).join('')}
        ${extra.map((x) => `<tr class="${x.done ? 'done' : ''}"><td class="box">${x.done ? '✓' : ''}</td><td>${h(x.name)}</td><td>${h(x.qty)}</td><td></td><td></td></tr>`).join('')}
        </tbody></table></section>`;
      root.innerHTML = `<div class="print-sheet print-shopping">
        <h1>${h(S.settings.restaurantName ? `${S.settings.restaurantName} ` : '')}${monthTitle()} 장보기 목록</h1>
        <p class="p-sub">${S.settings.headcount ? `${S.settings.headcount}명 기준` : '레시피 기준 10인분'} · 예상 금액은 실제와 다를 수 있어요.</p>
        ${list('한 달 기본 양념·주식', '', sp.monthly.items, sp.monthly.extra)}
        ${sp.trips.map((t) => list(t.label, `${t.days.map(Dates.shortLabel).join(', ')} 식단용`, t.items, t.extra)).join('')}
      </div>`;
      return;
    }
    page.textContent = '@page { size: A4 landscape; margin: 8mm; }';
    const plan = curPlan();
    const title = `${S.settings.restaurantName ? `${h(S.settings.restaurantName)} ` : ''}${monthTitle()} 점심 식단표`;
    const first = Dates.iso(ui.y, ui.m, 1);
    const weeks = Math.ceil((Dates.weekday(first) + Dates.daysInMonth(ui.y, ui.m)) / 7);
    root.innerHTML = `<div class="print-sheet print-calendar" data-weeks="${weeks}">
      <h1>${title}</h1>
      ${calendarGrid(plan, menuMap(), {}, true)}
      <p class="print-note">※ 식재료 수급 및 식당 운영 상황에 따라 메뉴가 변경될 수 있습니다.</p>
    </div>`;
  }

  /* ════════ 식단표 칸에서 바로 고치기 ════════ */
  let dishEdit = null; // { d, key, input, pop, ranked, items, active, original, done }

  function startDishEdit(btn) {
    const { date: d, slot: key } = btn.dataset;
    if (dishEdit) { // 다른 칸을 고치던 중이면 그걸 먼저 마치고, 다시 그린 화면에서 버튼을 찾음
      endDishEdit(true);
      btn = $(`.dish-name[data-date="${d}"][data-slot="${key}"]`);
      if (!btn) return;
    }
    const day = curPlan() && curPlan().days[d];
    const original = slotName(day && day.slots[key]);
    const ranked = Gen.rankCandidates(S, ui.y, ui.m, d, key);
    const input = document.createElement('input');
    input.className = 'dish-input';
    input.value = original;
    input.placeholder = '메뉴 이름';
    input.setAttribute('aria-label', `${Dates.label(d)} ${slotDef(key).label}`);
    input.setAttribute('autocomplete', 'off');
    btn.replaceWith(input);
    const pop = document.createElement('div');
    pop.className = 'dish-pop';
    pop.setAttribute('role', 'listbox');
    document.body.appendChild(pop);
    dishEdit = { d, key, input, pop, ranked, items: [], active: -1, original, done: false };
    input.addEventListener('input', () => { dishEdit.active = -1; fillDishPop(); });
    input.addEventListener('keydown', onDishKey);
    input.addEventListener('blur', () => setTimeout(() => { if (dishEdit && dishEdit.input === input) endDishEdit(true); }, 120));
    pop.addEventListener('mousedown', (e) => e.preventDefault()); // 목록을 눌러도 입력칸이 닫히지 않게
    pop.addEventListener('click', (e) => {
      const it = e.target.closest('[data-i]');
      if (it) applyDish(dishEdit.items[+it.dataset.i]);
    });
    fillDishPop();
    input.focus();
    input.select();
    window.addEventListener('resize', placeDishPop);
  }

  function fillDishPop() {
    const e = dishEdit;
    const q = e.input.value.trim();
    const typed = q && q !== e.original;
    let list = e.ranked.filter((r) => r.menu.name !== e.original);
    list = typed ? list.filter((r) => r.menu.name.includes(q)) : list.filter((r) => r.ok && !r.menu.special);
    const items = list.slice(0, 7).map((r) => ({ name: r.menu.name, id: r.menu.id }));
    if (typed && !e.ranked.some((r) => r.menu.name === q)) items.push({ name: q, custom: true });
    const hasMenus = items.length > 0;
    if (e.original) items.push({ clear: true });
    e.items = items;
    const label = (it) => (it.clear ? '이 칸 비우기' : it.custom ? `“${h(it.name)}” 그대로 넣기` : h(it.name));
    const cls = (it) => (it.clear ? ' is-clear' : it.custom ? ' is-custom' : '');
    e.pop.innerHTML = (typed ? '' : '<p class="dish-pop-head">이 날 어울리는 메뉴</p>')
      + (hasMenus ? '' : '<p class="dish-pop-empty">어울리는 메뉴가 없어요</p>')
      + items.map((it, i) => `<button type="button" class="dish-opt${cls(it)}${i === e.active ? ' is-active' : ''}" data-i="${i}" role="option" tabindex="-1">${label(it)}</button>`).join('');
    placeDishPop();
  }

  function placeDishPop() {
    if (!dishEdit) return;
    const r = dishEdit.input.getBoundingClientRect();
    const pop = dishEdit.pop;
    const w = Math.max(r.width, 220);
    pop.style.width = `${w}px`;
    pop.style.left = `${Math.min(r.left + window.scrollX, window.scrollX + document.documentElement.clientWidth - w - 8)}px`;
    const below = window.innerHeight - r.bottom;
    const ph = pop.offsetHeight;
    pop.style.top = `${(below < ph + 8 && r.top > ph + 8 ? r.top - ph - 4 : r.bottom + 4) + window.scrollY}px`;
  }

  function onDishKey(ev) {
    const e = dishEdit;
    if (ev.key === 'Escape') { ev.preventDefault(); endDishEdit(false); return; }
    if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
      ev.preventDefault();
      const n = e.items.length;
      if (!n) return;
      e.active = ev.key === 'ArrowDown' ? (e.active + 1) % n : (e.active <= 0 ? n - 1 : e.active - 1);
      $$('.dish-opt', e.pop).forEach((b, i) => b.classList.toggle('is-active', i === e.active));
      return;
    }
    if (ev.key === 'Enter') {
      ev.preventDefault();
      if (ev.isComposing) return; // 한글 조합 중
      if (e.active >= 0) applyDish(e.items[e.active]); else endDishEdit(true);
    }
  }

  // 입력을 끝낼 때: 바뀐 글자를 반영(true) 또는 취소(false)
  function endDishEdit(apply) {
    const e = dishEdit;
    if (!e || e.done) return;
    const q = e.input.value.trim();
    if (apply && q !== e.original) {
      if (!q) { applyDish({ clear: true }); return; }
      const hit = e.ranked.find((r) => r.menu.name === q) || S.menus.find((x) => x.name === q);
      applyDish(hit ? { id: (hit.menu || hit).id, name: q } : { name: q, custom: true });
      return;
    }
    closeDishEdit();
    render();
  }
  function closeDishEdit() {
    if (!dishEdit) return;
    dishEdit.done = true;
    dishEdit.pop.remove();
    window.removeEventListener('resize', placeDishPop);
    dishEdit = null;
  }

  // 고친 메뉴는 다시 만들어도 남도록 자동으로 고정
  function applyDish(it) {
    const e = dishEdit;
    if (!e || !it) return;
    const { d, key } = e;
    closeDishEdit();
    const plan = curPlan() || (S.plans[mk()] = { days: {} });
    const day = plan.days[d] || (plan.days[d] = Gen.emptyDay());
    const label = slotDef(key).label;
    if (it.clear) {
      day.slots[key] = null;
      if (key === 'main') day.special = null;
      commit(`${Dates.shortLabel(d)} ${Calc.josa(label, '을/를')} 비웠어요.`);
      return;
    }
    if (it.custom) {
      day.slots[key] = { name: it.name, locked: true };
      if (key === 'main') day.special = null;
    } else {
      const mn = menuById(it.id);
      day.slots[key] = { menuId: mn.id, locked: true };
      if (key === 'main') day.special = mn.special ? { kind: mn.special.kind === 'boknal' ? 'manual' : mn.special.kind, label: Data.SPECIAL_LABEL[mn.special.kind] } : null;
    }
    commit(`${Calc.josa(it.name, '으로/로')} 바꾸고 고정했어요.`);
  }

  /* ════════ 그리기 ════════ */
  const VIEWS = { calendar: viewCalendar, shopping: viewShopping, menus: viewMenus, ingredients: viewIngredients, settings: viewSettings };
  function render() {
    closeDishEdit();
    $$('.tabs button').forEach((b) => b.setAttribute('aria-current', b.dataset.tab === ui.tab ? 'page' : 'false'));
    $('#view').innerHTML = VIEWS[ui.tab]();
    history.replaceState(null, '', `#${ui.tab}/${mk()}`);
  }

  function setMonth(y, m) { ui.y = y; ui.m = m; ui.editQty = null; ui.shopKey = null; render(); }
  function removePlanDays(pred) {
    Object.values(S.plans).forEach((p) => Object.keys(p.days).forEach((d) => { if (pred(d)) delete p.days[d]; }));
  }

  /* ── 버튼 동작 ── */
  const A = {
    tab(el) { closeDialog(); ui.tab = el.dataset.tab; ui.editQty = null; render(); window.scrollTo(0, 0); },
    prevMonth() { const t = Dates.shiftMonth(ui.y, ui.m, -1); setMonth(t.y, t.m); },
    nextMonth() { const t = Dates.shiftMonth(ui.y, ui.m, 1); setMonth(t.y, t.m); },
    thisMonth() { setMonth(now.getFullYear(), now.getMonth() + 1); },
    closeDialog,
    confirmOk() { const fn = pendingConfirm; pendingConfirm = null; closeDialog(); if (fn) fn(); },

    generate() {
      const plan = curPlan();
      if (!plan) { runGenerate(false); return; }
      let locked = 0;
      Object.values(plan.days).forEach((d) => Object.values(d.slots).forEach((s) => { if (s && s.locked) locked++; }));
      confirmDialog({
        title: `${ui.m}월 식단을 새로 만들까요?`,
        body: locked ? `고정한 메뉴 ${locked}개는 그대로 두고 나머지를 새로 짜요.` : '지금 식단이 새 식단으로 바뀌어요. 남기고 싶은 메뉴는 먼저 자물쇠를 눌러 고정해 두세요.',
        ok: '새로 만들기', onOk: () => runGenerate(!!(plan.options && plan.options.allowWeeklyRepeat)),
      });
    },
    generateRelaxed() { closeDialog(); runGenerate(true); },
    print() {
      if (ui.tab === 'calendar' && !curPlan()) { toast('인쇄할 식단이 없어요.'); return; }
      preparePrint(ui.tab === 'shopping' ? 'shopping' : 'calendar');
      window.print();
    },
    monthMore() {
      const others = Object.keys(S.plans).filter((k) => k !== mk() && Object.keys(S.plans[k].days).length).sort().reverse();
      openDialog(`
        <div class="dlg-head">${closeBtn}<p class="eyebrow">${monthTitle()}</p><h2>관리</h2></div>
        <div class="dlg-content">
          <h3 class="sub-title">다른 달 식단 복사해 오기</h3>
          ${others.length ? `<div class="btn-row">${others.map((k) => `<button type="button" class="btn" data-action="copyFrom" data-from="${k}">${k.slice(0, 4)}년 ${+k.slice(5)}월</button>`).join('')}</div><p class="hint">영업일 순서대로 옮겨 담아요. 복사한 뒤 날짜별로 고칠 수 있어요.</p>` : '<p class="hint">복사할 다른 달 식단이 없어요.</p>'}
          <h3 class="sub-title">더 보기</h3>
          <div class="btn-row"><button type="button" class="btn" data-action="tab" data-tab="menus">메뉴 목록</button><button type="button" class="btn" data-action="tab" data-tab="settings">휴무일·특식·백업</button><button type="button" class="btn" data-action="tab" data-tab="ingredients">재료·가격</button></div>
          ${curPlan() ? `<h3 class="sub-title">이번 달 식단 지우기</h3><button type="button" class="btn danger ghost" data-action="clearMonth">${ui.m}월 식단 지우기</button>` : ''}
        </div>`);
    },
    copyFrom(el) {
      const k = el.dataset.from;
      const doCopy = () => {
        const p = Gen.copyPlan(S, +k.slice(0, 4), +k.slice(5), ui.y, ui.m);
        if (!p) return;
        S.plans[mk()] = p; closeDialog(); commit(`${+k.slice(5)}월 식단을 복사했어요.`);
      };
      if (curPlan()) confirmDialog({ title: '지금 식단을 덮어쓸까요?', body: `${ui.m}월 식단이 ${+k.slice(5)}월 식단으로 바뀌어요.`, ok: '복사하기', onOk: doCopy });
      else doCopy();
    },
    clearMonth() {
      confirmDialog({ title: `${ui.m}월 식단을 지울까요?`, body: '지운 식단은 되돌릴 수 없어요.', ok: '지우기', danger: true, onOk: () => { delete S.plans[mk()]; delete S.shopping[mk()]; commit('식단을 지웠어요.'); } });
    },
    openIssues,
    openDay(el) { openDay(el.dataset.date); },
    openMenu(el) { openMenu(el.dataset.date, el.dataset.slot); },
    openRecipe(el) { openMenu(null, null, el.dataset.id); },
    editDish(el) { startDishEdit(el); },
    toggleLock(el) {
      const s = curPlan().days[el.dataset.date].slots[el.dataset.slot];
      s.locked = !s.locked; commit(s.locked ? '고정했어요. 다시 만들어도 안 바뀌어요.' : '고정을 풀었어요.');
    },
    regenDay(el) {
      const d = el.dataset.date;
      S.plans[mk()] = Gen.regenerateDay(S, ui.y, ui.m, d);
      commit(`${Dates.shortLabel(d)} 식단을 다시 만들었어요.`);
    },
    closeDay(el) {
      const d = el.dataset.date;
      confirmDialog({
        title: `${Dates.label(d)}, 쉬는 날로 할까요?`, body: '이 날 식단을 지우고 휴무로 표시해요. 장보기에서도 빠져요.', ok: '쉬는 날로',
        onOk: () => { S.settings.closedDates = [...new Set([...(S.settings.closedDates || []), d])]; removePlanDays((x) => x === d); commit('임시 휴무로 정했어요.'); },
      });
    },
    reopenDay(el) {
      const d = el.dataset.date;
      S.settings.closedDates = (S.settings.closedDates || []).filter((x) => x !== d);
      if (curPlan() && d.startsWith(mk())) S.plans[mk()] = Gen.regenerateDay(S, ui.y, ui.m, d);
      closeDialog(); commit(`${Dates.shortLabel(d)}: 영업일로 되돌렸어요.`);
    },

    // 장보기
    shopTab(el) { ui.shopKey = el.dataset.key; ui.editQty = null; render(); },
    toggleDone(el) { const e = shoppingEdits(); const k = el.dataset.key; if (e.done[k]) delete e.done[k]; else e.done[k] = true; commit(); },
    editQty(el) { ui.editQty = el.dataset.key; render(); const i = $('.qty-form input'); if (i) { i.focus(); i.select(); } },
    resetQty(el) { delete shoppingEdits().qty[el.dataset.key]; ui.editQty = null; commit(); },
    toggleExtra(el) { const x = shoppingEdits().extra.find((e) => e.id === el.dataset.id); if (x) x.done = !x.done; commit(); },
    removeExtra(el) { const e = shoppingEdits(); e.extra = e.extra.filter((x) => x.id !== el.dataset.id); commit(); },

    // 메뉴
    menuCat(el) { ui.menuCat = el.dataset.cat; render(); },
    menuToggle(el) { const mn = menuById(el.dataset.id); mn.enabled = mn.enabled === false; commit(mn.enabled ? `${mn.name}: 다시 써요.` : `${mn.name}: 자동으로 만들 때 빼요.`); },
    menuEdit(el) { openMenuEdit(el.dataset.id || null); },
    menuNewFrom(el) { openMenuEdit(null, { name: el.dataset.name, cat: el.dataset.cat }); },
    addRow(el) { $(`[data-rows="${el.dataset.kind}"]`).insertAdjacentHTML('beforeend', ingRow(el.dataset.kind)); },
    removeRow(el) { el.closest('.ing-row').remove(); },
    menuDelete(el) {
      const mn = menuById(el.dataset.id);
      let used = 0;
      Object.values(S.plans).forEach((p) => Object.values(p.days).forEach((d) => Object.values(d.slots).forEach((s) => { if (s && s.menuId === mn.id) used++; })));
      confirmDialog({
        title: `${Calc.josa(mn.name, '을/를')} 지울까요?`, ok: '지우기', danger: true,
        body: used ? `식단에 ${used}번 들어 있어요. 지우면 그 칸에는 이름만 남고 레시피·장보기에서 빠져요. 자동 생성에서만 빼려면 지우지 말고 "안 씀"으로 바꾸세요.` : '지운 메뉴는 되돌릴 수 없어요.',
        onOk: () => {
          Object.values(S.plans).forEach((p) => Object.values(p.days).forEach((d) => Object.keys(d.slots).forEach((k) => { const s = d.slots[k]; if (s && s.menuId === mn.id) d.slots[k] = { name: mn.name, locked: s.locked }; })));
          S.menus = S.menus.filter((x) => x.id !== mn.id);
          commit('메뉴를 지웠어요.');
        },
      });
    },

    // 재료
    ingCat(el) { ui.ingCat = el.dataset.cat; render(); },
    ingMissing() { ui.ingMissing = !ui.ingMissing; render(); },
    ingAdd() {
      const id = `i_${Date.now().toString(36)}`;
      S.ingredients[id] = { id, name: '새 재료', unit: 'g', cat: '채소', packSize: 1000, packLabel: '', shelfDays: 7, monthly: false, price: null, priceCheckedAt: null, stock: 0 };
      ui.ingCat = 'all'; ui.ingMissing = false;
      commit('재료를 추가했어요. 이름과 단위를 고쳐 주세요.');
      const input = $(`tr[data-id="${id}"] input`); if (input) { input.scrollIntoView({ block: 'center' }); input.focus(); input.select(); }
    },
    ingDelete(el) {
      const ing = S.ingredients[el.dataset.id];
      const users = S.menus.filter((mn) => [...mn.ing, ...mn.sauce].some((x) => x.id === ing.id)).map((mn) => mn.name);
      if (users.length) {
        openDialog(`<div class="dlg-head">${closeBtn}<h2>${h(Calc.josa(ing.name, '은/는'))} 지울 수 없어요</h2></div>
          <div class="dlg-content"><p class="lead">이 재료를 쓰는 메뉴가 있어요: ${h(users.join(', '))}</p><p class="hint">메뉴 레시피에서 먼저 빼 주세요.</p></div>`);
        return;
      }
      confirmDialog({ title: `${Calc.josa(ing.name, '을/를')} 지울까요?`, body: '쓰는 메뉴가 없는 재료예요.', ok: '지우기', danger: true, onOk: () => { delete S.ingredients[ing.id]; commit('재료를 지웠어요.'); } });
    },

    // 설정
    toggleClosedWd(el) {
      const wd = +el.dataset.wd;
      const list = S.settings.closedWeekdays;
      const closing = !list.includes(wd);
      if (closing && list.length >= 6) { toast('적어도 하루는 영업일이어야 해요.'); return; }
      S.settings.closedWeekdays = closing ? [...list, wd].sort() : list.filter((x) => x !== wd);
      if (closing) {
        const from = Dates.monthKey(now.getFullYear(), now.getMonth() + 1);
        removePlanDays((d) => d.slice(0, 7) >= from && Dates.weekday(d) === wd);
      }
      commit(closing ? `매주 ${Dates.WEEKDAYS[wd]}요일을 휴무로 했어요. 이번 달부터 그 요일 식단은 지웠어요.` : `${Dates.WEEKDAYS[wd]}요일을 영업일로 했어요. 식단표에서 그 날 식단을 만들어 주세요.`);
    },
    toggleShopWd(el) {
      const wd = +el.dataset.wd;
      const list = S.settings.shoppingWeekdays || [];
      S.settings.shoppingWeekdays = list.includes(wd) ? list.filter((x) => x !== wd) : [...list, wd].sort();
      commit();
    },
    removeClosedDate(el) {
      S.settings.closedDates = (S.settings.closedDates || []).filter((x) => x !== el.dataset.date);
      commit('임시 휴무일을 지웠어요. 그 날 식단은 식단표에서 만들어 주세요.');
    },
    count(el) {
      const f = el.dataset.field;
      S.settings[f] = Math.max(0, Math.min(4, (Number(S.settings[f]) || 0) + Number(el.dataset.d)));
      commit('다음에 식단을 만들 때부터 반영돼요.');
    },
    exportBackup() {
      S.lastBackupAt = new Date().toISOString();
      save();
      const blob = new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `점심식단표-백업-${Dates.today()}.json`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      render(); toast('백업 파일을 내려받았어요.');
    },
    importBackup() { $('#import-file').click(); },
    resetAll() {
      confirmDialog({
        title: '모두 지우고 처음 상태로 돌아갈까요?', body: '식단, 고친 메뉴와 레시피, 가격, 설정이 모두 사라져요. 되돌릴 수 없어요.', ok: '모두 지우기', danger: true,
        onOk: () => { S = Store.defaultState(); commit('처음 상태로 돌아갔어요.'); },
      });
    },
  };

  /* ── 입력 폼 ── */
  const SUBMIT = {
    saveQty(form) { const v = form.elements.qty.value.trim(); const e = shoppingEdits(); if (v) e.qty[form.dataset.key] = v; else delete e.qty[form.dataset.key]; ui.editQty = null; commit(); },
    addExtra(form) {
      const name = form.elements.name.value.trim(); if (!name) return;
      shoppingEdits().extra.push({ id: `x_${Date.now().toString(36)}`, trip: form.dataset.trip, name, qty: form.elements.qty.value.trim(), done: false });
      commit();
    },
    menuSave: saveMenuForm,
    addClosedDate(form) {
      const d = form.elements.date.value; if (!d) return;
      S.settings.closedDates = [...new Set([...(S.settings.closedDates || []), d])];
      removePlanDays((x) => x === d);
      commit(`${Dates.label(d)}: 임시 휴무로 정했어요.`);
    },
  };

  const CHANGE = {
    setting(el) {
      const f = el.dataset.field;
      let v;
      if (el.type === 'checkbox') v = el.checked;
      else if (el.type === 'number') v = el.value === '' ? null : Math.max(0, Number(el.value));
      else v = el.value;
      if (f === 'headcount' && v === 0) v = null;
      S.settings[f] = v;
      save();
      if (el.dataset.rerender) render(); else toast('저장했어요.');
    },
    ingField(el) {
      const id = el.closest('tr').dataset.id;
      const ing = S.ingredients[id];
      const f = el.dataset.field;
      if (el.type === 'checkbox') ing[f] = el.checked;
      else if (['packSize', 'shelfDays', 'stock'].includes(f)) ing[f] = el.value === '' ? 0 : Math.max(0, Number(el.value));
      else if (f === 'price') {
        ing.price = el.value === '' ? null : Math.max(0, Number(el.value));
        ing.priceCheckedAt = ing.price == null ? null : Dates.today();
        const dateInput = $('[data-field="priceCheckedAt"]', el.closest('tr'));
        if (dateInput) dateInput.value = ing.priceCheckedAt || '';
      } else ing[f] = el.value;
      save();
      toast('저장했어요.');
    },
  };

  const INPUT = {
    menuQuery(el) {
      ui.menuQuery = el.value;
      const pos = el.selectionStart;
      render();
      const again = $('[data-input="menuQuery"]'); again.focus(); again.setSelectionRange(pos, pos);
    },
  };

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action]');
    if (!el) return;
    const fn = A[el.dataset.action];
    if (fn) { e.preventDefault(); fn(el, e); }
  });
  document.addEventListener('submit', (e) => {
    const form = e.target.closest('[data-submit]');
    if (!form) return;
    e.preventDefault();
    SUBMIT[form.dataset.submit](form);
  });
  document.addEventListener('change', (e) => {
    const el = e.target.closest('[data-change]');
    if (el && CHANGE[el.dataset.change]) CHANGE[el.dataset.change](el);
  });
  document.addEventListener('input', (e) => {
    const el = e.target.closest('[data-input]');
    if (el && INPUT[el.dataset.input]) INPUT[el.dataset.input](el);
  });
  $('#dlg').addEventListener('close', () => { ui.dlg = null; });
  $('#dlg').addEventListener('click', (e) => { if (e.target === e.currentTarget) closeDialog(); }); // 바깥 누르면 닫기
  $('#import-file').addEventListener('change', async (e) => {
    const file = e.target.files[0]; e.target.value = '';
    if (!file) return;
    try {
      const next = Store.parseBackup(await file.text());
      const n = Object.keys(next.plans).length;
      confirmDialog({
        title: '백업 파일을 불러올까요?', ok: '불러오기',
        body: `지금 데이터가 백업 파일 내용(식단 ${n}개월, 메뉴 ${next.menus.length}개)으로 바뀌어요.`,
        onOk: () => { S = next; commit('백업 파일을 불러왔어요.'); },
      });
    } catch (err) { toast(err.message); }
  });
  window.addEventListener('beforeprint', () => { if (!$('#print-root').innerHTML) preparePrint(ui.tab === 'shopping' ? 'shopping' : 'calendar'); });
  window.addEventListener('afterprint', () => { $('#print-root').innerHTML = ''; });
  window.addEventListener('storage', (e) => { if (e.key === Store.KEY && e.newValue) { S = Store.load().state; render(); toast('다른 창에서 바뀐 내용을 불러왔어요.'); } });

  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  render();
  if (loaded.error) toast('저장된 데이터를 읽지 못해 처음 상태로 시작했어요. 예전 데이터는 따로 보관해 두었어요.');
  window.__app = { get state() { return S; }, ui, render }; // 시험용
})();
