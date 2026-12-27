// 오늘 무엇을 할지 정하기: 앵키 복습 규칙, 새 대화를 배우는 요일, 오늘 할 문장 줄 세우기

// 새 문장은 1분 뒤, 10분 뒤에 다시 나오고, 그다음부터 날짜 단위로 복습한다
const STEPS = [1, 10];

// 고른 평가(rating: 0 막힘, 1 버벅, 2 술술)에 따라 문장의 다음 상태를 계산한다
function nextState(item, rating, now = Date.now()) {
  const next = { ...item, t: now };
  const day = today();
  const learn = (step, length) => {
    next.k = step;
    next.d = now + length * MINUTE;
    return next;
  };
  // 1. 아직 배우는 중인 문장: 분 단위로 다시 나온다
  if (item.s !== 2) {
    next.s = item.s === 3 ? 3 : 1;
    const steps = item.s === 3 ? [10] : STEPS;
    if (rating === 0) {
      return learn(0, steps[0]);
    }
    if (rating === 1) {
      return learn(item.k, item.k === 0 && steps.length > 1 ? 6 : steps[item.k]);
    }
    if (item.k + 1 < steps.length) {
      return learn(item.k + 1, steps[item.k + 1]);
    }
    // 마지막 단계에서 술술을 고르면 외운 문장이 되고, 내일부터 날짜 단위로 복습한다
    next.v = item.s === 3 ? Math.max(1, item.v) : 1;
    next.s = 2;
    next.k = 0;
    next.d = day + next.v;
    return next;
  }
  // 2. 이미 외운 문장: 날짜 단위로 다시 나온다. late는 예정보다 늦은 날 수
  const late = Math.max(0, day - item.d);
  // 이번 주 누적 복습으로 예정보다 먼저 본 문장: 막히지 않았으면 원래 날짜를 지킨다
  if (item.d > day && rating > 0) {
    if (rating === 1) {
      next.e = Math.max(1.3, item.e - 0.15);
    }
    return next;
  }
  // 막힘: 10분 뒤부터 다시 배운다
  if (rating === 0) {
    next.s = 3;
    next.v = 1;
    next.e = Math.max(1.3, item.e - 0.2);
    return learn(0, 10);
  }
  // 버벅은 간격을 1.2배로, 술술은 쉬움 정도(처음에 2.5)만큼 늘린다
  const hard = Math.max(item.v + 1, Math.round(item.v * 1.2));
  if (rating === 1) {
    next.e = Math.max(1.3, item.e - 0.15);
    next.v = hard;
  } else {
    next.v = Math.max(hard + 1, Math.round((item.v + late / 2) * item.e));
  }
  next.d = day + next.v;
  return next;
}

// 다음에 나올 때를 글로: 10분 뒤, 내일, 3일 뒤, 2달 뒤
const whenText = (item, dialogue) => {
  if (item.s !== 2) {
    return Math.round((item.d - Date.now()) / MINUTE) + '분 뒤';
  }
  const days = nextReviewDay(dialogue, item.d) - today();
  return days === 1
    ? '내일'
    : days < 30
      ? days + '일 뒤'
      : days < 365
        ? (days / 30).toFixed(1).replace('.0', '') + '달 뒤'
        : (days / 365).toFixed(1).replace('.0', '') + '년 뒤';
};

// 다음 복습 날
const nextText = (item) =>
  item.state.s !== 2
    ? '배우는 중'
    : isDue(item)
      ? '복습할 차례'
      : '다음 복습 ' + whenText(item.state, item.line.dialogue);

// 이미 배우기 시작한 대화들
const startedDialogues = () => pack.dialogues.filter((dialogue) => progress[dialogue.id]);

// 배우기 시작한 대화의 모든 문장. 문장(line)과 외운 상태(state)를 한 묶음으로 만든다
const allCards = () =>
  startedDialogues().flatMap((dialogue) =>
    dialogue.lines.map((sentence) => ({
      line: sentence,
      state: progress[dialogue.id].c[sentence.id] ?? { s: 0, k: 0, d: 0, v: 0, e: 2.5, t: 0 },
    })),
  );

// 일주일에 대화 1개에서 3개. 새 대화를 배우는 요일(월=0)이고, 쉬거나 빠진 날이 있으면 다음 공부하는 날에 이어서 배운다
const LEARN_DAYS = language.learnDays;
const SUNDAY = 6;

