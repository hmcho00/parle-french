// 진도와 학습 기록: 문장마다 어디까지 외웠는지, 날마다 무엇을 했는지 저장하고 온라인과 맞춘다
//
// 저장된 자료에서는 이름을 한 글자로 줄여 쓴다. 이미 저장된 진도를 계속 읽어야 해서 이 글자들은 바꾸면 안 된다.
//   progress['d01'] = { day: 배우기 시작한 날, on: 오늘로 이어진 날, c: { '01-01': 문장 상태, … } }
//   문장 상태의 s: 0 새 문장, 1 배우는 중, 2 복습, 3 다시 배우는 중
//             k: 배우는 단계(0은 1분, 1은 10분)   d: 다음에 나올 때(s가 1이나 3이면 시각, 2면 날짜)
//             v: 복습 간격(일)   e: 쉬움 정도(클수록 간격이 빨리 늘어남)   t: 마지막으로 평가한 시각
//   대화 파일의 문장: id 번호, w 말하는 사람, ko 한국어, fr 배우는 말(영어 파일에서도 이름은 fr), a 음성(없으면 기계 음성으로 읽는다)
//   대화 파일의 대화에 part가 있으면 교재의 어느 파트인지다(language.js의 PARTS)
//   대화 파일의 대화에 chapter(1), chapterName(챕터 이름), ref(책의 번호, 예: 1-3)가 있으면 책처럼 챕터로 묶어 보여 준다
//   대화 파일의 대화에는 talk(토크 질문)와 words(참고 단어)가 들어 있을 수 있다. 없으면 talk-data.js의 것을 쓴다

// 대화 파일(file)과 그중 지금 공부하는 대화들(dialogues). 파일을 고르기 전에는 null
let pack = null;

// 어느 말의 대화 파일인지. 처음에 만든 프랑스어 파일에는 적혀 있지 않다
const fileLanguage = (file) => file.lang ?? 'fr';

// 고른 파일이 지금 배우는 말의 진짜 대화 파일인지 확인한다
const isDialogueFile = (file) =>
  file &&
  file.app === 'fr-talk' &&
  fileLanguage(file) === languageCode &&
  Array.isArray(file.dialogues) &&
  file.dialogues.length &&
  file.dialogues.every(
    (dialogue) =>
      dialogue.id &&
      dialogue.lines?.length &&
      dialogue.lines.every((sentence) => sentence.id && sentence.ko && sentence.fr),
  );

// 대화 파일을 앱에서 쓸 수 있게 준비한다. 문장에 순서 번호를 붙인다
const setPack = (file) => {
  pack = { file, dialogues: [] };
  file.dialogues.forEach((dialogue) => {
    if (dialogue.talk) {
      TALK[dialogue.id] = dialogue.talk;
      WORDS[dialogue.id] = dialogue.words ?? [];
    }
    dialogue.lines.forEach((sentence, i) => {
      sentence.dialogue = dialogue;
      sentence.index = i;
    });
  });
  chooseDialogues();
};

// 켜 둔 파트의 대화만 골라 순서 번호를 다시 붙인다. 꺼 둔 대화는 진도를 지우지 않고 화면과 복습에서만 뺀다
const chooseDialogues = () => {
  const all = pack.file.dialogues;
  const chosen = all.filter((dialogue) => !dialogue.part || partsOn.includes(dialogue.part));
  // 켜 둔 파트가 이 파일에 하나도 없으면 빈 화면이 되지 않게 모두 보여 준다
  pack.dialogues = chosen.length ? chosen : all;
  pack.dialogues.forEach((dialogue, n) => {
    dialogue.n = n;
  });
  listenDialogue = null;
};

// 화면에 보이는 대화 번호. 책의 번호가 있으면 그것, 없으면 순서
const dialogueNumber = (dialogue) => dialogue.ref ?? String(dialogue.n + 1);

// 화면에 보이는 대화 이름. 예: "1-1 MS · 제목"이나 "1. 제목"
const dialogueName = (dialogue) =>
  dialogue.ref
    ? `${dialogue.ref} ${PARTS[dialogue.part]?.short ?? ''} · ${dialogue.t}`
    : `${dialogueNumber(dialogue)}. ${dialogue.t}`;

// 예: Chapter 1 · Introducing Yourself
const chapterTitle = (dialogue) => `Chapter ${dialogue.chapter} · ${dialogue.chapterName}`;

// 대화들을 챕터별로 묶는다. 챕터가 없는 파일이면 한 묶음이고 제목이 없다
const byChapter = (dialogues) => {
  const groups = new Map();
  for (const dialogue of dialogues) {
    const title = dialogue.chapter ? chapterTitle(dialogue) : '';
    groups.set(title, [...(groups.get(title) ?? []), dialogue]);
  }
  return [...groups].map(([title, group]) => ({ title, group }));
};

