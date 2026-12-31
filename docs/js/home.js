// 첫 화면 "오늘의 미션": 오늘 할 양, 미션 버튼, 전체 진도 목록

// 오늘 할 양: 걸리는 시간은 문장 수로 어림한다(새 문장은 외우는 시간까지 75초, 배우다 만 문장 40초, 복습 25초)
const minutes = (seconds) => Math.max(1, Math.round(seconds / 60));

function todayAmount({ newDialogue, newQueue, reviewQueue }, dialogueToday, reviewedCount) {
  const newSeconds = newDialogue
    ? newDialogue.lines.length * 75
    : newQueue.unseen.length * 75 + newQueue.learning.length * 40;
  const reviewSeconds = (reviewQueue.review.length + reviewQueue.learning.length) * 25;
  // 오늘 하루에 할 것 전체(이미 한 것까지)
  const allSeconds =
    (dialogueToday ? dialogueToday.lines.length * 75 : 0) +
    reviewSeconds +
    Math.max(0, reviewedCount - reviewQueue.learning.length) * 25;
  const doneRatio = allSeconds ? Math.max(0, 1 - (newSeconds + reviewSeconds) / allSeconds) : 1;
  return { newSeconds, reviewSeconds, doneRatio };
}

// 맨 위의 원(남은 시간)과 새로 외우기, 복습 문장 수
function todaySummary(amount, dialogueToday, newCount, reviewCount, reviewedCount) {
  const minutesLeft =
    (amount.newSeconds && minutes(amount.newSeconds)) +
    (amount.reviewSeconds && minutes(amount.reviewSeconds));
  const percent = minutesLeft ? Math.min(99, Math.round(amount.doneRatio * 100)) : 100;
  const ring = make(
    'div',
    {
      className: 'ring' + (minutesLeft ? '' : ' full'),
      role: 'img',
      'aria-label': minutesLeft
        ? `오늘 남은 시간 약 ${minutesLeft}분, ${percent}% 했어요`
        : '오늘 할 것을 다 했어요',
    },
    make(
      'div',
      {},
      minutesLeft ? make('small', {}, percent ? '남은 시간' : '오늘 할 시간') : null,
      minutesLeft ? make('b', {}, `약 ${minutesLeft}분`) : pet('happy'),
      minutesLeft ? null : make('small', {}, '다 했어요'),
    ),
  );
  ring.style.setProperty('--p', percent + '%');
  const row = (className, title, count, seconds) =>
    make(
      'p',
      { className: className + (count ? '' : ' ok') },
      make('span', {}, title),
      make('b', {}, count ? `${count}문장` : '✓ 끝'),
      make('small', {}, count ? `약 ${minutes(seconds)}분` : ''),
    );
  return make(
    'section',
    { className: 'hero', id: 'hero' },
    minutesLeft ? pet('cheer') : null, // 제목 옆에서 화이팅. 다 하면 원 안에서 웃는다
    ring,
    make(
      'div',
      { className: 'todo' },
      make('h2', {}, dialogueToday ? '새 대화 배우는 날' : '복습하는 날'),
      dialogueToday ? row('a', '새로 외우기', newCount, amount.newSeconds) : null,
      reviewCount || reviewedCount ? row('b', '복습', reviewCount, amount.reviewSeconds) : null,
    ),
  );
}

// 지금 날짜와 시각. 자정부터 새벽 2시까지는 앱의 날짜가 아직 어제라고 알려 준다
const clockText = () => {
  const date = new Date();
  const calendarDay = Math.round(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY,
  );
  const day = today();
  return (
    `${dateName(calendarDay)} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}` +
    (calendarDay > day ? ` · ${DAY_START_HOUR}시까지는 ${+dateText(day).slice(8)}일 기록` : '')
  );
};

// 화면을 켜 둔 채 새벽 2시가 지나면 첫 화면을 새 날짜로 다시 그린다
let drawnDay = 0;

setInterval(() => {
  const clock = document.getElementById('now');
  if (!clock) {
    return;
  }
  if (drawnDay !== today()) {
    return home();
  }
  const text = clockText();
  if (clock.textContent !== text) {
    clock.textContent = text;
  }
}, 5e3);