// 쉬는 날 설정이 바뀐 기록. from 그날부터, days 쉬는 요일(월=0), hol 공휴일에도 쉴지, c 나라('auto'는 지금 있는 나라).
// 설정을 바꿔도 지난날의 달성과 미완료는 그대로 두려고 한 줄씩 더한다
let restPlan = [{ from: 0, days: [5, 6], hol: false, c: 'auto' }];

// 그날에 맞는 쉬는 날 설정
const restRule = (day) => restPlan.findLast((rule) => rule.from <= day) || restPlan[0];

// 그날의 공휴일 이름. 쉬는 날로 고르지 않아도 달력에는 나온다
const holidayName = (day) => holidayOf(day, holidayCountry(restRule(day).c));

// 쉬는 날인지
const isRest = (day) => {
  const rule = restRule(day);
  return rule.days.includes(weekday(day)) || (rule.hol && !!holidayName(day));
};

// 공부를 시작하는 날: 시작하는 주에서 첫 대화를 배우는 요일. 예: 화·목이면 화요일, 월·화·목이면 월요일
const startDay = () => START_MONDAY + LEARN_DAYS[plan[0][1]][0];

// 공부하는 날인지(시작일 뒤의 쉬지 않는 날)
const studyDay = (day) => !!trial || (day >= startDay() && !isRest(day));

// 그 주의 to번째 요일(월=0)까지에서 마지막으로 공부하는 날. 모두 쉬면 -1
const lastStudyDay = (day, to = 6) => {
  const monday = mondayOf(day);
  for (let date = monday + to; date >= monday; date--) {
    if (!isRest(date)) {
      return date;
    }
  }
  return -1;
};

// 한 주 동안 배운 대화를 모아서 복습하는 날: 그 주에 마지막으로 공부하는 날(보통 금요일).
// 일요일에도 새 대화를 배울 수 있는 말(영어)은 토요일까지에서 찾는다
const reviewDay = (day) => lastStudyDay(day, LEARN_DAYS[3].includes(SUNDAY) ? SUNDAY - 1 : SUNDAY);

// 그 날이 쉬는 날이면 다음 공부하는 날
const nextStudy = (day) => {
  while (!studyDay(day)) {
    day++;
  }
  return day;
};

// 다 못 외운 대화는 다음 공부하는 날에 그날의 대화로 이어진다
const notFinished = (dialogue) =>
  dialogue.lines.some((sentence) => (progress[dialogue.id].c[sentence.id]?.s ?? 0) < 2);

// 그 대화를 배운 날. 아직 다 못 외웠으면 오늘
const learnDay = (dialogue) => {
  const day = today();
  const saved = progress[dialogue.id];
  const lastDay = Math.max(saved.day, saved.on || 0);
  return lastDay < day && studyDay(day) && notFinished(dialogue) ? day : lastDay;
};

// 오늘 배우는 대화인지
const isTodayDialogue = (dialogue) => !!progress[dialogue.id] && learnDay(dialogue) === today();

// plan: [[몇 번째 대화부터, 일주일에 몇 개], …]. 속도를 바꿔도 지난 주 묶음은 그대로 둔다
let plan = [[0, language.pace]];

// 몇 번째 대화인지에 따라 일주일에 배우는 개수
const paceAt = (number) => plan.findLast((change) => change[0] <= number)[1];

// 대화를 주마다 묶는다. 예: [[1, 2], [3, 4], …]
function weekGroups() {
  const result = [];
  const total = pack.dialogues.length;
  for (let index = 0; index < total;) {
    const until = Math.min(
      index + paceAt(index),
      plan.find((change) => change[0] > index)?.[0] ?? total,
      total,
    );
    result.push(pack.dialogues.slice(index, until));
    index = until;
  }
  return result;
}

// 그 주에 배운 대화들
const learnedInWeek = (day) =>
  startedDialogues().filter((dialogue) => mondayOf(learnDay(dialogue)) === mondayOf(day));

// 아직 안 배운 대화 중 첫 번째
const nextNewDialogue = () => pack.dialogues.find((dialogue) => !progress[dialogue.id]);

// 그 주에 배우는 대화 개수
const paceOfWeek = (day) =>
  paceAt((learnedInWeek(day)[0] || nextNewDialogue() || pack.dialogues.at(-1)).n);

// 그 날 새 대화를 배울 차례인지
const hasNewOn = (day) =>
  studyDay(day) &&
  !!nextNewDialogue() &&
  learnedInWeek(day).length <
    LEARN_DAYS[paceOfWeek(day)].filter((slot) => slot <= weekday(day)).length;

