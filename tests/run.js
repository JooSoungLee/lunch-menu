/* 알고리즘 시험: node tests/run.js */
'use strict';
const assert = require('assert');
const Dates = require('../js/dates.js');
const Calc = require('../js/calc.js');
const Gen = require('../js/generator.js');
const Store = require('../js/store.js');

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ✓', name); }
  catch (e) { failed++; console.log('  ✗', name, '\n    ', e.message); }
}
const fresh = () => Store.defaultState();
const gen = (state, y, m, opts) => {
  const r = Gen.generateMonth(state, y, m, Object.assign({ seed: 12345, attempts: 20 }, opts));
  if (r.ok) state.plans[Dates.monthKey(y, m)] = r.plan;
  return r;
};
const menuMap = (s) => Calc.menuMapOf(s);
const MONTHS = [[2026, 12], [2027, 1], [2027, 2], [2027, 7], [2027, 8], [2026, 7]];

console.log('날짜·휴무');
test('복날 날짜 (2020~2025 실제 날짜와 같음)', () => {
  const known = { 2020: ['07-16', '07-26', '08-15'], 2021: ['07-11', '07-21', '08-10'], 2022: ['07-16', '07-26', '08-15'], 2023: ['07-11', '07-21', '08-10'], 2024: ['07-15', '07-25', '08-14'], 2025: ['07-20', '07-30', '08-09'] };
  Object.entries(known).forEach(([y, [a, b, c]]) => {
    const r = Dates.boknal(+y);
    assert.deepStrictEqual([r.chobok, r.jungbok, r.malbok], [`${y}-${a}`, `${y}-${b}`, `${y}-${c}`]);
  });
});
test('수요일·토요일은 영업일이 아님', () => {
  const s = fresh();
  const days = Dates.businessDays(s.settings, 2026, 12);
  assert.ok(days.every((d) => ![3, 6].includes(Dates.weekday(d))));
  assert.strictEqual(days.length, 22); // 2026년 12월: 31일 - 수 5일 - 토 4일
});

console.log('식단 생성');
MONTHS.forEach(([y, m]) => {
  const s = fresh();
  const r = gen(s, y, m);
  const mk = Dates.monthKey(y, m);
  test(`${mk}: 생성 성공`, () => assert.ok(r.ok, JSON.stringify(r.conflicts)));
  if (!r.ok) return;
  const plan = s.plans[mk];
  const mm = menuMap(s);
  test(`${mk}: 휴무일에는 식단 없음, 영업일에만 식단`, () => {
    Dates.monthDays(y, m).forEach((d) => {
      const closed = Dates.isClosed(s.settings, d);
      assert.strictEqual(!!plan.days[d], !closed, `${d} closed=${closed}`);
    });
  });
  test(`${mk}: 매일 밥·국·메인·반찬 2·김치가 모두 있음 (특식 날 포함)`, () => {
    Object.entries(plan.days).forEach(([d, day]) => {
      const cats = ['rice', 'soup', 'main', 'side1', 'side2', 'kimchi'].map((k) => mm[day.slots[k].menuId].cat);
      assert.deepStrictEqual(cats, ['rice', 'soup', 'main', 'side', 'side', 'kimchi'], d);
      assert.notStrictEqual(day.slots.side1.menuId, day.slots.side2.menuId, `${d} 반찬 두 개가 같음`);
    });
  });
  test(`${mk}: 같은 주에 같은 메뉴 없음`, () => {
    const byWeek = {};
    Object.entries(plan.days).forEach(([d, day]) => {
      const w = Dates.weekStart(d);
      byWeek[w] = byWeek[w] || [];
      Gen.CORE_SLOTS.forEach((k) => byWeek[w].push(day.slots[k].menuId));
    });
    Object.entries(byWeek).forEach(([w, ids]) => assert.strictEqual(new Set(ids).size, ids.length, `${w} 주 중복: ${ids}`));
  });
  test(`${mk}: 점검에 오류(error) 없음`, () => {
    const errs = Gen.validatePlan(s, y, m).filter((i) => i.level === 'error');
    assert.strictEqual(errs.length, 0, JSON.stringify(errs));
  });
  test(`${mk}: 한 끼에 주재료 겹침 없음, 주간 주재료 3번 이상 반복 없음`, () => {
    const warns = Gen.validatePlan(s, y, m).filter((i) => ['dayTag', 'weekTag'].includes(i.code));
    assert.strictEqual(warns.length, 0, JSON.stringify(warns));
  });
  test(`${mk}: 특식 날짜 표시와 구성`, () => {
    const sp = Object.entries(plan.days).filter(([, day]) => day.special);
    const monthly = sp.filter(([, day]) => day.special.kind === 'monthly');
    assert.strictEqual(monthly.length, 1, '이달의 특식 1번');
    sp.forEach(([d, day]) => assert.ok(mm[day.slots.main.menuId].special, `${d} 특식 메뉴`));
    if ([6, 7, 8].includes(m)) assert.ok(sp.some(([, day]) => day.special.kind === 'season'), '여름 특식');
  });
  test(`${mk}: 메뉴가 한 달에 지나치게 반복되지 않음`, () => {
    const warns = Gen.validatePlan(s, y, m).filter((i) => i.code === 'monthFreq');
    assert.strictEqual(warns.length, 0, JSON.stringify(warns));
  });
  test(`${mk}: 같은 고기·생선이 이어지는 날 없음 (닭볶음탕 → 다음 날 삼계탕 X)`, () => {
    const warns = Gen.validatePlan(s, y, m).filter((i) => i.code === 'meatAdj');
    assert.strictEqual(warns.length, 0, JSON.stringify(warns));
  });
});