// 첫 화면을 그린다
function home() {
  endTrial();
  discardRecording();
  stopSound();
  mission = null;
  passedCards = [];
  returnedCards = [];
  drawnDay = today();
  const day = today();
  const isRestDay = !studyDay(day);
  const dialogueToday = isRestDay ? null : todayDialogue();
  const startMission = (missionName) => {
    mission = missionName;
    showNextCard();
  };
  const left = countLeft();
  const { newDialogue, reviewQueue, newCount, reviewCount } = left;
  if (updateAchievements()) {
    saveRecords(recordId(day));
  }
  const hasReview = reviewCount || reviewedToday();
  const hasGoals = !!dialogueToday || !!hasReview;
  const sunday = sundayOf(day);
  const weekStrip = button('', calendar, {
    id: 'cal',
    className: 'week',
    'aria-label': '이번 주 인증, 누르면 인증 달력',
  });
  weekStrip.append(...[...'일월화수목금토'].map((dayName, i) => dayBox(sunday + i, dayName)));
  const dueCount = dueCards().length;
  const postponed = dueCount - reviewQueue.review.length;
  const reviewedCount = reviewedToday();
  const nextDay = nextStudy(day + 1);
  const nextReviewCount = allCards().filter(
    (item) => item.state.s === 2 && nextReviewDay(item.line.dialogue, item.state.d) === nextDay,
  ).length;
  const recent =
    isRestDay || dialogueToday || day === reviewDay(day)
      ? null
      : startedDialogues().findLast((dialogue) => sundayOf(learnDay(dialogue)) === sunday);
  const hardCount = hardLines().length;
  // 미션 버튼 한 칸(오늘의 진도, 누적 복습)
  const missionCard = (id, smallTitle, title, note, remaining, onStart) => {
    const btn = button('', onStart, { id, disabled: !remaining });
    btn.append(
      make('small', {}, smallTitle),
      make('strong', {}, title),
      make('small', {}, note),
      make('span', {}, remaining ? '시작하기' : '✓ 달성'),
    );
    return make('div', { className: 'mis' + (remaining ? '' : ' ok') }, btn);
  };
  const limitButtons = make(
    'div',
    { className: 'row' },
    ...LIMITS.map((count) => {
      const btn = button(count ? count + '문장' : '전부', () => {
        saveSettings(count);
        home();
      });
      if (count === reviewLimit) {
        btn.classList.add('on');
        btn.setAttribute('aria-pressed', 'true');
      }
      return btn;
    }),
  );
  // 안 해도 되는 추가 연습 한 칸
  const extraCard = (id, smallTitle, title, note, onStart) => {
    const btn = button('', onStart, { id });
    btn.append(
      ...(id === 'learn' ? [pet()] : []), // 오늘 가장 먼저 할 것에만
      make('small', {}, smallTitle),
      make('strong', {}, title),
      make('small', {}, note),
      make('span', {}, '시작하기'),
    );
    return make('div', { className: 'mis opt' }, btn);
  };
  // 일주일에 대화 몇 개를 배울지 고르는 곳
  const wantedPace = plan.at(-1)[1];
  const currentPace = paceOfWeek(day);
  const paceBox = make(
    'details',
    { className: 'lim', id: 'pace' },
    make(
      'summary',
      {},
      `일주일에 배울 대화: ${wantedPace}개` +
        (nextNewDialogue() && wantedPace !== currentPace ? ' (다음 주부터)' : ''),
    ),
    make(
      'div',
      { className: 'row' },
      ...[
        [1, '1개'],
        [2, '2개'],
        [3, '3개'],
      ].map(([number, title]) => {
        const note = newDayNames(number) + ' 새 대화';
        const btn = button(
          title,
          () => {
            setPace(number);
            home();
            document.getElementById('pace').open = true;
          },
          { disabled: !nextNewDialogue() },
        );
        btn.append(make('small', {}, note));
        if (number === wantedPace) {
          btn.classList.add('on');
          btn.setAttribute('aria-pressed', 'true');
        }
        return btn;
      }),
    ),
    make('p', { className: 'sub' }, '나머지 공부하는 날에는 복습해요.'),
  );
  const limitBox = make(
    'details',
    { className: 'lim' },
    make('summary', {}, '하루 복습 한도: ' + (reviewLimit ? reviewLimit + '문장' : '전부')),
    limitButtons,
  );
  const holidays = holidayList(sunday, sunday + 7);
  const exam = [...examDays()].find(([date]) => date >= day);
  // 위에서 만든 조각을 화면에 나오는 순서대로 놓는다
  show(
    languagePicker(),
    make('p', { className: 'sub', id: 'now' }, clockText()),
    make(
      'div',
      { className: 'top' },
      make(
        'h1',
        {},
        isRestDay ? '쉬는 날이에요' : newCount + reviewCount ? '오늘의 미션' : '오늘 미션 달성!',
      ),
      button('인증 달력 보기', calendar, { id: 'stamp' }),
    ),
    hasGoals && !isRestDay
      ? todaySummary(
          todayAmount(left, dialogueToday, reviewedCount),
          dialogueToday,
          newCount,
          reviewCount,
          reviewedCount,
        )
      : null,
    !isRestDay && hasNewOn(day) && isHoldingNew()
      ? make(
          'p',
          { className: 'sub', id: 'hold' },
          '복습이 밀려서 새 대화는 잠시 쉬어요. 복습을 끝내면 다시 나와요.',
        )
      : null,
    weekStrip,
    holidays && make('p', { className: 'sub hols' }, '공휴일 ' + holidays),
    exam &&
      make(
        'p',
        { className: 'sub', id: 'exam' },
        exam[0] === day
          ? `오늘은 ${exam[1]} 시험일이에요. 듣기·섀도잉에서 한글만 보고 말해 보세요.`
          : `다음 시험 ${dateName(exam[0])} · ${exam[1]}`,
      ),
    make(
      'div',
      { className: 'top', id: 'next' },
      make(
        'p',
        {},
        !isRestDay && newCount + reviewCount
          ? `이번 주 ${weekText(day)}`
          : day < startDay()
            ? `${dateName(startDay())}에 시작해요`
            : `다음은 ${dateName(nextDay)}` +
              (nextReviewCount
                ? ` · 복습 ${reviewLimit ? Math.min(reviewLimit, nextReviewCount) : nextReviewCount}문장`
                : '') +
              (hasNewOn(nextDay) ? ' · 새 대화' : ''),
      ),
      button('계획표 보기', planTable, { id: 'plan' }),
    ),
    day < startDay()
      ? extraCard(
          'try',
          '시작하기 전에 (기록은 안 남아요)',
          '미리 해 보기',
          dialogueName(pack.dialogues[0]),
          startTrial,
        )
      : null,
    // 새 대화는 먼저 외우고 나서 시험한다. 외웠는지는 앱이 알 수 없어서 건너뛸 수 있다
    dialogueToday && newCount
      ? extraCard(
          'learn',
          '먼저 · ' + dialogueName(dialogueToday),
          `${timerMinutes}분 외우기`,
          '듣고 따라 말하며 외워요.',
          () => {
            listenDialogue = dialogueToday;
            shadowing = true;
            startTimer();
            listen();
          },
        )
      : null,
    dialogueToday
      ? missionCard(
          'new',
          '오늘의 진도 · ' + dialogueLabel(dialogueToday),
          dialogueName(dialogueToday),
          newCount
            ? newDialogue
              ? `새 문장 ${newCount}개`
              : `남은 문장 ${newCount}개`
            : '오늘 대화를 다 했어요',
          newCount,
          () => startMission('new'),
        )
      : null,
    !isRestDay && startedDialogues().some((dialogue) => !isTodayDialogue(dialogue))
      ? missionCard(
          'rev',
          '지난 대화',
          `누적 복습`,
          reviewCount
            ? `오늘 남은 ${reviewCount}문장` +
                (reviewedCount ? ` · 끝낸 ${reviewedCount}문장` : '') +
                (postponed ? ` · 다음으로 미룬 ${postponed}문장` : '')
            : reviewedCount
              ? `오늘 ${reviewedCount}문장을 복습했어요` +
                (postponed ? ` · 다음으로 미룬 ${postponed}문장` : '')
              : '오늘은 복습할 문장이 없어요',
          reviewCount,
          () => startMission('rev'),
        )
      : null,
    recent
      ? extraCard('ear2', '한 번 더 연습 (안 해도 돼요)', '섀도잉', dialogueName(recent), () => {
          listenDialogue = recent;
          shadowing = true;
          listen();
        })
      : null,
    recent && TALK[recent.id]
      ? extraCard(
          'lht2',
          '한 번 더 연습 (안 해도 돼요)',
          "Let's have a talk",
          dialogueName(recent),
          () => talk(recent, 0, home),
        )
      : null,
    hardCount
      ? extraCard(
          'often',
          '한 번 더 연습 (안 해도 돼요)',
          '자주 틀리는 문장',
          `막힘과 버벅이 많은 ${hardCount}문장`,
          hardList,
        )
      : null,
    make('h2', { className: 'wk' }, '설정'),
    make('div', { className: 'panel fold' }, partsBox(), limitBox, paceBox, restBox(day)),
    make(
      'h2',
      { className: 'wk', id: 'all' },
      `전체 진도 · 대화 ${startedDialogues().length} / ${pack.dialogues.length}`,
    ),
    dialogueList(progressRow),
    db && !uploaded
      ? button(
          '비공개로 올리기',
          async (event) => {
            event.target.disabled = true;
            await upload(pack.file).then(home, () => {
              home();
              msg('다 올리지 못했어요. 다시 눌러 주세요.');
            });
          },
          { id: 'up' },
        )
      : null,
    fileButton(db ? '대화 파일 바꾸기 (비공개로 올라가요)' : '대화 파일 바꾸기', 'quiet'),
  );
  tab('mis');
}

