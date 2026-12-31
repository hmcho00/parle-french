// 앱의 시작점. 로그인이 끝나면 이 파일이 열리고, 아래 파일들을 적힌 순서대로 읽어 온다.
// 한 파일에서 만든 함수는 다른 파일에서도 그대로 쓸 수 있다.
const appFiles = [
  'js/language.js', // 배우는 말(프랑스어, 영어) 고르기
  'js/base.js', // 어느 화면에서나 쓰는 기본 도구
  'js/holidays.js', // 나라별 공휴일
  'js/progress.js', // 진도와 학습 기록 저장
  'js/upload.js', // 대화 파일 올리기와 내려받기
  'js/schedule.js', // 오늘 할 것 정하기(앵키 규칙)
  'js/sound.js', // 듣기와 녹음
  'js/timer.js', // 외우기 타이머
  'js/home.js', // 첫 화면
  'js/calendar.js', // 인증 달력과 계획표
  'js/card.js', // 학습 카드
  'js/cat.js', // 듣기·섀도잉 탭의 고양이 그림
  'js/listen.js', // 듣기·섀도잉 탭
  'js/talk-data.js', // 토크 질문과 단어
  'js/talk.js', // 토크 탭
  'js/real.js', // 실전 말하기 탭
  'js/stats.js', // 진도 평가 탭
  'js/start.js', // 앱 켜기(항상 마지막)
];

// latest는 index.html에 있다. 파일마다 가장 새 주소를 알려 준다
Promise.all(appFiles.map((file) => latest(file))).then((addresses) => {
  for (const address of addresses) {
    const script = document.createElement('script');
    script.src = address;
    script.async = false; // 먼저 도착한 파일이 아니라 적힌 순서대로 실행한다
    script.onerror = () => {
      document.getElementById('msg').textContent =
        '앱을 다 불러오지 못했어요. 인터넷을 확인하고 새로고침해 주세요.';
    };
    document.body.append(script);
  }
});