test('7월에 초복·중복이 있으면 삼계탕이 영업일에 들어감 (2027년 7월)', () => {
  const s = fresh(); gen(s, 2027, 7);
  const bok = Object.entries(s.plans['2027-07'].days).filter(([, d]) => d.special && d.special.kind === 'boknal');
  assert.strictEqual(bok.length, 2, JSON.stringify(bok.map(([d, x]) => [d, x.special])));
  bok.forEach(([d, day]) => { assert.strictEqual(day.slots.main.menuId, 'samgyetang'); assert.ok(!Dates.isClosed(s.settings, d)); });
});

test('같은 시드면 같은 결과, 다른 시드면 다른 결과', () => {
  const a = fresh(), b = fresh(), c = fresh();
  gen(a, 2026, 12, { seed: 7 }); gen(b, 2026, 12, { seed: 7 }); gen(c, 2026, 12, { seed: 99 });
  assert.deepStrictEqual(a.plans['2026-12'].days, b.plans['2026-12'].days);
  assert.notDeepStrictEqual(a.plans['2026-12'].days, c.plans['2026-12'].days);
});

test('지난달 식단을 참고해 연속 반복을 줄임 (12월 말과 1월 초 메인 겹침 적음)', () => {
  const s = fresh(); gen(s, 2026, 12); gen(s, 2027, 1);
  const decLast = Object.keys(s.plans['2026-12'].days).sort().slice(-5).map((d) => s.plans['2026-12'].days[d].slots.main.menuId);
  const janFirst = Object.keys(s.plans['2027-01'].days).sort().slice(0, 5).map((d) => s.plans['2027-01'].days[d].slots.main.menuId);
  const overlap = janFirst.filter((x) => decLast.includes(x));
  assert.ok(overlap.length <= 1, `겹침 ${overlap}`);
});

