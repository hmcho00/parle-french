// 원어민 음성 듣기와 내 목소리 녹음하기

// 고를 수 있는 속도
const SPEEDS = [0.5, 0.7, 1, 1.25, 1.5];

// 화면에 보이는 속도 글. 예: x0.7
const speedText = (value) => 'x' + (value === 1.25 ? value : value.toFixed(1));

// 소리를 내는 재생기. 앱에 하나만 있어서 두 소리가 겹치지 않는다
const audio = new Audio();

// 지금 고른 속도
let speed = 1;

// 학습 카드에서 답을 볼 때 소리도 바로 낼지. 장소에 따라 다르므로 계정이 아니라 이 기기에만 기억한다
const AUTO_SOUND_KEY = 'fr-talk-sound';
let autoSound = true;
try {
  autoSound = localStorage.getItem(AUTO_SOUND_KEY) !== 'off';
} catch {
  // 저장소를 못 쓰는 브라우저에서는 기본값(켜짐)으로 둔다
}

function setAutoSound(on) {
  autoSound = on;
  try {
    localStorage.setItem(AUTO_SOUND_KEY, on ? 'on' : 'off');
  } catch {
    // 기억하지 못해도 이번에는 고른 대로 움직인다
  }
}

// 섀도잉이면 true, 리스닝이면 false
let shadowing = false;

// 듣기에서 문장마다 몇 번 들려줄지
let repeatCount = 1;

// 무한 반복 중인지
let looping = false;

// 방금 한 녹음을 재생할 수 있는 주소
let myRecording = null;

// 방금 한 녹음 파일
let lastRecording = null;

// 지금 녹음하고 있는 녹음기
let recorder = null;

// 마이크를 쓸 수 없는 상태인지
let micBlocked = false;

// 몇 번째 녹음인지. 화면을 떠난 뒤 늦게 끝난 옛 녹음을 구별한다
let recordTurn = 0;

// 지금 소리가 끝나면 할 일
let afterPlay = null;

// 소리가 끝까지 나면 afterPlay에 적어 둔 일을 한 번만 한다
audio.onended = () => {
  const next = afterPlay;
  afterPlay = null;
  next?.();
};

// 파일 안의 글자로 된 음성을 재생할 수 있는 주소로 바꾼다
const soundUrl = (sentence) =>
  (sentence.u ??= URL.createObjectURL(
    new Blob([Uint8Array.from(atob(sentence.a), (letter) => letter.charCodeAt(0))], {
      type: 'audio/mpeg',
    }),
  ));

// 소리를 튼다. rate 속도, rep 끝없이 반복, then 끝나면 할 일
function play(source, { rate = 1, rep: repeat = false, then = null } = {}) {
  stopVoice();
  afterPlay = then;
  audio.loop = repeat;
  audio.src = source;
  audio.defaultPlaybackRate = audio.playbackRate = rate;
  audio.preservesPitch = true;
  audio.play().catch((error) => {
    if (error.name !== 'AbortError') {
      msg('소리를 재생하지 못했어요. 한 번 더 눌러 주세요.');
    }
  });
}

// 기계 음성을 몇 번째 틀었는지. 멈춘 뒤에 늦게 오는 "끝났다"는 소식을 구별한다
let voiceTurn = 0;

// 기계 음성을 멈춘다
const stopVoice = () => {
  voiceTurn++;
  window.speechSynthesis?.cancel();
};

// 문장을 들려준다. 원어민 음성이 없는 문장은 기계 음성으로 읽는다
function playSentence(sentence, { rate = 1, rep: repeat = false, then = null } = {}) {
  if (sentence.a) {
    return play(soundUrl(sentence), { rate, rep: repeat, then });
  }
  let turn = null;
  const onEnd = (event) => {
    if (turn !== voiceTurn) {
      return;
    }
    // 오류로 끝났을 때도 반복하면 끝없이 다시 시도하므로, 잘 끝났을 때만 반복한다
    if (repeat && event?.type === 'end') {
      return playSentence(sentence, { rate, rep: repeat, then });
    }
    then?.();
  };
  readAloud(sentence.fr, onEnd, rate);
  turn = voiceTurn;
}

// 나고 있는 소리를 모두 멈춘다
const stopSound = () => {
  stopVoice();
  afterPlay = null;
  audio.loop = false;
  audio.pause();
};

