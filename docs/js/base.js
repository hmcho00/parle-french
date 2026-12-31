// 어느 화면에서나 쓰는 기본 도구: 화면 조각 만들기, 알림 글, 탭, 날짜, 이 기기에 저장하기

// 화면 조각(HTML 태그)을 하나 만든다. 예: make('p', { className: 'sub' }, '안녕')은 작은 글씨 "안녕"
const make = (tag, props = {}, ...children) => {
  const element = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    key in element ? (element[key] = value) : element.setAttribute(key, value);
  }
  element.append(...children.filter((child) => child != null));
  return element;
};

// 화면이 그려지는 자리
const app = document.getElementById('app');

// 화면 아래에 알림 글을 보여 준다. 빈 글을 주면 지운다
const msg = (text) => (document.getElementById('msg').textContent = text || '');

// 누르면 onclick을 하는 버튼을 만든다
const button = (text, onclick, props = {}) =>
  make('button', { type: 'button', onclick, ...props }, text);

// 탭 다섯 개. 첫 화면들에서만 보이고, 카드나 말하기를 하는 동안에는 숨긴다
const nav = document.getElementById('tabs');

// 지금 화면을 떠날 때 할 일(소리 멈추기 등). 없으면 null
let leaveScreen = null;

// 화면을 비우고 새 조각들로 채운다. 화면이 바뀔 때마다 이 함수를 쓴다
const show = (...parts) => {
  leaveScreen?.();
  leaveScreen = null;
  nav.hidden = true;
  app.replaceChildren(...parts.filter(Boolean));
  scrollTo(0, 0);
};

// 위쪽 탭 다섯 개를 그린다. id는 지금 보고 있는 탭
const tab = (id) => {
  nav.hidden = false;
  nav.replaceChildren(
    ...[
      ['mis', '오늘의 미션', home],
      ['ear', '듣기·섀도잉', listen],
      ['lht', '토크', talkList],
      ['eval', '진도 평가', stats],
      ['real', '실전 말하기', real],
    ].map(([tabId, text, open]) => {
      const btn = make(
        'button',
        {
          type: 'button',
          id: 't-' + tabId,
          onclick: () => {
            endTrial();
            msg('');
            open();
          },
        },
        text,
      );
      if (tabId === id) {
        btn.setAttribute('aria-current', 'page');
      }
      return btn;
    }),
  );
};

// 화면 위에 띄우는 창. 닫기 버튼이나 바깥을 누르면 닫는다
function popup(id, title, ...parts) {
  const dialog = make('dialog', {
    id,
    'aria-label': title,
    onclick: (event) => {
      if (event.target === dialog) {
        dialog.close();
      }
    },
    onclose: () => dialog.remove(),
  });
  dialog.append(
    make(
      'div',
      { className: 'in' },
      make(
        'div',
        { className: 'top' },
        make('h2', {}, title),
        button('✕', () => dialog.close(), { id: 'shut', 'aria-label': '닫기' }),
      ),
      ...parts,
    ),
  );
  app.append(dialog);
  dialog.showModal();
  return dialog;
}

// 시간은 1000분의 1초로 센다. 6e4는 60,000(1분), 864e5는 86,400,000(하루)
const MINUTE = 6e4;
const DAY = 864e5;

// 하루는 새벽 2시에 바뀐다(코햄케어 제출 마감과 같게)
const DAY_START_HOUR = 2;

// 오늘이 1970년 1월 1일부터 며칠째인지. 날짜를 숫자 하나로 쓰면 빼고 더하기가 쉽다
const today = (time = Date.now()) => {
  const date = new Date(time - DAY_START_HOUR * 36e5);
  return Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY);
};

// 공부를 시작하는 주의 월요일(language.js). 진짜 시작하는 날은 schedule.js의 startDay()가 정한다
const START_MONDAY = language.start / DAY;

// 요일을 숫자로: 월 0, 화 1, … 일 6
const weekday = (day) => (day + 3) % 7;

// 그 날이 있는 주의 월요일
const mondayOf = (day) => day - weekday(day);

// 화면에서 한 주는 일요일에 시작한다. 그 날이 있는 주의 일요일
const sundayOf = (day) => mondayOf(day + 1) - 1;

// 날짜를 글로 바꾸는 함수들. dateText 2026-12-28, shortDate 12/28, weekText 12/28 ~ 1/1(그 주에 처음과 마지막으로 공부하는 날), dateName 12월 28일 월요일
const dateText = (day) => new Date(day * DAY).toISOString().slice(0, 10);
const shortDate = (day) => `${+dateText(day).slice(5, 7)}/${+dateText(day).slice(8)}`;
const weekText = (day) => {
  const sunday = sundayOf(day);
  const first = isRest(sunday) ? sunday + 1 : sunday;
  return `${shortDate(first)} ~ ${shortDate(Math.max(first, reviewDay(sunday + 1)))}`;
};

const dateName = (day) =>
  `${+dateText(day).slice(5, 7)}월 ${+dateText(day).slice(8)}일 ${'월화수목금토일'[weekday(day)]}요일`;

// 이 기기의 브라우저 저장소(IndexedDB)를 열어서 읽거나 쓴다. 대화 파일과 토크 녹음처럼 큰 것을 넣는다
const deviceStore = (mode, work) =>
  new Promise((resolve, reject) => {
    const request = indexedDB.open('fr-talk', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('kv');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const transaction = request.result.transaction('kv', mode);
      const result = work(transaction.objectStore('kv'));
      transaction.oncomplete = () => {
        resolve(result.result);
        request.result.close();
      };
      transaction.onerror = transaction.onabort = () => reject(transaction.error);
    };
  });
