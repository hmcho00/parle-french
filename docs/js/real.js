// "실전 말하기" 탭: 실제로 겪은 일을 영어로 설명하는 연습. 한국어 키워드만 보고 말한 뒤 고친 문장과 비교한다
//
// 프랑스어를 고르든 영어를 고르든 같은 내용이 나온다. 그래서 다른 자료와 달리 이름 앞에 fr-이나 en-을 붙이지 않는다.
// 저장된 자료: talk/real-<저장한 시각> { text 붙여 넣은 글 그대로, made 저장한 날, p 마지막으로 연습한 날, t 마지막으로 바꾼 시각 }
// CSV에서 온 것은 이름이 talk/real-<날짜>-<주제>이고, csv에 처음 붙여 넣은 줄이 그대로 있다. 같은 파일을 다시 붙여 넣어도 겹치지 않게 하려는 것이다
// 지운 것은 text가 빈 글이다. 문서를 없애면 다른 기기에 남은 것이 다시 올라와서, 빈 글로 남겨 둔다

const REAL_KEY = 'fr-talk-real'; // 로그아웃할 때 함께 지워지도록 fr-talk로 시작한다
const REAL_VOICE = 'en-US';
const realItems = {};

// 붙여 넣을 글의 모양. 빈 칸에 예시로도 보여 준다
const REAL_EXAMPLE = `제목: 늦은 버스
키워드: 버스 / 늦음 / 전화
고친 문장: The bus was late, so I called my friend.
표현: be late (늦다) / so I called (그래서 전화했다)`;

// CSV 한 줄: 날짜, 주제, 종류(문장이나 표현), 한국어, 영어(B2), 고친 문장, 내가 쓴 문장
const isSheet = (text) => /^\uFEFF?(날짜|\d{4}-\d\d-\d\d)[,\t]/.test(text);

// CSV를 줄과 칸으로 나눈다. 큰따옴표 안의 쉼표와 줄바꿈은 글자로 보고, ""는 큰따옴표 하나다.
// 표 앱에서 복사하면 쉼표 대신 탭이 들어 있다
const readCells = (text) => {
  const separator = /^[^,\t]*\t/.test(text) ? '\t' : ',';
  const rows = [['']];
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const letter = text[i];
    const row = rows.at(-1);
    if (quoted && letter === '"' && text[i + 1] === '"') {
      row[row.length - 1] += '"';
      i++;
    } else if (letter === '"' && (quoted || row.at(-1) === '')) {
      quoted = !quoted;
    } else if (!quoted && letter === separator) {
      row.push('');
    } else if (!quoted && letter === '\n') {
      rows.push(['']);
    } else if (letter !== '\r') {
      row[row.length - 1] += letter;
    }
  }
  return rows.map((row) => row.map((cell) => cell.trim())).filter((row) => row.some(Boolean));
};

