// "진도 평가" 탭: 내 판단이 맞았는지, 다음에 무엇을 할지, 오래 기억하는지, 꾸준히 했는지

// 잔디의 진하기: 0 안 함, 1 일부만 함, 2 오늘의 미션을 끝냄, 3 미션을 끝내고 토크도 함.
// 하루 양은 앱의 일정이 정하므로, 문장 수가 아니라 할 일을 했는지로 정한다
const HEAT_NAMES = ['안 함', '일부', '미션 완료', '토크까지'];
const heatLevel = (day) => {
  const record = records[day] || {};
  if (record.a) {
    return record.l ? 3 : 2;
  }
  return record.l || spokenCount(day) ? 1 : 0;
};

// 학습 잔디: 공부를 시작한 주부터 계획이 끝나는 주까지 하루에 한 칸. 세로는 요일, 가로는 주
function studyHeatmap() {
  const day = today();
  const first = sundayOf(Math.min(startDay(), ...Object.keys(records).map(Number)));
  const last = sundayOf(Math.max(day, ...schedule().values())) + 6;
  const detail = make('p', { className: 'sub', id: 'heat-day', role: 'status' });
  const describe = (date) => {
    const level = heatLevel(date);
    const count = spokenCount(date);
    const what = [
      level > 1 ? '미션 완료' : isRest(date) ? '쉬는 날' : level ? '미션 일부' : '기록 없음',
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
    // 달이 바뀌는 주 위에 몇 월인지 적는다
    if (row === 2 && (date === first || +dateText(date + 6).slice(8) <= 7)) {
      const month = make('small', {}, `${+dateText(date + 6).slice(5, 7)}월`);
      month.style.gridArea = `1 / ${column} / 2 / span 3`;
      cells.push(month);
    }
    const isFuture = date > day;
    const level = isFuture ? 0 : heatLevel(date);
    const cell = button(
      '',
      () => {
        pressed?.setAttribute('aria-pressed', false);
        pressed = cell;
        cell.setAttribute('aria-pressed', true);
        detail.textContent = describe(date);
      },
      {
        className: level ? 'l' + level : isRest(date) ? 'rest' : isFuture ? 'later' : '',
        disabled: isFuture || (date < startDay() && !level),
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
  const legend = make('p', { className: 'heat key', 'aria-hidden': 'true' });
  HEAT_NAMES.forEach((name, level) =>
    legend.append(make('span', {}, make('i', { className: level ? 'l' + level : '' }), name)),
  );
  // 얼마나 꾸준히 했는지. 오늘은 끝낸 뒤에만 센다
  const studyDays = Array.from(
    { length: Math.max(0, day - startDay() + 1) },
    (_, i) => startDay() + i,
  ).filter((date) => studyDay(date) && (date < day || heatLevel(date) > 1));
  const doneDays = studyDays.filter((date) => heatLevel(date) > 1).length;
  return make(
    'div',
    { className: 'panel', id: 'heat' },
    studyDays.length
      ? make('p', { id: 'steady' }, `공부하는 날 ${studyDays.length}일 중 ${doneDays}일 완료`)
      : null,
    make('div', { className: 'heat grid' }, ...cells),
    detail,
    legend,
  );
}

// 문장이 이만큼은 모여야 비율을 믿을 만하다
const ENOUGH = 10;

// 점 하나가 문장 하나: 초록은 술술, 주황은 버벅이나 막힘. 아직 모자라면 빈 점으로 채운다.
// 점 아래에는 색마다 무슨 뜻이고 몇 개인지 적는다
function dots(pairs) {
  const good = pairs.filter(({ after }) => after === 2).length;
  const label = (className, text, count) =>
    make('span', {}, make('i', { className }), `${text} ${count}`);
  return make(
    'div',
    {},
    make(
      'p',
      { className: 'dots', 'aria-hidden': 'true' },
      ...pairs.map(({ after }) => make('i', { className: after === 2 ? 'good' : 'bad' })),
      ...Array.from({ length: Math.max(0, ENOUGH - pairs.length) }, () => make('i')),
    ),
    pairs.length
      ? make(
          'p',
          { className: 'means' },
          label('good', '다시 해도 술술', good),
          label('bad', '막히거나 버벅', pairs.length - good),
        )
      : null,
  );
}

// 1. 내 판단이 맞았나: 술술이라고 고른 문장이 다음에 했을 때도 술술이었는지. 최근 20번만 본다.
// 숫자를 보고 스스로 뜻을 찾지 않아도 되게, 결론을 먼저 말하고 무엇을 할지 한 줄로 알려 준다
function judgement(pairs) {
  const said = pairs.filter(({ before }) => before === 2).slice(-20);
  const early = said.filter(({ after }) => after < 2).length;
  const ratio = 1 - early / said.length;
  const [mood, result, advice] =
    said.length < ENOUGH
      ? [
          'calm',
          '내 술술이 맞는지 알아보는 중이에요',
          `술술이라고 한 문장을 ${ENOUGH - said.length}번 더 복습하면 알려 드릴게요.`,
        ]
      : ratio >= 0.85
        ? ['happy', '내 술술은 믿어도 돼요', '지금 기준대로 고르면 돼요.']
        : ratio >= 0.6
          ? [
              'calm',
              `술술 ${said.length}번 중 ${early}번은 아직 덜 외운 거였어요`,
              '헷갈리면 버벅을 고르세요. 더 빨리 다시 나와요.',
            ]
          : [
              'slow',
              '술술을 너무 빨리 고르고 있어요',
              '한 번도 멈추지 않았을 때만 술술을 고르세요. 약한 문장이 더 자주 나와요.',
            ];
  return make(
    'div',
    { className: 'panel ask-me' },
    pet(mood),
    make('p', { className: 'result' }, result),
    make('p', { className: 'sub' }, advice),
    dots(said),
  );
}

// 2. 다음에 할 것: 술술이라고 했다가 다음에 막히거나 버벅인 문장이 먼저, 모자라면 자주 틀리는 문장. 세 개까지만
function nextToDo(pairs) {
  const latest = new Map(pairs.map((pair) => [pair.line, pair]));
  const surprises = [...latest.values()]
    .filter(({ before, after }) => before === 2 && after < 2)
    .sort((a, b) => a.after - b.after || b.day - a.day)
    .map(({ line, after }) => ({
      line,
      why: `술술이라고 했는데 다음에 ${after ? '버벅였어요' : '막혔어요'}`,
    }));
  const often = hardLines()
    .filter(({ line }) => !surprises.some((item) => item.line === line))
    .map(({ line, missed, slow }) => ({
      line,
      why: [missed && `막힘 ${missed}번`, slow && `버벅 ${slow}번`].filter(Boolean).join(' · '),
    }));
  const chosen = [...surprises, ...often].slice(0, 3);
  if (!chosen.length) {
    return make(
      'div',
      { className: 'panel' },
      make('p', { className: 'sub' }, '지금은 따로 연습할 문장이 없어요.'),
    );
  }
  return make(
    'div',
    { className: 'panel' },
    ...chosen.map(({ line, why }) =>
      make('div', { className: 'then' }, make('b', {}, line.ko), make('small', {}, why)),
    ),
    button(`${chosen.length}문장 연습하기`, () => practise(chosen.map(({ line }) => line)), {
      id: 'practise',
      className: 'main',
    }),
  );
}

// 3. 오래 기억하나: 7일 넘게 지나 다시 했을 때 술술이었는지. 문장마다 가장 최근 것 하나만 센다.
// 외운 날에 잘한 것은 오래 기억한다는 뜻이 아니라서 세지 않는다
function longMemory(pairs) {
  const late = [
    ...new Map(pairs.filter(({ gap }) => gap >= 7).map((pair) => [pair.line, pair])).values(),
  ];
  const kept = late.filter(({ after }) => after === 2).length;
  return make(
    'div',
    { className: 'panel' },
    make(
      'p',
      { className: 'result' },
      late.length < ENOUGH
        ? '일주일 뒤에도 말할 수 있는지 알아보는 중이에요'
        : `일주일 뒤에도 ${late.length}문장 중 ${kept}문장을 말했어요`,
    ),
    late.length < ENOUGH
      ? make('p', { className: 'sub' }, `7일 넘게 지나 다시 한 문장 ${late.length} / ${ENOUGH}`)
      : null,
    dots(late),
  );
}

// 진도 평가 화면을 그린다. 내 판단 → 다음에 할 것 → 성과 → 꾸준함 순서
function stats() {
  discardRecording();
  stopSound();
  const pairs = ratingPairs();
  show(
    make('h1', {}, '진도 평가'),
    judgement(pairs),
    make('h2', { className: 'wk' }, '그래서 다음에 할 것'),
    nextToDo(pairs),
    make('h2', { className: 'wk' }, '오래 기억하고 있나요?'),
    longMemory(pairs),
    make('h2', { className: 'wk' }, '꾸준히 하고 있나요?'),
    studyHeatmap(),
  );
  tab('eval');
  // 계획이 길어 옆으로 넘칠 때는 오늘이 보이는 곳부터 보여 준다
  document.querySelector('.heat .today')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  scrollTo(0, 0);
}
