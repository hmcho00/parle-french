// "진도 평가" 탭: 배운 문장 전체의 종합 결과와 꾸준히 했는지

// 그날 오늘의 미션을 끝냈는지
const missionDone = (day) => !!records[day]?.a;

// 학습 잔디: 공부를 시작한 주부터 계획이 끝나는 주까지 하루에 한 칸. 세로는 요일, 가로는 주.
// 미션을 끝낸 날만 한 가지 색으로 칠한다. 칸을 누르면 날짜와 그날 한 것이 아래에 나온다
function studyHeatmap() {
  const day = today();
  const first = sundayOf(Math.min(startDay(), ...Object.keys(records).map(Number)));
  const last = sundayOf(Math.max(day, ...schedule().values())) + 6;
  const detail = make('p', { className: 'sub', id: 'heat-day', role: 'status' });
  const describe = (date) => {
    if (date > day) {
      return dateName(date) + (isRest(date) ? ' · 쉬는 날' : '');
    }
    const count = spokenCount(date);
    const what = [
      missionDone(date)
        ? '미션 완료'
        : isRest(date)
          ? '쉬는 날'
          : count || records[date]?.l
            ? '미션 일부'
            : '기록 없음',
      records[date]?.l && '토크',
      count && `${count}문장`,
    ];
    return [dateName(date), ...what.filter(Boolean)].join(' · ');
  };
  const cells = [];
  let pressed = null;
  for (let date = first; date <= last; date++) {
    const row = date - sundayOf(date) + 2;
    const column = (date - first - (row - 2)) / 7 + 2;
    // 새 달에 처음 시작하는 주 위에 몇 월인지 적는다. 12월 27일~1월 2일처럼 두 달에 걸친 주는 앞 달에 둔다
    if (row === 2 && (date === first || +dateText(date).slice(8) <= 7)) {
      const month = make('small', {}, `${+dateText(date).slice(5, 7)}월`);
      month.style.gridArea = `1 / ${column} / 2 / span 3`;
      cells.push(month);
    }
    const isFuture = date > day;
    const isDone = !isFuture && missionDone(date);
    const cell = button(
      '',
      () => {
        pressed?.setAttribute('aria-pressed', false);
        pressed = cell;
        cell.setAttribute('aria-pressed', true);
        detail.textContent = describe(date);
      },
      {
        className: isDone ? 'done' : isRest(date) ? 'rest' : isFuture ? 'later' : '',
        disabled: date < startDay() && !records[date],
        'aria-label': describe(date),
      },
    );
    cell.style.gridArea = `${row} / ${column}`;
    if (date === day) {
      cell.classList.add('today');
    }
    cells.push(cell);
  }
  for (const [name, row] of [
    ['월', 3],
    ['수', 5],
    ['금', 7],
  ]) {
    const label = make('small', { className: 'weekday' }, name);
    label.style.gridArea = `${row} / 1`;
    cells.push(label);
  }
  detail.textContent = day < startDay() ? `${dateName(startDay())}부터 채워져요.` : describe(day);
  // 얼마나 꾸준히 했는지. 오늘은 끝낸 뒤에만 센다
  const studyDays = Array.from(
    { length: Math.max(0, day - startDay() + 1) },
    (_, i) => startDay() + i,
  ).filter((date) => studyDay(date) && (date < day || missionDone(date)));
  const doneDays = studyDays.filter(missionDone).length;
  return make(
    'div',
    { className: 'panel', id: 'heat' },
    studyDays.length
      ? make('p', { id: 'steady' }, `공부하는 날 ${studyDays.length}일 중 ${doneDays}일 미션 완료`)
      : null,
    make('div', { className: 'heat grid' }, ...cells),
    detail,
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
    studyHeatmap(),
  );
  tab('eval');
  // 계획이 길어 옆으로 넘칠 때는 오늘이 보이는 곳부터 보여 준다
  document.querySelector('.heat .today')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  scrollTo(0, 0);
}
