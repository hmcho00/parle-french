// "진도 평가" 탭: 배운 문장 전체의 종합 결과와 꾸준히 했는지

// 그날 오늘의 미션을 끝냈는지
const missionDone = (day) => !!records[day]?.a;

// 그날 한 것을 글로. 예: 12월 31일 목요일 · 미션 일부 · 14문장
function describeDay(day) {
  const count = spokenCount(day);
  const talked = records[day]?.l;
  const mission = missionDone(day)
    ? '미션 완료'
    : isRest(day)
      ? '쉬는 날'
      : count || talked
        ? '미션 일부'
        : '기록 없음';
  return [dateName(day), mission, talked && '토크', count && `${count}문장`]
    .filter(Boolean)
    .join(' · ');
}

// 공부 달력: 한 달씩 보여 주고 미션을 끝낸 날만 한 가지 색으로 칠한다.
// 일부만 했거나 토크를 한 것은 날짜를 누르면 아래에 글로 나온다
function studyCalendar() {
  const day = today();
  const first = firstDay();
  // day가 있는 달의 1일. offset이 1이면 다음 달 1일
  const monthStart = (date, offset = 0) => {
    const at = new Date(date * DAY);
    return Date.UTC(at.getUTCFullYear(), at.getUTCMonth() + offset, 1) / DAY;
  };
  let month = monthStart(day);
  let selected = day;
  const body = make('div', { id: 'month-days' });
  const draw = () => {
    const end = monthStart(month, 1);
    const move = (text, name, offset, disabled) =>
      button(
        text,
        () => {
          month = monthStart(month, offset);
          draw();
        },
        { 'aria-label': name, disabled },
      );
    const cells = Array.from({ length: end - month }, (_, index) => {
      const date = month + index;
      const done = missionDone(date);
      return button(
        String(index + 1),
        () => {
          selected = date;
          draw();
        },
        {
          className: [
            done && 'done',
            date === day && 'today',
            (isRest(date) || date < first) && !done && 'off',
          ]
            .filter(Boolean)
            .join(' '),
          disabled: date > day || date < first,
          'aria-label': describeDay(date),
          'aria-pressed': String(date === selected),
        },
      );
    });
    body.replaceChildren(
      make(
        'div',
        { className: 'mon' },
        move('‹', '지난달', -1, month <= first),
        make('b', {}, `${dateText(month).slice(0, 4)}년 ${+dateText(month).slice(5, 7)}월`),
        move('›', '다음 달', 1, end > day),
      ),
      make(
        'div',
        { className: 'cal study' },
        ...[...'일월화수목금토'].map((name) => make('small', {}, name)),
        // 1일 앞의 빈 칸
        ...Array.from({ length: new Date(month * DAY).getUTCDay() }, () => make('i')),
        ...cells,
      ),
      make(
        'p',
        { className: 'sub', role: 'status' },
        day < startDay() ? `${dateName(startDay())}부터 채워져요.` : describeDay(selected),
      ),
    );
  };
  draw();
  // 얼마나 꾸준히 했는지. 오늘은 끝낸 뒤에만 센다
  const studyDays = Array.from(
    { length: Math.max(0, day - startDay() + 1) },
    (_, i) => startDay() + i,
  ).filter((date) => studyDay(date) && (date < day || missionDone(date)));
  const doneDays = studyDays.filter(missionDone).length;
  return make(
    'div',
    { className: 'panel' },
    studyDays.length
      ? make('p', { id: 'steady' }, `공부하는 날 ${studyDays.length}일 중 ${doneDays}일 미션 완료`)
      : null,
    body,
  );
}

// 술술이 이만큼 이어지면 "내 문장"이다. 외운 날 바로 잘한 것은 오래 기억한다는 뜻이 아니라서 한 달 뒤까지 본다
const MONTH = 30;

// 종합 결과: 지금까지 배운 문장 전체를 셋으로 나눠 수만 보여 준다.
// 문장은 많아질 수 있어서 늘어놓지 않는다. 줄을 누르면 그 문장만 듣기·섀도잉에 모아서 연다
function overall() {
  const ratings = lastRatings();
  const smooth = smoothDays();
  const lines = allCards()
    .map(({ line }) => line)
    .filter((line) => line.id in ratings);
  if (!lines.length) {
    return make(
      'div',
      { className: 'panel ask-me' },
      pet('calm'),
      make('p', { className: 'result' }, '아직 평가한 문장이 없어요'),
      make('p', { className: 'sub' }, '오늘의 미션을 하면 여기에 결과가 나와요.'),
    );
  }
  const weak = lines
    .filter((line) => ratings[line.id] < 2)
    .sort((a, b) => ratings[a.id] - ratings[b.id]);
  const mine = lines.filter((line) => ratings[line.id] === 2 && smooth[line.id] >= MONTH);
  const learning = lines.filter((line) => !weak.includes(line) && !mine.includes(line));
  const parts = [
    ['good', '내 문장이 됐어요', '한 달 뒤에도 술술', mine],
    ['slow', '외우는 중이에요', '술술이지만 아직 한 달이 안 됐어요', learning],
    ['bad', '더 연습해요', '최근에 막힘이나 버벅', weak],
  ];
  return make(
    'div',
    { className: 'panel ask-me' },
    pet(mine.length ? 'happy' : 'calm'),
    make(
      'p',
      { className: 'result' },
      mine.length
        ? `배운 ${lines.length}문장 중 ${mine.length}문장이 내 문장이 됐어요`
        : `배운 ${lines.length}문장을 외우는 중이에요`,
    ),
    make(
      'div',
      { className: 'share', 'aria-hidden': 'true' },
      ...parts
        .filter(([, , , group]) => group.length)
        .map(([className, , , group]) => {
          const part = make('i', { className });
          part.style.flexGrow = group.length;
          return part;
        }),
    ),
    ...parts.map(([className, name, meaning, group]) => {
      const row = button('', () => listenTo(name, group), {
        className: 'then state',
        disabled: !group.length,
      });
      row.append(
        make('i', { className }),
        make('span', {}, make('b', {}, name), make('small', {}, meaning)),
        make('b', {}, String(group.length)),
      );
      return row;
    }),
    weak.length
      ? button(`약한 문장 ${weak.length}개 연습하기`, () => listenTo('더 연습해요', weak), {
          id: 'practise',
          className: 'main',
        })
      : null,
  );
}

// 진도 평가 화면을 그린다. 종합 결과 → 꾸준함 순서
function stats() {
  discardRecording();
  stopSound();
  show(
    make('h1', {}, '진도 평가'),
    overall(),
    make('h2', { className: 'wk' }, '꾸준히 하고 있나요?'),
    studyCalendar(),
  );
  tab('eval');
  scrollTo(0, 0);
}
