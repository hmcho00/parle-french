// "듣기·섀도잉" 탭: 대화 전체를 이어서 듣거나 한 문장씩 따라 말하기

// 듣기·섀도잉 탭: 오늘 대화가 먼저 나오고, 다른 대화로 바꿀 수 있다. 진도에는 영향이 없다
let listenDialogue = null;
let textView = 'ko'; // 앱을 열면 늘 한글만 보인다
const unchecked = new Set(); // 체크를 끈 문장의 id. 앱을 열면 늘 모두 체크되어 있다
let shuffled = false; // 문장을 섞어서 들려줄지. 앱을 열면 늘 대화 순서대로다

// 목록을 무작위로 섞는다: 뒤에서부터 한 칸씩, 그 앞의 아무 칸과 자리를 바꾼다
const shuffle = (list) => {
  const result = [...list];
  for (let last = result.length - 1; last > 0; last--) {
    const other = Math.floor(Math.random() * (last + 1));
    [result[last], result[other]] = [result[other], result[last]];
  }
  return result;
};

// 듣기 탭을 연다
function listen() {
  lesson(
    listenDialogue || todayDialogue() || startedDialogues().at(-1) || pack.dialogues[0],
    listen,
  );
}

// 여러 대화에서 고른 문장만 모아서 듣기 탭에 연다. 진도 평가에서 쓴다.
// 대화처럼 생긴 묶음을 만들어서 lesson이 그대로 보여 주게 한다. 다른 대화를 고르거나 탭을 다시 누르면 사라진다
function listenTo(title, lines) {
  lines.forEach(({ id }) => unchecked.delete(id));
  lesson({ t: title, lines, isPicked: true }, listen);
}

