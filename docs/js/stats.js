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
}
