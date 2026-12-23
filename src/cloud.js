// 로그인하고, 앱(app.js)이 쓰는 저장소를 Firestore에 연결한다.
import { initializeApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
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
  'auth/popup-blocked': '로그인 창이 막혔어요. 브라우저에서 팝업을 허용하고 다시 눌러 주세요.',
  'auth/popup-closed-by-user': '로그인 창이 닫혔어요. 다시 눌러 주세요.',
  'auth/cancelled-popup-request': '',
};

function login() {
  const go = button('구글 계정으로 로그인', 'google', async () => {
    msg.textContent = '';
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    try {
      await signInWithPopup(auth, provider);
    } catch (err) {
      msg.textContent = ERRORS[err.code] ?? `로그인하지 못했어요. 다시 눌러 주세요. (${err.code})`;
    }
  });
  root.replaceChildren(title(), go);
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
