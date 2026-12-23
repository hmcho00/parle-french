// 로그인하고, 앱(app.js)이 쓰는 저장소를 Firestore에 연결한다.
import { initializeApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, doc, collection, getDoc, getDocs, setDoc, onSnapshot } from 'firebase/firestore';
import { config } from './config.js';

const app = initializeApp(config);
const auth = getAuth(app);
const store = getFirestore(app);
if (location.hostname === 'localhost') {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(store, '127.0.0.1', 8080);
}

const wrap = (s) => ({ id: s.id, exists: s.exists(), data: () => s.data() });
const db = {
  doc: (path) => ({
    get: async () => wrap(await getDoc(doc(store, path))),
    set: (value) => setDoc(doc(store, path), value),
  }),
  collection: (path) => ({
    get: async () => ({ docs: (await getDocs(collection(store, path))).docs.map(wrap) }),
    onSnapshot: (next, fail) => onSnapshot(collection(store, path), (q) => next({ docs: q.docs.map(wrap) }), fail),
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
const email = (id) => (id.includes('@') ? id : `${id}@parle-french.firebaseapp.com`);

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

// 규칙이 막는 계정이면 앱을 열지 않는다. UID는 처음 주인을 정할 때 필요하다
function stranger(user) {
  const p = Object.assign(document.createElement('p'), { textContent: '이 계정으로는 열 수 없어요. 주인 계정으로 다시 로그인해 주세요.' });
  const id = Object.assign(document.createElement('p'), { className: 'sub', id: 'uid', textContent: `사용자 UID: ${user.uid}` });
  root.replaceChildren(title(), p, id, button('다른 계정으로 로그인', 'other', () => signOut(auth).then(() => location.reload())));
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
    await getDoc(doc(store, 'cards/settings'));
  } catch (err) {
    // 인터넷이 없을 때는 이 기기에 저장된 것으로 연다
    if (err.code === 'permission-denied') return stranger(user);
  }
  const s = document.createElement('script');
  s.src = 'app.js';
  document.body.append(s);
});
