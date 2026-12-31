// "진도 평가" 탭: 배운 문장 전체의 종합 결과와 꾸준히 했는지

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

// 배운 문장마다 가장 최근 평가를 세 가지로 나눈다. 순서는 평가 번호(0 막힘, 1 버벅, 2 술술)와 같다
function linesByRating(until) {
  const ratings = lastRatings(until);
  const groups = [[], [], []];
  for (const { line } of allCards()) {
    if (line.id in ratings) {
      groups[ratings[line.id]].push(line);
    }
  }
  return groups;
}

// 일주일 전보다 술술 말하는 문장이 늘었는지 한 줄로. 일주일 전 기록이 없으면 비교하지 않는다
function weekChange(smoothNow) {
  const before = linesByRating(today() - 7);
  if (!before.flat().length) {
    return '일주일이 지나면 얼마나 늘었는지도 알려 드릴게요.';
  }
  const change = smoothNow - before[2].length;
  if (change > 0) {
    return `일주일 전보다 ${change}문장 늘었어요.`;
  }
  return change < 0
    ? `일주일 전보다 ${-change}문장 줄었어요. 복습부터 해 보세요.`
    : '일주일 전과 같아요.';
}

// 7일 넘게 지나 다시 했을 때도 술술이었는지. 문장마다 가장 최근 것 하나만 센다.
// 외운 날에 잘한 것은 오래 기억한다는 뜻이 아니라서 세지 않는다. 문장이 열 개는 모여야 알려 준다
function longMemory() {
  const late = ratingPairs().filter(({ gap }) => gap >= 7);
  const latest = [...new Map(late.map((pair) => [pair.line, pair])).values()];
  if (latest.length < 10) {
    return null;
  }
  const kept = latest.filter(({ after }) => after === 2).length;
  return make(
    'p',
    { className: 'sub' },
    `일주일 넘게 지나 다시 한 ${latest.length}문장 중 ${kept}문장을 기억했어요.`,
  );
}

// 종합 결과: 지금까지 배운 문장 전체에서 몇 문장을 술술 말하는지.
// 약한 문장은 많아질 수 있어서 늘어놓지 않고, 막힌 것부터 열 개까지 버튼으로 연습한다
function overall() {
  const [stuck, slow, smooth] = linesByRating();
  const total = stuck.length + slow.length + smooth.length;
  if (!total) {
    return make(
      'div',
      { className: 'panel ask-me' },
      pet('calm'),
      make('p', { className: 'result' }, '아직 평가한 문장이 없어요'),
      make('p', { className: 'sub' }, '오늘의 미션을 하면 여기에 결과가 나와요.'),
    );
  }
  const parts = [
    ['good', '술술', smooth.length],
    ['slow', '버벅', slow.length],
    ['bad', '막힘', stuck.length],
  ];
  const weak = [...stuck, ...slow].slice(0, 10);
  return make(
    'div',
    { className: 'panel ask-me' },
    pet(smooth.length / total >= 0.8 ? 'happy' : 'calm'),
    make('p', { className: 'result' }, `배운 ${total}문장 중 ${smooth.length}문장을 술술 말해요`),
    make('p', { className: 'sub' }, weekChange(smooth.length)),
    make(
      'div',
      { className: 'share', 'aria-hidden': 'true' },
      ...parts
        .filter(([, , count]) => count)
        .map(([className, , count]) => {
          const part = make('i', { className });
          part.style.flexGrow = count;
          return part;
        }),
    ),
    make(
      'p',
      { className: 'means' },
      ...parts.map(([className, name, count]) =>
        make('span', {}, make('i', { className }), `${name} ${count}`),
      ),
    ),
    longMemory(),
    weak.length
      ? button(`약한 문장 ${weak.length}개 연습하기`, () => practise(weak), {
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