// 복습이 하루 한도보다 많이 밀려서 새 대화를 잠시 멈췄는지(language.js에서 holdNew를 켠 말만)
const isHoldingNew = () =>
  language.holdNew && reviewLimit > 0 && dueCards().length + reviewedToday() > reviewLimit;

// 오늘 새로 시작할 대화. 없으면 null
const newDialogueToday = () =>
  (trial || (hasNewOn(today()) && !isHoldingNew())) && !pack.dialogues.some(isTodayDialogue)
    ? nextNewDialogue()
    : null;

// 한 주의 마지막 공부하는 날(보통 금요일)에는 이번 주 대화를 모두 복습한다. 일주일에 3개면 수요일에도 한다. 배운 다음 날 복습은 앵키 날짜로 나온다
const isWeekReview = (dialogue, day) => {
  const lastDay = learnDay(dialogue);
  return (
    studyDay(day) &&
    lastDay < day &&
    mondayOf(lastDay) === mondayOf(day) &&
    (day === reviewDay(day) || (paceOfWeek(day) === 3 && weekday(day) === 2))
  );
};

// 다음에 나오는 날. 쉬는 날에 걸리면 다음 공부하는 날로 미룬다
const nextReviewDay = (dialogue, due) => {
  const now = today();
  for (let day = now + 1; day < due && mondayOf(day) === mondayOf(now); day++) {
    if (isWeekReview(dialogue, day)) {
      return day;
    }
  }
  return nextStudy(Math.max(due, now + 1));
};

// 그 대화가 몇 번째 주에 있는지(0부터)
const weekNumber = (dialogue) =>
  dialogue ? weekGroups().findIndex((group) => group.includes(dialogue)) : -1;

// 오늘의 대화. 하던 것이 있으면 그것, 없으면 새 대화
const todayDialogue = () => pack.dialogues.find(isTodayDialogue) || newDialogueToday();

// 대화마다 배운 날이나 배울 날. 앞으로의 날짜는 지금 진도와 속도로 하루씩 따져서 정한다
function schedule() {
  const day = today();
  const days = new Map();
  const weeks = {};
  const assign = (dialogue, learnOn) => {
    days.set(dialogue, learnOn);
    (weeks[mondayOf(learnOn)] ??= []).push(dialogue);
  };
  for (const dialogue of startedDialogues()) {
    assign(dialogue, notFinished(dialogue) ? nextStudy(day) : learnDay(dialogue));
  }
  let candidate = nextStudy(day);
  for (const dialogue of pack.dialogues) {
    if (days.has(dialogue)) {
      continue;
    }
    for (; ; candidate++) {
      const sameWeek = weeks[mondayOf(candidate)] || [];
      if (
        studyDay(candidate) &&
        !sameWeek.some((other) => days.get(other) === candidate) &&
        sameWeek.length <
          LEARN_DAYS[paceAt((sameWeek[0] || dialogue).n)].filter(
            (slot) => slot <= weekday(candidate),
          ).length
      ) {
        break;
      }
    }
    assign(dialogue, candidate);
  }
  return days;
}

// 챕터가 있으면 챕터 이름, 없으면 예: 1주차 2번째 대화
const dialogueLabel = (dialogue) =>
  dialogue.chapter
    ? chapterTitle(dialogue)
    : `${weekNumber(dialogue) + 1}주차 ${weekGroups()[weekNumber(dialogue)].indexOf(dialogue) + 1}번째 대화`;

// 대화 순서, 문장 순서로 줄 세우는 규칙
const byOrder = (first, second) =>
  first.line.dialogue.n - second.line.dialogue.n || first.line.index - second.line.index;

// 오늘 복습할 문장인지
const isDue = (item) =>
  studyDay(today()) &&
  (item.state.d <= today() ||
    (isWeekReview(item.line.dialogue, today()) && today(item.state.t) < today()));

// 오늘의 미션 둘: 'new' 오늘의 진도, 'rev' 누적 복습(하루 한도까지만). 한도에 걸리면 앵키 날짜가 된 문장이 먼저다
const LIMITS = language.limits;

// 하루에 복습할 문장 수. 0이면 전부
let reviewLimit = language.limit;

// 켜 둔 파트들(language.js의 PARTS)
let partsOn = language.parts;

// 지금 하는 미션: 'new' 오늘의 진도, 'rev' 누적 복습, null 첫 화면
let mission = null;

// 설정을 마지막으로 바꾼 시각
let settingsTime = 0;

