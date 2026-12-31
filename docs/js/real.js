// "실전 말하기" 탭: 실제로 겪은 일을 영어로 설명하는 연습. 한국어 키워드만 보고 말한 뒤 고친 문장과 비교한다
//
// 프랑스어를 고르든 영어를 고르든 같은 내용이 나온다. 그래서 다른 자료와 달리 이름 앞에 fr-이나 en-을 붙이지 않는다.
// 저장된 자료: talk/real-<저장한 시각> { text 붙여 넣은 글 그대로, made 저장한 날, p 마지막으로 연습한 날, t 마지막으로 바꾼 시각 }
// 지운 것은 text가 빈 글이다. 문서를 없애면 다른 기기에 남은 것이 다시 올라와서, 빈 글로 남겨 둔다

const REAL_KEY = 'fr-talk-real'; // 로그아웃할 때 함께 지워지도록 fr-talk로 시작한다
const REAL_VOICE = 'en-US';
const realItems = {};

// 붙여 넣을 글의 모양. 빈 칸에 예시로도 보여 준다
const REAL_EXAMPLE = `제목: 늦은 버스
키워드: 버스 / 늦음 / 전화
고친 문장: The bus was late, so I called my friend.
표현: be late (늦다) / so I called (그래서 전화했다)`;

// 붙여 넣은 글을 제목, 키워드, 문장, 표현으로 나눈다
const readReal = (text) => {
  const found = { 제목: '', 키워드: '', '고친 문장': '', 표현: '' };
  let label = '제목'; // 이름표가 없는 첫 줄은 제목으로 본다
  for (const line of text.split('\n')) {
    const clean = line
      .replace(/\*\*/g, '')
      .replace(/^\s*[-•*]\s+/, '')
      .trim();
    const match = /^(제목|키워드|고친 문장|표현)\s*[:：]\s*(.*)$/.exec(clean);
    if (match) {
      label = match[1];
    }
    const value = match ? match[2] : clean;
    if (value) {
      found[label] += (found[label] ? '\n' : '') + value;
    }
  }
  // 줄을 바꾸거나 " / "로 나눈다. /var/www 같은 경로는 빈칸이 없어서 나뉘지 않는다
  const split = (value) => value.split(/\n|\s+\/\s+/).filter(Boolean);
  const keywords = split(found['키워드']);
  return {
    title: found['제목'].split('\n')[0] || keywords[0] || '',
    keywords,
    answer: found['고친 문장'],
    // "due to ___ (~ 때문에)"를 영어와 한국어 뜻으로 나눈다
    phrases: split(found['표현']).map((phrase) => {
      const match = /^(.+?)\s*\(([^()]*[가-힣][^()]*)\)$/.exec(phrase);
      return match ? { en: match[1], ko: match[2] } : { en: phrase, ko: '' };
    }),
  };
};

// 지우지 않은 것만, 새로 저장한 것부터
const realList = () =>
  Object.keys(realItems)
    .filter((id) => realItems[id].text)
    .sort()
    .reverse();

// 오늘 연습할 것: 연습한 지 가장 오래된 것. 한 번도 안 한 것이 먼저다. 오늘 하나라도 했으면 없다
const realToday = () => {
  const lastDay = (id) => realItems[id].p ?? 0;
  const ids = realList();
  return ids.some((id) => lastDay(id) === today())
    ? null
    : ids.reverse().sort((a, b) => lastDay(a) - lastDay(b))[0];
};

const keepReal = () => {
  try {
    localStorage.setItem(REAL_KEY, JSON.stringify(realItems));
  } catch {}
};

// 이 기기의 것을 온라인으로 보낸다
const sendReal = (id) => {
  if (!sharedDb) {
    return;
  }
  const copy = { ...realItems[id] };
  saveQueue = saveQueue
    .then(() => sharedDb.doc('talk/' + id).set(copy))
    .catch(() =>
      msg('온라인에 저장하지 못했어요. 이 기기에는 저장됐고, 다음에 열 때 다시 보내요.'),
    );
};

// 바꾼 것(change)을 이 기기와 온라인에 모두 저장한다
const saveReal = (id, change) => {
  realItems[id] = { ...realItems[id], ...change, t: Date.now() };
  keepReal();
  sendReal(id);
};

