// 앱 여기저기에 나오는 친구: 프랑스어는 고양이, 영어는 시바견(language.js의 pet).
// 상자나 버튼 뒤에서 앞발을 걸치고 내다본다
//
// 그림 파일 대신 SVG로 그려서 크기를 바꿔도 선명하다. 숫자는 가로 100, 세로 84인 모눈 위의 자리다

const TEAR = 'fill="#8fc0f7" stroke="none"';

// 큰 눈 하나: 까만 눈동자에 하얀 반짝임 둘
const bigEye = (x) => `
  <ellipse cx="${x}" cy="53" rx="6" ry="7" fill="#4b3f3c" stroke="none"/>
  <circle cx="${x + 2}" cy="50" r="2.3" fill="#fff" stroke="none"/>
  <circle cx="${x - 2}" cy="56" r="1.2" fill="#fff" stroke="none"/>`;

// 뜬 눈은 가끔 깜빡인다(style.css의 blink)
const OPEN_EYES = `<g class="eyes">${bigEye(32)}${bigEye(68)}</g>`;

// 눈: calm 보통, stuck 막힘, slow 버벅, happy 술술이나 다 했을 때, cheer 화이팅. 둘이 같이 쓴다
const PET_EYES = {
  calm: OPEN_EYES,
  stuck: `<path d="M27 49l9 5-9 5M73 49l-9 5 9 5" stroke-width="3.2"/>
    <path d="M22 60q5 7 0 9q-5-2 0-9zM78 60q5 7 0 9q-5-2 0-9z" ${TEAR}/>`,
  slow: `${OPEN_EYES}
    <path d="M25 43l9-3M75 43l-9-3" stroke-width="2.4"/>
    <path d="M86 24q6 8 0 11q-6-3 0-11z" ${TEAR}/>`,
  happy: '<path d="M25 55q7-9 14 0M61 55q7-9 14 0" stroke-width="3.4"/>',
  cheer: `${OPEN_EYES}
    <path d="M24 42l11 3M76 42l-11 3" stroke-width="3"/>`,
};

// 동물마다 다른 것: 앞발 색, 얼굴, 표정마다 다른 입
const PETS = {
  cat: {
    paw: '#fff6e9',
    face: `
      <!-- 귀: 한쪽만 치즈색 -->
      <path d="M13 41Q11 18 17 9Q20 5 25 9L44 23z" fill="#fff6e9"/>
      <path d="M87 41Q89 18 83 9Q80 5 75 9L56 23z" fill="#f5b56d"/>
      <path d="M20 25Q19 18 21 14L31 22zM80 25Q81 18 79 14L69 22z" fill="#f8b9b5" stroke="none"/>
      <!-- 얼굴, 치즈색 얼룩, 이마 줄무늬 -->
      <rect x="7" y="20" width="86" height="72" rx="35" fill="#fff6e9" stroke="none"/>
      <path d="M58 14Q60 38 80 40Q92 42 96 50V10z" fill="#f5b56d" stroke="none" clip-path="url(#head)"/>
      <rect x="7" y="20" width="86" height="72" rx="35"/>
      <path d="M43 27v6M50 26v9M57 27v6" stroke="#e39a4c" stroke-width="2.8"/>`,
    mouth: {
      calm: '<path d="M44 61q3 4 6 0q3 4 6 0" stroke-width="2.6"/>',
      stuck: '<path d="M45 66q5-5 10 0" stroke-width="2.6"/>',
      slow: '<path d="M42 64q2.7-4 5.3 0t5.3 0t5.3 0" stroke-width="2.6"/>',
      happy: '<path d="M43 60h14q-1 10-7 10t-7-10z" fill="#e8837b" stroke-width="2.6"/>',
    },
  },
  shiba: {
    paw: '#fff9f0',
    face: `
      <!-- 귀: 짧고 도톰한 세모 -->
      <path d="M13 38Q12 17 19 11Q22 8 27 11L43 23z" fill="#eda257"/>
      <path d="M87 38Q88 17 81 11Q78 8 73 11L57 23z" fill="#eda257"/>
      <path d="M20 26Q20 19 22 16L32 22zM80 26Q80 19 78 16L68 22z" fill="#fff9f0" stroke="none"/>
      <!-- 얼굴, 하얀 볼과 주둥이, 눈썹 점 -->
      <rect x="7" y="20" width="86" height="72" rx="35" fill="#eda257" stroke="none"/>
      <path d="M4 58Q20 50 33 57Q42 60 44 52Q50 44 56 52Q58 60 67 57Q80 50 96 58V95H4z" fill="#fff9f0" stroke="none" clip-path="url(#head)"/>
      <ellipse cx="34" cy="38" rx="4.5" ry="3" fill="#fff9f0" stroke="none"/>
      <ellipse cx="66" cy="38" rx="4.5" ry="3" fill="#fff9f0" stroke="none"/>
      <rect x="7" y="20" width="86" height="72" rx="35"/>
      <!-- 코 -->
      <path d="M45.5 56q4.5-2.5 9 0q-1 4.5-4.5 4.5t-4.5-4.5z" fill="#4b3f3c" stroke-width="1.5"/>`,
    mouth: {
      calm: '<path d="M43 64q3.5 4 7 0q3.5 4 7 0" stroke-width="2.6"/>',
      stuck: '<path d="M45 69q5-5 10 0" stroke-width="2.6"/>',
      slow: '<path d="M42 67q2.7-4 5.3 0t5.3 0t5.3 0" stroke-width="2.6"/>',
      happy: `<path d="M42 64q4 2 8 0q4 2 8 0q0 11-8 11t-8-11z" fill="#e8837b" stroke-width="2.6"/>`,
    },
  },
};

