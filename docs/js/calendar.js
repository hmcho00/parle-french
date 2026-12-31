// 인증 달력과 계획표

// from부터 to 전날까지의 공휴일을 글로. 예: 1/1 새해 첫날 · 3/29 부활절 월요일
const holidayList = (from, to) =>
  Array.from({ length: to - from }, (_, index) => from + index)
    .filter(holidayName)
    .map((day) => `${shortDate(day)} ${holidayName(day)}`)
    .join(' · ');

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
    holidayName(day),
  ]
    .filter(Boolean)
    .join(', ');
  const box = make('div', {
    className: 'day' + (holidayName(day) ? ' hol' : ''),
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
      make('p', { className: 'sub hols' }, holidayList(start, end)),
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
    const date = Math.max(learnDays.get(dialogue), startDay());
    learnDays.set(dialogue, date);
    (dialoguesByWeek[mondayOf(date)] ??= []).push(dialogue);
  }
  const exams = examDays(learnDays);
  const examOf = (monday) => exams.get(reviewDay(monday));
  const mondays = Object.keys(dialoguesByWeek)
    .map(Number)
    .sort((first, second) => first - second);
  const thisWeek = sundayOf(day) + 1;
  const monthStart = (date) => {
    const at = new Date(date * DAY);
    return Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), 1) / DAY;
  };
  const addMonths = (first, count) => {
    const date = new Date(first * DAY);
    return Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + count, 1) / DAY;
  };
  const currentWeek = Math.max(thisWeek, mondayOf(startDay()));
  let selectedWeek = currentWeek;
  let month = monthStart(
    Math.max(day, selectedWeek) <= day + 6 && selectedWeek > thisWeek ? selectedWeek : day,
  );
  // 화살표: 배우는 날부터 다음 대화 전날까지, 마지막 대화는 한 주 복습 전날까지. 한 주 복습은 마지막 공부하는 날(보통 금요일)
  const weekPlan = (monday) => {
    const dialogues = (dialoguesByWeek[monday] || []).toSorted(
      (first, second) => learnDays.get(first) - learnDays.get(second),
    );
    const last = reviewDay(monday) - monday;
    const arrows = dialogues.map((dialogue, i) => {
      const from = weekday(learnDays.get(dialogue));
      const next = i + 1 < dialogues.length ? weekday(learnDays.get(dialogues[i + 1])) : last;
      // 다음 대화가 한 주 복습 뒤(일요일)에 있으면 화살표는 복습 전날에서 끝난다
      const to = Math.max(from < last ? Math.min(next, last) : next, from + 1);
      return { dialogue, from, to };
    });
    return {
      arrows,
      last,
      hasReview:
        (arrows.some(({ to }) => to === last) && !arrows.some(({ from }) => from === last)) ||
        (!dialogues.length &&
          monday > mondays[0] &&
          (monday <= thisWeek || monday > mondays.at(-1))),
    };
  };
  // 달력 한 줄(일요일~토요일)의 계획. 일요일에 배우는 대화는 앞 주의 것이라 거기서 가져오고 from을 -1로 적는다
  const rowPlan = (monday) => {
    const week = weekPlan(monday);
    const onSunday = weekPlan(monday - 7).arrows.filter(({ from }) => from === SUNDAY);
    return {
      ...week,
      arrows: [
        ...onSunday.map(({ dialogue }) => ({ dialogue, from: -1, to: 0 })),
        ...week.arrows.filter(({ from }) => from < SUNDAY),
      ],
    };
  };
  const body = make('div');
  // 그 주의 요일 가운데 공부하는 날(rest가 true면 쉬는 날)만 글로
  const dayText = (monday, from, to, rest = false) =>
    Array.from({ length: to - from }, (_, i) => from + i)
      .filter((slot) => isRest(monday + slot) === rest)
      .map((slot) => '일월화수목금토일'[slot + 1])
      .join('·');
  const draw = () => {
    const monthEnd = addMonths(month, 1);
    const rows = [];
    for (let sunday = sundayOf(month); sunday < monthEnd; sunday += 7) {
      const monday = sunday + 1;
      const { arrows, hasReview } = rowPlan(monday);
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
                  `${dayText(monday, arrow.from, arrow.to)} 대화 ${dialogueNumber(arrow.dialogue)}${isDone(arrow.dialogue) ? ' 끝냄' : ''}`,
              )
              .join(', ') || (hasReview ? '복습' : '일정 없음')) +
            (examOf(monday) ? `, 시험 ${examOf(monday)}` : ''),
        },
      );
      for (let i = 0; i < 7; i++) {
        const date = sunday + i;
        btn.append(
          make(
            'span',
            {
              className:
                'pd' +
                (date < month || date >= monthEnd ? ' o' : '') +
                (date === day ? ' t' : '') +
                (holidayName(date) ? ' hol' : ''),
            },
            String(+dateText(date).slice(8)),
          ),
        );
      }
      // 한 줄은 일요일에 시작하고 한 주 계획은 월요일에 시작한다. 일요일에 걸친 부분은 다음 줄 첫 칸에 그린다
      const place = (arrow, from, to) => {
        const start = Math.max(from, sunday);
        const end = Math.min(to, sunday + 7);
        if (start < end) {
          arrow.style.gridColumn = `${start - sunday + 1}/${end - sunday + 1}`;
          btn.append(arrow);
        }
      };
      for (const first of [monday - 7, monday]) {
        const week = weekPlan(first);
        for (const { dialogue, from, to } of week.arrows) {
          place(
            make(
              'span',
              {
                className:
                  'pa' +
                  (isDone(dialogue)
                    ? ' ok'
                    : sundayOf(first + from) + 1 > currentWeek
                      ? ' f'
                      : dialogue.n % 2
                        ? ' b'
                        : ''),
              },
              (isDone(dialogue) ? '✓ ' : '') +
                (to - from > 1 ? '대화 ' : '') +
                dialogueNumber(dialogue),
            ),
            first + from,
            first + to,
          );
        }
        const exam = examOf(first);
        if (week.hasReview) {
          place(
            make('span', { className: 'pa r' }, '복습'),
            first + (week.arrows.length ? week.last : 0),
            first + week.last + (exam ? 0 : 1), // 시험일에는 복습 대신 시험이라고 적는다
          );
        }
        if (exam) {
          place(
            make('span', { className: 'pa r exam' }, '시험'),
            first + week.last,
            first + week.last + 1,
          );
        }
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
    const { arrows, hasReview, last } = rowPlan(selectedWeek);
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
        exams.size ? make('span', {}, make('i', { className: 'pa r exam' }), '시험') : null,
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
            make('b', {}, dayText(selectedWeek, from, to)),
            make('span', {}, `${isDone(dialogue) ? '✓ ' : ''}${dialogueName(dialogue)}`),
          ),
        ),
        hasReview
          ? make(
              'p',
              {},
              make(
                'b',
                {},
                dayText(selectedWeek, arrows.length ? last : 0, Math.max(last + 1, SUNDAY)),
              ),
              make('span', {}, arrows.length ? '한 주 동안 배운 대화 복습' : '지난 대화 복습'),
            )
          : arrows.length
            ? null
            : make('p', {}, make('b'), make('span', {}, '일정이 없어요')),
        examOf(selectedWeek)
          ? make(
              'p',
              {},
              make('b', {}, dayText(selectedWeek, last, last + 1)),
              make('span', {}, `시험 ${examOf(selectedWeek)}: 한글만 보고 모두 말해 보기`),
            )
          : null,
        dayText(selectedWeek, 0, 6, true)
          ? make(
              'p',
              {},
              make('b', {}, dayText(selectedWeek, 0, 6, true)),
              make('span', {}, '휴식'),
            )
          : null,
        holidayList(selectedWeek - 1, selectedWeek + 6)
          ? make(
              'p',
              { className: 'hols' },
              make('b', {}, '공휴일'),
              make('span', {}, holidayList(selectedWeek - 1, selectedWeek + 6)),
            )
          : null,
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
      `${shortDate(mondays[0])} ~ ${shortDate(Math.max(mondays.at(-1) + 4, ...learnDays.values()))} · 일주일에 ${plan.at(-1)[1]}개 · 배운 대화 ${pack.dialogues.filter(isDone).length} / ${pack.dialogues.length}`,
    ),
    body,
    make('p', { className: 'sub' }, '하루 빠지거나 속도를 바꾸면 날짜가 저절로 바뀌어요.'),
  );
}
