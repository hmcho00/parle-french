// 인증 달력과 계획표

// 인증 표시: 테두리는 진도, 안쪽 색은 복습, ×는 둘 다 못 한 날
function dayBox(day, topText, first = firstDay()) {
  const record = records[day] || {};
  const todayNumber = today();
  const missed =
    !record.n && !record.v && !record.a && day < todayNumber && day >= first && studyDay(day);
  const name = [
    record.n && '진도 완료',
    record.v && '복습 완료',
    missed && '미완료',
    day === todayNumber && '오늘',
  ]
    .filter(Boolean)
    .join(', ');
  const box = make('div', {
    className: 'day',
    role: 'img',
    'aria-label': `${+dateText(day).slice(5, 7)}월 ${+dateText(day).slice(8)}일 ${name}`,
  });
  box.append(
    ...(topText ? [make('small', {}, topText)] : []),
    make(
      'b',
      {
        className: [
          record.n && 'n',
          record.v && 'v',
          missed && 'miss',
          day === todayNumber && 'now',
        ]
          .filter(Boolean)
          .join(' '),
      },
      make('span', {}, String(+dateText(day).slice(8))),
    ),
  );
  return box;
}

// 인증 달력을 띄운다
function calendar() {
  const day = today();
  const first = firstDay();
  const monthStart = (offset) => {
    const date = new Date(day * DAY);
    return Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + offset, 1) / DAY;
  };
  let monthOffset = 0;
  const body = make('div');
  const draw = () => {
    const start = monthStart(monthOffset);
    const end = monthStart(monthOffset + 1);
    const monthButton = (text, step) =>
      button(
        text,
        () => {
          monthOffset += step;
          draw();
          body.querySelector(step < 0 ? 'button' : 'button:last-child').focus();
        },
        { 'aria-label': step < 0 ? '지난달' : '다음 달' },
      );
    body.replaceChildren(
      make(
        'div',
        { className: 'mon' },
        monthButton('‹', -1),
        make('b', {}, `${dateText(start).slice(0, 4)}년 ${+dateText(start).slice(5, 7)}월`),
        monthButton('›', 1),
      ),
      make(
        'div',
        { className: 'cal' },
        ...[...'일월화수목금토'].map((dayName) => make('small', {}, dayName)),
        ...Array.from({ length: new Date(start * DAY).getUTCDay() }, () => make('i')),
        ...Array.from({ length: end - start }, (_, index) => dayBox(start + index, '', first)),
      ),
    );
  };
  draw();
  popup(
    'month',
    '인증 현황',
    body,
    make(
      'p',
      { className: 'key' },
      make('span', {}, '○ 진도'),
      make('span', {}, '● 복습'),
      make('span', { className: 'x' }, '× 미완료'),
    ),
  );
}