// 쉬는 요일을 빼고, 일주일에 number개를 배울 때 새 대화가 나오는 요일. 예: 월·수
const newDayNames = (number) => {
  // 다른 개수를 고르면 일요일도 그에 맞게 바뀌므로(restOnSunday) 바뀐 뒤의 요일을 보여 준다
  const picksSunday = number !== plan.at(-1)[1] && LEARN_DAYS[number].includes(SUNDAY);
  const days = restRule(today()).days.filter((slot) => !(picksSunday && slot === SUNDAY));
  const learnOn = [];
  for (let slot = 0; slot < 7; slot++) {
    if (
      !days.includes(slot) &&
      learnOn.length < LEARN_DAYS[number].filter((at) => at <= slot).length
    ) {
      learnOn.push(slot);
    }
  }
  // 화면의 한 주는 일요일부터라서 일요일을 맨 앞에 쓴다. 예: 일·화·목
  return [...'일월화수목금토']
    .filter((name) => learnOn.includes('월화수목금토일'.indexOf(name)))
    .join('·');
};

// 켜고 끄는 버튼. 켜져 있으면 색이 찬다
const toggle = (text, on, onclick) => {
  const btn = button(text, onclick, { 'aria-pressed': String(on) });
  btn.classList.toggle('on', on);
  return btn;
};

