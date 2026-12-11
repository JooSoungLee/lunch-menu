'use strict';
/* 수량·원가·장보기 계산 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const deps = isNode ? { Dates: require('./dates.js'), Data: require('./data.js') } : { Dates: root.Dates, Data: root.MenuData };
  const mod = factory(deps);
  if (isNode) module.exports = mod; else root.Calc = mod;
})(typeof self !== 'undefined' ? self : this, function ({ Dates, Data }) {
  // (strict mode: 파일 맨 위 참고)

  const COUNT_UNITS = ['개', '대', '마리', '모', '장', '뿌리', '봉', '통'];
  const CAT_ORDER = ['육류', '수산', '채소', '가공', '건어물', '곡물', '양념'];

  const menuMapOf = (state) => { const map = {}; state.menus.forEach((x) => { map[x.id] = x; }); return map; };
  const servesOf = (menu) => menu.serves || 10;
  const factorFor = (state, menu) => (state.settings.headcount ? state.settings.headcount / servesOf(menu) : 1);
  const servingsLabel = (state, menu) => (state.settings.headcount ? `${state.settings.headcount}인분` : `기준 ${servesOf(menu)}인분`);

  function unitPrice(ing) {
    if (!ing || ing.price == null || ing.price === '' || !(ing.packSize > 0)) return null;
    return Number(ing.price) / ing.packSize;
  }

  /* 메뉴 1인분 원가 (실제 사용량 기준) */
  function menuCost(state, menu) {
    let sum = 0; const missing = [];
    [...menu.ing, ...menu.sauce].forEach((it) => {
      const ing = state.ingredients[it.id];
      const p = unitPrice(ing);
      if (p == null) { if (ing) missing.push(ing.id); return; }
      sum += p * it.qty;
    });
    return { perServing: sum / servesOf(menu), missing, complete: missing.length === 0 };
  }

  function slotMenu(state, slot, menuMap) {
    if (!slot || !slot.menuId) return null;
    return (menuMap || menuMapOf(state))[slot.menuId] || null;
  }

  /* 하루 식단 1인 원가 */
  function dayCost(state, slots, menuMap) {
    menuMap = menuMap || menuMapOf(state);
    let per = 0; const missing = new Set(); let menus = 0;
    Object.values(slots || {}).forEach((slot) => {
      const menu = slotMenu(state, slot, menuMap);
      if (!menu) return;
      menus++;
      const c = menuCost(state, menu);
      per += c.perServing;
      c.missing.forEach((id) => missing.add(id));
    });
    const hc = state.settings.headcount;
    return { perPerson: per, total: hc ? per * hc : null, missing: [...missing], complete: missing.size === 0 && menus > 0 };
  }

  /* 수량 표시: 단위별로 읽기 좋게 반올림 */
  function round(q, step) { return Math.round(q / step) * step; }
  function trimNum(n) { return Number.isInteger(n) ? String(n) : String(Math.round(n * 10) / 10); }
  function formatQty(qty, unit) {
    if (!(qty > 0)) return '약간';
    if (unit === 'g') {
      if (qty >= 1000) return `${trimNum(round(qty / 1000, 0.1))}kg`;
      if (qty >= 100) return `${round(qty, 10)}g`;
      if (qty >= 20) return `${round(qty, 5)}g`;
      return `${Math.max(1, Math.round(qty))}g`;
    }
    if (unit === 'ml') {
      let s;
      if (qty >= 1000) s = `${trimNum(round(qty / 1000, 0.1))}L`;
      else if (qty >= 100) s = `${round(qty, 10)}ml`;
      else s = `${Math.max(5, round(qty, 5))}ml`;
      if (qty <= 150) { const t = qty / 15; s += ` (약 ${t < 1 ? '1/2' : trimNum(round(t, 0.5))}큰술)`; }
      return s;
    }
    if (COUNT_UNITS.includes(unit)) {
      const r = Math.max(0.5, round(qty, 0.5));
      if (r === 0.5) return `1/2${unit}`;
      return `${trimNum(r)}${unit}`;
    }
    return `${trimNum(round(qty, 0.1))}${unit}`;
  }
  const won = (n) => (n == null ? '-' : `${Math.round(n).toLocaleString('ko-KR')}원`);

  /* 받침에 맞는 조사 붙이기: josa('소불고기', '을/를') → '소불고기를' */
  function josa(word, pair) {
    const w = String(word);
    const code = w.charCodeAt(w.length - 1) - 0xAC00;
    const [a, b] = pair.split('/'); // a: 받침 있을 때, b: 없을 때
    if (code < 0 || code > 11171) return `${w}${a}(${b})`;
    const jong = code % 28;
    if (pair === '으로/로') return w + (jong && jong !== 8 ? '으로' : '로');
    return w + (jong ? a : b);
  }

  /* 메뉴의 재료 목록 (인원수 반영) */
  function scaledItems(state, menu) {
    const f = factorFor(state, menu);
    const mapIt = (it, isSauce) => {
      const ing = state.ingredients[it.id];
      return { id: it.id, ing, name: ing ? ing.name : it.id, qty: it.qty * f, unit: ing ? ing.unit : '', prep: it.prep || '', isSauce };
    };
    return { ing: menu.ing.map((it) => mapIt(it, false)), sauce: menu.sauce.map((it) => mapIt(it, true)), factor: f };
  }

  /* ── 장보기 ── */
  function tripOfFn(settings) {
    const wds = settings.shoppingWeekdays || [];
    if (wds.length) {
      return (d) => {
        for (let k = 0; k < 7; k++) { const s = Dates.addDays(d, -k); if (wds.includes(Dates.weekday(s))) return s; }
        return d;
      };
    }
    return (d) => Dates.weekStart(d);
  }

  function shoppingPlan(state, y, m) {
    const mk = Dates.monthKey(y, m);
    const plan = state.plans[mk];
    const menuMap = menuMapOf(state);
    const settings = state.settings;
    const byWeek = !(settings.shoppingWeekdays || []).length;
    const tripOf = tripOfFn(settings);
    const trips = new Map();
    const monthly = new Map();
    const add = (map, id, qty, menuName) => {
      if (!map.has(id)) map.set(id, { qty: 0, menus: new Set() });
      const e = map.get(id); e.qty += qty; e.menus.add(menuName);
    };
    const days = plan ? Object.keys(plan.days).filter((d) => !Dates.isClosed(settings, d)).sort() : [];
    days.forEach((d) => {
      const t = tripOf(d);
      if (!trips.has(t)) trips.set(t, { date: t, days: [], needs: new Map() });
      const trip = trips.get(t);
      trip.days.push(d);
      Object.values(plan.days[d].slots || {}).forEach((slot) => {
        const menu = slotMenu(state, slot, menuMap);
        if (!menu) return;
        const f = factorFor(state, menu);
        [...menu.ing, ...menu.sauce].forEach((it) => {
          const ing = state.ingredients[it.id];
          if (!ing) return;
          add(ing.monthly ? monthly : trip.needs, it.id, it.qty * f, menu.name);
        });
      });
    });

    const stockLeft = {};
    Object.values(state.ingredients).forEach((ing) => { stockLeft[ing.id] = Number(ing.stock) || 0; });
    const edits = (state.shopping && state.shopping[mk]) || { done: {}, qty: {}, extra: [] };

    const makeItem = (key, id, e, fromLeftover) => {
      const ing = state.ingredients[id];
      const fromStock = Math.min(stockLeft[id], e.qty);
      stockLeft[id] -= fromStock;
      const useLeft = Math.min(fromLeftover || 0, e.qty - fromStock);
      const buy = Math.max(0, e.qty - fromStock - useLeft);
      const packs = buy > 1e-9 && ing.packSize > 0 ? Math.ceil(buy / ing.packSize - 1e-9) : 0;
      const price = ing.price == null || ing.price === '' ? null : Number(ing.price);
      return {
        key, id, name: ing.name, unit: ing.unit, cat: ing.cat, need: e.qty, fromStock, fromLeftover: useLeft, buy, packs,
        packLabel: ing.packLabel, cost: packs ? (price == null ? null : packs * price) : 0,
        menus: [...e.menus], done: !!edits.done[key], qtyEdit: edits.qty[key] || '', leftover: packs * ing.packSize - buy,
      };
    };
    const sortItems = (a, b) => (CAT_ORDER.indexOf(a.cat) - CAT_ORDER.indexOf(b.cat)) || a.name.localeCompare(b.name, 'ko');

    const monthlyItems = [...monthly.entries()].map(([id, e]) => makeItem(`monthly|${id}`, id, e, 0)).sort(sortItems);

    // 장보기마다: 보유량 → 앞 장보기에서 남은 포장분(보관 기간 안) → 새로 사기
    const leftover = {};
    const tripList = [...trips.values()].sort((a, b) => a.date.localeCompare(b.date)).map((trip, i) => {
      const items = [...trip.needs.entries()].map(([id, e]) => {
        const lo = leftover[id] && leftover[id].expires >= trip.date ? leftover[id].qty : 0;
        const item = makeItem(`${trip.date}|${id}`, id, e, lo);
        const ing = state.ingredients[id];
        const remainLo = lo - item.fromLeftover;
        if (item.packs) leftover[id] = { qty: item.leftover + remainLo, expires: Dates.addDays(trip.date, ing.shelfDays) };
        else if (leftover[id]) leftover[id].qty = remainLo;
        return item;
      }).sort(sortItems);
      const label = byWeek ? `${i + 1}주차 장보기` : `${Dates.label(trip.date)} 장보기`;
      return { date: trip.date, label, days: trip.days, items, extra: (edits.extra || []).filter((x) => x.trip === trip.date) };
    });

    const sumCost = (items) => items.reduce((acc, it) => {
      if (it.cost == null) acc.missing++; else acc.cost += it.cost;
      return acc;
    }, { cost: 0, missing: 0 });
    const all = [...monthlyItems, ...tripList.flatMap((t) => t.items)];
    return {
      monthKey: mk, byWeek, trips: tripList, monthly: { items: monthlyItems, extra: (edits.extra || []).filter((x) => x.trip === 'monthly') },
      totals: sumCost(all), headcountSet: !!settings.headcount,
    };
  }

  /* 한 달 예상 식재료비 (실사용량 기준) */
  function monthCost(state, y, m) {
    const plan = state.plans[Dates.monthKey(y, m)];
    const menuMap = menuMapOf(state);
    let perPersonSum = 0, days = 0; const missing = new Set();
    if (plan) Object.keys(plan.days).forEach((d) => {
      if (Dates.isClosed(state.settings, d)) return;
      const c = dayCost(state, plan.days[d].slots, menuMap);
      perPersonSum += c.perPerson; days++;
      c.missing.forEach((x) => missing.add(x));
    });
    const hc = state.settings.headcount;
    return { perPersonSum, avgPerPerson: days ? perPersonSum / days : 0, total: hc ? perPersonSum * hc : null, days, missing: [...missing] };
  }

  return { menuMapOf, factorFor, servingsLabel, unitPrice, menuCost, dayCost, formatQty, won, josa, scaledItems, shoppingPlan, monthCost, tripOfFn, CAT_ORDER };
});