console.log('조건 충돌');
test('국 메뉴가 부족하면 만들지 않고 이유와 해결 방법을 알려 줌', () => {
  const s = fresh();
  s.menus.filter((x) => x.cat === 'soup').slice(3).forEach((x) => { x.enabled = false; });
  const r = Gen.generateMonth(s, 2026, 12, { seed: 1, attempts: 5 });
  assert.strictEqual(r.ok, false);
  const c = r.conflicts.find((x) => x.cat === 'soup');
  assert.ok(c && c.relaxable && /국 메뉴가 3개만/.test(c.message), JSON.stringify(r.conflicts));
  const r2 = Gen.generateMonth(s, 2026, 12, { seed: 1, attempts: 5, allowWeeklyRepeat: true });
  assert.ok(r2.ok, '중복 허용 시 생성');
  assert.ok(r2.warnings.some((w) => w.code === 'weekDup'), '완화 내용 안내');
});
test('메뉴가 하나도 없으면 완화해도 만들 수 없음', () => {
  const s = fresh();
  s.menus.filter((x) => x.cat === 'main' && !x.special).forEach((x) => { x.enabled = false; });
  const r = Gen.generateMonth(s, 2026, 12, { seed: 1, attempts: 5, allowWeeklyRepeat: true });
  assert.strictEqual(r.ok, false);
  assert.ok(r.conflicts.some((c) => c.fatal && c.cat === 'main'));
});
test('특식 메뉴가 모두 꺼져 있으면 경고만 하고 식단은 만듦', () => {
  const s = fresh();
  s.menus.filter((x) => x.special).forEach((x) => { x.enabled = false; });
  const r = gen(s, 2026, 12);
  assert.ok(r.ok);
  assert.ok(r.warnings.some((w) => w.code === 'noSpecial'));
});
test('제외한 메뉴는 생성에 쓰지 않음', () => {
  const s = fresh();
  s.menus.find((x) => x.id === 'jeyuk').enabled = false;
  gen(s, 2026, 12);
  const used = Object.values(s.plans['2026-12'].days).map((d) => d.slots.main.menuId);
  assert.ok(!used.includes('jeyuk'));
});

console.log('고정·재생성·교체');
test('고정한 메뉴는 다시 만들어도 그대로', () => {
  const s = fresh(); gen(s, 2026, 12);
  const d = '2026-12-08';
  s.plans['2026-12'].days[d].slots.main = { menuId: 'donkatsu', locked: true };
  gen(s, 2026, 12, { seed: 999 });
  assert.deepStrictEqual(s.plans['2026-12'].days[d].slots.main, { menuId: 'donkatsu', locked: true });
});
test('하루 다시 만들기는 다른 날짜를 바꾸지 않음', () => {
  const s = fresh(); gen(s, 2026, 12);
  const before = JSON.parse(JSON.stringify(s.plans['2026-12'].days));
  const plan = Gen.regenerateDay(s, 2026, 12, '2026-12-10', 5);
  Object.keys(before).forEach((d) => { if (d !== '2026-12-10') assert.deepStrictEqual(plan.days[d], before[d], d); });
});
test('교체 후보: 같은 주에 있는 메뉴는 추천하지 않음', () => {
  const s = fresh(); gen(s, 2026, 12);
  const d = '2026-12-08';
  const weekMains = Dates.businessDays(s.settings, 2026, 12).filter((x) => Dates.weekStart(x) === Dates.weekStart(d) && x !== d).map((x) => s.plans['2026-12'].days[x].slots.main.menuId);
  const ranked = Gen.rankCandidates(s, 2026, 12, d, 'main');
  ranked.filter((r) => r.ok).forEach((r) => assert.ok(!weekMains.includes(r.menu.id), r.menu.name));
  assert.ok(ranked.filter((r) => r.ok).length > 3);
});