// 저장된 것을 읽는다. 두 기기의 것이 다르면 나중에 바꾼 것을 쓰고, 온라인에 없는 것은 보낸다
async function loadReal() {
  const merge = (id, incoming) => {
    if (!realItems[id] || incoming.t > realItems[id].t) {
      realItems[id] = incoming;
    }
  };
  try {
    const saved = JSON.parse(localStorage.getItem(REAL_KEY) || '{}');
    for (const id in saved) {
      merge(id, saved[id]);
    }
  } catch {}
  if (!sharedDb) {
    return;
  }
  try {
    const online = {};
    for (const doc of (await sharedDb.collection('talk').get()).docs) {
      if (doc.id.startsWith('real-')) {
        online[doc.id] = doc.data();
        merge(doc.id, doc.data());
      }
    }
    keepReal();
    for (const id in realItems) {
      if (!online[id] || online[id].t < realItems[id].t) {
        sendReal(id);
      }
    }
  } catch {}
}

// 탭의 첫 화면: 오늘 연습할 것 하나와 저장한 목록
function real() {
  discardRecording();
  stopSound();
  const ids = realList();
  const next = realToday();
  const savedToday = ids.some((id) => realItems[id].made === today());
  const nextButton = next && button('', () => realPractice(next), { id: 'realNext' });
  nextButton?.append(
    make('small', {}, '오늘 연습할 것'),
    make('strong', {}, readReal(realItems[next].text).title),
    make('span', {}, '말해 보기'),
  );
  show(
    make('h1', {}, '실전 말하기'),
    make(
      'p',
      { className: 'sub' },
      '실제로 해 본 일을 한국어 키워드만 보고 영어로 말해요. 하루에 하나면 충분해요.',
    ),
    nextButton ? make('div', { className: 'mis' }, nextButton) : null,
    ids.length && !next ? make('p', { id: 'realDone' }, '오늘 연습했어요 ✓') : null,
    button(savedToday ? '하나 더 저장하기' : '오늘 것 저장하기', () => realEdit(), {
      id: 'realAdd',
      className: savedToday || next ? '' : 'main',
    }),
    ids.length ? make('h2', { className: 'wk' }, `저장한 것 ${ids.length}`) : null,
    make(
      'ul',
      { className: 'lines' },
      ...ids.map((id) => {
        const { text, made, p } = realItems[id];
        const row = button('', () => realPractice(id));
        row.append(
          make('strong', {}, readReal(text).title),
          make(
            'small',
            {},
            `${shortDate(made)} 저장 · ${p ? shortDate(p) + ' 연습' : '아직 연습 안 함'}`,
          ),
        );
        return make('li', { className: p ? 'had' : '' }, row);
      }),
    ),
  );
  tab('real');
}

// 새로 저장하거나(id 없음) 고치는 화면. 글을 통째로 붙여 넣으면 앱이 나눈다
function realEdit(id) {
  discardRecording();
  stopSound();
  msg('');
  const back = () => (id ? realPractice(id) : real());
  const box = make('textarea', {
    id: 'realText',
    rows: 12,
    placeholder: REAL_EXAMPLE,
    'aria-label': '저장할 글',
    value: id ? realItems[id].text : '',
  });
  let sure = false;
  const eraseButton = button(
    '지우기',
    () => {
      if (!sure) {
        sure = true;
        eraseButton.textContent = '정말 지울까요? 한 번 더 누르세요';
        return;
      }
      saveReal(id, { text: '' });
      real();
    },
    { className: 'quiet', id: 'realErase' },
  );
  show(
    button('돌아가기', back, { id: 'home' }),
    make('h1', {}, id ? '고치기' : '오늘 것 저장하기'),
    make(
      'p',
      { className: 'sub' },
      '글을 통째로 붙여 넣으세요. ‘키워드:’와 ‘고친 문장:’은 꼭 있어야 하고, 여러 개는 빈칸과 함께 / 로 나눠요.',
    ),
    box,
    button(
      '저장',
      () => {
        const text = box.value.trim();
        const { keywords, answer } = readReal(text);
        if (!keywords.length || !answer) {
          return msg(
            `‘${keywords.length ? '고친 문장' : '키워드'}:’으로 시작하는 줄을 넣어 주세요.`,
          );
        }
        msg('');
        const savedId = id ?? 'real-' + Date.now();
        saveReal(savedId, id ? { text } : { text, made: today() });
        realPractice(savedId);
      },
      { className: 'main', id: 'realSave' },
    ),
    id ? eraseButton : null,
  );
  tab('real');
}

