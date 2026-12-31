// 배우는 말 고르기: 프랑스어나 영어. 말마다 대화 파일, 진도, 설정을 따로 저장한다
//
// 다른 파일보다 먼저 읽힌다. 말을 바꾸면 앱을 새로 열어서, 두 말의 진도가 섞이지 않게 한다

// 교재의 파트. 대화마다 part에 이 이름이 적혀 있으면 첫 화면에서 파트별로 켜고 끌 수 있다
const PARTS = {
  ms: { short: 'MS', name: 'My Story' },
  rc: { short: 'RC', name: 'Real Conversations' },
  ue: { short: 'UE', name: 'Useful Expressions' },
  gf: { short: 'GF', name: 'Grammar Focus' },
  live: { short: 'Live', name: '라이브 강의' },
};

// 말마다 다른 것을 모두 여기에 모은다. 말을 하나 더 넣으려면 여기에 한 묶음을 더한다
const LANGUAGES = {
  fr: {
    name: '프랑스어',
    voice: 'fr-FR', // 글을 읽어 주는 기계 음성
    file: '프랑스어_대화파일.json',
    prefix: 'fr-', // 온라인과 이 기기에 저장할 때 이름 앞에 붙는 글자
    pet: 'cat', // 화면에 나오는 친구(pet.js)
    start: Date.UTC(2026, 11, 28), // 공부를 시작하는 주의 월요일. 자바스크립트는 달을 0부터 세어서 11이 12월이다
    pace: 2, // 처음에 일주일에 배우는 대화 수
    learnDays: { 1: [0], 2: [0, 2], 3: [0, 1, 3] }, // 일주일에 1~3개일 때 새 대화를 배우는 요일(월=0)
    limits: [20, 35, 50, 0], // 고를 수 있는 하루 복습 한도. 0이면 전부
    limit: 35, // 처음 한도
    holdNew: false, // 복습이 밀리면 새 대화를 멈출지
    examEvery: 6, // 대화 몇 개마다 달력에 시험일을 표시할지. 0이면 표시하지 않는다
    parts: [], // 처음에 켜 둘 파트. 프랑스어 파일에는 파트가 없다
    learner: 'French (level A1-A2)', // 첨삭을 부탁할 때 알려 주는 수준
    genderNote: ' If the speaker\'s gender matters and is unknown, write forms like "fatigué(e)".',
  },
  en: {
    name: '영어',
    voice: 'en-US',
    file: '영어_대화파일.json',
    prefix: 'en-',
    pet: 'shiba',
    start: Date.UTC(2026, 11, 28),
    pace: 1,
    // 프랑스어의 새 대화(월·수)와 겹치지 않는 요일. 3개면 일·화·목이라 새로 배운 다음 날이 늘 비어 있다
    learnDays: { 1: [1], 2: [1, 3], 3: [1, 3, 6] },
    limits: [15, 20, 35, 0],
    limit: 15,
    holdNew: true,
    examEvery: 0,
    parts: ['ms', 'rc'], // 양이 너무 많아지지 않게 나머지는 꺼 두고, 하고 싶을 때 켠다
    learner: 'English (level B1)',
    genderNote: '',
  },
};

// 고른 말을 이 기기에 기억한다
const LANGUAGE_KEY = 'fr-talk-language';

const savedLanguage = () => {
  try {
    return localStorage.getItem(LANGUAGE_KEY);
  } catch {
    return null;
  }
};

// 지금 배우는 말(fr이나 en)과 그 설정
const languageCode = Object.hasOwn(LANGUAGES, savedLanguage() ?? '') ? savedLanguage() : 'fr';
const language = LANGUAGES[languageCode];
document.title = `매일 ${language.name} 대화`;
document.documentElement.dataset.language = languageCode; // 말마다 색이 조금 다르다(style.css)

// 이 기기에 저장할 때 쓰는 이름. 예: 프랑스어 fr-talk-fr-progress, 영어 fr-talk-en-progress.
// 로그아웃할 때 fr-talk로 시작하는 것을 모두 지우므로 앞부분은 같아야 한다
const deviceKey = (name) => 'fr-talk-' + language.prefix + name;

// 온라인 저장소에서 지금 말의 문서만 보이게 감싼다. 예: 영어의 cards/d01은 cards/en-d01에 저장된다
function languageStore(store) {
  const onlyMine = (snapshot) => ({
    docs: snapshot.docs
      .filter((doc) => doc.id.startsWith(language.prefix))
      .map((doc) => ({ id: doc.id.slice(language.prefix.length), data: () => doc.data() })),
  });
  return {
    doc: (path) => store.doc(path.replace('/', '/' + language.prefix)),
    collection: (path) => ({
      get: async () => onlyMine(await store.collection(path).get()),
      onSnapshot: (next, fail) =>
        store.collection(path).onSnapshot((snapshot) => next(onlyMine(snapshot)), fail),
    }),
  };
}

// 말을 바꾸고 앱을 새로 연다. 온라인에 저장하던 것이 있으면 2초까지 기다린다
async function changeLanguage(code) {
  try {
    localStorage.setItem(LANGUAGE_KEY, code);
  } catch {
    return msg('이 브라우저에서는 배우는 말을 바꿀 수 없어요.');
  }
  await Promise.race([saveQueue, new Promise((resolve) => setTimeout(resolve, 2000))]);
  location.reload();
}

// 프랑스어와 영어 중에서 고르는 버튼
const languagePicker = () =>
  make(
    'div',
    { className: 'seg mode', id: 'language', role: 'group', 'aria-label': '배우는 말' },
    ...Object.entries(LANGUAGES).map(([code, { name }]) =>
      button(name, () => code !== languageCode && changeLanguage(code), {
        'aria-pressed': String(code === languageCode),
      }),
    ),
  );