console.log('수량·장보기·원가');
test('여러 메뉴의 같은 재료는 합산 (양파 2개 + 3개 = 5개)', () => {
  const s = fresh();
  s.settings.shoppingWeekdays = [1, 4];
  s.menus.push({ id: 't1', name: '시험1', cat: 'main', serves: 10, ing: [{ id: 'onion', qty: 2 }], sauce: [], tags: [] });
  s.menus.push({ id: 't2', name: '시험2', cat: 'side', serves: 10, ing: [{ id: 'onion', qty: 3 }], sauce: [], tags: [] });
  s.plans['2026-12'] = { days: { '2026-12-01': { slots: { main: { menuId: 't1' }, side1: { menuId: 't2' } } } } };
  const sp = Calc.shoppingPlan(s, 2026, 12);
  const onion = sp.trips[0].items.find((i) => i.id === 'onion');
  assert.strictEqual(onion.need, 5);
  assert.strictEqual(sp.trips[0].date, '2026-11-30'); // 12/1(화) 식단은 11/30(월) 장보기
});
test('인원수를 바꾸면 재료량이 비례해서 바뀜 (10인 기준 → 25명)', () => {
  const s = fresh(); gen(s, 2026, 12);
  const a = Calc.shoppingPlan(s, 2026, 12);
  s.settings.headcount = 25;
  const b = Calc.shoppingPlan(s, 2026, 12);
  const pick = (sp) => sp.trips[0].items.find((i) => i.id === sp.trips[0].items[0].id).need;
  assert.ok(Math.abs(pick(b) / pick(a) - 2.5) < 1e-9);
  const jeyuk = s.menus.find((x) => x.id === 'jeyuk');
  assert.strictEqual(Calc.scaledItems(s, jeyuk).ing[0].qty, jeyuk.ing[0].qty * 2.5);
});
test('장보기 요일 배분: 월·목 장보기면 일·월·화 → 월요일 장, 목·금 → 목요일 장 (일요일은 지난 목요일 장)', () => {
  const s = fresh(); s.settings.shoppingWeekdays = [1, 4]; gen(s, 2026, 12);
  const sp = Calc.shoppingPlan(s, 2026, 12);
  sp.trips.forEach((t) => t.days.forEach((d) => {
    const diff = Dates.diffDays(t.date, d);
    assert.ok(diff >= 0 && diff < 4, `${t.date} → ${d}`);
    assert.ok([1, 4].includes(Dates.weekday(t.date)));
  }));
  const all = sp.trips.flatMap((t) => t.days).sort();
  assert.deepStrictEqual(all, Dates.businessDays(s.settings, 2026, 12));
});
test('기본 양념은 월간 목록에만, 장보기 회차 목록에는 없음', () => {
  const s = fresh(); s.settings.shoppingWeekdays = [1, 4]; gen(s, 2026, 12);
  const sp = Calc.shoppingPlan(s, 2026, 12);
  assert.ok(sp.monthly.items.some((i) => i.id === 'soySauce'));
  sp.trips.forEach((t) => assert.ok(t.items.every((i) => !s.ingredients[i.id].monthly)));
});
test('보유량은 구매 필요량에서 빠짐', () => {
  const s = fresh(); gen(s, 2026, 12);
  const a = Calc.shoppingPlan(s, 2026, 12).monthly.items.find((i) => i.id === 'soySauce');
  s.ingredients.soySauce.stock = 500;
  const b = Calc.shoppingPlan(s, 2026, 12).monthly.items.find((i) => i.id === 'soySauce');
  assert.ok(Math.abs((a.buy - b.buy) - 500) < 1e-9);
});
test('메뉴 교체하면 장보기와 원가가 바뀜', () => {
  const s = fresh(); gen(s, 2026, 12);
  Object.values(s.ingredients).forEach((ing) => { ing.price = 1000; });
  const d = '2026-12-08';
  const before = Calc.dayCost(s, s.plans['2026-12'].days[d].slots).perPerson;
  const spBefore = JSON.stringify(Calc.shoppingPlan(s, 2026, 12));
  const cur = s.plans['2026-12'].days[d].slots.main.menuId;
  const other = Gen.rankCandidates(s, 2026, 12, d, 'main').find((r) => r.ok && r.menu.id !== cur);
  s.plans['2026-12'].days[d].slots.main = { menuId: other.menu.id };
  const after = Calc.dayCost(s, s.plans['2026-12'].days[d].slots).perPerson;
  assert.notStrictEqual(before, after);
  assert.notStrictEqual(spBefore, JSON.stringify(Calc.shoppingPlan(s, 2026, 12)));
});
test('원가 계산: 가격 = 포장 가격 ÷ 포장 크기 × 사용량', () => {
  const s = fresh();
  s.ingredients.porkSliced.price = 12000; // 1kg 12,000원
  const c = Calc.menuCost(s, s.menus.find((x) => x.id === 'jeyuk'));
  assert.ok(!c.complete);
  Object.values(s.ingredients).forEach((ing) => { if (ing.price == null) ing.price = 0; });
  const c2 = Calc.menuCost(s, s.menus.find((x) => x.id === 'jeyuk'));
  const pork = s.menus.find((x) => x.id === 'jeyuk').ing.find((x) => x.id === 'porkSliced').qty;
  assert.strictEqual(c2.perServing, 12000 / 1000 * pork / 10);
});
test('포장 단위 남은 양을 다음 장보기에 씀 (보관 기간 안)', () => {
  const s = fresh(); s.settings.shoppingWeekdays = [1, 4];
  s.menus.push({ id: 't1', name: '시험1', cat: 'main', serves: 10, ing: [{ id: 'onion', qty: 2 }], sauce: [], tags: [] });
  s.plans['2026-12'] = { days: { '2026-12-01': { slots: { main: { menuId: 't1' } } }, '2026-12-03': { slots: { main: { menuId: 't1' } } } } };
  const sp = Calc.shoppingPlan(s, 2026, 12);
  assert.strictEqual(sp.trips[0].items[0].packs, 1);
  assert.strictEqual(sp.trips[1].items[0].packs, 0); // 1망(15개) 남은 것으로 충분
});
test('수량 표시', () => {
  assert.strictEqual(Calc.formatQty(1500, 'g'), '1.5kg');
  assert.strictEqual(Calc.formatQty(0.5, '개'), '1/2개');
  assert.strictEqual(Calc.formatQty(60, 'ml'), '60ml (약 4큰술)');
  assert.strictEqual(Calc.formatQty(2.3, '대'), '2.5대');
});

