// 또박또박 받아쓰기 — 파이어베이스(Firestore + 익명 로그인)에 여행 기록 맞추기
// 앱 화면이 먼저 뜬 다음에 이 파일을 불러옵니다. 실패해도 앱은 계속 돌아갑니다.
//
// 저장 모양
//   keys/{기기 번호}   : 이 기기가 지금 내세운 열쇠(별명+비밀 숫자를 알아볼 수 없게 바꾼 글자)
//   travelers/{열쇠}   : 그 사람의 여행 기록 한 장. 같은 열쇠를 내세운 기기만 읽고 씁니다.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAuth, signInAnonymously, signOut, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { getFirestore, doc, getDoc, setDoc, runTransaction, serverTimestamp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

const KEY_LIMIT = 30;   // 한 기기 번호로 열쇠를 바꿔 내세울 수 있는 횟수(보안 규칙과 같은 숫자)

export async function create(config) {
  const app = initializeApp(config);
  const auth = getAuth(app);
  const db = getFirestore(app);

  // 이 기기의 번호(익명 로그인). 한 번 받으면 같은 기기에서는 계속 같은 번호.
  await new Promise((res) => { const un = onAuthStateChanged(auth, (u) => { un(); res(u); }); });
  if (!auth.currentUser) await signInAnonymously(auth);

  let held = null;   // 방금 내세운 열쇠(같은 열쇠면 다시 쓰지 않으려고)

  // "이 열쇠를 알고 있어요" 하고 내세우기
  async function assertKey(key) {
    if (held === key) return;
    let ref = doc(db, 'keys', auth.currentUser.uid);
    const snap = await getDoc(ref);
    const cur = snap.exists() ? snap.data() : null;
    if (cur && cur.key === key) { held = key; return; }
    let n = cur ? (cur.n || 0) + 1 : 1;
    if (n > KEY_LIMIT) {
      // 여럿이 함께 쓰는 기기라서 횟수를 다 썼으면 기기 번호를 새로 받습니다.
      await signOut(auth);
      await signInAnonymously(auth);
      ref = doc(db, 'keys', auth.currentUser.uid);
      n = 1;
    }
    await setDoc(ref, { key: key, n: n, at: serverTimestamp() });
    held = key;
  }

  // 다른 창에서 다른 사람이 들어와 열쇠가 바뀌었으면 한 번 다시 내세우고 해 봅니다.
  async function withKey(key, job) {
    await assertKey(key);
    try { return await job(); }
    catch (e) {
      if (!e || e.code !== 'permission-denied') throw e;
      held = null;
      await assertKey(key);
      return job();
    }
  }

  return {
    // 이 열쇠의 기록 읽기. 없으면 null
    open(key) {
      return withKey(key, async () => {
        const s = await getDoc(doc(db, 'travelers', key));
        return s.exists() ? s.data() : null;
      });
    },

    // 서버 기록을 읽어 mergeFn(서버 기록 또는 null)이 돌려준 것으로 바꿔 씁니다. 쓴 내용을 돌려줍니다.
    sync(key, mergeFn) {
      const ref = doc(db, 'travelers', key);
      return withKey(key, () => runTransaction(db, async (tx) => {
        const s = await tx.get(ref);
        const data = mergeFn(s.exists() ? s.data() : null);
        tx.set(ref, { ...data, updatedAt: serverTimestamp() });
        return data;
      }));
    },
  };
}
