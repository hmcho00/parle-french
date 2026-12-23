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

function login() {
  root.innerHTML = `<form id="login"><h1>매일 프랑스어 대화</h1>
    <label for="email">이메일</label><input id="email" type="email" autocomplete="username" required>
    <label for="pw">비밀번호</label><input id="pw" type="password" autocomplete="current-password" required>
    <button class="main">로그인</button></form>`;
  const form = document.getElementById('login');
  form.onsubmit = async (e) => {
    e.preventDefault();
    const button = form.querySelector('button');
    button.disabled = true;
    msg.textContent = '';
    try {
      await signInWithEmailAndPassword(auth, form.email.value.trim(), form.pw.value);
    } catch (err) {
      msg.textContent = err.code === 'auth/network-request-failed'
        ? '인터넷 연결을 확인해 주세요.'
        : err.code === 'auth/too-many-requests'
          ? '여러 번 틀려서 잠시 막혔어요. 조금 있다가 다시 해 주세요.'
          : '이메일이나 비밀번호가 맞지 않아요.';
      button.disabled = false;
    }
  };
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
onAuthStateChanged(auth, (user) => {
  out.hidden = !user;
  if (!user) return started ? location.reload() : login();
  if (started) return;
  started = true;
  root.textContent = '불러오는 중…';
  const s = document.createElement('script');
  s.src = 'app.js';
  document.body.append(s);
});