// 고친 글과 음성이 없는 문장은 원어민 음성이 없어서 기기에 든 기계 음성으로 읽는다
const readAloud = (text, onEnd, rate = speed, voiceName = language.voice) => {
  stopSound();
  if (!window.speechSynthesis) {
    onEnd?.();
    return msg('이 브라우저에는 읽어 주는 음성이 없어요.');
  }
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = voiceName;
  utterance.onend = utterance.onerror = (event) => onEnd?.(event);
  utterance.rate = rate;
  const voice = speechSynthesis
    .getVoices()
    .find((item) => item.lang.replace('_', '-').startsWith(voiceName));
  if (voice) {
    utterance.voice = voice;
  }
  speechSynthesis.speak(utterance);
};

// 녹음을 시작한다. 상태가 바뀔 때마다 onChange에 'wait', 'live', 'done', 'off'를 알려 준다
async function startRecording(onChange) {
  const id = ++recordTurn;
  stopSound();
  onChange('wait');
  rememberPlace({ id: currentPlace, t: Date.now() });
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    rememberPlace();
    if (id !== recordTurn) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }
    const media = new MediaRecorder(stream);
    const chunks = [];
    media.ondataavailable = (event) => chunks.push(event.data);
    media.onstop = () => {
      stream.getTracks().forEach((track) => track.stop());
      if (id === recordTurn && chunks.length) {
        if (myRecording) {
          URL.revokeObjectURL(myRecording);
        }
        const blob = new Blob(chunks, { type: media.mimeType });
        lastRecording = blob;
        myRecording = URL.createObjectURL(blob);
        onChange('done');
        isSilent(blob).then(
          (silent) =>
            silent &&
            id === recordTurn &&
            msg(
              '녹음에 소리가 거의 없어요. 말을 했는데도 이 글이 나오면 마이크 설정을 확인해 주세요.',
            ),
        );
      }
    };
    media.start();
    recorder = media;
    micBlocked = false;
    msg('');
    onChange('live');
  } catch (error) {
    if (id !== recordTurn) {
      return;
    }
    micBlocked = true;
    onChange('off');
    msg(
      '여기서는 녹음할 수 없어요. Safari나 Chrome에서 열고 마이크를 허용해 주세요. 방금 허용했다면 하던 문장이 곧 다시 열려요. 녹음 없이도 계속할 수 있어요.',
    );
  }
}

// 녹음이 무음에 가까운지 본다. 알 수 없으면 아무 말도 하지 않는다
const isSilent = async (blob) => {
  try {
    const sound = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(
      await blob.arrayBuffer(),
    );
    let loudest = 0;
    for (const sample of sound.getChannelData(0)) {
      loudest = Math.max(loudest, Math.abs(sample));
    }
    return loudest < 0.01;
  } catch {
    return false;
  }
};

// 녹음을 끝낸다. 녹음한 것은 남는다
const stopRecording = () => {
  if (recorder && recorder.state !== 'inactive') {
    recorder.stop();
  }
  recorder = null;
};

// 녹음을 멈추고 지운다
const discardRecording = () => {
  recordTurn++;
  stopRecording();
  if (myRecording) {
    URL.revokeObjectURL(myRecording);
    myRecording = null;
  }
};

// 마이크를 처음 허용하면 페이지가 새로 열린다. 하던 카드로 돌아오도록 표시해 둔다
const PLACE_KEY = deviceKey('back');

// 지금 보고 있는 카드나 토크 질문
let currentPlace = null;

// 지금 하던 곳을 적어 둔다. 아무것도 주지 않으면 지운다
const rememberPlace = (place) => {
  if (!trial) {
    try {
      place
        ? localStorage.setItem(PLACE_KEY, JSON.stringify(place))
        : localStorage.removeItem(PLACE_KEY);
    } catch {}
  }
};

// 돌아갈 토크 질문이 있으면 알려 준다. 5분이 지났으면 돌아가지 않는다
const talkToReturn = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(PLACE_KEY));
    const match = /^talk:(.+)-(\d)$/.exec(saved?.id);
    if (!match) {
      return null;
    }
    rememberPlace();
    return Date.now() - saved.t < 3e5 ? { dialogueId: match[1], index: +match[2] } : null;
  } catch {
    return null;
  }
};

// 돌아갈 카드가 있으면 알려 준다
const cardToReturn = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(PLACE_KEY));
    rememberPlace();
    return saved && Date.now() - saved.t < 3e5
      ? allCards().find((item) => item.line.id === saved.id)
      : null;
  } catch {
    return null;
  }
};