// 계획표: 한 달 달력에 대화마다 배우는 날을 화살표로 그린다. 주를 누르면 그 주의 대화 제목이 아래에 나온다
function planTable() {
  const day = today();
  const learnDays = schedule();
  const isDone = (dialogue) => progress[dialogue.id] && !notFinished(dialogue);
  const dialoguesByWeek = {};
  for (const dialogue of pack.dialogues) {
    const date = Math.max(learnDays.get(dialogue), START_DAY);
    learnDays.set(dialogue, date);
    (dialoguesByWeek[mondayOf(date)] ??= []).push(dialogue);
  }
  const mondays = Object.keys(dialoguesByWeek)
    .map(Number)
    .sort((first, second) => first - second);
  const sundayOf = (date) => date - ((weekday(date) + 1) % 7);
  const thisWeek = sundayOf(day) + 1;
  const monthStart = (date) => {
    const at = new Date(date * DAY);
    return Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), 1) / DAY;
  };
  const addMonths = (first, count) => {
    const date = new Date(first * DAY);
    return Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + count, 1) / DAY;
  };
  const currentWeek = Math.max(thisWeek, mondayOf(START_DAY));
  let selectedWeek = currentWeek;
  let month = monthStart(
    Math.max(day, selectedWeek) <= day + 6 && selectedWeek > thisWeek ? selectedWeek : day,
  );
  // 화살표: 배우는 날부터 다음 대화 전날까지, 마지막 대화는 목요일까지. 금요일은 한 주 복습
  const weekPlan = (monday) => {
    const dialogues = (dialoguesByWeek[monday] || []).toSorted(
      (first, second) => learnDays.get(first) - learnDays.get(second),
    );
    const arrows = dialogues.map((dialogue, i) => {
      const from = weekday(learnDays.get(dialogue));
      const to =
        i + 1 < dialogues.length ? weekday(learnDays.get(dialogues[i + 1])) : Math.max(4, from + 1);
      return { dialogue, from, to };
    });
    return {
      arrows,
      hasReview:
        (dialogues.length && arrows.at(-1).to === 4) ||
        (!dialogues.length &&
          monday > mondays[0] &&
          (monday <= thisWeek || monday > mondays.at(-1))),
    };
  };
  const body = make('div');
  const dayText = (from, to) => [...'월화수목금'].slice(from, to).join('·');
  const draw = () => {
    const monthEnd = addMonths(month, 1);
    const rows = [];
    for (let sunday = sundayOf(month); sunday < monthEnd; sunday += 7) {
      const monday = sunday + 1;
      const { arrows, hasReview } = weekPlan(monday);
      const btn = button(
        '',
        () => {
          selectedWeek = monday;
          draw();
          body.querySelector('.pr.sel')?.focus();
        },
        {
          className: 'pr' + (monday === selectedWeek ? ' sel' : ''),
          'aria-pressed': String(monday === selectedWeek),
          'aria-label':
            `${dateName(monday)} 주. ` +
            (arrows
              .map(
                (arrow) =>
                  `${dayText(arrow.from, arrow.to)} 대화 ${arrow.dialogue.n + 1}${isDone(arrow.dialogue) ? ' 끝냄' : ''}`,
              )
              .join(', ') || (hasReview ? '복습' : '일정 없음')),
        },
      );
      for (let i = 0; i < 7; i++) {
        const date = sunday + i;
        btn.append(
          make(
            'span',
            {
              className:
                'pd' + (date < month || date >= monthEnd ? ' o' : '') + (date === day ? ' t' : ''),
            },
            String(+dateText(date).slice(8)),
          ),
        );
      }
      for (const { dialogue, from, to } of arrows) {
        const arrow = make(
          'span',
          {
            className:
              'pa' +
              (isDone(dialogue) ? ' ok' : monday > currentWeek ? ' f' : dialogue.n % 2 ? ' b' : ''),
          },
          (isDone(dialogue) ? '✓ ' : '') + (to - from > 1 ? '대화 ' : '') + (dialogue.n + 1),
        );
        arrow.style.gridColumn = `${from + 2}/${to + 2}`;
        btn.append(arrow);
      }
      if (hasReview) {
        const arrow = make('span', { className: 'pa r' }, '복습');
        arrow.style.gridColumn = arrows.length ? '6' : '2/7';
        btn.append(arrow);
      }
      rows.push(btn);
    }
    const monthButton = (text, step) =>
      button(
        text,
        () => {
          month = addMonths(month, step);
          draw();
          body.querySelector(step < 0 ? 'button' : '.mon button:last-child').focus();
        },
        { 'aria-label': step < 0 ? '지난달' : '다음 달' },
      );
    const { arrows, hasReview } = weekPlan(selectedWeek);
    body.replaceChildren(
      make(
        'div',
        { className: 'mon' },
        monthButton('‹', -1),
        make('b', {}, `${dateText(month).slice(0, 4)}년 ${+dateText(month).slice(5, 7)}월`),
        monthButton('›', 1),
      ),
      make(
        'div',
        { className: 'cal' },
        ...[...'일월화수목금토'].map((dayName) => make('small', {}, dayName)),
      ),
      ...rows,
      make(
        'p',
        { className: 'key' },
        make('span', {}, make('i', { className: 'pa' }), '이번 주'),
        make('span', {}, make('i', { className: 'pa f' }), '앞으로'),
        make('span', {}, make('i', { className: 'pa r' }), '복습'),
        make('span', {}, make('i', { className: 'pa ok' }), '끝낸 대화'),
      ),
      make(
        'div',
        { className: 'pw' },
        make(
          'h3',
          {},
          `${shortDate(selectedWeek - 1)} ~ ${shortDate(selectedWeek + 5)}`,
          make(
            'span',
            {},
            selectedWeek === thisWeek ? '이번 주' : selectedWeek === thisWeek + 7 ? '다음 주' : '',
          ),
        ),
        make('p', {}, make('b', {}, '일'), make('span', {}, '한 주 계획, 워밍업')),
        ...arrows.map(({ dialogue, from, to }) =>
          make(
            'p',
            {},
            make('b', {}, dayText(from, to)),
            make('span', {}, `${isDone(dialogue) ? '✓ ' : ''}${dialogue.n + 1}. ${dialogue.t}`),
          ),
        ),
        hasReview
          ? make(
              'p',
              {},
              make('b', {}, arrows.length ? '금' : '평일'),
              make('span', {}, arrows.length ? '한 주 동안 배운 대화 복습' : '지난 대화 복습'),
            )
          : arrows.length
            ? null
            : make('p', {}, make('b'), make('span', {}, '일정이 없어요')),
        make('p', {}, make('b', {}, '토'), make('span', {}, '휴식')),
      ),
    );
  };
  draw();
  popup(
    'table',
    '계획표',
    make(
      'p',
      { className: 'sub' },
      `${shortDate(mondays[0])} ~ ${shortDate(mondays.at(-1) + 4)} · 일주일에 ${plan.at(-1)[1]}개 · 배운 대화 ${pack.dialogues.filter(isDone).length} / ${pack.dialogues.length}`,
    ),
    body,
    make('p', { className: 'sub' }, '하루 빠지거나 속도를 바꾸면 날짜가 저절로 바뀌어요.'),
  );
}