// 카드: s 상태(0 새 문장, 1 배우는 중, 2 복습, 3 다시 배우는 중) k 단계 d 다음(1,3은 시각, 2는 날짜) v 간격(일) e 쉬움 정도 t 마지막으로 표시한 시각
let progress = {};

// 미리 해 보는 중이면 잠시 빼 둔 진짜 진도, 아니면 null
let trial = null;

// 온라인 저장소. 연결되기 전에는 null
let db = null;

// 온라인 저장은 하나가 끝나야 다음 것을 한다. 순서가 뒤바뀌지 않게 줄을 세운다
let saveQueue = Promise.resolve();

// 이 기기에 진도를 저장할 때 쓰는 이름
const PROGRESS_KEY = deviceKey('progress');
let lastError = ''; // 마지막으로 연결하지 못한 이유

// 두 진도를 합친다. 문장마다 더 나중에 한 것이 남는다
const merge = (id, incoming) => {
  if (!incoming || !incoming.c) {
    return;
  }
  const saved = (progress[id] ??= { day: incoming.day, c: {} });
  saved.day = Math.min(saved.day, incoming.day);
  if (incoming.on > (saved.on || 0)) {
    saved.on = incoming.on;
  }
  for (const cardId in incoming.c) {
    if (!saved.c[cardId] || incoming.c[cardId].t > saved.c[cardId].t) {
      saved.c[cardId] = { ...incoming.c[cardId] };
    }
  }
};

// 진도를 이 기기에 저장한다
const keepProgress = () => {
  if (!trial) {
    try {
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
    } catch {}
  }
};

// 진도를 이 기기와 온라인에 모두 저장한다
const saveProgress = (id) => {
  keepProgress();
  if (!db || trial) {
    return;
  }
  saveQueue = saveQueue
    .then(() => db.doc('cards/' + id).set(JSON.parse(JSON.stringify(progress[id]))))
    .then(
      () => msg(''),
      () =>
        msg('진도를 온라인에 저장하지 못했어요. 이 기기에는 저장됐고, 다음에 열 때 다시 보내요.'),
    );
};

// 앱을 켤 때 저장된 진도를 읽는다. 이 기기 것을 먼저 읽고 온라인 것과 합친다
async function loadProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(PROGRESS_KEY) || '{}');
    for (const key in saved) {
      merge(key, saved[key]);
    }
  } catch {}
  try {
    mergeSettings(JSON.parse(localStorage.getItem(deviceKey('limit'))));
  } catch {}
  try {
    mergeRecords(JSON.parse(localStorage.getItem(deviceKey('log'))));
  } catch {}
  if (!window.cloud?.use) {
    return;
  }
  const store = await Promise.race([
    cloud.use('db').catch(() => null),
    new Promise((resolve) => setTimeout(resolve, 1e4, null)),
  ]);
  if (!store) {
    msg('진도를 다른 기기와 맞추지 못했어요. 지금은 이 기기에만 저장돼요.');
    return;
  }
  try {
    await connect(store);
  } catch (e) {
    lastError = e?.code || 'timeout';
    msg('온라인 진도를 아직 못 읽었어요. 이 기기에 저장하면서 계속 다시 연결해 볼게요.');
    retryConnect(store);
  }
}

// 연결이 될 때까지 뒤에서 다시 해 본다. 되면 그동안 이 기기에 저장한 진도까지 맞춘다
function retryConnect(store) {
  setTimeout(
    () =>
      trial
        ? retryConnect(store)
        : connect(store).then(
            async () => {
              if (!pack) {
                return location.reload();
              }
              await Promise.all([loadTalks(), checkUploaded()]);
              msg('진도를 온라인과 맞췄어요.');
              if (document.getElementById('all')) {
                home();
              }
            },
            (error) => {
              lastError = error?.code || 'timeout';
              retryConnect(store);
            },
          ),
    5e3,
  );
}

// 온라인 진도를 읽어 이 기기 것과 합치고, 이 기기에만 있던 것은 온라인으로 보낸다
async function connect(cloudStore) {
  const store = languageStore(cloudStore);
  const snapshot = await Promise.race([
    store.collection('cards').get(),
    new Promise((_, reject) => setTimeout(reject, 1e4)),
  ]);
  const online = {};
  snapshot.docs.forEach((doc) => {
    online[doc.id] = JSON.stringify(doc.data());
    merge(doc.id, doc.data());
    if (doc.id === 'settings') {
      mergeSettings(doc.data());
    }
    if (doc.id.startsWith('log-')) {
      mergeRecords(doc.data());
    }
  });
  db = store;
  keepProgress();
  for (const id of new Set(Object.keys(records).map((day) => recordId(+day)))) {
    const there = online[id] && JSON.parse(online[id]).days;
    const here = recordsOfMonth(id);
    if (
      !there ||
      Object.keys(here).some(
        (day) =>
          !there[day] ||
          ['n', 'v', 'a', 'l'].some((field) => here[day][field] && !there[day][field]) ||
          Object.keys(here[day].r).some(
            (cardId) => !there[day].r[cardId] || there[day].r[cardId][1] < here[day].r[cardId][1],
          ),
      )
    ) {
      saveRecords(id);
    }
  }
  keepRecords();
  for (const dialogueId in progress) {
    const there = online[dialogueId] && JSON.parse(online[dialogueId]);
    if (
      !there ||
      Object.keys(progress[dialogueId].c).some(
        (cardId) => !there.c[cardId] || there.c[cardId].t < progress[dialogueId].c[cardId].t,
      )
    ) {
      saveProgress(dialogueId);
    }
  }
  store.collection('cards').onSnapshot(receiveProgress, () => {});
}

