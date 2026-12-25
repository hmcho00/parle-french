// "진도 평가" 탭: 최근 7일 학습량과 술술·버벅·막힘 비율

// 최근 7일 막대그래프
function weekChart() {
  const todayNumber = today();
  const days = Array.from({ length: 7 }, (_, index) => todayNumber - 6 + index);
  const counts = days.map(spokenCount);
  const most = Math.max(1, ...counts);
  return make(
    'div',
    { className: 'bars', id: 'bars' },
    ...days.map((day, index) => {
      const bar = make('i');
      bar.style.height = Math.round((counts[index] / most) * 90) + 'px';
      return make(
        'div',
        {},
        make('b', {}, String(counts[index])),
        bar,
        make(
          'small',
          {},
          day === todayNumber ? '오늘' : '일월화수목금토'[new Date(day * DAY).getUTCDay()],
        ),
      );
    }),
  );
}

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
  const sundayOf = (date) => mondayOf(date + 1) - 1;
  const first = sundayOf(Math.min(START_DAY, ...Object.keys(records).map(Number)));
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
        disabled: isFuture || (date < START_DAY && !level),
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
  detail.textContent = day < START_DAY ? `${dateName(START_DAY)}부터 채워져요.` : describe(day);
  const legend = make('p', { className: 'heat key', 'aria-hidden': 'true' });
  HEAT_NAMES.forEach((name, level) =>
    legend.append(make('span', {}, make('i', { className: level ? 'l' + level : '' }), name)),
  );
  // 얼마나 꾸준히 했는지. 오늘은 끝낸 뒤에만 센다
  const studyDays = Array.from(
    { length: Math.max(0, day - START_DAY + 1) },
    (_, i) => START_DAY + i,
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

// 술술, 버벅, 막힘 비율 막대
function ratingBar(cardIds, ratings) {
  const counts = [2, 1, 0].map(
    (rating) => cardIds.filter((id) => ratings[id]?.[0] === rating).length,
  );
  const all = [
    ['술술', counts[0], 'p2'],
    ['버벅', counts[1], 'p1'],
    ['막힘', counts[2], 'p0'],
    ['표시 전', cardIds.length - counts[0] - counts[1] - counts[2], ''],
  ].filter((part) => part[1]);
  return make(
    'span',
    { className: 'mk' },
    make(
      'span',
      { className: 'bar' },
      ...all.map(([, count, className]) => {
        const part = make('i', { className });
        part.style.flexGrow = count;
        return part;
      }),
    ),
    make('small', {}, all.map(([label, count]) => label + ' ' + count).join(' · ')),
  );
}

// 자주 틀리는 문장 목록과, 그 문장만 연습하는 버튼
function hardBox() {
  const hard = hardLines();
  if (!hard.length) {
    return make('p', { className: 'sub' }, '막힘이나 버벅을 두 번 이상 고른 문장이 여기에 모여요.');
  }
  const countText = (item) =>
    [item.missed && `막힘 ${item.missed}번`, item.slow && `버벅 ${item.slow}번`]
      .filter(Boolean)
      .join(' · ');
  return make(
    'div',
    { id: 'hard' },
    make(
      'div',
      { className: 'panel' },
      ...hard.map((item) =>
        make(
          'div',
          { className: 'then' },
          make('b', {}, item.line.ko),
          make('small', {}, countText(item)),
        ),
      ),
    ),
    button('이것만 연습', () => practise(hard.map((item) => item.line)), {
      id: 'practise',
      className: 'main',
    }),
    make(
      'p',
      { className: 'sub' },
      '연습해도 복습 날짜는 그대로예요. 이틀 이어서 술술 하면 목록에서 빠져요.',
    ),
  );
}

// 진도 평가 화면을 그린다
function stats() {
  discardRecording();
  stopSound();
  const all = allCards();
  const day = today();
  const totalLines = pack.dialogues.reduce(
    (daysAgo, dialogue) => daysAgo + dialogue.lines.length,
    0,
  );
  const longKept = all.filter((item) => item.state.s === 2 && item.state.v >= 21).length;
  const memorized = all.filter((item) => item.state.s === 2).length;
  const ratings = lastRatings();
  const history = [
    ['지금', 0],
    ['3일 전', 3],
    ['7일 전', 7],
  ].map(([label, daysAgo]) => {
    const ratingsThen = lastRatings(day - daysAgo);
    const ids = Object.keys(ratingsThen);
    return make(
      'div',
      { className: 'then' },
      make('b', {}, label),
      ids.length ? ratingBar(ids, ratingsThen) : make('small', {}, '기록이 없어요'),
    );
  });
  show(
    make('h1', {}, '진도 평가'),
    make(
      'div',
      { className: 'big' },
      ...[
        ['배운 대화', `${startedDialogues().length}/${pack.dialogues.length}`],
        ['외운 문장', `${memorized}/${totalLines}`],
        ['오래 기억', String(longKept)],
      ].map(([label, b]) => make('div', {}, make('b', {}, b), label)),
    ),
    make('p', { className: 'sub' }, '오래 기억은 복습 간격이 21일을 넘은 문장이에요.'),
    make('h2', { className: 'wk' }, '자주 틀리는 문장'),
    hardBox(),
    make('h2', { className: 'wk' }, '최근 7일 동안 말한 문장'),
    weekChart(),
    make('h2', { className: 'wk' }, '학습 잔디'),
    studyHeatmap(),
    make('h2', { className: 'wk' }, '술술, 버벅, 막힘 변화'),
    make('div', { className: 'panel', id: 'past' }, ...history),
    make('h2', { className: 'wk' }, '대화별 평가'),
    startedDialogues().length
      ? make(
          'div',
          { className: 'panel', id: 'each' },
          ...startedDialogues().map((dialogue) =>
            make(
              'div',
              { className: 'then' },
              make('b', {}, `${dialogue.n + 1}. ${dialogue.t}`),
              ratingBar(
                dialogue.lines.map((sentence) => sentence.id),
                ratings,
              ),
            ),
          ),
        )
      : make('p', { className: 'sub' }, '첫 대화를 배우면 여기에 나와요.'),
  );
  tab('eval');
  // 계획이 길어 옆으로 넘칠 때는 오늘이 보이는 곳부터 보여 준다
  document.querySelector('.heat .today')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  scrollTo(0, 0);
}