// 하나를 연습하는 화면: 키워드를 보고 녹음하고, 답을 열어 비교하고, 표현을 익힌다
function realPractice(id) {
  discardRecording();
  stopSound();
  msg('');
  currentPlace = id; // 마이크를 허용하느라 페이지가 다시 열리면 여기로 돌아온다
  const { title, keywords, answer, phrases } = readReal(realItems[id].text);
  let mode = 'idle'; // 녹음: idle 안 함, wait 준비 중, live 녹음 중, done 끝남, off 마이크 안 됨
  let playing = ''; // 지금 나는 소리: mine 내 녹음, answer 고친 문장
  const recordButton = button(
    '',
    () => {
      if (mode === 'live') {
        return stopRecording();
      }
      playing = '';
      startRecording((newMode) => {
        mode = newMode;
        draw();
      });
    },
    { id: 'rec' },
  );
  // 소리를 트는 버튼. 다시 누르면 멈춘다
  const soundButton = (name, start, props) =>
    button(
      '',
      () => {
        if (playing === name) {
          playing = '';
          stopSound();
          return draw();
        }
        playing = name;
        start(() => {
          // 다른 소리로 바꾼 뒤에 늦게 온 "끝났다"는 소식은 무시한다
          if (playing === name) {
            playing = '';
            draw();
          }
        });
        draw();
      },
      props,
    );
  const listenButton = soundButton('mine', (then) => play(myRecording, { then }), { id: 'my' });
  const readButton = soundButton('answer', (then) => readAloud(answer, then, speed, REAL_VOICE), {
    id: 'realRead',
  });
  const answerBox = make(
    'div',
    { id: 'realAnswer', hidden: true },
    make('p', { className: 'mine', lang: 'en' }, answer),
    readButton,
  );
  const answerButton = button(
    '',
    () => {
      answerBox.hidden = !answerBox.hidden;
      if (mode === 'live') {
        stopRecording();
      }
      // 답까지 확인하면 오늘 연습한 것으로 센다. 마이크가 안 되는 곳에서도 할 수 있게 녹음은 따지지 않는다
      if (!answerBox.hidden && realItems[id].p !== today()) {
        saveReal(id, { p: today() });
      }
      if (answerBox.hidden && playing === 'answer') {
        playing = '';
        stopSound();
      }
      draw();
    },
    { id: 'realOpen' },
  );
  // 표현은 한국어만 보이고, 누르면 영어가 나온다. 뜻을 안 적은 표현은 영어가 바로 보인다
  const phraseLine = ({ en, ko }) => {
    const english = make('b', { lang: 'en', hidden: !!ko }, en);
    if (!ko) {
      return make('p', {}, english);
    }
    const btn = button(
      '',
      () => {
        english.hidden = !english.hidden;
        btn.setAttribute('aria-expanded', String(!english.hidden));
      },
      { 'aria-expanded': 'false' },
    );
    btn.append(make('span', {}, ko), english);
    return make('p', {}, btn);
  };
  function draw() {
    const busy = mode === 'live' || mode === 'wait';
    recordButton.textContent = { wait: '준비 중…', live: '멈추기' }[mode] || '녹음';
    recordButton.disabled = mode === 'wait';
    recordButton.className = mode === 'live' ? 'rec' : '';
    listenButton.disabled = !myRecording || busy;
    listenButton.textContent = playing === 'mine' ? '멈추기' : '듣기';
    listenButton.className = playing === 'mine' ? 'on' : '';
    readButton.disabled = busy;
    readButton.textContent = playing === 'answer' ? '■ 멈추기' : '🔊 답 듣기 (기계 발음)';
    answerButton.textContent = answerBox.hidden ? '답 보기' : '답 가리기';
    answerButton.setAttribute('aria-expanded', String(!answerBox.hidden));
  }
  show(
    button('돌아가기', real, { id: 'home' }),
    make('h1', {}, title),
    make('p', { className: 'sub' }, '키워드만 보고 영어로 말해 보세요. 똑같지 않아도 돼요.'),
    make(
      'div',
      { className: 'box' },
      make(
        'div',
        { className: 'ko', id: 'realKeys' },
        ...keywords.map((word) => make('div', {}, word)),
      ),
    ),
    make('div', { className: 'row' }, recordButton, listenButton),
    make('div', { className: 'row' }, answerButton),
    answerBox,
    phrases.length ? make('h2', { className: 'wk' }, '표현') : null,
    phrases.length ? make('p', { className: 'sub' }, '누르면 영어가 나와요.') : null,
    phrases.length
      ? make('div', { className: 'mine', id: 'realPhrases' }, ...phrases.map(phraseLine))
      : null,
    button('고치거나 지우기', () => realEdit(id), { className: 'quiet', id: 'realFix' }),
  );
  tab('real');
  draw();
  leaveScreen = () => {
    discardRecording();
    stopSound();
  };
}

// 마이크를 허용하느라 페이지가 다시 열렸으면 하던 것의 이름을 알려 준다. 5분이 지났으면 돌아가지 않는다
const realToReturn = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(PLACE_KEY));
    if (!saved?.id?.startsWith('real-')) {
      return null;
    }
    rememberPlace();
    return Date.now() - saved.t < 3e5 && realItems[saved.id]?.text ? saved.id : null;
  } catch {
    return null;
  }
};