// 저장된 쉬는 날 설정이 맞는 모양인지. 공부하는 요일이 하루는 있어야 다음 공부하는 날을 찾을 수 있다
const isRestPlan = (rules) =>
  Array.isArray(rules) &&
  rules.length > 0 &&
  rules.every(
    (rule) =>
      Number.isInteger(rule?.from) && Array.isArray(rule.days) && new Set(rule.days).size < 7,
  );

// 저장된 파트가 맞는 모양인지. 하나는 켜져 있어야 한다
const isPartList = (parts) =>
  Array.isArray(parts) && parts.length > 0 && parts.every((part) => Object.hasOwn(PARTS, part));

// 다른 기기의 설정이 더 나중 것이면 그것을 쓴다
const mergeSettings = (settings) => {
  if (settings && LIMITS.includes(settings.limit) && settings.t > settingsTime) {
    reviewLimit = settings.limit;
    settingsTime = settings.t;
    if (Array.isArray(settings.plan) && settings.plan[0]?.n === 0) {
      plan = settings.plan.map((change) => [change.n, change.p]);
    }
    if (isRestPlan(settings.rest)) {
      restPlan = settings.rest;
    }
    if (isPartList(settings.parts)) {
      partsOn = settings.parts;
      if (pack) {
        chooseDialogues();
      }
    }
  }
};

// 복습 한도와 속도를 저장한다
const saveSettings = (count) => {
  reviewLimit = count;
  settingsTime = Date.now();
  const settings = {
    limit: reviewLimit,
    plan: plan.map(([n, p]) => ({ n, p })),
    rest: restPlan,
    parts: partsOn,
    t: settingsTime,
  };
  try {
    localStorage.setItem(deviceKey('limit'), JSON.stringify(settings));
  } catch {}
  if (db) {
    saveQueue = saveQueue
      .then(() => db.doc('cards/settings').set(settings))
      .catch(() => msg('설정을 온라인에 저장하지 못했어요. 이 기기에는 저장됐어요.'));
  }
};

// 쉬는 날을 오늘부터 바꾼다. change 예: { days: [5, 6] }
function setRest(change) {
  const day = today();
  const { days, hol, c } = { ...restRule(day), ...change };
  if (new Set(days).size > 6) {
    return msg('공부하는 요일이 하루는 있어야 해요.');
  }
  msg('');
  restPlan = [...restPlan.filter((rule) => rule.from < day), { from: day, days, hol, c }];
  saveSettings(reviewLimit);
}

// 파트 하나를 켜거나 끈다
function togglePart(part) {
  const next = partsOn.includes(part) ? partsOn.filter((on) => on !== part) : [...partsOn, part];
  const inFile = pack.file.dialogues.map((dialogue) => dialogue.part);
  if (!next.some((on) => inFile.includes(on))) {
    return msg('공부할 파트가 하나는 있어야 해요.');
  }
  msg('');
  partsOn = next;
  // plan은 대화의 순서 번호로 적혀 있는데 그 번호가 바뀌므로, 지금 속도로 처음부터 다시 묶는다
  plan = [[0, plan.at(-1)[1]]];
  chooseDialogues();
  saveSettings(reviewLimit);
}

// 새 대화를 배우는 요일에 일요일이 들어가거나 빠지면 '쉬는 날' 설정도 같이 바꾼다
function restOnSunday(rest) {
  const { days } = restRule(today());
  const hadSunday = LEARN_DAYS[plan.at(-1)[1]].includes(SUNDAY);
  if (!rest && days.includes(SUNDAY)) {
    setRest({ days: days.filter((at) => at !== SUNDAY) });
  } else if (rest && hadSunday && !days.includes(SUNDAY)) {
    setRest({ days: [...days, SUNDAY] });
  }
}

// 이미 시작한 주는 그대로 두고, 그다음 묶음부터 새 속도로 바꾼다
function setPace(count) {
  restOnSunday(!LEARN_DAYS[count].includes(SUNDAY));
  const nextNumber = nextNewDialogue()?.n;
  if (nextNumber == null) {
    return;
  }
  const from =
    weekGroups()
      .map((group) => group[0].n)
      .find((number) => number >= nextNumber) ?? pack.dialogues.length;
  plan = plan.filter((change) => change[0] < from);
  if (!plan.length || plan.at(-1)[1] !== count) {
    plan.push([from, count]);
  }
  saveSettings(reviewLimit);
}

