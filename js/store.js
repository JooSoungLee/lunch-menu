'use strict';
/* 저장: 브라우저 localStorage 한 곳에 모든 데이터를 JSON으로 보관. 백업 파일로 내보내고 불러올 수 있음. */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const deps = isNode ? { Data: require('./data.js') } : { Data: root.MenuData };
  const mod = factory(deps);
  if (isNode) module.exports = mod; else root.Store = mod;
})(typeof self !== 'undefined' ? self : this, function ({ Data }) {
  // (strict mode: 파일 맨 위 참고)
  const KEY = 'lunch-menu-planner';
  const VERSION = 1;
  const clone = (o) => JSON.parse(JSON.stringify(o));

  function defaultState() {
    return {
      app: 'lunch-menu-planner',
      version: VERSION,
      settings: clone(Data.DEFAULT_SETTINGS),
      ingredients: clone(Data.INGREDIENTS),
      menus: clone(Data.MENUS),
      plans: {},      // 'YYYY-MM' → { days: { 'YYYY-MM-DD': { slots, special } } }
      shopping: {},   // 'YYYY-MM' → { done: {key: true}, qty: {key: '직접 고친 수량'}, extra: [] }
      recipeVersion: Data.RECIPE_VERSION || 1,
      lastBackupAt: null,
      updatedAt: null,
    };
  }

  // 빠진 항목 채우기 (예전 버전 백업을 불러와도 동작하게)
  function normalize(s) {
    const d = defaultState();
    const out = Object.assign({}, d, s);
    out.settings = Object.assign({}, d.settings, s.settings || {});
    out.ingredients = Object.assign({}, s.ingredients || d.ingredients);
    out.menus = Array.isArray(s.menus) ? s.menus : d.menus;
    out.menus.forEach((mn) => {
      mn.ing = mn.ing || []; mn.sauce = mn.sauce || []; mn.steps = mn.steps || []; mn.tips = mn.tips || []; mn.tags = mn.tags || [];
      if (mn.serves == null) mn.serves = 10;
    });
    // 기본 레시피가 새로 바뀌었으면: 직접 고치지 않은 기본 메뉴만 새 레시피로, 새 재료는 채워 넣기
    if ((s.recipeVersion || 1) < (Data.RECIPE_VERSION || 1)) {
      Object.keys(d.ingredients).forEach((id) => { if (!out.ingredients[id]) out.ingredients[id] = d.ingredients[id]; });
      out.menus = out.menus.map((mn) => {
        const def = d.menus.find((x) => x.id === mn.id);
        return def && !mn.edited ? Object.assign({}, def, { enabled: mn.enabled }) : mn;
      });
    }
    out.recipeVersion = Data.RECIPE_VERSION || 1;
    out.plans = s.plans || {};
    out.shopping = s.shopping || {};
    out.version = VERSION;
    return out;
  }

  function isValid(s) {
    return s && typeof s === 'object' && s.app === 'lunch-menu-planner' && Array.isArray(s.menus) && s.ingredients && s.settings;
  }

  function load(storage) {
    storage = storage || globalThis.localStorage;
    try {
      const raw = storage.getItem(KEY);
      if (!raw) return { state: defaultState(), fresh: true };
      const s = JSON.parse(raw);
      if (!isValid(s)) throw new Error('형식이 맞지 않음');
      return { state: normalize(s), fresh: false };
    } catch (e) {
      return { state: defaultState(), fresh: true, error: e };
    }
  }

  function save(state, storage) {
    storage = storage || globalThis.localStorage;
    state.updatedAt = new Date().toISOString();
    storage.setItem(KEY, JSON.stringify(state));
  }

  function parseBackup(text) {
    let s;
    try { s = JSON.parse(text); } catch (e) { throw new Error('백업 파일을 읽지 못했어요. JSON 파일이 맞는지 확인해 주세요.'); }
    if (!isValid(s)) throw new Error('이 프로그램의 백업 파일이 아니에요.');
    return normalize(s);
  }

  return { KEY, VERSION, defaultState, normalize, load, save, parseBackup, isValid };
});
