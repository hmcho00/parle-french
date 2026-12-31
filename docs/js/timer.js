// 외우기 타이머: 듣기·섀도잉 탭에서 정한 시간(1~60분)이 얼마나 남았는지 보여 준다
//
// 대화를 바꾸거나 다른 탭에 다녀와도 시간은 계속 간다. 앱을 닫으면 처음으로 돌아간다

const MAX_MINUTES = 60;
const TIMER_KEY = 'fr-talk-minutes';

// 고른 시간(분). 이 기기에 기억한다
let timerMinutes = 10;
try {
  const saved = +localStorage.getItem(TIMER_KEY);
  if (Number.isInteger(saved) && saved >= 1 && saved <= MAX_MINUTES) {
    timerMinutes = saved;
  }
} catch {
  // 저장소를 못 쓰는 브라우저에서는 10분으로 둔다
}

let timerLeft = timerMinutes * 60; // 멈춰 있을 때 남은 초
let timerEnd = 0; // 가고 있을 때 끝나는 시각. 멈춰 있으면 0
let timerTick = 0; // 1초보다 자주 화면을 고치는 반복
let bell = null; // 끝났을 때 울리는 소리를 만드는 도구
let drawTimer = () => {}; // 지금 화면에 있는 타이머를 다시 그린다

// 남은 초. 1초씩 빼지 않고 끝나는 시각에서 계산해서, 화면이 꺼졌다 켜져도 맞다
const secondsLeft = () =>
  timerEnd ? Math.max(0, Math.ceil((timerEnd - Date.now()) / 1000)) : timerLeft;

// 짧게 두 번 울린다
function ring() {
  for (const wait of [0, 0.35]) {
    const sound = bell.createOscillator();
    const volume = bell.createGain();
    sound.frequency.value = 880;
    volume.gain.value = 0.2;
    sound.connect(volume).connect(bell.destination);
    sound.start(bell.currentTime + wait);
    sound.stop(bell.currentTime + wait + 0.2);
  }
}

function pauseTimer() {
  timerLeft = secondsLeft();
  timerEnd = 0;
  clearInterval(timerTick);
  drawTimer();
}

// 시작하거나 이어서 간다. 다 끝난 뒤에 누르면 처음부터 다시 간다
function startTimer() {
  if (timerEnd) {
    return;
  }
  // 브라우저는 버튼을 누른 순간에만 소리를 준비하게 해 준다
  try {
    bell ??= new AudioContext();
    bell.resume();
  } catch {
    // 소리를 못 내는 브라우저에서는 글로만 알려 준다
  }
  timerEnd = Date.now() + (timerLeft || timerMinutes * 60) * 1000;
  timerTick = setInterval(() => {
    if (!secondsLeft()) {
      pauseTimer();
      if (bell) {
        ring();
      }
      return msg('외우기 시간이 끝났어요. 이제 오늘의 미션에서 시험해 보세요.');
    }
    drawTimer();
  }, 250);
  drawTimer();
}

// 시간을 바꾸면 멈추고 그 시간으로 돌아간다
function setTimer(minutes) {
  timerMinutes = minutes;
  pauseTimer();
  timerLeft = minutes * 60;
  try {
    localStorage.setItem(TIMER_KEY, minutes);
  } catch {
    // 기억하지 못해도 이번에는 고른 대로 움직인다
  }
  drawTimer();
}

// 화면에 놓는 타이머: 시간 고르기, 남은 시간, 시작과 멈춤, 그 아래에 점점 줄어드는 바
function timerRow() {
  const picker = make(
    'select',
    { 'aria-label': '외우기 시간', onchange: () => setTimer(picker.selectedIndex + 1) },
    ...Array.from({ length: MAX_MINUTES }, (_, i) =>
      make('option', { selected: i + 1 === timerMinutes }, `${i + 1}분`),
    ),
  );
  const clock = make('b', { role: 'timer' });
  const bar = make('i');
  const startButton = button('', () => (timerEnd ? pauseTimer() : startTimer()));
  drawTimer = () => {
    const left = secondsLeft();
    const text = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    if (clock.textContent !== text) {
      clock.textContent = text;
    }
    bar.style.width = (left / (timerMinutes * 60)) * 100 + '%';
    startButton.textContent = timerEnd
      ? '멈춤'
      : !left
        ? '다시'
        : left < timerMinutes * 60
          ? '계속'
          : '시작';
  };
  drawTimer();
  return make(
    'div',
    { id: 'timer', role: 'group', 'aria-label': '외우기 타이머' },
    picker,
    clock,
    startButton,
    make('div', { className: 'left' }, bar),
  );
}