// 오늘 대화에 든 문장인지
const isTodayCard = (item) => isTodayDialogue(item.line.dialogue);

// 오늘 이미 복습한 문장 수
const reviewedToday = () =>
  allCards().filter((item) => !isTodayCard(item) && today(item.state.t) === today()).length;

// 오늘 복습할 문장들. 앵키 날짜가 된 것이 앞에 온다. 한도에 걸리면 뒤의 것이 다음으로 밀린다
const dueCards = () => {
  const order = hardFirst();
  return allCards()
    .filter((item) => !isTodayCard(item) && item.state.s === 2 && isDue(item))
    .sort(
      (item, other) => (other.state.d <= today()) - (item.state.d <= today()) || order(item, other),
    );
};

// 복습 순서: 자주 틀린 문장이 앞에 오고, 틀린 횟수가 같으면 섞는다.
// 대화 순서대로 나오면 앞 문장이 힌트가 되어서 외운 것인지 알기 어렵다
const hardFirst = () => {
  const counts = new Map(missCounts().map((item) => [item.line.id, item]));
  return (item, other) =>
    byMisses(counts.get(item.line.id), counts.get(other.line.id)) || mixed(item, other);
};

// 섞는 규칙. 날짜와 문장 번호로 뒤죽박죽인 수를 만들어 그 순서로 세운다.
// 진짜 무작위로 하면 카드를 넘길 때마다, 기기마다 순서가 달라져서 하루 동안은 같은 순서가 되게 한다
const mixNumber = (item) => {
  let number = today();
  for (const letter of item.line.id) {
    number = Math.imul(number ^ letter.charCodeAt(0), 2654435761);
    number ^= number >>> 15;
  }
  return number >>> 0;
};
const mixed = (item, other) => mixNumber(item) - mixNumber(other) || byOrder(item, other);

// 지금 할 문장을 세 줄로 나눈다: learning 배우는 중, review 복습, unseen 새 문장
function queue() {
  if (!studyDay(today())) {
    return { learning: [], review: [], unseen: [] };
  }
  const candidates = allCards().filter(
    (item) => !mission || isTodayCard(item) === (mission === 'new'),
  );
  const byTime = (item, other) => item.state.d - other.state.d;
  const learning = candidates
    .filter((item) => item.state.s === 1 || item.state.s === 3)
    .sort(byTime);
  const review =
    mission === 'new'
      ? []
      : (reviewLimit
          ? dueCards().slice(0, Math.max(0, reviewLimit - reviewedToday()))
          : dueCards()
        ).sort(hardFirst());
  const unseen = candidates.filter((item) => item.state.s === 0);
  return { learning, review, unseen };
}

// 카드 오른쪽 위에 보이는 번호. 예: 4/6
// 같은 문장이 다시 나오면 같은 번호가 나온다. 몇 번을 더 보든 전체 수가 늘지 않게 하기 위해서다
function cardNumber(line) {
  const { dialogue } = line;
  // 오늘의 진도: 대화에서 몇 번째 문장인지
  if (isTodayDialogue(dialogue)) {
    return `${line.index + 1}/${dialogue.lines.length}`;
  }
  // 누적 복습: 오늘 몇 번째로 복습하는 문장인지. 오늘 평가한 순서대로 번호를 매기고, 아직 안 한 문장이 그 뒤에 온다
  const reviewIds = new Set(
    allCards()
      .filter((item) => !isTodayCard(item))
      .map((item) => item.line.id),
  );
  const ratings = records[today()]?.r || {};
  const done = Object.keys(ratings).filter((id) => reviewIds.has(id));
  const { learning, review } = queue();
  const left = [...learning, ...review]
    .map((item) => item.line.id)
    .filter((id) => reviewIds.has(id) && !done.includes(id));
  const place = done.includes(line.id) ? done.indexOf(line.id) : done.length;
  return `${place + 1}/${done.length + left.length}`;
}

// 오늘 미션이 어디까지 됐는지 보고, 새로 달성했으면 기록한다
function countLeft() {
  const missionBefore = mission;
  const newDialogue = newDialogueToday();
  mission = 'new';
  const newQueue = queue();
  mission = 'rev';
  const reviewQueue = queue();
  mission = missionBefore;
  return {
    newDialogue,
    newQueue,
    reviewQueue,
    newCount: newDialogue
      ? newDialogue.lines.length
      : newQueue.unseen.length + newQueue.learning.length,
    reviewCount: reviewQueue.review.length + reviewQueue.learning.length,
  };
}
