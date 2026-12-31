// 학습 카드: 한국어 보고 말하기, 녹음, 답 보기, 막힘·버벅·술술

// 카드를 앞뒤로 넘기기: passedCards 지나온 카드, returnedCards 되돌아온 만큼 앞에 남은 카드
let passedCards = [];
let returnedCards = [];

// 지나온 카드를 다시 연다
const openCard = (entry) =>
  card(
    { line: entry.line, state: entry.was || progress[entry.line.dialogue.id].c[entry.line.id] },
    entry.was && entry,
  );

// 다음 카드로. 이전 버튼으로 되돌아와 있었으면 원래 있던 쪽으로 다시 간다
const goNext = () => (returnedCards.length ? openCard(returnedCards.pop()) : showNextCard());

// 다음에 할 문장을 골라 카드로 보여 준다. 순서: 시간이 된 배우는 중 문장, 복습, 새 문장. 없으면 첫 화면
function showNextCard() {
  const queued = queue();
  const now = Date.now();
  const next = queued.learning.find((item) => item.state.d <= now) || queued.review[0];
  if (next) {
    return card(next);
  }
  const newDialogue = mission === 'rev' ? null : newDialogueToday();
  if (newDialogue) {
    progress[newDialogue.id] = { day: today(), c: {} };
    newDialogue.lines.forEach(
      (line) => (progress[newDialogue.id].c[line.id] = { s: 0, k: 0, d: 0, v: 0, e: 2.5, t: 1 }),
    );
    saveProgress(newDialogue.id);
    return showNextCard();
  }
  const waiting = queued.unseen[0] || queued.learning[0];
  if (waiting) {
    return card(waiting);
  }
  home();
}

// 자주 틀리는 문장을 보여 주는 화면. 첫 화면에서 연다
function hardList() {
  discardRecording();
  stopSound();
  msg('');
  const hard = hardLines();
  const countText = (item) =>
    [item.missed && `막힘 ${item.missed}번`, item.slow && `버벅 ${item.slow}번`]
      .filter(Boolean)
      .join(' · ');
  show(
    make(
      'div',
      { className: 'top' },
      make('h1', {}, '자주 틀리는 문장'),
      button('첫 화면', home, { id: 'back' }),
    ),
    button(
      '이것만 연습',
      () =>
        practise(
          hard.map((item) => item.line),
          hardList,
        ),
      {
        id: 'practise',
        className: 'main',
      },
    ),
    make(
      'p',
      { className: 'sub' },
      '연습해도 복습 날짜는 그대로예요. 복습에서 이틀 이어서 술술 하면 목록에서 빠져요.',
    ),
    make(
      'div',
      { className: 'panel', id: 'hard' },
      ...hard.map((item) =>
        make(
          'div',
          { className: 'then' },
          make('b', {}, item.line.ko),
          make('small', {}, countText(item)),
        ),
      ),
    ),
  );
  tab('mis');
  scrollTo(0, 0);
}

// 고른 문장만 연습한다. 술술이 나온 문장은 빠지고, 막힘과 버벅은 맨 뒤로 가서 다시 나온다.
// 연습이라서 복습 날짜와 학습 기록은 바꾸지 않는다. 아직 안 배운 대화면 state가 없다. 다 하거나 그만하면 done으로 간다
function practise(lines, done, total = lines.length) {
  if (!lines.length) {
    done();
    return msg('고른 문장을 모두 술술 말했어요!');
  }
  const [line, ...others] = lines;
  card({ line, state: progress[line.dialogue.id]?.c[line.id] }, null, {
    left: lines.length,
    total,
    stop: done,
    next: (rating) => practise(rating === 2 ? others : [...others, line], done, total),
  });
}

