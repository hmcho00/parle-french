// 앱 여기저기에 나오는 고양이. 상자나 버튼 뒤에서 앞발을 걸치고 내다본다
//
// 그림 파일 대신 SVG로 그려서 크기를 바꿔도 선명하다. 숫자는 가로 100, 세로 84인 모눈 위의 자리다

// 큰 눈 하나: 까만 눈동자에 하얀 반짝임 둘
const bigEye = (x) => `
  <ellipse cx="${x}" cy="53" rx="6" ry="7" fill="#4b3f3c" stroke="none"/>
  <circle cx="${x + 2}" cy="50" r="2.3" fill="#fff" stroke="none"/>
  <circle cx="${x - 2}" cy="56" r="1.2" fill="#fff" stroke="none"/>`;

const TEAR = 'fill="#8fc0f7" stroke="none"';

// 표정: calm 보통, stuck 막힘, slow 버벅, happy 술술이나 다 했을 때
const CAT_FACES = {
  calm: `${bigEye(32)}${bigEye(68)}
    <path d="M44 61q3 4 6 0q3 4 6 0" stroke-width="2.6"/>`,
  stuck: `<path d="M27 49l9 5-9 5M73 49l-9 5 9 5" stroke-width="3.2"/>
    <path d="M45 66q5-5 10 0" stroke-width="2.6"/>
    <path d="M22 60q5 7 0 9q-5-2 0-9zM78 60q5 7 0 9q-5-2 0-9z" ${TEAR}/>`,
  slow: `${bigEye(32)}${bigEye(68)}
    <path d="M25 43l9-3M75 43l-9-3" stroke-width="2.4"/>
    <path d="M42 64q2.700-4 5.300 0t5.300 0t5.300 0" stroke-width="2.6"/>
    <path d="M86 24q6 8 0 11q-6-3 0-11z" ${TEAR}/>`,
  happy: `<path d="M25 55q7-9 14 0M61 55q7-9 14 0" stroke-width="3.4"/>
    <path d="M43 60h14q-1 10-7 10t-7-10z" fill="#e8837b" stroke-width="2.6"/>`,
};

const catPicture = (mood) => `
<svg viewBox="0 0 100 84" aria-hidden="true">
  <defs>
    <clipPath id="behind"><rect width="100" height="77"/></clipPath>
    <clipPath id="head"><rect x="7" y="20" width="86" height="72" rx="35"/></clipPath>
  </defs>
  <g clip-path="url(#behind)" fill="none" stroke="#4b3f3c" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
    <!-- 귀: 한쪽만 치즈색 -->
    <path d="M13 41Q11 18 17 9Q20 5 25 9L44 23z" fill="#fff6e9"/>
    <path d="M87 41Q89 18 83 9Q80 5 75 9L56 23z" fill="#f5b56d"/>
    <path d="M20 25Q19 18 21 14L31 22z" fill="#f8b9b5" stroke="none"/>
    <path d="M80 25Q81 18 79 14L69 22z" fill="#f8b9b5" stroke="none"/>
    <!-- 얼굴, 치즈색 얼룩, 이마 줄무늬 -->
    <rect x="7" y="20" width="86" height="72" rx="35" fill="#fff6e9" stroke="none"/>
    <path d="M58 14Q60 38 80 40Q92 42 96 50V10z" fill="#f5b56d" stroke="none" clip-path="url(#head)"/>
    <rect x="7" y="20" width="86" height="72" rx="35"/>
    <path d="M43 27v6M50 26v9M57 27v6" stroke="#e39a4c" stroke-width="2.8"/>
    <!-- 볼 -->
    <ellipse cx="20" cy="64" rx="6.500" ry="4" fill="#f9b9b4" stroke="none"/>
    <ellipse cx="80" cy="64" rx="6.500" ry="4" fill="#f9b9b4" stroke="none"/>
    ${CAT_FACES[mood]}
  </g>
  <!-- 앞발과 발가락 -->
  <g fill="#fff6e9" stroke="#4b3f3c" stroke-width="2.800" stroke-linecap="round">
    <rect x="21" y="69" width="19" height="13.500" rx="6.700"/>
    <rect x="60" y="69" width="19" height="13.500" rx="6.700"/>
    <path d="M28 77.500v4M33 77.500v4M67 77.500v4M72 77.500v4" stroke-width="1.800"/>
  </g>
</svg>`;

// 고양이 한 마리. 자리는 style.css에서 화면마다 정한다
const cat = (mood = 'calm') => make('div', { className: 'cat', innerHTML: catPicture(mood) });
