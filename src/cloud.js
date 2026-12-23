// 로그인하고, 앱(app.js)이 쓰는 저장소를 Firestore에 연결한다.
import { initializeApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, doc, collection, getDocFromServer, getDocsFromServer, setDoc, onSnapshot } from 'firebase/firestore';
import { config } from './config.js';

const app = initializeApp(config);
const auth = getAuth(app);
const store = getFirestore(app);
if (location.hostname === 'localhost') {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(store, '127.0.0.1', 8080);
}

const wrap = (s) => ({ id: s.id, exists: s.exists(), data: () => s.data() });
// 계정마다 따로: users/<UID>/cards/d01
const mine = (path) => `users/${auth.currentUser.uid}/${path}`;
// 연결이 없을 때 빈 결과를 진짜로 믿으면 온라인 진도를 덮어쓸 수 있어서, 읽기는 서버에서만 한다
const db = {
  doc: (path) => ({
    get: async () => wrap(await getDocFromServer(doc(store, mine(path)))),
    set: (value) => setDoc(doc(store, mine(path)), value),
  }),
  collection: (path) => ({
    get: async () => ({ docs: (await getDocsFromServer(collection(store, mine(path)))).docs.map(wrap) }),
    onSnapshot: (next, fail) => onSnapshot(collection(store, mine(path)), (q) => next({ docs: q.docs.map(wrap) }), fail),
  }),
};
window.cloud = { use: async (name) => (name === 'db' ? db : null) };

const root = document.getElementById('app');
const msg = document.getElementById('msg');
const out = document.getElementById('out');

const button = (text, id, onclick) => Object.assign(document.createElement('button'), { type: 'button', id, className: 'main', textContent: text, onclick });
const title = () => Object.assign(document.createElement('h1'), { textContent: '매일 프랑스어 대화' });
const ERRORS = {
  'auth/network-request-failed': '인터넷 연결을 확인해 주세요.',
  'auth/too-many-requests': '여러 번 틀려서 잠시 막혔어요. 조금 있다가 다시 해 주세요.',
};
// Firebase는 이메일 모양의 아이디만 받는다. 아이디만 치면 뒤쪽을 붙여 준다
const email = (id) => (id.includes('@') ? id : `${id}@parle.test`);

function login() {
  const form = Object.assign(document.createElement('form'), { id: 'login' });
  form.innerHTML = `<label for="who">아이디</label><input id="who" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" required>
    <label for="pw">비밀번호</label><input id="pw" type="password" autocomplete="current-password" required>
    <button class="main">로그인</button>`;
  form.onsubmit = async (e) => {
    e.preventDefault();
    const go = form.querySelector('button');
    go.disabled = true;
    msg.textContent = '';
    try {
      await signInWithEmailAndPassword(auth, email(form.who.value.trim()), form.pw.value);
    } catch (err) {
      msg.textContent = ERRORS[err.code] ?? '아이디나 비밀번호가 맞지 않아요.';
      go.disabled = false;
    }
  };
  root.replaceChildren(title(), form);
}

// Firestore 규칙이 아직 없거나 잘못되어 내 저장소가 막혀 있을 때
function blocked() {
  const p = Object.assign(document.createElement('p'), { id: 'blocked', textContent: '로그인은 됐지만 저장소가 열리지 않아요. Firebase의 Firestore 규칙을 확인해 주세요.' });
  root.replaceChildren(title(), p, button('로그아웃', 'other', () => signOut(auth).then(() => location.reload())));
  out.hidden = true;
}

// 로그아웃하면 이 기기에 남은 대화 파일과 진도도 지운다(온라인에 저장된 것은 그대로다)
out.onclick = async () => {
  if (out.dataset.sure !== '1') {
    out.dataset.sure = '1';
    out.textContent = '정말 로그아웃할까요? 한 번 더 누르세요';
    return;
  }
  Object.keys(localStorage).filter((k) => k.startsWith('fr-talk')).forEach((k) => localStorage.removeItem(k));
  indexedDB.deleteDatabase('fr-talk');
  await signOut(auth);
  location.reload();
};

let started = false;
onAuthStateChanged(auth, async (user) => {
  out.hidden = !user;
  if (!user) return started ? location.reload() : login();
  if (started) return;
  started = true;
  root.textContent = '불러오는 중…';
  try {
    await Promise.race([getDocFromServer(doc(store, mine('cards/settings'))), new Promise((ok) => setTimeout(ok, 6000))]);
  } catch (err) {
    // 인터넷이 없을 때는 이 기기에 저장된 것으로 연다
    if (err.code === 'permission-denied') return blocked();
  }
  const s = document.createElement('script');
  s.src = (await window.versions?.['app.js']) ?? 'app.js'; // index.html이 찾은 가장 새 파일
  document.body.append(s);
});