// 학습 카드 한 장. 한국어를 보고 말하고, 녹음하고, 답을 확인하고, 막힘·버벅·술술을 고른다.
// earlier: 이미 평가한 카드로 되돌아왔을 때만 있다. 평가하기 전 상태(was)와 고른 평가(rating)가 들어 있어서,
// 평가를 바꾸면 그 전 상태에서 다시 계산한다.
// practice: practise()에서 열었을 때만 있다. 남은 문장 수, 그만할 때 갈 곳(stop), 평가한 뒤에 할 일(next)이 들어 있다
function card({ line, state }, earlier, practice) {
  discardRecording();
  stopSound();
  looping = false;
  // 마이크를 허용하느라 페이지가 다시 열리면 이 카드로 돌아온다. 연습은 미션이 아니라서 돌아오지 않는다
  currentPlace = practice ? null : line.id;
  // 지금 카드의 상태. 이 값들이 바뀌면 draw()가 버튼 글자와 색을 다시 그린다
  let alternating = false; // 번갈아 듣는 중
  let hearing = false; // 내 녹음을 듣는 중
  let answerOpen = !!earlier;
  let rating = earlier ? earlier.rating : null;
  let mode = 'idle'; // 녹음: idle 안 함, wait 준비 중, live 녹음 중, done 끝남, off 마이크 안 됨
  const queued = queue();
  const previousLine = line.dialogue.lines[line.index - 1];
  const counts = make(
    'div',
    { className: 'count' },
    ...(practice
      ? [['남은 문장', practice.left]]
      : [
          ['새 문장', queued.unseen.length + queued.learning.length],
          ['복습', queued.review.length],
        ]
    ).map(([label, btn]) => make('span', {}, label + ' ', make('b', {}, String(btn)))),
    button('그만하기', practice ? practice.stop : home),
  );
  const answerButton = button(
    `답 보기 (${language.name})`,
    () => {
      // 처음 열 때는 설정에 따라 소리를 내고, 열린 문장을 누르면 언제나 소리를 낸다
      const opening = !answerOpen;
      if (opening) {
        answerOpen = true;
        stopRecording();
      }
      if (!opening || autoSound) {
        playOriginal();
      }
      draw();
    },
    { className: 'ans', id: 'ans' },
  );
  const autoSoundButton = button(
    '',
    () => {
      setAutoSound(!autoSound);
      draw();
    },
    { className: 'auto', id: 'auto' },
  );
  const playOriginal = () => {
    alternating = hearing = false;
    playSentence(line, { rate: speed, rep: looping });
  };
  const speedButtons = SPEEDS.map((value) =>
    button(speedText(value), () => {
      speed = value;
      if (answerOpen && autoSound) {
        playOriginal();
      }
      draw();
    }),
  );
  const loopButton = button('무한 반복', () => {
    looping = !looping;
    alternating = hearing = false;
    looping ? playOriginal() : stopSound();
    draw();
  });
  const recordButton = button(
    '',
    () =>
      mode === 'live'
        ? stopRecording()
        : ((alternating = hearing = false), startRecording(onRecording)),
    {
      id: 'rec',
    },
  );
  const hearMine = () => {
    looping = alternating = false;
    hearing = !hearing;
    hearing
      ? play(myRecording, {
          then: () => {
            hearing = false;
            draw();
          },
        })
      : stopSound();
    draw();
  };
  let hearWhenDone = false;
  const listenButton = button(
    '듣기',
    () => {
      if (mode === 'live') {
        hearWhenDone = true;
        stopRecording();
      } else {
        hearMine();
      }
    },
    { id: 'my' },
  );
  const alternateButton = button(
    '번갈아 듣기',
    () => {
      looping = hearing = false;
      alternating = !alternating;
      // 원본과 내 녹음을 한 번씩만 들려주고 멈춘다. 재생 중에 다시 누르면 멈춘다
      if (alternating) {
        playSentence(line, {
          rate: speed,
          then: () =>
            play(myRecording, {
              then: () => {
                alternating = false;
                draw();
              },
            }),
        });
      } else {
        stopSound();
      }
      draw();
    },
    { id: 'ab' },
  );
  const ratingButtons = ['막힘', '버벅', '술술'].map((text, number) =>
    button('', () => {
      rating = number;
      msg('');
      if (!answerOpen) {
        answerButton.click();
      } else {
        draw();
      }
    }),
  );
  // 녹음하고 막힘, 버벅, 술술까지 골라야 넘어간다. 마이크를 쓸 수 없으면 녹음은 건너뛴다. 되돌아온 카드는 이미 한 것이고,
  // 자주 틀리는 문장 연습은 같은 문장이 여러 번 나와서 녹음을 꼭 하지 않아도 된다
  const missing = () =>
    [
      !earlier && !practice && !micBlocked && !myRecording && mode !== 'live' && '녹음',
      rating === null && '난이도',
    ].filter(Boolean);
  const nextButton = button(
    '다음 ›',
    () => {
      const lacking = missing();
      if (lacking.length) {
        return msg(
          {
            녹음: '먼저 녹음을 눌러 말해 주세요.',
            난이도: '막힘, 버벅, 술술 중에서 하나를 골라 주세요.',
            '녹음,난이도': '먼저 녹음하고, 막힘, 버벅, 술술 중에서 하나를 골라 주세요.',
          }[lacking],
        );
      }
      msg('');
      if (practice) {
        return practice.next(rating);
      }
      passedCards = passedCards.filter((entry) => entry.line !== line);
      if (earlier?.rating !== rating) {
        const saved = progress[line.dialogue.id];
        if (isTodayDialogue(line.dialogue) && saved.day < today()) {
          saved.on = today();
        }
        const was = earlier ? state : (saved.c[line.id] ?? state);
        saved.c[line.id] = nextState(was, rating);
        saveProgress(line.dialogue.id);
        recordRating(line.id, rating, earlier?.rating);
        passedCards.push({ line, was, rating });
      } else {
        passedCards.push(earlier);
      }
      goNext();
    },
    { id: 'next' },
  );
  const previousButton = button(
    '‹ 이전',
    () => {
      msg('');
      returnedCards.push(earlier || { line });
      openCard(passedCards.pop());
    },
    { id: 'prev', 'aria-label': '이전 카드', disabled: !!practice || !passedCards.length },
  );
  const soonText = (nextOne) => whenText(nextOne, line.dialogue);
  const onRecording = (newMode) => {
    mode = newMode;
    draw();
    if (newMode === 'done' && hearWhenDone) {
      hearWhenDone = false;
      hearMine();
    }
  };
  // 고른 평가에 따라 표정이 바뀌는 친구
  const petPlace = make('div', { className: 'face' });
  function draw() {
    petPlace.replaceChildren(pet(['stuck', 'slow', 'happy'][rating] ?? 'calm'));
    answerButton.replaceChildren(
      ...(answerOpen
        ? [
            make('b', { lang: languageCode }, line.fr),
            autoSound ? '누르면 다시 들려요' : '누르면 들려요',
          ]
        : [`답 보기 (${language.name})`]),
    );
    autoSoundButton.toggleAttribute('data-off', !autoSound);
    autoSoundButton.title = autoSound ? '답 볼 때 소리 켜짐' : '답 볼 때 소리 꺼짐';
    autoSoundButton.setAttribute('aria-label', autoSoundButton.title);
    speedButtons.forEach((btn, index) =>
      btn.setAttribute('aria-pressed', String(SPEEDS[index] === speed)),
    );
    loopButton.disabled = !answerOpen;
    loopButton.className = looping ? 'main' : '';
    loopButton.textContent = looping ? '반복 끄기' : '무한 반복';
    loopButton.setAttribute('aria-pressed', String(looping));
    recordButton.textContent = { wait: '준비 중…', live: '멈추기' }[mode] || '녹음';
    recordButton.disabled = mode === 'wait';
    recordButton.className = mode === 'live' ? 'rec' : '';
    listenButton.disabled = (mode !== 'live' && !myRecording) || mode === 'wait';
    listenButton.textContent = mode === 'live' ? '멈추고 듣기' : hearing ? '멈추기' : '듣기';
    listenButton.className = hearing ? 'on' : '';
    alternateButton.className = alternating ? 'main' : '';
    alternateButton.textContent = alternating ? '듣는 중 (멈추기)' : '번갈아 듣기';
    alternateButton.disabled = !myRecording || !answerOpen || mode === 'live';
    ratingButtons.forEach((btn, number) => {
      btn.className = 'p' + number;
      btn.setAttribute('aria-pressed', rating === number);
      btn.replaceChildren(
        ['막힘', '버벅', '술술'][number],
        make(
          'small',
          {},
          practice ? ['한 번 더', '한 번 더', '끝'][number] : soonText(nextState(state, number)),
        ),
      );
    });
    nextButton.className = missing().length ? '' : 'main';
  }
  // 화면에 나오는 순서: 남은 수, 제목, 한국어와 답, 속도, 녹음, 평가, 이전과 다음
  show(
    counts,
    make(
      'div',
      { className: 'sub ttl' },
      petPlace,
      make('span', {}, dialogueName(line.dialogue)),
      make(
        'b',
        { id: 'number' },
        practice ? `${practice.total - practice.left + 1}/${practice.total}` : cardNumber(line),
      ),
    ),
    make(
      'div',
      { className: 'box say' },
      make(
        'div',
        { className: 'ko' },
        make('small', {}, previousLine ? `앞 문장: ${previousLine.ko}` : '첫 문장'),
        line.ko,
      ),
      answerButton,
      autoSoundButton,
    ),
    make(
      'div',
      { className: 'spd' },
      make('div', { className: 'seg', role: 'group', 'aria-label': '속도' }, ...speedButtons),
      loopButton,
    ),
    make('div', { className: 'row' }, recordButton, listenButton, alternateButton),
    make('div', { className: 'row g' }, ...ratingButtons),
    make('p', { className: 'sub rule' }, '멈추지 않고 답과 같은 뜻으로 말했으면 술술이에요.'),
    make('div', { className: 'row nav' }, previousButton, nextButton),
  );
  tab('mis');
  draw();
}
