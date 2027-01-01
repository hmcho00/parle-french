// "영어 실전 말하기"(docs/speak/)의 로그인과 저장소. 프랑스어 앱과 같은 계정, 같은 Firebase를 쓴다.
// 문장은 코드에 없다. 로그인한 계정의 users/<UID>/speak/ 에만 있다.
// 문서 이름은 종류~이름. 예: stories~2026-12-31-swap, practice~2026-12-31-swap
import { initializeApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, onAuthStateChanged, signInWithEmailAndPassword } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, doc, collection, getDocsFromServer, setDoc, updateDoc, deleteDoc, onSnapshot, writeBatch } from 'firebase/firestore';
import { config } from './config.js';

const app = initializeApp(config);
const auth = getAuth(app);
const store = getFirestore(app);
if (location.hostname === 'localhost') {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(store, '127.0.0.1', 8080);
}

const KINDS = ['stories', 'expressions', 'practice', 'marks', 'log', 'settings'];
const MINE = ['practice', 'marks', 'log', 'settings']; // 가져오기가 덮어쓰지 않는 내 기록
const all = () => collection(store, 'users', auth.currentUser.uid, 'speak');
const ref = (path) => doc(all(), path.replace('/', '~'));
const split = (id) => [id.slice(0, id.indexOf('~')), id.slice(id.indexOf('~') + 1)];

// 아이디만 치면 프랑스어 앱과 똑같이 뒤쪽을 붙인다
export const login = (id, pw) => signInWithEmailAndPassword(auth, id.includes('@') ? id : `${id}@parle.test`, pw);
export const onUser = (next) => onAuthStateChanged(auth, next);

export const db = {
  collection: (kind) => ({
    onSnapshot(next, fail) {
      let was;
      return onSnapshot(all(), { includeMetadataChanges: true }, (q) => {
        const { fromCache } = q.metadata;
        // 다른 종류가 바뀌었거나 저장 확인만 온 것이면 화면을 다시 그리지 않는다
        if (was === fromCache && !q.docChanges().some((c) => split(c.doc.id)[0] === kind)) return;
        was = fromCache;
        next({ docs: q.docs.filter((d) => split(d.id)[0] === kind).map((d) => ({ id: split(d.id)[1], data: () => d.data() })), metadata: { fromCache } });
      }, fail);
    },
  }),
  doc: (path) => ({ set: (v) => setDoc(ref(path), v), update: (v) => updateDoc(ref(path), v), delete: () => deleteDoc(ref(path)) }),
};

// 전부 꺼내기: {"stories": {"이름": {...}}, "practice": {...}, ...}
export async function backup() {
  const out = Object.fromEntries(KINDS.map((k) => [k, {}]));
  for (const d of (await getDocsFromServer(all())).docs) {
    const [kind, id] = split(d.id);
    if (out[kind]) out[kind][id] = d.data();
  }
  return out;
}

// 넣기: 이야기와 표현은 같은 이름이면 새 내용으로 바꾸고, 내 기록은 비어 있을 때만 넣는다
export async function load(text) {
  let file;
  try { file = JSON.parse(text); } catch { throw Error('형식이 맞지 않아요. 파일 내용을 처음부터 끝까지 그대로 넣어 주세요.'); }
  const isObject = (x) => x && typeof x === 'object' && !Array.isArray(x);
  const have = await backup();
  const todo = [];
  const count = {};
  for (const kind of KINDS) {
    if (!isObject(file?.[kind])) continue;
    for (const [id, v] of Object.entries(file[kind])) {
      if (!isObject(v) || !/^[\w-]+$/.test(id)) throw Error(`"${id}" 항목의 형식이 맞지 않아요.`);
      if (kind === 'stories' && !(Array.isArray(v.lines) && v.topic && /^\d{4}-\d\d-\d\d$/.test(v.date))) throw Error(`이야기 "${id}"에 날짜, 제목, 문장 중 빠진 것이 있어요.`);
      if (MINE.includes(kind) && have[kind][id]) continue;
      todo.push([`${kind}/${id}`, v]);
      count[kind] = (count[kind] || 0) + 1;
    }
  }
  if (!todo.length) throw Error('새로 넣을 내용이 없어요.');
  for (let i = 0; i < todo.length; i += 400) {
    const batch = writeBatch(store);
    todo.slice(i, i + 400).forEach(([path, v]) => batch.set(ref(path), v));
    await batch.commit();
  }
  return count;
}