// 칸들을 다시 CSV 한 줄로 만든다
const writeCells = (cells) =>
  cells.map((cell) => (/[",\n]/.test(cell) ? `"${cell.replaceAll('"', '""')}"` : cell)).join(',');

// CSV의 줄을 쓰기 쉽게 이름을 붙인다. 제목 줄은 빼고, 읽을 수 없는 줄은 bad에 센다
const readSheet = (text) => {
  const rows = [];
  let bad = 0;
  for (const cells of readCells(text.replace(/^\uFEFF/, ''))) {
    const [date, topic, kind, ko, model, fixed] = cells;
    const en = model || fixed;
    // 내 말을 고친 문장. 비어 있거나 영어(B2)와 같으면 한 번만 보여 준다
    const mine = fixed && fixed !== en ? fixed : '';
    if (date === '날짜') {
      continue;
    }
    if (/^\d{4}-\d\d-\d\d$/.test(date) && ['문장', '표현'].includes(kind) && ko && en) {
      rows.push({ date, topic, kind, ko, en, mine, line: writeCells(cells) });
    } else {
      bad++;
    }
  }
  return { rows, bad };
};

// CSV로 저장된 이야기 하나를 화면에 쓸 모양으로 바꾼다. 키워드 자리에는 한국어 문장이 나온다
const readSheetStory = (text) => {
  const { rows } = readSheet(text);
  const sentences = rows.filter((row) => row.kind === '문장');
  return {
    title: sentences[0]?.topic || sentences[0]?.ko || '',
    keywords: sentences.map((row) => row.ko),
    answer: sentences.map((row) => row.en).join('\n'),
    pairs: sentences.map(({ en, mine }) => ({ en, mine })),
    phrases: rows.filter((row) => row.kind === '표현').map(({ en, ko }) => ({ en, ko })),
  };
};

// CSV를 이야기로 나눠 저장하고, 무엇을 했는지 알려 준다. 날짜와 주제가 같은 문장이 이야기 하나다.
// 표현은 주제가 달라서 날짜가 같은 이야기마다 붙인다
function importSheet(text) {
  const { rows, bad } = readSheet(text);
  const stories = new Map();
  for (const row of rows.filter(({ kind }) => kind === '문장')) {
    const id = `real-${row.date}-${row.topic.replaceAll('/', '_')}`; // 문서 이름에는 /를 쓸 수 없다
    stories.set(id, [...(stories.get(id) ?? []), row]);
  }
  const dates = new Set([...stories.values()].map(([{ date }]) => date));
  const alone = rows.filter((row) => row.kind === '표현' && !dates.has(row.date)).length;
  const saved = [];
  let erased = 0;
  for (const [id, sentences] of stories) {
    const { date } = sentences[0];
    const phrases = rows.filter((row) => row.kind === '표현' && row.date === date);
    const csv = [...sentences, ...phrases].map((row) => row.line).join('\n');
    const old = realItems[id];
    // 파일을 통째로 다시 붙여 넣어도 지운 것은 돌아오지 않는다. 그것 하나만 붙여 넣으면 다시 저장한다
    if (old && !old.text && stories.size > 1) {
      erased++;
    } else if (!old?.text || old.csv !== csv) {
      // 파일에서 바뀐 것만 저장한다. 그래서 앱에서 고친 글은 파일이 그대로면 남는다
      saveReal(id, { text: csv, csv, made: Date.parse(date) / DAY });
      saved.push(id);
    }
  }
  const notes = [
    saved.length ? `${saved.length}개를 저장했어요.` : '새로 저장할 것이 없어요.',
    erased && `전에 지운 ${erased}개는 넣지 않았어요.`,
    alone && `같은 날짜의 문장이 없는 표현 ${alone}개는 넣지 못했어요.`,
    bad && `${bad}줄은 읽지 못했어요.`,
  ];
  return { found: stories.size, message: notes.filter(Boolean).join(' ') };
}

// 붙여 넣은 글을 제목, 키워드, 문장, 표현으로 나눈다
const readReal = (text) => {
  if (isSheet(text)) {
    return readSheetStory(text);
  }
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
    pairs: [{ en: found['고친 문장'], mine: '' }],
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
    .sort((a, b) => realItems[b].made - realItems[a].made || (a < b ? 1 : -1));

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
    cat(),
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
      '글을 통째로 붙여 넣으세요. ‘키워드:’와 ‘고친 문장:’은 꼭 있어야 하고, 여러 개는 빈칸과 함께 / 로 나눠요. sentences.csv는 파일 내용을 그대로 붙여 넣어도 돼요.',
    ),
    box,
    button(
      '저장',
      () => {
        const text = box.value.trim();
        if (!id && isSheet(text)) {
          const { found, message } = importSheet(text);
          if (found) {
            real();
          }
          return msg(message);
        }
        const { keywords, answer } = readReal(text);
        if (isSheet(text) && !answer) {
          return msg('종류가 ‘문장’인 줄이 하나는 있어야 해요.');
        }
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
  const { title, keywords, answer, pairs, phrases } = readReal(realItems[id].text);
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
    make(
      'div',
      { className: 'mine', id: 'realEnglish' },
      // 고친 문장이 따로 있으면 문장마다 둘을 이름과 함께 나란히 보여 준다
      ...pairs.flatMap(({ en, mine }) =>
        mine
          ? [
              make('p', {}, make('small', {}, '고친 문장'), make('span', { lang: 'en' }, mine)),
              make('p', {}, make('small', {}, '영어(B2)'), make('span', { lang: 'en' }, en)),
            ]
          : [make('p', { lang: 'en' }, en)],
      ),
    ),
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
    make('p', { className: 'sub' }, '한국어만 보고 영어로 말해 보세요. 똑같지 않아도 돼요.'),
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