console.log('저장');
test('저장 후 다시 불러오면 그대로 (새로고침 상황)', () => {
  const mem = { d: {}, getItem(k) { return this.d[k] || null; }, setItem(k, v) { this.d[k] = v; } };
  const s = fresh(); gen(s, 2026, 12); s.settings.headcount = 30;
  Store.save(s, mem);
  const back = Store.load(mem).state;
  assert.deepStrictEqual(back.plans, s.plans);
  assert.strictEqual(back.settings.headcount, 30);
});
test('백업 파일 형식 확인', () => {
  assert.throws(() => Store.parseBackup('{"a":1}'), /백업 파일이 아니에요/);
  assert.throws(() => Store.parseBackup('nope'), /읽지 못했어요/);
  const s = fresh();
  assert.ok(Store.parseBackup(JSON.stringify(s)).menus.length > 50);
});
test('다른 달 식단 복사: 영업일에만 들어감', () => {
  const s = fresh(); gen(s, 2026, 12);
  const p = Gen.copyPlan(s, 2026, 12, 2027, 1);
  assert.deepStrictEqual(Object.keys(p.days).sort(), Dates.businessDays(s.settings, 2027, 1));
});

console.log('레시피 원본');
test('밥·김치를 뺀 모든 메뉴에 원본 글 주소가 있고, 재료는 모두 재료 목록에 있음', () => {
  const s = fresh();
  s.menus.filter((mn) => mn.cat !== 'rice' && mn.cat !== 'kimchi').forEach((mn) => {
    assert.ok(mn.source && /^https:\/\/www\.10000recipe\.com\/recipe\/\d+$/.test(mn.source.url), `${mn.name} 원본 없음`);
    assert.ok(mn.source.serves > 0 && mn.source.author, `${mn.name} 원본 인분·작성자 없음`);
    assert.ok(mn.steps.length >= 3, `${mn.name} 순서 부족`);
    [...mn.ing, ...mn.sauce].forEach((x) => assert.ok(s.ingredients[x.id], `${mn.name}: 재료 ${x.id} 없음`));
  });
});
test('예전 저장 데이터: 직접 안 고친 메뉴만 새 레시피로, 쓰는지 여부·고친 메뉴는 그대로', () => {
  const old = fresh();
  old.recipeVersion = 1;
  const jeyuk = old.menus.find((x) => x.id === 'jeyuk');
  jeyuk.steps = ['예전 순서']; jeyuk.source = null; jeyuk.enabled = false;
  const bulgogi = old.menus.find((x) => x.id === 'bulgogi');
  bulgogi.steps = ['내가 고친 순서']; bulgogi.edited = true;
  delete old.ingredients.maesil;
  const s = Store.normalize(JSON.parse(JSON.stringify(old)));
  const j = s.menus.find((x) => x.id === 'jeyuk');
  assert.ok(j.source && j.steps.length > 1 && j.enabled === false);
  assert.deepStrictEqual(s.menus.find((x) => x.id === 'bulgogi').steps, ['내가 고친 순서']);
  assert.ok(s.ingredients.maesil, '새 재료가 채워져야 함');
  assert.strictEqual(s.recipeVersion, Store.normalize(s).recipeVersion);
});

console.log(`\n${passed}개 통과, ${failed}개 실패`);
process.exit(failed ? 1 : 0);