// 화이팅할 때 두르는 빨간 머리띠와 번쩍 든 앞발. 앞발은 그림 밖으로 조금 나간다
const HEADBAND = `
  <path d="M10 33L-3 27l3 9-6 7 16-4z" fill="#d6334f"/>
  <path d="M0 26Q50 16 100 26V37Q50 27 0 37z" fill="#d6334f" clip-path="url(#head)"/>`;

const raisedPaw = (paw) => `
  <path d="M82 80Q99 77 98 56" stroke="#4b3f3c" stroke-width="15"/>
  <path d="M82 80Q99 77 98 56" stroke="${paw}" stroke-width="9.5"/>
  <rect x="87" y="37" width="22" height="20" rx="9.5" fill="${paw}" stroke="#4b3f3c" stroke-width="2.8"/>
  <path d="M94 39v6M99.5 39v6" stroke="#4b3f3c" stroke-width="1.8"/>`;

const petPicture = ({ paw, face, mouth }, mood) => `
<svg viewBox="0 0 100 84" aria-hidden="true">
  <defs>
    <clipPath id="behind"><rect x="-10" width="120" height="77"/></clipPath>
    <clipPath id="head"><rect x="7" y="20" width="86" height="72" rx="35"/></clipPath>
  </defs>
  <g clip-path="url(#behind)" fill="none" stroke="#4b3f3c" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
    ${face}
    <!-- 볼 -->
    <ellipse cx="20" cy="64" rx="6.5" ry="4" fill="#f9b9b4" stroke="none"/>
    <ellipse cx="80" cy="64" rx="6.5" ry="4" fill="#f9b9b4" stroke="none"/>
    ${PET_EYES[mood]}
    ${mouth[mood === 'cheer' ? 'happy' : mood]}
    ${mood === 'cheer' ? HEADBAND : ''}
  </g>
  <!-- 앞발과 발가락 -->
  <g fill="${paw}" stroke="#4b3f3c" stroke-width="2.8" stroke-linecap="round">
    <rect x="21" y="69" width="19" height="13.5" rx="6.7"/>
    <path d="M28 77.5v4M33 77.5v4" stroke-width="1.8"/>
    ${
      mood === 'cheer'
        ? ''
        : `<rect x="60" y="69" width="19" height="13.5" rx="6.7"/>
    <path d="M67 77.5v4M72 77.5v4" stroke-width="1.8"/>`
    }
  </g>
  ${mood === 'cheer' ? `<g fill="none" stroke-linecap="round">${raisedPaw(paw)}</g>` : ''}
</svg>`;

// 지금 배우는 말의 친구 한 마리. 자리는 style.css에서 화면마다 정한다
const pet = (mood = 'calm') =>
  make('div', { className: 'pet', innerHTML: petPicture(PETS[language.pet], mood) });