// 다른 기기에서 온 진도. 미리 해 보는 동안에 오면 끝난 뒤에 합친다
const receiveProgress = (snapshot) => {
  if (trial) {
    return trial.waiting.push(snapshot);
  }
  snapshot.docs.forEach((doc) => {
    merge(doc.id, doc.data());
    if (doc.id.startsWith('log-')) {
      mergeRecords(doc.data());
    }
  });
  keepProgress();
  keepRecords();
};

// records[날짜]={r:{문장:[마지막 결과 0~2, 시각, 막힘 횟수, 버벅 횟수]}, n:진도 달성, v:복습 달성, a:그날 미션을 모두 달성, l:토크에서 녹음함}
const records = {};

// 그 날의 기록이 들어갈 문서 이름. 예: log-2026-12
const recordId = (day) => 'log-' + dateText(day).slice(0, 7);

// 두 기기의 기록을 합친다
const mergeRecords = (incoming) => {
  for (const day in incoming?.days || {}) {
    const mine = (records[day] ??= { r: {} });
    const theirs = incoming.days[day];
    for (const field of ['n', 'v', 'a', 'l']) {
      if (theirs[field]) {
        mine[field] = 1;
      }
    }
    for (const cardId in theirs.r) {
      if (!mine.r[cardId] || theirs.r[cardId][1] > mine.r[cardId][1]) {
        mine.r[cardId] = [...theirs.r[cardId]];
      }
    }
  }
};

// 한 달치 기록만 고른다
const recordsOfMonth = (id) =>
  Object.fromEntries(Object.entries(records).filter(([day]) => recordId(+day) === id));

// 기록을 이 기기에 저장한다
const keepRecords = () => {
  if (!trial) {
    try {
      localStorage.setItem(deviceKey('log'), JSON.stringify({ days: records }));
    } catch {}
  }
};

// 기록을 이 기기와 온라인에 모두 저장한다
const saveRecords = (id) => {
  keepRecords();
  if (db && !trial) {
    saveQueue = saveQueue
      .then(() =>
        db.doc('cards/' + id).set({ days: JSON.parse(JSON.stringify(recordsOfMonth(id))) }),
      )
      .catch(() => msg('학습 기록을 온라인에 저장하지 못했어요. 이 기기에는 저장됐어요.'));
  }
};

// 막힘, 버벅, 술술을 고를 때마다 오늘 기록에 남긴다. 마지막에 술술을 골라도 그날 틀린 횟수는 남는다.
// 이전 카드로 돌아가 평가를 바꿨으면 changedFrom(바꾸기 전 평가)은 세지 않는다
const recordRating = (cardId, rating, changedFrom = null) => {
  const day = today();
  const record = (records[day] ??= { r: {} });
  const misses = [0, 1].map((kind) => {
    const before = record.r[cardId]?.[2 + kind] || 0;
    return Math.max(0, before - (changedFrom === kind) + (rating === kind));
  });
  record.r[cardId] = [rating, Date.now(), ...misses];
  updateAchievements();
  saveRecords(recordId(day));
};

// 배운 문장마다 막힘(missed)과 버벅(slow)을 고른 횟수.
// 이틀 이어서 막힘, 버벅 없이 술술이면 이제 아는 문장이라 그 전에 틀린 횟수는 세지 않는다
function missCounts() {
  const days = Object.keys(records)
    .map(Number)
    .sort((a, b) => a - b);
  return allCards().map(({ line }) => {
    let missed = 0;
    let slow = 0;
    let goodDays = 0;
    for (const day of days) {
      const rated = records[day].r?.[line.id];
      if (!rated) {
        continue;
      }
      const [last, , missedToday = 0, slowToday = 0] = rated;
      goodDays = last === 2 && !missedToday && !slowToday ? goodDays + 1 : 0;
      missed = goodDays === 2 ? 0 : missed + missedToday;
      slow = goodDays === 2 ? 0 : slow + slowToday;
    }
    return { line, missed, slow };
  });
}

