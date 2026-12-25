// 대화 파일(대본과 음성)을 나만 볼 수 있는 저장소에 올리고 내려받기

// 브라우저가 이 기기에 저장한 파일을 지우지 않도록 오래 보관해 달라고 요청한다
const askToKeepData = () => navigator.storage?.persist?.().catch(() => false);
let uploaded = false; // 저장소에 대화 파일이 다 올라가 있는지

// 저장소는 문서 하나에 약 1MB까지만 들어가서, 파일을 20만 글자씩 잘라 올린다
const PART_SIZE = 2e5;

// i번째 조각이 들어가는 자리. 예: pack/p003
const packPart = (i) => db.doc('pack/p' + String(i).padStart(3, '0'));

// 실패하면 1.5초 뒤에 한 번 더 해 본다
const tryTwice = async (work) => {
  try {
    return await work();
  } catch {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    return work();
  }
};

// 대화 파일이 온라인에 다 올라가 있는지 본다. 있으면 조각 수, 없으면 null, 알 수 없으면 false
const checkUploaded = async () => {
  if (!db) {
    return null;
  }
  try {
    const info = await db.doc('pack/meta').get();
    uploaded = info.exists;
    return info.exists ? info.data() : null;
  } catch (error) {
    lastError = error?.code || 'error';
    return false;
  }
};

// 대화 파일을 조각내서 올린다
async function upload(file) {
  const text = JSON.stringify({
    app: file.app,
    lang: file.lang,
    dialogues: file.dialogues.map((dialogue) => ({
      id: dialogue.id,
      part: dialogue.part,
      chapter: dialogue.chapter,
      chapterName: dialogue.chapterName,
      ref: dialogue.ref,
      t: dialogue.t,
      talk: dialogue.talk,
      words: dialogue.words,
      lines: dialogue.lines.map(({ id, w, ko, fr, a }) => ({ id, w, ko, fr, a })),
    })),
  });
  const count = Math.ceil(text.length / PART_SIZE);
  for (let i = 0; i < count; i++) {
    msg(`비공개로 올리는 중… ${Math.round((i / count) * 100)}% (창을 닫지 마세요)`);
    await tryTwice(() => packPart(i).set({ s: text.slice(i * PART_SIZE, (i + 1) * PART_SIZE) }));
  }
  await tryTwice(() => db.doc('pack/meta').set({ n: count, len: text.length }));
  uploaded = true;
  msg('다 올렸어요. 이제 다른 기기에서도 파일 없이 열려요.');
}

// 조각을 모두 내려받아 다시 하나로 붙인다
async function download(info) {
  const parts = [];
  for (let i = 0; i < info.n; i++) {
    msg(`대화를 불러오는 중… ${Math.round((i / info.n) * 100)}%`);
    parts.push((await tryTwice(() => packPart(i).get())).data().s);
  }
  const text = parts.join('');
  if (text.length !== info.len) {
    throw 0;
  }
  const file = JSON.parse(text);
  if (!isDialogueFile(file)) {
    throw 0;
  }
  msg('');
  return file;
}

// 이전 앱에서 내보낸 진도 파일을 고르면 지금 진도와 합친다(문장마다 더 최근 것이 남는다)
function importProgress(file) {
  for (const key in file.cards) {
    merge(key, file.cards[key]);
    if (key === 'settings') {
      mergeSettings(file.cards[key]);
    }
    if (key.startsWith('log-')) {
      mergeRecords(file.cards[key]);
    }
  }
  for (const key in file.talk) {
    mergeTalk(key, file.talk[key]);
  }
  Object.keys(progress).forEach(saveProgress);
  new Set(Object.keys(records).map((day) => recordId(+day))).forEach(saveRecords);
  keepTalks();
  if (db) {
    for (const key in myTalks) {
      const copy = JSON.parse(JSON.stringify(myTalks[key]));
      saveQueue = saveQueue.then(() => db.doc('talk/' + key).set(copy));
    }
  }
  if (pack) {
    home();
  }
  saveQueue.then(
    () => msg('지난 진도를 가져왔어요.'),
    () => msg('진도를 온라인에 다 저장하지 못했어요. 다음에 열 때 다시 보내요.'),
  );
}

// 파일을 고르는 버튼
function fileButton(label, className) {
  const input = make('input', { type: 'file', id: 'pack' });
  input.onchange = async () => {
    const picked = input.files[0];
    if (!picked) {
      return;
    }
    msg('대화 파일을 읽는 중…');
    try {
      const file = JSON.parse(await picked.text());
      if (file?.app === 'fr-talk-progress') {
        return importProgress(file);
      }
      const other = file?.app === 'fr-talk' && LANGUAGES[fileLanguage(file)];
      if (other && other !== language) {
        return msg(`${other.name} 대화 파일이에요. 먼저 배우는 말을 ${other.name}로 바꿔 주세요.`);
      }
      if (!isDialogueFile(file)) {
        throw 0;
      }
      await deviceStore('readwrite', (store) => store.put(file, language.prefix + 'pack')).then(
        () => msg(''),
        () => msg('이 브라우저가 파일을 저장하지 못했어요. 다음에 열 때 다시 골라 주세요.'),
      );
      setPack(file);
      home();
      if (db) {
        await upload(file).catch(() =>
          msg('다 올리지 못했어요. 첫 화면의 ‘비공개로 올리기’를 다시 눌러 주세요.'),
        );
      }
    } catch {
      msg(`대화 파일이 아니에요. ‘${language.file}’을 골라 주세요.`);
    }
  };
  return make('label', { className: 'file ' + className }, label, input);
}

// 연결이 안 되면 온라인에 파일이 있는지 알 수 없으니, 파일을 고르라고 하지 않는다
function showWaiting() {
  show(
    languagePicker(),
    make('h1', {}, '연결을 기다리고 있어요'),
    make(
      'p',
      {},
      lastError === 'permission-denied'
        ? '저장소가 막혀 있어요. Firebase의 Firestore 규칙을 확인해 주세요.'
        : '인터넷이 느리거나 끊겼어요. 연결되면 저절로 열려요. Wi-Fi로 바꿔 보셔도 좋아요.',
    ),
    make('p', { className: 'sub' }, '이유: ' + lastError),
    button('다시 해 보기', () => location.reload(), { id: 'retry', className: 'main' }),
  );
}

// 대화 파일이 없을 때 나오는 첫 화면
function showFilePicker() {
  show(
    languagePicker(),
    make('h1', {}, '대화 파일을 골라 주세요'),
    make(
      'p',
      {},
      '대본과 원어민 음성이 든 파일이에요. 한 번만 고르면 나만 볼 수 있는 이 앱의 비공개 저장소에 올라가고, 다음부터는 어느 기기에서든 파일 없이 열려요.',
    ),
    make('p', { className: 'sub' }, '파일 이름: ' + language.file),
    fileButton(db ? '파일 골라서 비공개로 올리기' : '파일 고르기', 'main'),
  );
}