// 공부할 파트를 켜고 끄는 곳. 대화 파일에 파트가 둘은 있어야 나온다
function partsBox() {
  const parts = Object.keys(PARTS).filter((part) =>
    pack.file.dialogues.some((dialogue) => dialogue.part === part),
  );
  if (parts.length < 2) {
    return null;
  }
  const names = parts.filter((part) => partsOn.includes(part)).map((part) => PARTS[part].short);
  return make(
    'details',
    { className: 'lim', id: 'parts' },
    make('summary', {}, '공부할 파트: ' + names.join('·')),
    make(
      'div',
      { className: 'row', role: 'group', 'aria-label': '공부할 파트' },
      ...parts.map((part) => {
        const btn = toggle(PARTS[part].short, partsOn.includes(part), () => {
          togglePart(part);
          const text = document.getElementById('msg').textContent;
          home();
          msg(text);
          document.getElementById('parts').open = true;
        });
        btn.setAttribute('aria-label', PARTS[part].name);
        return btn;
      }),
    ),
    make(
      'p',
      { className: 'sub' },
      '켜면 그 파트의 대화가 교재 순서대로 나와요. 끄면 새 대화도 복습도 쉬고, 외운 기록은 남아요.',
    ),
  );
}

// 쉬는 날을 고르는 곳: 요일, 공휴일, 나라
function restBox(day) {
  const { days, hol, c } = restRule(day);
  const change = (value) => {
    setRest(value);
    const text = document.getElementById('msg').textContent;
    home();
    msg(text);
    document.getElementById('rest').open = true;
  };
  const here = countryHere();
  const countries = [
    ['auto', `지금 있는 나라 (${here ? COUNTRIES[here].name : '공휴일 정보 없음'})`],
    ...Object.entries(COUNTRIES).map(([code, { name }]) => [code, name]),
  ];
  const picker = make(
    'select',
    { id: 'country', onchange: () => change({ c: countries[picker.selectedIndex][0] }) },
    ...countries.map(([code, name]) => make('option', { selected: code === c }, name)),
  );
  const names = [...'월화수목금토일'].filter((_, slot) => days.includes(slot)).join('·');
  return make(
    'details',
    { className: 'lim', id: 'rest' },
    make(
      'summary',
      {},
      '쉬는 날: ' + ([names, hol && '공휴일'].filter(Boolean).join(', ') || '없음'),
    ),
    make(
      'div',
      { className: 'row', role: 'group', 'aria-label': '쉬는 요일' },
      ...[...'월화수목금토일'].map((name, slot) =>
        toggle(name, days.includes(slot), () =>
          change({
            days: days.includes(slot) ? days.filter((at) => at !== slot) : [...days, slot].sort(),
          }),
        ),
      ),
    ),
    make(
      'div',
      { className: 'row' },
      toggle('공휴일에도 쉬기', hol, () => change({ hol: !hol })),
    ),
    make('label', { className: 'sub', htmlFor: 'country' }, '공휴일을 볼 나라'),
    picker,
    make(
      'p',
      { className: 'sub' },
      '오늘부터 적용되고 지난 기록은 그대로예요. 공휴일은 쉬지 않아도 달력에 나와요.',
    ),
  );
}

