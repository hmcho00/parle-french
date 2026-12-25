// 나라별 공휴일. 달력에 이름을 적고, 설정에서 고르면 쉬는 날로 쓴다

// 한국은 음력과 대체공휴일 때문에 해마다 날짜를 적어 둔다. 임시공휴일과 선거일은 들어 있지 않다.
// 2028년부터는 미리 계산한 날짜라서, 정부가 다음 해 달력(월력요항)을 발표하면 맞는지 확인한다
const KOREAN_HOLIDAYS = {
  2026: '01-01 새해 첫날|02-16 설날 연휴|02-17 설날|02-18 설날 연휴|03-01 3·1절|03-02 3·1절 대체공휴일|05-01 노동절|05-05 어린이날|05-24 부처님 오신 날|05-25 부처님 오신 날 대체공휴일|06-06 현충일|07-17 제헌절|08-15 광복절|08-17 광복절 대체공휴일|09-24 추석 연휴|09-25 추석|09-26 추석 연휴|10-03 개천절|10-05 개천절 대체공휴일|10-09 한글날|12-25 성탄절',
  2027: '01-01 새해 첫날|02-06 설날 연휴|02-07 설날|02-08 설날 연휴|02-09 설날 대체공휴일|03-01 3·1절|05-01 노동절|05-03 노동절 대체공휴일|05-05 어린이날|05-13 부처님 오신 날|06-06 현충일|07-17 제헌절|07-19 제헌절 대체공휴일|08-15 광복절|08-16 광복절 대체공휴일|09-14 추석 연휴|09-15 추석|09-16 추석 연휴|10-03 개천절|10-04 개천절 대체공휴일|10-09 한글날|10-11 한글날 대체공휴일|12-25 성탄절|12-27 성탄절 대체공휴일',
  2028: '01-01 새해 첫날|01-26 설날 연휴|01-27 설날|01-28 설날 연휴|03-01 3·1절|05-01 노동절|05-02 부처님 오신 날|05-05 어린이날|06-06 현충일|07-17 제헌절|08-15 광복절|10-02 추석 연휴|10-03 개천절, 추석|10-04 추석 연휴|10-05 추석 대체공휴일|10-09 한글날|12-25 성탄절',
  2029: '01-01 새해 첫날|02-12 설날 연휴|02-13 설날|02-14 설날 연휴|03-01 3·1절|05-01 노동절|05-05 어린이날|05-07 어린이날 대체공휴일|05-20 부처님 오신 날|05-21 부처님 오신 날 대체공휴일|06-06 현충일|07-17 제헌절|08-15 광복절|09-21 추석 연휴|09-22 추석|09-23 추석 연휴|09-24 추석 대체공휴일|10-03 개천절|10-09 한글날|12-25 성탄절',
  2030: '01-01 새해 첫날|02-02 설날 연휴|02-03 설날|02-04 설날 연휴|02-05 설날 대체공휴일|03-01 3·1절|05-01 노동절|05-05 어린이날|05-06 어린이날 대체공휴일|05-09 부처님 오신 날|06-06 현충일|07-17 제헌절|08-15 광복절|09-11 추석 연휴|09-12 추석|09-13 추석 연휴|10-03 개천절|10-09 한글날|12-25 성탄절',
};

// 프랑스는 부활절만 알면 모든 날짜가 나와서 해마다 계산한다
const easter = (year) => {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d =
    (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const e = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - d - (c % 4)) % 7;
  const f = d + e - 7 * Math.floor((a + 11 * d + 22 * e) / 451) + 114;
  return Date.UTC(year, Math.floor(f / 31) - 1, (f % 31) + 1) / DAY;
};

const frenchHolidays = (year) => {
  const date = (month, day) => Date.UTC(year, month - 1, day) / DAY;
  return [
    [date(1, 1), '새해 첫날'],
    [easter(year) + 1, '부활절 월요일'],
    [date(5, 1), '노동절'],
    [date(5, 8), '전승 기념일'],
    [easter(year) + 39, '예수 승천일'],
    [easter(year) + 50, '성령강림절 월요일'],
    [date(7, 14), '혁명 기념일'],
    [date(8, 15), '성모 승천일'],
    [date(11, 1), '만성절'],
    [date(11, 11), '휴전 기념일'],
    [date(12, 25), '성탄절'],
  ];
};

const koreanHolidays = (year) =>
  (KOREAN_HOLIDAYS[year] || '')
    .split('|')
    .filter(Boolean)
    .map((item) => [Date.parse(`${year}-${item.slice(0, 5)}`) / DAY, item.slice(6)]);

// 고를 수 있는 나라. 나라를 늘리려면 여기에 한 줄을 더한다
const COUNTRIES = {
  FR: { name: '프랑스', list: frenchHolidays, zones: ['Europe/Paris'] },
  KR: { name: '한국', list: koreanHolidays, zones: ['Asia/Seoul'] },
};

// 지금 있는 나라를 기기의 시간대로 짐작한다. 위치 권한은 쓰지 않는다. 모르는 나라면 null
const countryHere = () => {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return Object.keys(COUNTRIES).find((code) => COUNTRIES[code].zones.includes(zone)) || null;
};

// 설정에서 고른 나라('auto'면 지금 있는 나라)를 실제 나라로 바꾼다
const holidayCountry = (choice) =>
  choice === 'auto' ? countryHere() : COUNTRIES[choice] ? choice : null;

// 그 날의 공휴일 이름. 공휴일이 아니면 ''. 한 해씩 계산해서 기억해 둔다
const holidayCache = {};
const holidayOf = (day, country) => {
  if (!country) {
    return '';
  }
  const year = +dateText(day).slice(0, 4);
  const names = (holidayCache[country + year] ??= COUNTRIES[country]
    .list(year)
    .reduce(
      (map, [date, name]) => map.set(date, map.has(date) ? `${map.get(date)}, ${name}` : name),
      new Map(),
    ));
  return names.get(day) || '';
};