// 막힘이 많은 것이 앞, 같으면 버벅이 많은 것이 앞
const byMisses = (a, b) => b.missed - a.missed || b.slow - a.slow;

// 자주 틀리는 문장: 막힘과 버벅을 더해 두 번 이상 고른 문장을 많이 틀린 순서로 10개까지
const hardLines = () =>
  missCounts()
    .filter((item) => item.missed + item.slow >= 2)
    .sort(byMisses)
    .slice(0, 10);

// 토크에서 녹음한 날을 기록한다
const recordTalk = () => {
  const day = today();
  const record = (records[day] ??= { r: {} });
  if (!record.l) {
    record.l = 1;
    saveRecords(recordId(day));
  }
};

// 오늘 미션을 달성했는지 보고 기록한다. 새로 달성한 것이 있으면 true
function updateAchievements() {
  if (!studyDay(today())) {
    return false;
  }
  const day = today();
  const left = countLeft();
  const record = (records[day] ??= { r: {} });
  const before = [record.n, record.v, record.a].join();
  if (!left.newCount && todayDialogue()) {
    record.n = 1;
  }
  if (!left.reviewCount && reviewedToday()) {
    record.v = 1;
  }
  if (!left.newCount && !left.reviewCount) {
    record.a = 1;
  }
  return [record.n, record.v, record.a].join() !== before;
}

// 그날 말한 문장 수. 기록이 생기기 전에 한 것은 문장의 마지막 날짜로 채운다
const spokenCount = (day) =>
  new Set([
    ...Object.keys(records[day]?.r || {}),
    ...allCards()
      .filter((item) => item.state.t > 1 && today(item.state.t) === day)
      .map((item) => item.line.id),
  ]).size;

// 그날의 평가 하나로 줄이기: 한 번이라도 막혔으면 막힘(0), 버벅였으면 버벅(1), 아니면 마지막에 고른 것
const dayRating = ([last, , missed, slow]) => (missed ? 0 : slow ? 1 : last);

// 문장마다 그날까지 마지막으로 공부한 날의 평가: 0 막힘, 1 버벅, 2 술술. 한 번도 안 했으면 없다.
// 카드는 술술이 나와야 끝나므로 마지막에 고른 것만 보면 거의 다 술술이다. 그래서 그날 한 번이라도 막혔으면 막힘으로 센다
const lastRatings = (until = today()) => {
  const result = {};
  for (const day in records) {
    if (+day <= until) {
      for (const cardId in records[day].r) {
        if (!result[cardId] || records[day].r[cardId][1] > result[cardId][1]) {
          result[cardId] = records[day].r[cardId];
        }
      }
    }
  }
  for (const cardId in result) {
    result[cardId] = dayRating(result[cardId]);
  }
  return result;
};

// 같은 문장을 두 번 이어서 평가한 짝을 오래된 것부터 모은다. 앞의 평가가 맞았는지, 며칠 뒤에도 기억했는지를 여기서 센다.
// before 앞의 평가, after 다음에 했을 때의 평가, gap 그 사이의 날 수, day 다음에 한 날
function ratingPairs() {
  const lines = new Map(allCards().map(({ line }) => [line.id, line]));
  const previous = {};
  const pairs = [];
  const days = Object.keys(records)
    .map(Number)
    .sort((a, b) => a - b);
  for (const day of days) {
    for (const [cardId, rated] of Object.entries(records[day].r ?? {})) {
      const after = dayRating(rated);
      const first = previous[cardId];
      if (first && lines.has(cardId)) {
        const gap = day - first.day;
        pairs.push({ line: lines.get(cardId), before: first.rating, after, gap, day });
      }
      previous[cardId] = { day, rating: after };
    }
  }
  return pairs;
}

// 처음 공부한 날
const firstDay = () =>
  Math.min(
    today(),
    ...Object.keys(records).map(Number),
    ...Object.values(progress)
      .filter((saved) => saved.c)
      .map((saved) => saved.day),
  );

// 미리 해 보기: 시작하는 날 전에 첫 대화를 카드까지 그대로 해 본다. 진도와 기록을 잠시 빼 두었다가 끝나면 되돌리고, 아무것도 저장하지 않는다
function startTrial() {
  trial = { progress, records: { ...records }, waiting: [] };
  progress = {};
  for (const day in records) {
    delete records[day];
  }
  mission = 'new';
  msg('미리 해 보기예요. 기록은 남지 않아요.');
  showNextCard();
}

// 미리 해 보기를 끝내고 진짜 진도를 되돌린다
function endTrial() {
  if (!trial) {
    return;
  }
  const saved = trial;
  progress = saved.progress;
  for (const day in records) {
    delete records[day];
  }
  Object.assign(records, saved.records);
  trial = null;
  saved.waiting.forEach(receiveProgress);
  msg('');
}