// 대화 목록을 챕터마다(챕터가 없으면 주마다) 접어서 보여 준다. 지금 공부하는 묶음만 펼쳐 둔다
function dialogueList(makeRow) {
  const now = todayDialogue() || startedDialogues().at(-1) || pack.dialogues[0];
  const groups = pack.dialogues[0].chapter
    ? byChapter(pack.dialogues).map(({ title, group }) => ({ title: title + ' ·', group }))
    : weekGroups().map((group, index) => ({ title: `${index + 1}주차 · 배운 대화`, group }));
  const folds = groups.map(({ title, group }) =>
    make(
      'details',
      { className: 'lim', open: group.includes(now) },
      make(
        'summary',
        {},
        `${title} ${group.filter((dialogue) => progress[dialogue.id]).length} / ${group.length}`,
      ),
      make('ul', { className: 'lines' }, ...group.map(makeRow)),
    ),
  );
  return make('div', { className: 'panel fold' }, ...folds);
}

// 대화 목록의 한 줄
const dialogueRow = (dialogue, note, open) => {
  const row = button('', open);
  row.append(make('strong', {}, dialogueName(dialogue)), make('small', {}, note));
  return make(
    'li',
    { className: progress[dialogue.id] ? 'had' : dialogue === todayDialogue() ? 'now' : '' },
    row,
  );
};

// 한 줄에 "배우는 중 · 3 / 6문장" 같은 진도를 붙인다
function progressRow(dialogue) {
  const mine = allCards().filter((item) => item.line.dialogue === dialogue);
  const learnedCount = mine.filter((item) => item.state.s === 2).length;
  return dialogueRow(
    dialogue,
    !mine.length
      ? dialogue === todayDialogue()
        ? '오늘 배울 대화'
        : '아직 안 배움'
      : learnedCount < mine.length
        ? `배우는 중 · ${learnedCount} / ${mine.length}문장`
        : '배움 · ' +
          nextText(
            mine.find(isDue) ||
              mine.reduce((first, second) => (first.state.d <= second.state.d ? first : second)),
          ),
    () => lesson(dialogue, home),
  );
}
