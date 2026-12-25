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

// 잔디의 진하기를 나누는 문장 수. 1문장부터, 10부터, 20부터, 35(처음 정해 둔 하루 복습 한도)부터 한 칸씩 진해진다
const HEAT_LEVELS = [1, 10, 20, 35];

// 학습 잔디: 공부를 시작한 주부터 계획이 끝나는 주까지 하루에 한 칸. 세로는 요일, 가로는 주
function studyHeatmap() {
  const day = today();
  const sundayOf = (date) => mondayOf(date + 1) - 1;
  const first = sundayOf(Math.min(START_DAY, ...Object.keys(records).map(Number)));
  const last = sundayOf(Math.max(day, ...schedule().values())) + 6;
  const detail = make('p', { className: 'sub', id: 'heat-day', role: 'status' });
  const describe = (date, count) => {
    const text = count ? `${count}문장` : isRest(date) ? '쉬는 날' : '기록 없음';
    return `${dateName(date)} · ${text}`;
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
    const count = isFuture ? 0 : spokenCount(date);
    const level = HEAT_LEVELS.filter((least) => count >= least).length;
    const cell = button(
      '',
      () => {
        pressed?.setAttribute('aria-pressed', false);
        pressed = cell;
        cell.setAttribute('aria-pressed', true);
        detail.textContent = describe(date, count);
      },
      {
        className: level ? 'l' + level : isRest(date) ? 'rest' : isFuture ? 'later' : '',
        disabled: isFuture || (date < START_DAY && !count),
        'aria-label': describe(date, count),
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
  detail.textContent =
    day < START_DAY ? `${dateName(START_DAY)}부터 채워져요.` : describe(day, spokenCount(day));
  const legend = make('p', { className: 'heat key', 'aria-hidden': 'true' }, '적게');
  legend.append(
    ...['', 'l1', 'l2', 'l3', 'l4'].map((className) => make('i', { className })),
    '많이',
  );
  return make(
    'div',
    { className: 'panel', id: 'heat' },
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
