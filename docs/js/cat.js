// 듣기·섀도잉 탭의 고양이. 대화 고르는 칸 뒤에서 앞발을 걸치고 내다본다
//
// 그림 파일 대신 SVG로 그려서 크기를 바꿔도 선명하다. 숫자는 가로 100, 세로 84인 모눈 위의 자리다
const CAT = `
<svg viewBox="0 0 100 84" aria-hidden="true">
  <defs><clipPath id="behind"><rect width="100" height="77"/></clipPath></defs>
  <g clip-path="url(#behind)" stroke="#4b3f3c" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round">
    <!-- 귀와 얼굴 -->
    <path d="M16 34L19 9q1-4 5-2L43 20zM84 34L81 9q-1-4-5-2L57 20z" fill="#fff3e0"/>
    <path d="M22 23l2-9 9 6zM78 23l-2-9-9 6z" fill="#f6b8ae" stroke="none"/>
    <rect x="9" y="19" width="82" height="70" rx="29" fill="#fff3e0"/>
    <!-- 볼, 눈, 입 -->
    <path d="M25 59h.1M75 59h.1" stroke="#f9c3b8" stroke-width="9"/>
    <ellipse cx="36" cy="49" rx="3" ry="4" fill="#4b3f3c" stroke-width="1.5"/>
    <ellipse cx="64" cy="49" rx="3" ry="4" fill="#4b3f3c" stroke-width="1.5"/>
    <path d="M43 56q3.5 4.5 7 0q3.5 4.5 7 0" fill="none" stroke-width="2.8"/>
  </g>
  <!-- 앞발 -->
  <g fill="#fff3e0" stroke="#4b3f3c" stroke-width="3">
    <rect x="22" y="69" width="17" height="13" rx="6.5"/>
    <rect x="61" y="69" width="17" height="13" rx="6.5"/>
  </g>
</svg>`;

const peekingCat = () => make('div', { className: 'cat', innerHTML: CAT });
