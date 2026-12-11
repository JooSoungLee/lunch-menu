/* 날짜 도우미. 날짜는 모두 'YYYY-MM-DD' 문자열로 다뤄요(시간대 문제를 피하려고 UTC로 계산). */
(function (root, factory) {
  const mod = factory();
  if (typeof module === 'object' && module.exports) module.exports = mod;
  else root.Dates = mod;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const DAY = 86400000;
  const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

  const pad = (n) => String(n).padStart(2, '0');
  const iso = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
  const toTime = (s) => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
  const fromTime = (t) => { const d = new Date(t); return iso(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()); };
  const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return { y, m, d }; };
  const weekday = (s) => new Date(toTime(s)).getUTCDay();
  const addDays = (s, n) => fromTime(toTime(s) + n * DAY);
  const diffDays = (a, b) => Math.round((toTime(b) - toTime(a)) / DAY); // b - a
  const daysInMonth = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
  const monthKey = (y, m) => `${y}-${pad(m)}`;
  const shiftMonth = (y, m, n) => { const t = (y * 12 + (m - 1)) + n; return { y: Math.floor(t / 12), m: (t % 12) + 1 }; };
  const weekStart = (s) => addDays(s, -weekday(s)); // 일요일 시작
  const today = () => { const d = new Date(); return iso(d.getFullYear(), d.getMonth() + 1, d.getDate()); };

  function monthDays(y, m) {
    const out = [];
    for (let d = 1; d <= daysInMonth(y, m); d++) out.push(iso(y, m, d));
    return out;
  }

  function isClosed(settings, s) {
    return settings.closedWeekdays.includes(weekday(s)) || (settings.closedDates || []).includes(s);
  }

  function businessDays(settings, y, m) {
    return monthDays(y, m).filter((s) => !isClosed(settings, s));
  }

  /* ── 복날 계산 ──
   * 초복: 하지 후 셋째 경일, 중복: 넷째 경일, 말복: 입추 후 첫 경일 (그날이 경일이면 그날부터 셈). */
  const jdn = (s) => Math.floor(toTime(s) / DAY) + 2440588;
  const isGyeong = (s) => ((jdn(s) + 9) % 10) === 6; // 천간 庚

  function sunLongitude(jd) { // 태양 겉보기 황경(도), Meeus 저정밀 식
    const T = (jd - 2451545.0) / 36525;
    const rad = Math.PI / 180;
    const L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
    const M = (357.52911 + 35999.05029 * T - 0.0001537 * T * T) * rad;
    const C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(M) + (0.019993 - 0.000101 * T) * Math.sin(2 * M) + 0.000289 * Math.sin(3 * M);
    const omega = (125.04 - 1934.136 * T) * rad;
    const lambda = L0 + C - 0.00569 - 0.00478 * Math.sin(omega);
    return ((lambda % 360) + 360) % 360;
  }
  // 하지 시각(UT 율리우스일). Meeus 27장 공식 + 주기항, 오차 1분 안팎
  const SOLSTICE_TERMS = [
    [485, 324.96, 1934.136], [203, 337.23, 32964.467], [199, 342.08, 20.186], [182, 27.85, 445267.112],
    [156, 73.14, 45036.886], [136, 171.52, 22518.443], [77, 222.54, 65928.934], [74, 296.72, 3034.906],
    [70, 243.58, 9037.513], [58, 119.81, 33718.147], [52, 297.17, 150.678], [50, 21.02, 2281.226],
    [45, 247.54, 29929.562], [44, 325.15, 31555.956], [29, 60.93, 4443.417], [18, 155.12, 67555.328],
    [17, 288.79, 4562.452], [16, 198.04, 62894.029], [14, 199.76, 31436.921], [12, 95.39, 14577.848],
    [12, 287.11, 31931.756], [12, 320.81, 34777.259], [9, 227.73, 1222.114], [8, 15.45, 16859.074],
  ];
  function junSolsticeJD(y) {
    const rad = Math.PI / 180;
    const Y = (y - 2000) / 1000;
    const jde0 = 2451716.56767 + 365241.62603 * Y + 0.00325 * Y * Y + 0.00888 * Y ** 3 - 0.0003 * Y ** 4;
    const T = (jde0 - 2451545.0) / 36525;
    const W = (35999.373 * T - 2.47) * rad;
    const dl = 1 + 0.0334 * Math.cos(W) + 0.0007 * Math.cos(2 * W);
    const S = SOLSTICE_TERMS.reduce((sum, [A, B, C]) => sum + A * Math.cos((B + C * T) * rad), 0);
    return jde0 + (0.00001 * S) / dl - 69 / 86400; // TT → UT 대략 보정
  }
  const kstDate = (jd) => fromTime(Math.floor(jd + 0.5 + 9 / 24 - 2440588) * DAY);
  // 입추(황경 135°): 하지 시각에서 구한 오차만큼 간이 황경을 보정해 찾기
  function ipchuJD(y, hajiJD) {
    const corr = 90 - sunLongitude(hajiJD);
    let lo = hajiJD + 40, hi = hajiJD + 52;
    for (let i = 0; i < 50; i++) {
      const mid = (lo + hi) / 2;
      if (sunLongitude(mid) + corr < 135) lo = mid; else hi = mid;
    }
    return lo;
  }
  function nthGyeong(from, n) {
    let s = from, count = 0;
    for (let i = 0; i < 60; i++) {
      if (isGyeong(s)) { count++; if (count === n) return s; }
      s = addDays(s, 1);
    }
    return null;
  }
  function boknal(y) {
    const hajiJD = junSolsticeJD(y);
    const haji = kstDate(hajiJD);
    const ipchu = kstDate(ipchuJD(y, hajiJD));
    return { chobok: nthGyeong(haji, 3), jungbok: nthGyeong(haji, 4), malbok: nthGyeong(ipchu, 1), haji, ipchu };
  }

  const label = (s) => { const p = parse(s); return `${p.m}월 ${p.d}일 (${WEEKDAYS[weekday(s)]})`; };
  const shortLabel = (s) => { const p = parse(s); return `${p.m}/${p.d}(${WEEKDAYS[weekday(s)]})`; };

  return {
    WEEKDAYS, iso, parse, weekday, addDays, diffDays, daysInMonth, monthKey, shiftMonth, weekStart, today,
    monthDays, isClosed, businessDays, boknal, isGyeong, label, shortLabel, toTime,
  };
});
