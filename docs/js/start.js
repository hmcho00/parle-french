// 앱을 켤 때 가장 먼저 하는 일. 다른 파일을 모두 읽은 뒤에 마지막으로 실행된다

// 저장된 것을 읽고 첫 화면을 연다. 대화 파일이 없으면 파일 고르는 화면을 연다
async function startApp() {
  // 이 기기에 저장된 대화 파일과 진도를 함께 읽는다
  let [file] = await Promise.all([
    deviceStore('readonly', (store) => store.get(language.prefix + 'pack')).catch(() => null),
    loadProgress(),
  ]);
  // 대화 파일이 이 기기에 없으면 비공개 저장소에서 내려받는다
  const info = await checkUploaded();
  if (!isDialogueFile(file) && window.cloud && (!db || info === false)) {
    msg('');
    return showWaiting();
  }
  if (!isDialogueFile(file) && info) {
    try {
      file = await download(info);
      deviceStore('readwrite', (store) => store.put(file, language.prefix + 'pack')).catch(
        () => {},
      );
    } catch (error) {
      lastError = error?.code || 'download';
      msg('');
      return showWaiting();
    }
  }
  await Promise.all([loadTalks(), loadReal()]);
  const realPlace = realToReturn();
  const talkPlace = talkToReturn();
  if (!isDialogueFile(file)) {
    return showFilePicker();
  }
  askToKeepData();
  setPack(file);
  // 마이크를 허용하느라 페이지가 다시 열렸으면 하던 곳으로 돌아간다
  const talkDialogue =
    talkPlace && pack.dialogues.find((dialogue) => dialogue.id === talkPlace.dialogueId);
  if (talkDialogue && TALK[talkDialogue.id]) {
    return talk(talkDialogue, talkPlace.index, talkList);
  }
  if (realPlace) {
    return realPractice(realPlace);
  }
  const cardBefore = cardToReturn();
  if (cardBefore) {
    mission = isTodayCard(cardBefore) ? 'new' : 'rev';
    card(cardBefore);
    msg('하던 문장으로 돌아왔어요. ‘녹음’을 한 번 더 눌러 주세요.');
  } else {
    home();
  }
}

startApp();
