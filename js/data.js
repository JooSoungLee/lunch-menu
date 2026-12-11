/* 기본 데이터: 식재료, 메뉴·레시피, 설정 기본값.
 * 레시피(재료·양념·순서)는 js/recipes.js에 있어요. 원본 글에 맞춰 10인분으로 늘린 값이에요.
 * 가격은 비워 둬요(재료·가격 화면에서 직접 입력). */
(function (root, factory) {
  const recipes = typeof module === 'object' && module.exports ? require('./recipes.js') : root.MenuRecipes;
  const mod = factory(recipes || {});
  if (typeof module === 'object' && module.exports) module.exports = mod;
  else root.MenuData = mod;
})(typeof self !== 'undefined' ? self : this, function (RECIPES) {
  'use strict';

  // [id, 이름, 사용 단위, 분류, 포장 크기(사용 단위), 포장 이름, 보관 일수, 월 1회 구매]
  const ING_ROWS = [
    // 채소
    ['onion', '양파', '개', '채소', 15, '1망(약 3kg)', 30, false],
    ['greenOnion', '대파', '대', '채소', 8, '1단', 7, false],
    ['garlicWhole', '통마늘', 'g', '채소', 500, '1봉(500g)', 20, false],
    ['potato', '감자', '개', '채소', 10, '1봉(약 2kg)', 21, false],
    ['carrot', '당근', '개', '채소', 5, '1봉', 14, false],
    ['zucchini', '애호박', '개', '채소', 1, '1개', 5, false],
    ['radish', '무', '개', '채소', 1, '1개', 10, false],
    ['cabbage', '양배추', '통', '채소', 1, '1통', 14, false],
    ['beanSprout', '콩나물', 'g', '채소', 500, '1봉(500g)', 3, false],
    ['mungSprout', '숙주', 'g', '채소', 500, '1봉(500g)', 2, false],
    ['spinach', '시금치', 'g', '채소', 300, '1단(약 300g)', 3, false],
    ['bracken', '삶은 고사리', 'g', '채소', 500, '1봉(500g)', 4, false],
    ['eggplant', '가지', '개', '채소', 3, '1봉(3개)', 5, false],
    ['cucumber', '오이', '개', '채소', 3, '1봉(3개)', 7, false],
    ['oyster', '느타리버섯', 'g', '채소', 400, '1팩(400g)', 5, false],
    ['enoki', '팽이버섯', '봉', '채소', 1, '1봉(150g)', 5, false],
    ['chiliGreen', '청양고추', '개', '채소', 20, '1봉(약 20개)', 10, false],
    ['chiliRed', '홍고추', '개', '채소', 10, '1봉(약 10개)', 10, false],
    ['paprika', '파프리카', '개', '채소', 1, '1개', 10, false],
    ['lotus', '연근(슬라이스)', 'g', '채소', 500, '1봉(500g)', 7, false],
    ['minari', '미나리', 'g', '채소', 300, '1단(약 300g)', 3, false],
    ['seaweedStem', '염장 미역줄기', 'g', '채소', 1000, '1봉(1kg)', 30, false],
    ['shiitake', '표고버섯', 'g', '채소', 400, '1팩(400g)', 7, false],
    ['perillaLeaf', '깻잎', '장', '채소', 20, '1묶음(20장)', 4, false],
    ['scallion', '쪽파', 'g', '채소', 500, '1단(약 500g)', 5, false],
    ['chive', '부추', 'g', '채소', 500, '1단(약 500g)', 4, false],
    ['greenChili', '풋고추', '개', '채소', 15, '1봉(약 15개)', 10, false],
    ['sweetPotato', '고구마', '개', '채소', 8, '1봉(약 2kg)', 21, false],
    ['lettuce', '양상추', '통', '채소', 1, '1통', 7, false],
    // 건어물·곡물
    ['driedSeaweed', '건미역', 'g', '건어물', 100, '1봉(100g)', 180, false],
    ['driedSquid', '진미채', 'g', '건어물', 500, '1봉(500g)', 90, false],
    ['anchovyFry', '볶음용 잔멸치', 'g', '건어물', 500, '1봉(500g)', 90, false],
    ['bukeo', '북어채(황태채)', 'g', '건어물', 300, '1봉(300g)', 180, false],
    ['dangmyeon', '당면', 'g', '건어물', 1000, '1봉(1kg)', 365, false],
    ['blackBean', '서리태', 'g', '곡물', 500, '1봉(500g)', 180, false],
    ['soybean', '백태(콩국수용)', 'g', '곡물', 1000, '1봉(1kg)', 180, false],
    ['noodle', '중면', 'g', '곡물', 1500, '1봉(1.5kg)', 365, false],
    ['woodEar', '건목이버섯', 'g', '건어물', 100, '1봉(100g)', 180, false],
    ['gim', '조미김(김가루)', 'g', '건어물', 500, '1봉(500g)', 90, false],
    ['herbPack', '삼계탕용 약재', '봉', '건어물', 1, '1봉(2마리용)', 180, false],
    // 두부·계란·가공
    ['tofu', '두부', '모', '가공', 1, '1모(300g)', 5, false],
    ['egg', '계란', '개', '가공', 30, '1판(30구)', 21, false],
    ['quailEgg', '깐 메추리알', 'g', '가공', 1000, '1봉(1kg)', 10, false],
    ['fishCake', '사각어묵', 'g', '가공', 1000, '1봉(1kg)', 14, false],
    ['sausage', '비엔나소시지', 'g', '가공', 1000, '1봉(1kg)', 30, false],
    ['ramen', '라면사리', '개', '가공', 5, '1봉(5개입)', 180, false],
    ['mandu', '냉동 만두', 'g', '가공', 1000, '1봉(1kg)', 90, false],
    ['cheongpomuk', '청포묵', 'g', '가공', 400, '1모(400g)', 3, false],
    ['dotorimuk', '도토리묵', 'g', '가공', 400, '1모(400g)', 4, false],
    ['breadcrumbs', '빵가루', 'g', '가공', 1000, '1봉(1kg)', 90, false],
    ['milk', '우유', 'ml', '가공', 1000, '1팩(1L)', 7, false],
    ['tteok', '떡볶이떡', 'g', '가공', 1000, '1봉(1kg)', 7, false],
    ['spam', '스팸', '개', '가공', 1, '1캔(200g)', 365, false],
    ['sagol', '사골곰탕', '봉', '가공', 1, '1봉(500g)', 180, false],
    // 고기·생선·해산물
    ['porkSliced', '돼지 앞다리살(불고기용)', 'g', '육류', 1000, '1kg', 3, false],
    ['porkChunk', '돼지 앞다리살(덩어리)', 'g', '육류', 1000, '1kg', 3, false],
    ['porkBelly', '통삼겹살(수육용)', 'g', '육류', 1000, '1kg', 3, false],
    ['porkCutlet', '돼지 등심(돈가스용)', 'g', '육류', 1000, '1kg', 3, false],
    ['beefSoup', '소고기 국거리(양지)', 'g', '육류', 500, '500g', 3, false],
    ['beefBulgogi', '소불고기감', 'g', '육류', 1000, '1kg', 3, false],
    ['chickenCut', '닭(볶음탕용 토막)', 'g', '육류', 1000, '1kg(약 1마리)', 2, false],
    ['chickenThigh', '닭다리살(정육)', 'g', '육류', 1000, '1kg', 2, false],
    ['chickenWhole', '삼계탕용 영계', '마리', '육류', 1, '1마리', 2, false],
    ['mackerel', '손질 고등어', '마리', '수산', 2, '1팩(2마리)', 2, false],
    ['spanish', '삼치(토막)', 'g', '수산', 1000, '1kg', 2, false],
    ['pollack', '동태(손질 토막, 냉동)', 'g', '수산', 1000, '1kg', 30, false],
    ['pollackFillet', '동태포(전용, 냉동)', 'g', '수산', 1000, '1kg', 30, false],
    ['squid', '손질 오징어(냉동)', '마리', '수산', 1, '1마리', 30, false],
    ['jjukkumi', '주꾸미(냉동)', 'g', '수산', 1000, '1kg', 30, false],
    ['monkfish', '손질 아귀', 'g', '수산', 1000, '1kg', 2, false],
    ['mideodeok', '미더덕', 'g', '수산', 500, '1팩(500g)', 3, false],
    // 월 1회 구매: 기본 양념·주식·국물 재료
    ['rice', '쌀', 'g', '곡물', 20000, '1포(20kg)', 90, true],
    ['multigrain', '잡곡', 'g', '곡물', 1000, '1봉(1kg)', 90, true],
    ['glutinous', '찹쌀', 'g', '곡물', 1000, '1봉(1kg)', 180, true],
    ['kimchi', '배추김치', 'g', '가공', 10000, '1박스(10kg)', 60, true],
    ['anchovyStock', '국물용 멸치', 'g', '건어물', 500, '1봉(500g)', 180, true],
    ['kelp', '다시마', 'g', '건어물', 100, '1봉(100g)', 365, true],
    ['soySauce', '진간장', 'ml', '양념', 1800, '1병(1.8L)', 365, true],
    ['soupSoy', '국간장', 'ml', '양념', 900, '1병(900ml)', 365, true],
    ['gochujang', '고추장', 'g', '양념', 3000, '1통(3kg)', 365, true],
    ['doenjang', '된장', 'g', '양념', 3000, '1통(3kg)', 365, true],
    ['chiliPowder', '고춧가루', 'g', '양념', 1000, '1봉(1kg)', 365, true],
    ['sugar', '설탕', 'g', '양념', 3000, '1봉(3kg)', 365, true],
    ['salt', '소금', 'g', '양념', 1000, '1봉(1kg)', 365, true],
    ['sesameOil', '참기름', 'ml', '양념', 500, '1병(500ml)', 365, true],
    ['perillaOil', '들기름', 'ml', '양념', 350, '1병(350ml)', 180, true],
    ['oil', '식용유', 'ml', '양념', 1800, '1병(1.8L)', 365, true],
    ['garlic', '다진 마늘', 'g', '양념', 1000, '1통(1kg)', 30, true],
    ['ginger', '다진 생강', 'g', '양념', 300, '1통(300g)', 30, true],
    ['mirin', '맛술', 'ml', '양념', 900, '1병(900ml)', 365, true],
    ['syrup', '물엿', 'g', '양념', 1200, '1통(1.2kg)', 365, true],
    ['sesame', '통깨', 'g', '양념', 500, '1봉(500g)', 365, true],
    ['pepper', '후추', 'g', '양념', 100, '1통(100g)', 365, true],
    ['vinegar', '식초', 'ml', '양념', 900, '1병(900ml)', 365, true],
    ['oysterSauce', '굴소스', 'g', '양념', 500, '1병(500g)', 365, true],
    ['fishSauce', '멸치액젓', 'ml', '양념', 1000, '1병(1L)', 365, true],
    ['saltedShrimp', '새우젓', 'g', '양념', 500, '1통(500g)', 180, true],
    ['ketchup', '케첩', 'g', '양념', 1000, '1통(1kg)', 180, true],
    ['flour', '밀가루(중력분)', 'g', '양념', 1000, '1봉(1kg)', 180, true],
    ['starch', '감자전분', 'g', '양념', 1000, '1봉(1kg)', 180, true],
    ['buchim', '부침가루', 'g', '양념', 1000, '1봉(1kg)', 180, true],
    ['maesil', '매실청', 'ml', '양념', 1000, '1병(1L)', 365, true],
    ['tunaSauce', '참치액', 'ml', '양념', 900, '1병(900ml)', 365, true],
    ['cheongju', '청주', 'ml', '양념', 1800, '1병(1.8L)', 365, true],
    ['oligo', '올리고당', 'g', '양념', 1200, '1통(1.2kg)', 365, true],
    ['oliveOil', '올리브유', 'ml', '양념', 1000, '1병(1L)', 365, true],
    ['curry', '카레가루', 'g', '양념', 500, '1봉(500g)', 365, true],
    ['mustard', '머스터드', 'g', '양념', 500, '1통(500g)', 180, true],
    ['mayo', '마요네즈', 'g', '양념', 1000, '1통(1kg)', 60, true],
    ['bayLeaf', '월계수잎', '장', '양념', 50, '1봉(약 50장)', 365, true],
  ];

  const INGREDIENTS = {};
  ING_ROWS.forEach(([id, name, unit, cat, packSize, packLabel, shelfDays, monthly]) => {
    INGREDIENTS[id] = { id, name, unit, cat, packSize, packLabel, shelfDays, monthly, price: null, priceCheckedAt: null, stock: 0 };
  });

  // 메뉴 정의 도우미
  // m(id, 이름, 분류, {tags, protein, method, spicy, effort, time, similar, special, enabled}, 재료, 양념, 조리 순서, 주의사항)
  function m(id, name, cat, meta, ing, sauce, steps, tips) {
    return Object.assign({
      id, name, cat, serves: 10, enabled: true, tags: [], protein: '채소', method: '', spicy: 0, effort: 1, time: 30,
      similar: '', special: null, memo: '',
      ing: (ing || []).map(([id, qty, prep]) => ({ id, qty, prep: prep || '' })),
      sauce: (sauce || []).map(([id, qty]) => ({ id, qty })),
      steps: steps || [], tips: tips || [], source: null,
    }, meta, RECIPES[id] ? {
      ing: RECIPES[id].ing.map(([iid, qty, prep]) => ({ id: iid, qty, prep: prep || '' })),
      sauce: RECIPES[id].sauce.map(([iid, qty]) => ({ id: iid, qty })),
      steps: RECIPES[id].steps, tips: RECIPES[id].tips, source: RECIPES[id].source,
    } : {});
  }


  const MENUS = [
    // ───── 밥 ─────
    m('rice_white', '쌀밥', 'rice', { method: '밥', time: 50 },
      [['rice', 1200, '찬물에 2~3번 헹궈 30분 불리기']], [],
      ['쌀을 씻어 물에 30분 불린 뒤 체에 밭쳐 물기를 뺀다.',
        '밥솥에 쌀과 물을 넣는다. 물은 불린 쌀 부피와 같거나 조금 많게 잡는다.',
        '취사가 끝나면 10분 뜸을 들이고 주걱으로 위아래를 섞어 김을 뺀다.'],
      ['밥솥에 물 눈금이 있으면 눈금을 먼저 따른다.']),
    m('rice_multi', '잡곡밥', 'rice', { method: '밥', time: 50, enabled: false },
      [['rice', 900, '씻어 30분 불리기'], ['multigrain', 300, '씻어 2시간 이상 불리기']], [],
      ['잡곡은 2시간 이상, 쌀은 30분 불린다.',
        '쌀과 잡곡을 섞어 밥솥에 넣고 물은 흰쌀밥보다 조금 많게 잡는다.',
        '잡곡 모드가 있으면 잡곡 모드로 짓고 10분 뜸을 들인 뒤 섞는다.'],
      ['잡곡이 덜 불면 밥이 설익으니 불리는 시간을 지킨다.']),

    // ───── 김치 ─────
    m('kimchi_napa', '배추김치', 'kimchi', { method: '김치', time: 5 },
      [['kimchi', 600, '한입 크기로 썰기']], [],
      ['김치를 한입 크기로 썬다.', '접시에 담고 김치 국물을 조금 끼얹는다.'],
      ['많이 익은 김치는 찌개·볶음용으로 돌리고 덜 익은 것을 반찬으로 낸다.']),

    // ───── 국 ─────
    m('potato_soup', '감자국', 'soup', { tags: ['감자'], method: '국', time: 30 }),
    m('bukeo_soup', '북엇국', 'soup', { tags: ['북어'], protein: '생선', method: '국', time: 30 }),
    m('miyeok_soup', '소고기미역국', 'soup', { tags: ['미역', '소고기'], protein: '고기', method: '국', time: 40 }),
    m('zucchini_doenjang', '애호박된장국', 'soup', { tags: ['애호박'], method: '국', similar: '된장국', time: 30 }),
    m('spinach_doenjang', '시금치된장국', 'soup', { tags: ['시금치'], method: '국', similar: '된장국', time: 25 }),
    m('kongnamul_soup', '콩나물국', 'soup', { tags: ['콩나물'], method: '국', time: 25 }),
    m('pollack_soup', '동태국', 'soup', { tags: ['동태'], protein: '생선', method: '국', spicy: 1, effort: 2, time: 40 }),
    m('beef_radish_soup', '소고기무국', 'soup', { tags: ['소고기'], protein: '고기', method: '국', time: 40 }),
    m('fishcake_soup', '어묵국', 'soup', { tags: ['어묵'], protein: '가공', method: '국', similar: '어묵', time: 25 }),
    m('egg_soup', '계란국', 'soup', { tags: ['계란'], protein: '계란·두부', method: '국', time: 15 }),
    m('kimchi_soup', '김칫국', 'soup', { tags: ['김치'], method: '국', spicy: 1, time: 30 }),
    m('squid_radish_soup', '오징어무국', 'soup', { tags: ['오징어'], protein: '해산물', method: '국', spicy: 1, time: 30 }),
    m('yukgaejang', '육개장', 'soup', { tags: ['소고기', '고사리'], protein: '고기', method: '국', spicy: 2, effort: 3, time: 90 }),
    m('mandu_soup', '만둣국', 'soup', { tags: ['만두'], protein: '가공', method: '국', time: 25 }),
    // ───── 메인 ─────
    m('jeyuk', '제육볶음', 'main', { tags: ['돼지고기'], protein: '고기', method: '볶음', spicy: 2, effort: 2, time: 40 }),
    m('bulgogi', '소불고기', 'main', { tags: ['소고기'], protein: '고기', method: '볶음', similar: '불고기', effort: 2, time: 40 }),
    m('pork_soy_bulgogi', '돼지간장불고기', 'main', { tags: ['돼지고기'], protein: '고기', method: '볶음', similar: '불고기', effort: 2, time: 35 }),
    m('dakbokkeum', '닭볶음탕', 'main', { tags: ['닭고기'], protein: '고기', method: '조림', spicy: 2, effort: 2, similar: '매운닭', time: 60 }),
    m('jjimdak', '간장찜닭', 'main', { tags: ['닭고기'], protein: '고기', method: '조림', effort: 2, time: 60 }),
    m('dakgalbi', '닭갈비', 'main', { tags: ['닭고기'], protein: '고기', method: '볶음', spicy: 2, effort: 2, similar: '매운닭', time: 40 }),
    m('mackerel_grill', '고등어구이', 'main', { tags: ['고등어'], protein: '생선', method: '구이', similar: '생선구이', time: 25 }),
    m('spanish_grill', '삼치구이', 'main', { tags: ['삼치'], protein: '생선', method: '구이', similar: '생선구이', time: 25 }),
    m('mackerel_braise', '고등어조림', 'main', { tags: ['고등어'], protein: '생선', method: '조림', spicy: 2, effort: 2, time: 45 }),
    m('squid_stirfry', '오징어볶음', 'main', { tags: ['오징어'], protein: '해산물', method: '볶음', spicy: 2, effort: 2, similar: '매운해물볶음', time: 30 }),
    m('jjukkumi', '주꾸미볶음', 'main', { tags: ['주꾸미'], protein: '해산물', method: '볶음', spicy: 2, effort: 2, similar: '매운해물볶음', time: 35 }),
    m('kimchi_jjim', '돼지고기김치찜', 'main', { tags: ['돼지고기', '김치'], protein: '고기', method: '찜', spicy: 1, effort: 2, time: 80 }),
    m('suyuk', '보쌈수육', 'main', { tags: ['돼지고기'], protein: '고기', method: '찜', effort: 2, time: 70 }),
    m('donkatsu', '돈가스', 'main', { tags: ['돼지고기'], protein: '고기', method: '튀김', effort: 3, time: 50 }),
    m('dubu_kimchi', '두부김치', 'main', { tags: ['두부'], protein: '고기', method: '볶음', spicy: 1, effort: 2, time: 30 }),
    // ───── 특식 (메인 자리) ─────
    m('samgyetang', '삼계탕', 'main', { tags: ['닭고기'], protein: '고기', method: '탕', effort: 3, time: 90, special: { kind: 'boknal' } }),
    m('kongguksu', '콩국수', 'main', { tags: ['콩'], protein: '채소', method: '면', effort: 3, time: 40, special: { kind: 'season', months: [6, 7, 8] } }),
    m('kkanpunggi', '깐풍기', 'main', { tags: ['닭고기'], protein: '고기', method: '튀김', spicy: 1, effort: 3, time: 60, special: { kind: 'monthly' } }),
    m('agujjim', '아구찜', 'main', { tags: ['아귀'], protein: '생선', method: '찜', spicy: 2, effort: 3, time: 60, special: { kind: 'monthly' } }),
    m('budae', '부대찌개 + 라면사리', 'main', { tags: ['햄'], protein: '가공', method: '찌개', spicy: 2, effort: 2, time: 40, special: { kind: 'monthly' } }),
    // ───── 반찬 ─────
    m('spinach_namul', '시금치나물', 'side', { tags: ['시금치'], method: '나물', time: 20 }),
    m('kongnamul_muchim', '콩나물무침', 'side', { tags: ['콩나물'], method: '나물', time: 20 }),
    m('gosari', '고사리나물', 'side', { tags: ['고사리'], method: '나물', time: 25 }),
    m('mu_namul', '무나물', 'side', { tags: ['무'], method: '나물', time: 20 }),
    m('sukju', '숙주나물', 'side', { tags: ['숙주'], method: '나물', time: 15 }),
    m('gaji', '가지무침', 'side', { tags: ['가지'], method: '무침', spicy: 1, time: 20 }),
    m('miyeokjulgi', '미역줄기볶음', 'side', { tags: ['미역줄기'], method: '볶음', time: 25 }),
    m('cheongpomuk_muchim', '청포묵무침', 'side', { tags: ['묵'], method: '무침', similar: '묵무침', time: 15 }),
    m('dotorimuk_muchim', '도토리묵무침', 'side', { tags: ['묵'], method: '무침', spicy: 1, similar: '묵무침', time: 20 }),
    m('gamja_bokkeum', '감자볶음', 'side', { tags: ['감자'], method: '볶음', similar: '감자반찬', time: 25 }),
    m('gamja_jorim', '감자조림', 'side', { tags: ['감자'], method: '조림', similar: '감자반찬', time: 30 }),
    m('eomuk_bokkeum', '어묵볶음', 'side', { tags: ['어묵'], protein: '가공', method: '볶음', similar: '어묵', time: 20 }),
    m('jinmichae', '진미채볶음', 'side', { tags: ['진미채'], protein: '해산물', method: '볶음', spicy: 1, time: 20 }),
    m('myeolchi', '멸치볶음', 'side', { tags: ['멸치'], protein: '생선', method: '볶음', time: 15 }),
    m('japchae', '잡채', 'side', { tags: ['당면'], method: '볶음', effort: 3, time: 50 }),
    m('hobak_bokkeum', '애호박볶음', 'side', { tags: ['애호박'], method: '볶음', time: 20 }),
    m('beoseot', '느타리버섯볶음', 'side', { tags: ['버섯'], method: '볶음', time: 20 }),
    m('gyeranmari', '계란말이', 'side', { tags: ['계란'], protein: '계란·두부', method: '부침', similar: '계란반찬', effort: 2, time: 30 }),
    m('gyeranjjim', '계란찜', 'side', { tags: ['계란'], protein: '계란·두부', method: '찜', similar: '계란반찬', time: 25 }),
    m('dubu_jorim', '두부조림', 'side', { tags: ['두부'], protein: '계란·두부', method: '조림', spicy: 1, time: 30 }),
    m('quail_jorim', '메추리알장조림', 'side', { tags: ['메추리알'], protein: '계란·두부', method: '조림', time: 30 }),
    m('kongjaban', '콩자반', 'side', { tags: ['콩'], method: '조림', time: 45 }),
    m('oi_muchim', '오이무침', 'side', { tags: ['오이'], method: '무침', spicy: 1, time: 25 }),
    m('musaengchae', '무생채', 'side', { tags: ['무'], method: '무침', spicy: 1, time: 20 }),
    m('sausage_bokkeum', '소시지야채볶음', 'side', { tags: ['소시지'], protein: '가공', method: '볶음', time: 20 }),
    m('yeongeun', '연근조림', 'side', { tags: ['연근'], method: '조림', time: 40 }),
    m('dongtaejeon', '동태전', 'side', { tags: ['동태'], protein: '생선', method: '전', effort: 3, time: 50 }),
  ];

  const DEFAULT_SETTINGS = {
    restaurantName: '',
    closedWeekdays: [3, 6],        // 수, 토
    closedDates: [],               // 임시 휴무일 'YYYY-MM-DD'
    headcount: null,               // 하루 점심 인원 (미정)
    budgetPerPerson: null,         // 1인당 목표 식재료비 (미정)
    shoppingWeekdays: [],          // 장보기 요일 (미정, 주 2회 예정)
    monthlySpecialCount: 1,        // 이달의 특식 횟수
    seasonalSpecialCount: 1,       // 계절 특식(콩국수 등) 횟수
    boknal: true,                  // 복날 삼계탕
    defaultRice: 'rice_white',
    defaultKimchi: 'kimchi_napa',
  };

  const CATEGORIES = { rice: '밥', soup: '국', main: '메인', side: '반찬', kimchi: '김치' };
  const SLOTS = [
    { key: 'rice', cat: 'rice', label: '밥' },
    { key: 'soup', cat: 'soup', label: '국' },
    { key: 'main', cat: 'main', label: '메인' },
    { key: 'side1', cat: 'side', label: '반찬' },
    { key: 'side2', cat: 'side', label: '반찬' },
    { key: 'kimchi', cat: 'kimchi', label: '김치' },
  ];
  const SPECIAL_LABEL = { boknal: '복날 특식', season: '계절 특식', monthly: '이달의 특식', manual: '특식' };

  // 기본 레시피가 바뀌면 올리기: 직접 고치지 않은 메뉴는 저장된 데이터도 새 레시피로 바뀜
  const RECIPE_VERSION = 2;

  return { RECIPE_VERSION, INGREDIENTS, MENUS, DEFAULT_SETTINGS, CATEGORIES, SLOTS, SPECIAL_LABEL };
});