// 대화 하나를 보여 준다.
// 듣기·섀도잉 탭에서는 연습 단추까지, 오늘의 미션에서는 대화 내용만 나온다(문장을 누르면 그 문장은 들린다).
// only: 들을 문장. all 전체, 0 막힘, 1 버벅, 2 술술(마지막으로 공부한 날의 평가)
function lesson(dialogue, back, only = 'all') {
  discardRecording();
  stopSound();
  const ratings = lastRatings();
  const linesOf = (value) =>
    dialogue.lines.filter(({ id }) => value === 'all' || ratings[id] === value);
  const isListenTab = back === listen;
  const lines = shuffled && isListenTab ? shuffle(linesOf(only)) : linesOf(only);
  // 전체 듣기: 리스닝은 이어서, 섀도잉은 문장마다 따라 말할 시간을 두고 들려준다
  // 체크한 문장만 들려준다. 첫 화면에서 연 대화에는 체크박스가 없어서 모두 체크한 것으로 본다
  const isChecked = ({ id }) => !isListenTab || !unchecked.has(id);
  // from번째부터 찾아서 처음 나오는 체크한 문장의 자리. 없으면 -1
  const nextChecked = (from) =>
    lines.findIndex((sentence, number) => number >= from && isChecked(sentence));
  let runId = 0;
  let timer = 0;
  const stop = () => {
    runId++;
    clearTimeout(timer);
    stopSound();
    draw(-1);
  };
  const start = () => {
    let index = nextChecked(0);
    if (index < 0) {
      return msg('들을 문장을 하나는 체크해 주세요.');
    }
    msg('');
    const id = ++runId;
    stopSound();
    let count = 0;
    const playNext = () => {
      if (id !== runId) {
        return;
      }
      draw(index);
      const startedAt = Date.now();
      const sentence = lines[index];
      playSentence(sentence, {
        rate: speed,
        then: () => {
          if (id !== runId) {
            return;
          }
          // 기계 음성은 길이를 미리 알 수 없어서 읽는 데 걸린 시간으로 센다
          const length = sentence.a ? (audio.duration / speed) * 1000 : Date.now() - startedAt;
          const wait = shadowing ? length * 1.2 + 600 : 350;
          if (shadowing) {
            draw(index, true);
          }
          if (++count >= repeatCount) {
            count = 0;
            index = nextChecked(index + 1);
          }
          if (index < 0) {
            timer = setTimeout(() => id === runId && stop(), shadowing ? wait : 0);
            return;
          }
          timer = setTimeout(playNext, wait);
        },
      });
    };
    playNext();
  };
  const draw = (index, speaking) => {
    const isPlaying = index >= 0;
    playButton.setAttribute(
      'aria-label',
      isPlaying ? '멈추기' : shadowing ? '섀도잉 시작' : '리스닝 시작',
    );
    status.textContent = isPlaying
      ? `${speaking ? '따라 말하세요' : '듣는 중'} · ${lines.slice(0, index + 1).filter(isChecked).length} / ${lines.filter(isChecked).length}`
      : shadowing
        ? '한 문장씩 듣고 따라 말해요'
        : shuffled && isListenTab
          ? '섞은 순서로 이어서 들어요'
          : '처음부터 끝까지 이어서 들어요';
    status.classList.toggle('say', !!speaking);
    playButton.dataset.on = isPlaying ? 1 : '';
    app
      .querySelectorAll('.lines li')
      .forEach(
        (row, number) => (row.className = number === index ? (speaking ? 'had' : 'now') : ''),
      );
    if (isPlaying) {
      app.querySelectorAll('.lines li')[index].scrollIntoView({ block: 'nearest' });
    }
  };
  const playButton = button('', () => (playButton.dataset.on ? stop() : start()), { id: 'play' });
  const status = make('p', { id: 'tell' });
  const choices = (list, get, set) => {
    const mark = (value) =>
      buttons.forEach((btn, index) =>
        btn.setAttribute('aria-pressed', String(list[index][0] === value)),
      );
    const buttons = list.map(([value, text]) =>
      button(text, () => {
        set(value);
        mark(value);
      }),
    );
    mark(get);
    return buttons;
  };
  // 소리에 관한 것을 바꾸면 듣던 중에는 처음부터 다시 들려준다
  const restart = (change) => (value) => {
    change(value);
    playButton.dataset.on ? start() : draw(-1);
  };
  const choose = (name, list, get, set) => {
    const select = make(
      'select',
      { 'aria-label': name, onchange: () => set(list[select.selectedIndex][0]) },
      ...list.map(([value, text]) => make('option', { selected: value === get }, text)),
    );
    return make('label', {}, name, select);
  };
  const player = make(
    'div',
    { className: 'player' },
    make(
      'div',
      { className: 'seg mode', role: 'group', 'aria-label': '방식' },
      ...choices(
        [
          [false, '리스닝'],
          [true, '섀도잉'],
        ],
        shadowing,
        restart((value) => (shadowing = value)),
      ),
    ),
    make(
      'div',
      { className: 'deck' },
      choose(
        '반복',
        [1, 2, 3, 4, 5].map((value) => [value, value + '회']),
        repeatCount,
        restart((value) => (repeatCount = value)),
      ),
      playButton,
      choose(
        '속도',
        SPEEDS.map((value) => [value, speedText(value)]),
        speed,
        restart((value) => (speed = value)),
      ),
    ),
    status,
  );
  // 문장마다 체크박스 하나, 그 위에 한 번에 모두 켜고 끄는 체크박스 하나
  const checkboxes = lines.map((sentence) =>
    isListenTab
      ? make('input', {
          type: 'checkbox',
          'aria-label': sentence.ko,
          onchange: (event) => check([sentence], event.target.checked),
        })
      : null,
  );
  const checkAll = make('input', {
    type: 'checkbox',
    onchange: () => check(lines, checkAll.checked),
  });
  const checkCount = make('span', {});
  const check = (sentences, on) => {
    sentences.forEach(({ id }) => (on ? unchecked.delete(id) : unchecked.add(id)));
    msg('');
    drawChecks();
  };
  const drawChecks = () => {
    const count = lines.filter(isChecked).length;
    checkboxes.forEach((box, number) => box && (box.checked = isChecked(lines[number])));
    checkAll.checked = count === lines.length;
    checkAll.indeterminate = count > 0 && count < lines.length;
    checkCount.textContent = `전체 체크 · ${count} / ${lines.length}`;
  };
  drawChecks();
  const list = make(
    'ul',
    { className: 'lines' },
    ...lines.map((sentence, number) =>
      make(
        'li',
        {},
        checkboxes[number],
        button(
          '',
          () => {
            stop();
            playSentence(sentence, { rate: speed });
          },
          {},
        ),
      ),
    ),
  );
  const showText = (value) => (list.className = `lines v-${value}${isListenTab ? ' flat' : ''}`);
  const viewPicker = make(
    'div',
    { className: 'seg eye', role: 'group', 'aria-label': '글 보기' },
    ...choices(
      [
        ['ko', '한글만'],
        ['fr', language.name + '만'],
        ['all', '둘 다'],
      ],
      textView,
      (value) => {
        textView = value;
        showText(value);
      },
    ),
  );
  showText(textView);
  // 평가별로 몇 문장인지 보여 주고, 고른 것만 듣는다. 아직 공부하지 않은 대화에는 나오지 않는다
  const ratingPicker = make(
    'div',
    { className: 'seg eye', id: 'only', role: 'group', 'aria-label': '들을 문장' },
    ...[
      ['all', '전체'],
      [0, '막힘'],
      [1, '버벅'],
      [2, '술술'],
    ].map(([value, name]) =>
      button(
        `${name} ${linesOf(value).length}`,
        () => {
          stop();
          lesson(dialogue, back, value);
        },
        { 'aria-pressed': String(value === only), disabled: !linesOf(value).length },
      ),
    ),
  );
  const isRated = dialogue.lines.some(({ id }) => id in ratings);
  const shuffleButton = toggle('섞기', shuffled, () => {
    stop();
    shuffled = !shuffled;
    lesson(dialogue, back, only);
  });
  shuffleButton.id = 'shuffle';
  const dialoguePicker = isListenTab
    ? make(
        'select',
        {
          id: 'which',
          'aria-label': '대화 고르기',
          onchange: () => {
            listenDialogue = pack.dialogues[dialoguePicker.value];
            listen();
          },
        },
        dialogue.isPicked
          ? make('option', { selected: true }, `${dialogue.t} · ${dialogue.lines.length}문장`)
          : '',
        ...byChapter(pack.dialogues).flatMap(({ title, group }) => {
          const options = group.map((item) =>
            make(
              'option',
              { value: String(item.n), selected: item === dialogue },
              dialogueName(item) + (item === todayDialogue() ? ' (오늘)' : ''),
            ),
          );
          return title ? [make('optgroup', { label: title }, ...options)] : options;
        }),
      )
    : null;
  show(
    !isListenTab
      ? button(
          '돌아가기',
          () => {
            stop();
            back();
          },
          { id: 'list' },
        )
      : null,
    isListenTab
      ? make(
          'div',
          { className: 'choose' },
          make(
            'p',
            { className: 'sub' },
            dialogue.isPicked ? '진도 평가에서 고른 문장' : dialogueLabel(dialogue),
          ),
          pet(),
          dialoguePicker,
        )
      : make('p', { className: 'sub' }, dialogueLabel(dialogue)),
    isListenTab ? null : make('h1', {}, dialogue.t),
    isListenTab ? timerRow() : null,
    isListenTab ? player : null,
    // 듣고 따라 한 다음에는 안 보고 말해 본다. 연습이라서 복습 날짜와 진도 평가는 바꾸지 않는다
    isListenTab
      ? button(
          '카드로 연습하기',
          () => {
            const checked = lines.filter(isChecked);
            if (!checked.length) {
              return msg('연습할 문장을 하나는 체크해 주세요.');
            }
            stop();
            practise(checked, () => lesson(dialogue, back, only));
          },
          { id: 'practise', className: 'main' },
        )
      : null,
    isListenTab && isRated ? ratingPicker : null,
    isListenTab ? make('div', { className: 'spd' }, viewPicker, shuffleButton) : viewPicker,
    isListenTab ? make('label', { id: 'checkAll' }, checkAll, checkCount) : null,
    list,
    !isListenTab
      ? button(
          '듣기·섀도잉으로 연습',
          () => {
            listenDialogue = dialogue;
            listen();
          },
          { id: 'toListen' },
        )
      : null,
    !isListenTab && TALK[dialogue.id]
      ? button(
          "Let's have a talk" + (doneQuestions(dialogue) ? ' ✓' : ''),
          () => {
            stop();
            talk(dialogue, 0, () => lesson(dialogue, back));
          },
          { id: 'talk' },
        )
      : null,
  );
  draw(-1);
  tab(isListenTab ? 'ear' : 'mis');
  leaveScreen = stop;
  app.querySelectorAll('.lines button').forEach((btn, index) => {
    const sentence = lines[index];
    btn.append(
      make('small', {}, sentence.w),
      make('b', { lang: languageCode }, sentence.fr),
      make('span', {}, sentence.ko),
    );
    if (dialogue.isPicked) {
      btn.append(make('small', {}, dialogueName(sentence.dialogue)));
    }
    const item =
      progress[sentence.dialogue.id] && allCards().find((entry) => entry.line === sentence);
    if (item) {
      btn.append(make('small', {}, nextText(item)));
    }
  });
}
