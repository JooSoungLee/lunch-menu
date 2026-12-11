'use strict';
/* 월간 점심 식단 자동 생성 + 점검.
 * 방식: 날짜 순서대로 칸을 채우는 "점수 기반 탐욕 배치"를 여러 번(무작위성 포함) 돌리고 점수가 가장 좋은 안을 고른다.
 * 꼭 지킬 조건(같은 주 같은 메뉴 금지 등)은 후보에서 빼고, 나머지는 벌점으로 다룬다. */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const deps = isNode
    ? { Dates: require('./dates.js'), Data: require('./data.js'), Calc: require('./calc.js') }
    : { Dates: root.Dates, Data: root.MenuData, Calc: root.Calc };
  const mod = factory(deps);
  if (isNode) module.exports = mod; else root.Generator = mod;
})(typeof self !== 'undefined' ? self : this, function ({ Dates, Data, Calc }) {
  // (strict mode: 파일 맨 위 참고)

  const CORE_SLOTS = ['main', 'soup', 'side1', 'side2']; // 중복·조합을 따지는 칸 (밥·김치 제외)
  const SLOT_CAT = { rice: 'rice', soup: 'soup', main: 'main', side1: 'side', side2: 'side', kimchi: 'kimchi' };
  const SLOT_LABEL = { rice: '밥', soup: '국', main: '메인', side1: '반찬', side2: '반찬', kimchi: '김치' };
  const CAT_LABEL = Data.CATEGORIES;
  const BOK_LABEL = { chobok: '초복', jungbok: '중복', malbok: '말복' };
  const RELAX_ORDER = ['effort', 'similarAdj', 'meatAdj', 'dayTag', 'similarDay'];
  // 재료로 고기·생선 종류 알아내기 (닭볶음탕 다음 날 삼계탕 같은 연속을 막으려고)
  const MEAT_OF = {
    porkSliced: '돼지고기', porkChunk: '돼지고기', porkBelly: '돼지고기', porkCutlet: '돼지고기',
    beefSoup: '소고기', beefBulgogi: '소고기',
    chickenCut: '닭고기', chickenThigh: '닭고기', chickenWhole: '닭고기',
    mackerel: '고등어', spanish: '삼치', pollack: '동태', pollackFillet: '동태',
    squid: '오징어', jjukkumi: '주꾸미', monkfish: '아귀',
  };
  function meatsOf(menu) {
    const out = new Set();
    (menu.ing || []).forEach((it) => { if (MEAT_OF[it.id]) out.add(MEAT_OF[it.id]); });
    return [...out];
  }
  const RELAX_TEXT = {
    effort: '손 많이 가는 메뉴가 같은 날 겹쳤어요',
    similarAdj: '비슷한 메뉴가 이어지는 날에 놓였어요',
    meatAdj: '같은 고기가 이어지는 날에 놓였어요',
    dayTag: '같은 날 주재료가 겹쳤어요',
    similarDay: '같은 날 비슷한 메뉴가 놓였어요',
    weekDup: '같은 주에 같은 메뉴가 들어갔어요',
  };

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const clone = (o) => JSON.parse(JSON.stringify(o));
  const isSpecialMenu = (menu) => !!(menu && menu.special);

  /* ── 공통 준비물 ── */
  function makeContext(state, y, m, plan) {
    const settings = state.settings;
    const mk = Dates.monthKey(y, m);
    const menuMap = Calc.menuMapOf(state);
    const days = Dates.businessDays(settings, y, m);
    const daySet = new Set(days);
    const costs = {};
    state.menus.forEach((mn) => { const c = Calc.menuCost(state, mn); costs[mn.id] = c.complete ? c.perServing : null; });

    // 다른 달 식단(지난 2달 + 다음 달)에서 같은 주·최근 사용 확인용
    const otherDays = {};
    [-2, -1, 1].forEach((k) => {
      const t = Dates.shiftMonth(y, m, k);
      const p = state.plans[Dates.monthKey(t.y, t.m)];
      if (p) Object.entries(p.days).forEach(([d, v]) => { otherDays[d] = v; });
    });
    const prev = Dates.shiftMonth(y, m, -1);
    const lastMonthUsed = new Set();
    Object.entries(otherDays).forEach(([d, v]) => {
      if (d.startsWith(Dates.monthKey(prev.y, prev.m))) CORE_SLOTS.forEach((k) => { const s = v.slots && v.slots[k]; if (s && s.menuId) lastMonthUsed.add(s.menuId); });
    });

    const ctx = {
      state, settings, y, m, mk, menuMap, days, daySet, costs, otherDays, lastMonthUsed, plan,
      tripOf: Calc.tripOfFn(settings),
      getDay(d) { return daySet.has(d) || d.startsWith(mk) ? ctx.plan.days[d] : otherDays[d]; },
      menuOf(slot) { return slot && slot.menuId ? menuMap[slot.menuId] || null : null; },
      // 그날 핵심 칸의 메뉴들 (except 칸 제외)
      dayItems(d, except) {
        const day = ctx.getDay(d);
        if (!day || !day.slots) return [];
        const out = [];
        CORE_SLOTS.forEach((k) => {
          if (k === except) return;
          const mn = ctx.menuOf(day.slots[k]);
          if (mn) out.push({ menu: mn, slot: k, day: d });
        });
        return out;
      },
      weekOther(d) { // 같은 주의 다른 날짜들
        const ws = Dates.weekStart(d); const out = [];
        for (let i = 0; i < 7; i++) { const s = Dates.addDays(ws, i); if (s !== d) out.push(s); }
        return out;
      },
      prevBusiness(d, dir) { // 바로 앞(뒤) 영업일
        for (let i = 1; i <= 4; i++) { const s = Dates.addDays(d, dir * i); if (!Dates.isClosed(settings, s)) return s; }
        return null;
      },
    };
    return ctx;
  }

  /* ── 후보 하나의 점수 (낮을수록 좋음) ── */
  // 한 칸을 고를 때 후보마다 똑같이 쓰는 정보는 한 번만 계산
  function prepare(ctx, d, slotKey) {
    const dayItems = ctx.dayItems(d, slotKey);
    const weekItems = ctx.weekOther(d).flatMap((s) => ctx.dayItems(s));
    const adj = [ctx.prevBusiness(d, -1), ctx.prevBusiness(d, 1)].filter(Boolean).map((s) => ({ day: s, items: ctx.dayItems(s) }));
    const trip = ctx.tripOf(d);
    const tripIngs = new Set();
    ctx.days.forEach((s) => { if (s !== d && ctx.tripOf(s) === trip) ctx.dayItems(s).forEach((x) => x.menu.ing.forEach((it) => tripIngs.add(it.id))); });
    const usage = {}; // menuId → { uses: 이번 달 횟수, gap: 가장 가까운 사용일까지 날 수 }
    const check = (s, v) => {
      CORE_SLOTS.forEach((k) => {
        if (s === d && k === slotKey) return;
        const sl = v && v.slots && v.slots[k];
        if (!sl || !sl.menuId) return;
        const u = usage[sl.menuId] || (usage[sl.menuId] = { uses: 0, gap: Infinity });
        if (s.startsWith(ctx.mk)) u.uses++;
        u.gap = Math.min(u.gap, Math.abs(Dates.diffDays(s, d)));
      });
    };
    Object.entries(ctx.plan.days).forEach(([s, v]) => check(s, v));
    Object.entries(ctx.otherDays).forEach(([s, v]) => { if (!s.startsWith(ctx.mk)) check(s, v); });
    let otherCost = 0;
    const day = ctx.getDay(d);
    Object.entries((day && day.slots) || {}).forEach(([k, s]) => {
      if (k === slotKey) return;
      const mn = ctx.menuOf(s);
      if (mn && ctx.costs[mn.id] != null) otherCost += ctx.costs[mn.id];
    });
    return { dayItems, weekItems, adj, tripIngs, age: Dates.diffDays(trip, d), usage, otherCost };
  }

  function scoreCandidate(ctx, d, slotKey, c, pre) {
    const notes = []; const hard = [];
    let score = 0;
    const cat = c.cat;
    if (cat === 'rice' || cat === 'kimchi') return { score: 0, notes, hard };
    pre = pre || prepare(ctx, d, slotKey);

    const { dayItems, weekItems } = pre;
    const tags = c.tags || [];

    // 1) 꼭 지킬 조건
    if (dayItems.some((x) => x.menu.id === c.id) || weekItems.some((x) => x.menu.id === c.id)) {
      hard.push('weekDup'); notes.push('이번 주에 이미 있어요');
    }
    const dayTag = tags.filter((t) => dayItems.some((x) => (x.menu.tags || []).includes(t)));
    if (dayTag.length) { hard.push('dayTag'); notes.push(`같은 날 ${dayTag.join('·')} 겹침`); }
    if (c.similar && dayItems.some((x) => x.menu.similar === c.similar)) { hard.push('similarDay'); notes.push('같은 날 비슷한 메뉴'); }
    if (c.similar) {
      const hit = pre.adj.find((a) => a.items.some((x) => x.menu.similar === c.similar && x.menu.id !== c.id));
      if (hit) { hard.push('similarAdj'); notes.push(`${Dates.shortLabel(hit.day)}에 비슷한 메뉴`); }
    }
    const meats = meatsOf(c);
    if (meats.length) {
      const sameDay = meats.filter((t) => !dayTag.includes(t) && dayItems.some((x) => meatsOf(x.menu).includes(t)));
      if (sameDay.length) { hard.push('dayTag'); notes.push(`같은 날 ${sameDay.join('·')} 겹침`); }
      for (const a of pre.adj) {
        const t = meats.find((k) => a.items.some((x) => meatsOf(x.menu).includes(k)));
        if (t) { hard.push('meatAdj'); notes.push(`${Dates.shortLabel(a.day)}에도 ${t}`); break; }
      }
    }
    if ((c.effort || 1) >= 3 && dayItems.some((x) => (x.menu.effort || 1) >= 3)) { hard.push('effort'); notes.push('손 많이 가는 메뉴와 같은 날'); }

    // 2) 한 끼 조합
    const effortSum = dayItems.reduce((a, x) => a + (x.menu.effort || 1), 0) + (c.effort || 1);
    if (effortSum > 7) score += 10 * (effortSum - 7);
    if (c.spicy) {
      const sp = dayItems.filter((x) => x.menu.spicy).length;
      if (sp) { score += 9 * sp * c.spicy; notes.push('같은 날 매운 메뉴가 있어요'); }
    }
    if (c.method && c.method !== '국') {
      const same = dayItems.filter((x) => x.menu.method === c.method).length;
      if (same) { score += (cat === 'side' ? 16 : 10) * same; notes.push(`같은 날 ${c.method} 겹침`); }
    }
    if ((cat === 'main' || cat === 'soup') && ['고기', '생선', '해산물'].includes(c.protein)) {
      if (dayItems.some((x) => (x.slot === 'main' || x.slot === 'soup') && x.menu.protein === c.protein)) score += 5;
    }

    // 3) 한 주 다양성
    tags.forEach((t) => {
      const n = weekItems.filter((x) => (x.menu.tags || []).includes(t)).length;
      if (n) { score += 12 * n; notes.push(`이번 주 ${t} ${n}번`); }
    });
    const sameCat = weekItems.filter((x) => x.menu.cat === cat);
    const sameMethod = sameCat.filter((x) => x.menu.method === c.method).length;
    if (sameMethod) score += (cat === 'main' ? 9 + 8 * (sameMethod - 1) : cat === 'soup' ? 4 : 3) * sameMethod;
    if (cat === 'main') {
      const sp = sameCat.filter((x) => x.menu.protein === c.protein).length;
      if (sp) { score += 10 * sp; if (sp >= 2) notes.push(`이번 주 ${c.protein} 메인 ${sp}번`); }
    }

    // 4) 식재료 함께 쓰기 + 보관 기간
    const { tripIngs, age } = pre;
    c.ing.forEach((it) => {
      const ing = ctx.state.ingredients[it.id];
      if (!ing || ing.monthly || ing.shelfDays > 7) return;
      score += tripIngs.has(it.id) ? -4 : 2;
      if (age > ing.shelfDays) { score += 8; notes.push(`${ing.name}: 장 본 뒤 ${age}일째`); }
    });

    // 5) 예산
    const budget = Number(ctx.settings.budgetPerPerson) || 0;
    if (budget && ctx.costs[c.id] != null) {
      const total = ctx.costs[c.id] + pre.otherCost;
      if (total > budget) { score += 25 * (total - budget) / budget; notes.push('예산을 넘어요'); }
    }

    // 6) 이번 달 횟수와 최근 반복
    const { uses, gap } = pre.usage[c.id] || { uses: 0, gap: Infinity };
    if (uses) {
      score += cat === 'side' ? 7 * uses * uses + (uses >= 3 ? 25 : 0) : 12 * uses * uses + (uses >= 2 ? 30 : 0);
      notes.push(`이번 달 ${uses}번 나옴`);
    }
    if (gap <= 7) { score += cat === 'side' ? 8 : 14; notes.push('지난주·다음 주에 나와요'); }
    else if (gap <= 14) score += cat === 'side' ? 3 : 5;
    if (ctx.lastMonthUsed.has(c.id)) score += 3;

    return { score, notes, hard };
  }

  function candidatesFor(ctx, slotKey, includeSpecial) {
    const cat = SLOT_CAT[slotKey];
    return ctx.state.menus.filter((mn) => mn.cat === cat && mn.enabled !== false && (includeSpecial || !isSpecialMenu(mn)));
  }

  /* 한 칸 고르기: 꼭 지킬 조건을 통과한 후보 중 점수 좋은 쪽으로 무작위 선택 */
  function pickFor(ctx, d, slotKey, rng, opts) {
    const pre = prepare(ctx, d, slotKey);
    const scored = candidatesFor(ctx, slotKey, false).map((mn) => ({ menu: mn, ...scoreCandidate(ctx, d, slotKey, mn, pre) }));
    if (!scored.length) return { menu: null, relaxed: null };
    const allowed = new Set(opts.allowWeeklyRepeat ? ['weekDup'] : []);
    let pool = scored.filter((x) => x.hard.every((h) => allowed.has(h)));
    let relaxed = null;
    for (let i = 0; !pool.length && i < RELAX_ORDER.length; i++) {
      allowed.add(RELAX_ORDER[i]);
      relaxed = RELAX_ORDER[i];
      pool = scored.filter((x) => x.hard.every((h) => allowed.has(h)));
    }
    if (!pool.length) return { menu: null, relaxed: 'weekDup' };
    if (opts.allowWeeklyRepeat && pool.some((x) => x.hard.includes('weekDup')) && !pool.some((x) => !x.hard.length)) relaxed = relaxed || 'weekDup';
    // 중복 허용 시에도 중복 아닌 후보를 크게 우선
    pool.forEach((x) => { x.eff = x.score + (x.hard.includes('weekDup') ? 200 : 0) + x.hard.length * 30; });
    pool.sort((a, b) => a.eff - b.eff);
    const top = pool.slice(0, 5);
    const T = 6;
    const weights = top.map((x) => Math.exp(-(x.eff - top[0].eff) / T));
    let r = rng() * weights.reduce((a, b) => a + b, 0);
    let pick = top[0];
    for (let i = 0; i < top.length; i++) { r -= weights[i]; if (r <= 0) { pick = top[i]; break; } }
    return { menu: pick.menu, score: pick.eff, relaxed: pick.hard.length ? (relaxed || pick.hard[0]) : null };
  }

  /* ── 특식 날짜 정하기 ── */
  function placeSpecials(ctx, plan, rng, warnings) {
    const { settings, y, m, days } = ctx;
    const specials = ctx.state.menus.filter((mn) => mn.cat === 'main' && mn.enabled !== false && mn.special);
    const lockedMain = (d) => plan.days[d] && plan.days[d].slots.main && plan.days[d].slots.main.locked;
    const taken = new Set(days.filter((d) => plan.days[d] && plan.days[d].special));
    const lastUse = (id) => {
      let last = '';
      Object.entries(ctx.otherDays).forEach(([s, v]) => { if (v.slots && v.slots.main && v.slots.main.menuId === id && s > last) last = s; });
      return last;
    };
    const assign = (d, menu, special) => {
      plan.days[d].slots.main = { menuId: menu.id };
      plan.days[d].special = special;
      taken.add(d);
    };

    // 복날
    const bokMenus = specials.filter((mn) => mn.special.kind === 'boknal');
    if (settings.boknal && bokMenus.length) {
      const b = Dates.boknal(y);
      let i = 0;
      Object.keys(BOK_LABEL).forEach((k) => {
        const date = b[k];
        if (!date || !date.startsWith(ctx.mk)) return;
        const offsets = [0, -1, 1, -2, 2, -3, 3];
        const target = offsets.map((o) => Dates.addDays(date, o)).find((s) => ctx.daySet.has(s) && !taken.has(s) && !lockedMain(s));
        if (!target) { warnings.push({ code: 'boknal', message: `${BOK_LABEL[k]}(${Dates.shortLabel(date)}) 근처에 영업일이 없어 삼계탕을 넣지 못했어요.` }); return; }
        const menu = bokMenus[i++ % bokMenus.length];
        assign(target, menu, { kind: 'boknal', label: BOK_LABEL[k] + (target !== date ? ` (${Dates.shortLabel(date)})` : '') });
      });
    }

    const placeOne = (menu, special) => {
      const free = days.filter((d) => !taken.has(d) && !lockedMain(d));
      if (!free.length) return false;
      const scored = free.map((d) => {
        let s = 0;
        taken.forEach((t) => {
          const gap = Math.abs(Dates.diffDays(t, d));
          if (Dates.weekStart(t) === Dates.weekStart(d)) s += 100;
          s += Math.max(0, 14 - gap) * 3;
        });
        const mid = Math.abs(days.indexOf(d) - (days.length - 1) / 2) * 0.4; // 혼자일 땐 달 가운데 쪽을 조금 선호
        return { d, s: s + mid + rng() * 4 };
      }).sort((a, b) => a.s - b.s);
      assign(scored[0].d, menu, special);
      return true;
    };
    const pickMenus = (pool, count) => {
      const order = pool.map((mn) => ({ mn, last: lastUse(mn.id), r: rng() })).sort((a, b) => a.last.localeCompare(b.last) || a.r - b.r).map((x) => x.mn);
      return Array.from({ length: count }, (_, i) => order[i % order.length]);
    };

    // 계절 특식
    const seasonPool = specials.filter((mn) => mn.special.kind === 'season' && (mn.special.months || []).includes(m));
    const seasonCount = Number(settings.seasonalSpecialCount) || 0;
    if (seasonCount && seasonPool.length) pickMenus(seasonPool, seasonCount).forEach((mn) => placeOne(mn, { kind: 'season', label: '계절 특식' }));

    // 이달의 특식
    const monthlyPool = specials.filter((mn) => mn.special.kind === 'monthly');
    const monthlyCount = Number(settings.monthlySpecialCount) || 0;
    if (monthlyCount && !monthlyPool.length) warnings.push({ code: 'noSpecial', message: '이달의 특식으로 쓸 메뉴가 모두 꺼져 있어 특식을 넣지 않았어요.' });
    if (monthlyCount && monthlyPool.length) pickMenus(monthlyPool, monthlyCount).forEach((mn) => placeOne(mn, { kind: 'monthly', label: '이달의 특식' }));
  }

  /* ── 만들기 전에 가능한지 확인 ── */
  function feasibility(state, y, m, opts) {
    const settings = state.settings;
    const conflicts = [];
    const enabled = (cat) => state.menus.filter((mn) => mn.cat === cat && mn.enabled !== false && !isSpecialMenu(mn));
    const days = Dates.businessDays(settings, y, m);
    if (!days.length) conflicts.push({ code: 'noDays', fatal: true, message: '이 달에는 영업일이 없어요.', fix: '설정에서 휴무 요일과 임시 휴무일을 확인해 주세요.' });
    const menuMap = Calc.menuMapOf(state);
    if (!menuMap[settings.defaultRice] || menuMap[settings.defaultRice].enabled === false) conflicts.push({ code: 'noRice', fatal: true, message: '기본 밥 메뉴가 없거나 꺼져 있어요.', fix: '설정에서 기본 밥을 골라 주세요.' });
    if (!menuMap[settings.defaultKimchi] || menuMap[settings.defaultKimchi].enabled === false) conflicts.push({ code: 'noKimchi', fatal: true, message: '기본 김치 메뉴가 없거나 꺼져 있어요.', fix: '설정에서 기본 김치를 골라 주세요.' });

    const weeks = {};
    days.forEach((d) => { const w = Dates.weekStart(d); weeks[w] = (weeks[w] || 0) + 1; });
    const maxWeek = Math.max(0, ...Object.values(weeks));
    [['soup', maxWeek], ['main', maxWeek], ['side', maxWeek * 2]].forEach(([cat, need]) => {
      const have = enabled(cat).length;
      if (!have && days.length) {
        conflicts.push({ code: 'noMenu', cat, fatal: true, message: `사용하는 ${CAT_LABEL[cat]} 메뉴가 하나도 없어요.`, fix: `메뉴 화면에서 ${CAT_LABEL[cat]} 메뉴를 켜거나 추가해 주세요.` });
      } else if (have < need && !opts.allowWeeklyRepeat) {
        conflicts.push({
          code: 'weekShort', cat, relaxable: true,
          message: `${CAT_LABEL[cat]} 메뉴가 ${have}개만 켜져 있어서, 영업일이 가장 많은 주(${maxWeek}일)에 ${CAT_LABEL[cat]}이 겹치지 않게 짤 수 없어요. (필요: ${need}개)`,
          fix: `메뉴 화면에서 ${CAT_LABEL[cat]} 메뉴를 ${need - have}개 이상 더 켜 주세요. 또는 "같은 주 중복 허용"으로 만들 수 있어요.`,
        });
      }
    });
    return conflicts;
  }

  function emptyDay() { return { slots: { rice: null, soup: null, main: null, side1: null, side2: null, kimchi: null }, special: null }; }

  /* ── 한 달 만들기 ── */
  function generateMonth(state, y, m, opts) {
    opts = Object.assign({ seed: Date.now() % 2147483647, attempts: 40, keepLocked: true, allowWeeklyRepeat: false }, opts || {});
    const conflicts = feasibility(state, y, m, opts);
    if (conflicts.length) return { ok: false, conflicts };

    const mk = Dates.monthKey(y, m);
    const existing = state.plans[mk];
    const rng = mulberry32(opts.seed);
    let best = null;

    for (let a = 0; a < opts.attempts; a++) {
      const plan = { days: {} };
      const warnings = [];
      const ctx = makeContext(state, y, m, plan);
      ctx.days.forEach((d) => {
        const day = emptyDay();
        const old = opts.keepLocked && existing && existing.days[d];
        if (old) {
          Object.keys(day.slots).forEach((k) => { if (old.slots[k] && old.slots[k].locked) day.slots[k] = clone(old.slots[k]); });
          if (old.slots.main && old.slots.main.locked && old.special) day.special = clone(old.special);
        }
        plan.days[d] = day;
      });
      placeSpecials(ctx, plan, rng, warnings);

      let total = 0, relaxCount = 0, empty = 0;
      const relaxed = [];
      ctx.days.forEach((d) => {
        const day = plan.days[d];
        if (!day.slots.rice) day.slots.rice = { menuId: state.settings.defaultRice };
        if (!day.slots.kimchi) day.slots.kimchi = { menuId: state.settings.defaultKimchi };
        CORE_SLOTS.forEach((k) => {
          if (day.slots[k]) return;
          const r = pickFor(ctx, d, k, rng, opts);
          if (!r.menu) { empty++; relaxed.push({ code: 'empty', date: d, slot: k }); return; }
          day.slots[k] = { menuId: r.menu.id };
          total += r.score;
          if (r.relaxed) { relaxCount++; relaxed.push({ code: r.relaxed, date: d, slot: k, menuId: r.menu.id }); }
        });
      });
      const final = total + relaxCount * 150 + empty * 5000;
      if (!best || final < best.score) best = { plan, score: final, relaxed, warnings };
    }

    best.relaxed.forEach((r) => {
      const name = r.menuId && state.menus.find((x) => x.id === r.menuId);
      best.warnings.push({
        code: r.code, date: r.date,
        message: r.code === 'empty'
          ? `${Dates.shortLabel(r.date)} ${SLOT_LABEL[r.slot]}: 조건에 맞는 메뉴가 없어 비워 뒀어요.`
          : `${Dates.shortLabel(r.date)} ${name ? name.name : ''}: ${RELAX_TEXT[r.code] || '조건을 조금 완화했어요'}.`,
      });
    });
    const plan = best.plan;
    plan.generatedAt = new Date().toISOString();
    plan.options = { allowWeeklyRepeat: !!opts.allowWeeklyRepeat };
    return { ok: true, plan, warnings: best.warnings, issues: validatePlan(Object.assign({}, state, { plans: Object.assign({}, state.plans, { [mk]: plan }) }), y, m) };
  }

  /* 하루만 다시 만들기 (고정하지 않은 칸만) */
  function regenerateDay(state, y, m, d, seed) {
    const mk = Dates.monthKey(y, m);
    const plan = clone(state.plans[mk] || { days: {} });
    const ctx = makeContext(state, y, m, plan);
    const rng = mulberry32(seed || Date.now() % 2147483647);
    const day = plan.days[d] || emptyDay();
    plan.days[d] = day;
    CORE_SLOTS.forEach((k) => {
      if (day.slots[k] && day.slots[k].locked) return;
      if (k === 'main' && day.special && day.slots.main) return; // 특식은 유지
      day.slots[k] = null;
    });
    if (!day.slots.rice) day.slots.rice = { menuId: state.settings.defaultRice };
    if (!day.slots.kimchi) day.slots.kimchi = { menuId: state.settings.defaultKimchi };
    CORE_SLOTS.forEach((k) => {
      if (day.slots[k]) return;
      const r = pickFor(ctx, d, k, rng, { allowWeeklyRepeat: true });
      if (r.menu) day.slots[k] = { menuId: r.menu.id };
    });
    return plan;
  }

  /* 메뉴 바꾸기 후보: 그 칸만 비운 상태에서 점수 매기기 */
  function rankCandidates(state, y, m, d, slotKey) {
    const mk = Dates.monthKey(y, m);
    const plan = clone(state.plans[mk] || { days: {} });
    if (!plan.days[d]) plan.days[d] = emptyDay();
    plan.days[d].slots[slotKey] = null;
    const ctx = makeContext(state, y, m, plan);
    const cat = SLOT_CAT[slotKey];
    const pre = prepare(ctx, d, slotKey);
    return state.menus.filter((mn) => mn.cat === cat).map((mn) => {
      const r = scoreCandidate(ctx, d, slotKey, mn, pre);
      return { menu: mn, score: r.score, notes: r.notes, hard: r.hard, ok: !r.hard.length && mn.enabled !== false };
    }).sort((a, b) => (b.ok - a.ok) || ((a.menu.enabled === false) - (b.menu.enabled === false)) || (a.hard.length - b.hard.length) || (a.score - b.score));
  }

  /* ── 점검: 만들어진(또는 고친) 식단이 규칙에 맞는지 ── */
  function validatePlan(state, y, m) {
    const mk = Dates.monthKey(y, m);
    const plan = state.plans[mk];
    const issues = [];
    if (!plan) return issues;
    const ctx = makeContext(state, y, m, plan);
    const settings = state.settings;
    const push = (level, code, message, date) => issues.push({ level, code, message, date });

    Dates.monthDays(y, m).forEach((d) => {
      const day = plan.days[d];
      const closed = Dates.isClosed(settings, d);
      const filled = day && Object.values(day.slots || {}).some((s) => s && (s.menuId || s.name));
      if (closed) { if (filled) push('error', 'closedHasMenu', `${Dates.shortLabel(d)}은 휴무일인데 메뉴가 있어요.`, d); return; }
      if (!day) { push('error', 'missingDay', `${Dates.shortLabel(d)} 식단이 없어요.`, d); return; }
      Object.keys(SLOT_LABEL).forEach((k) => {
        const s = day.slots[k];
        if (!s || !(s.menuId || s.name)) push('error', 'missingSlot', `${Dates.shortLabel(d)} ${Calc.josa(SLOT_LABEL[k], '이/가')} 비어 있어요.`, d);
      });
      const items = ctx.dayItems(d);
      const tagCount = {};
      items.forEach((x) => (x.menu.tags || []).forEach((t) => { tagCount[t] = (tagCount[t] || 0) + 1; }));
      Object.entries(tagCount).forEach(([t, n]) => { if (n > 1) push('warn', 'dayTag', `${Dates.shortLabel(d)} 한 끼에 ${t} 메뉴가 ${n}개예요.`, d); });
      const sim = {};
      items.forEach((x) => { if (x.menu.similar) sim[x.menu.similar] = (sim[x.menu.similar] || 0) + 1; });
      Object.entries(sim).forEach(([g, n]) => { if (n > 1) push('warn', 'similarDay', `${Dates.shortLabel(d)} 비슷한 메뉴(${g})가 한 끼에 겹쳐요.`, d); });
      const nb = ctx.prevBusiness(d, 1);
      if (nb && nb.startsWith(mk)) {
        items.forEach((x) => {
          if (x.menu.similar && ctx.dayItems(nb).some((z) => z.menu.similar === x.menu.similar && z.menu.id !== x.menu.id)) push('warn', 'similarAdj', `${Dates.shortLabel(d)}과 ${Dates.shortLabel(nb)}에 비슷한 메뉴(${x.menu.similar})가 이어져요.`, d);
        });
        const nbMeats = new Set(ctx.dayItems(nb).flatMap((z) => meatsOf(z.menu)));
        const same = [...new Set(items.flatMap((x) => meatsOf(x.menu)))].filter((t) => nbMeats.has(t));
        if (same.length) push('warn', 'meatAdj', `${Dates.shortLabel(d)}과 ${Dates.shortLabel(nb)}에 ${Calc.josa(same.join('·'), '이/가')} 이어져요.`, d);
      }
      if (items.filter((x) => (x.menu.effort || 1) >= 3).length > 1) push('warn', 'effort', `${Dates.shortLabel(d)} 손 많이 가는 메뉴가 한날에 몰렸어요.`, d);
      if (items.filter((x) => x.menu.spicy).length >= 3) push('warn', 'spicy', `${Dates.shortLabel(d)} 매운 메뉴가 3개 이상이에요.`, d);
      const budget = Number(settings.budgetPerPerson) || 0;
      if (budget) {
        const c = Calc.dayCost(state, day.slots, ctx.menuMap);
        if (c.perPerson > budget) push('info', 'overBudget', `${Dates.shortLabel(d)} 1인 예상 원가 ${Calc.won(c.perPerson)}로 목표(${Calc.won(budget)})를 넘어요.`, d);
      }
    });

    // 주 단위
    const weeks = {};
    ctx.days.forEach((d) => { const w = Dates.weekStart(d); (weeks[w] = weeks[w] || []).push(d); });
    Object.keys(weeks).forEach((ws) => {
      const all = [];
      for (let i = 0; i < 7; i++) { const s = Dates.addDays(ws, i); ctx.dayItems(s).forEach((x) => all.push(x)); }
      const byMenu = {};
      all.forEach((x) => { (byMenu[x.menu.id] = byMenu[x.menu.id] || []).push(x.day); });
      Object.entries(byMenu).forEach(([id, ds]) => {
        if (ds.length > 1) push('error', 'weekDup', `${Calc.josa(ctx.menuMap[id].name, '이/가')} 같은 주에 ${ds.length}번 나와요 (${ds.map(Dates.shortLabel).join(', ')}).`, ds.find((s) => s.startsWith(mk)));
      });
      const tags = {};
      all.forEach((x) => (x.menu.tags || []).forEach((t) => { tags[t] = (tags[t] || 0) + 1; }));
      Object.entries(tags).forEach(([t, n]) => { if (n >= 3) push('warn', 'weekTag', `${Dates.shortLabel(ws)} 주에 ${t} 메뉴가 ${n}번이에요.`, weeks[ws][0]); });
      const mains = all.filter((x) => x.slot === 'main');
      const meth = {}; const prot = {};
      mains.forEach((x) => { meth[x.menu.method] = (meth[x.menu.method] || 0) + 1; prot[x.menu.protein] = (prot[x.menu.protein] || 0) + 1; });
      Object.entries(meth).forEach(([k, n]) => { if (n >= 3) push('warn', 'weekMethod', `${Dates.shortLabel(ws)} 주에 ${k} 메인이 ${n}번이에요.`, weeks[ws][0]); });
      Object.entries(prot).forEach(([k, n]) => { if (n >= (k === '고기' ? 4 : 3) && k !== '채소') push('warn', 'weekProtein', `${Dates.shortLabel(ws)} 주에 ${k} 메인이 ${n}번이에요.`, weeks[ws][0]); });
    });

    // 한 달 횟수
    const monthUse = {};
    ctx.days.forEach((d) => ctx.dayItems(d).forEach((x) => { monthUse[x.menu.id] = (monthUse[x.menu.id] || 0) + 1; }));
    Object.entries(monthUse).forEach(([id, n]) => {
      const mn = ctx.menuMap[id];
      const limit = mn.cat === 'side' ? 4 : 3;
      if (n >= limit) push('warn', 'monthFreq', `${Calc.josa(mn.name, '이/가')} 이번 달 ${n}번 나와요.`);
    });
    return issues;
  }

  /* 다른 달 식단 복사: 영업일 순서대로 옮겨 담기 (휴무일 차이를 피하려고) */
  function copyPlan(state, fromY, fromM, toY, toM) {
    const src = state.plans[Dates.monthKey(fromY, fromM)];
    if (!src) return null;
    const srcDays = Object.keys(src.days).filter((d) => !Dates.isClosed(state.settings, d)).sort();
    const dst = Dates.businessDays(state.settings, toY, toM);
    const plan = { days: {}, generatedAt: new Date().toISOString(), copiedFrom: Dates.monthKey(fromY, fromM) };
    dst.forEach((d, i) => {
      const s = srcDays[i % srcDays.length];
      const day = clone(src.days[s]);
      if (day.special && day.special.kind === 'boknal') day.special = { kind: 'manual', label: '특식' };
      plan.days[d] = day;
    });
    return plan;
  }

  return { generateMonth, regenerateDay, rankCandidates, validatePlan, feasibility, copyPlan, scoreCandidate, mulberry32, CORE_SLOTS, SLOT_LABEL, SLOT_CAT, emptyDay };
});
