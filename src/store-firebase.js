import { initializeApp } from 'firebase/app';
import {
  getAuth, onAuthStateChanged, GoogleAuthProvider, signInWithPopup,
  signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut,
} from 'firebase/auth';
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  doc, getDoc, setDoc, updateDoc, deleteDoc, collection, onSnapshot,
  serverTimestamp, arrayUnion, Timestamp, getDocs, increment, deleteField,
} from 'firebase/firestore';
import { getMessaging, getToken, onMessage, isSupported } from 'firebase/messaging';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const INVITE_DAYS = 7;
const inviteData = (coupleId, uid) => ({
  coupleId, createdBy: uid, createdAt: serverTimestamp(),
  expiresAt: Timestamp.fromMillis(Date.now() + INVITE_DAYS * 86400000),
});
function genCode() {
  const a = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(a, (x) => CODE_CHARS[x % CODE_CHARS.length]).join('');
}

export function createFirebaseStore(cfg) {
  const app = initializeApp(cfg.firebase);
  const auth = getAuth(app);
  const db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  });
  const fail = (p) => p.catch((e) => console.error(e));
  const colRef = (cid, path) => collection(db, 'couples', cid, ...path.split('/'));
  const docRef = (cid, path) => doc(db, 'couples', cid, ...path.split('/'));
  // patch 값의 특수 표기: {__inc: n} → 증감, {__del: 1} → 필드 삭제
  const conv = (patch) => Object.fromEntries(Object.entries(patch).map(([k, v]) => [k,
    v && typeof v === 'object' && '__inc' in v ? increment(v.__inc)
      : v && typeof v === 'object' && v.__del ? deleteField() : v]));

  return {
    mode: 'firebase',

    onAuth(cb) {
      return onAuthStateChanged(auth, (u) =>
        cb(u ? { uid: u.uid, displayName: u.displayName || '', email: u.email || '' } : null));
    },
    signInGoogle: () => signInWithPopup(auth, new GoogleAuthProvider()),
    signInEmail: (email, pw, create) =>
      create ? createUserWithEmailAndPassword(auth, email, pw) : signInWithEmailAndPassword(auth, email, pw),
    signOut: () => signOut(auth),

    watchProfile(uid, cb, onErr) {
      return onSnapshot(doc(db, 'users', uid), (s) => cb(s.exists() ? s.data() : {}), onErr);
    },

    async createCouple(uid, { name, startDate, color, bothColor }) {
      const code = genCode();
      const ref = doc(collection(db, 'couples'));
      await setDoc(ref, {
        members: [uid],
        names: { [uid]: name },
        colors: { [uid]: color, both: bothColor },
        birthdays: {},
        startDate: startDate || '',
        inviteCode: code,
        inviteExpiresAtMs: Date.now() + INVITE_DAYS * 86400000,
        createdAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'invites', code), inviteData(ref.id, uid));
      await setDoc(doc(db, 'users', uid), { coupleId: ref.id }, { merge: true });
      return ref.id;
    },

    async joinCouple(uid, code, { name, color }) {
      const c = code.trim().toUpperCase();
      let inv;
      try { inv = await getDoc(doc(db, 'invites', c)); } catch (e) {
        throw new Error('만료되었거나 사용할 수 없는 초대 코드입니다. 상대에게 새 코드를 요청해 주세요.');
      }
      if (!inv.exists()) throw new Error('초대 코드를 찾을 수 없습니다. 코드를 다시 확인해 주세요.');
      const coupleId = inv.data().coupleId;
      try {
        await updateDoc(doc(db, 'couples', coupleId), {
          members: arrayUnion(uid),
          [`names.${uid}`]: name,
          [`colors.${uid}`]: color,
        });
      } catch (e) {
        throw new Error('이미 두 사람이 연결된 달력이거나 연결 권한이 없습니다.');
      }
      await setDoc(doc(db, 'users', uid), { coupleId }, { merge: true });
      // 합류 완료: 초대 코드 즉시 폐기
      await deleteDoc(doc(db, 'invites', c)).catch(() => {});
      await updateDoc(doc(db, 'couples', coupleId), { inviteCode: '', inviteExpiresAtMs: 0 }).catch(() => {});
      return coupleId;
    },

    // 새 초대 코드 발급(기존 코드는 폐기)
    async regenerateInvite(uid, couple) {
      const code = genCode();
      await setDoc(doc(db, 'invites', code), inviteData(couple.id, uid));
      if (couple.inviteCode) await deleteDoc(doc(db, 'invites', couple.inviteCode)).catch(() => {});
      await updateDoc(doc(db, 'couples', couple.id), {
        inviteCode: code, inviteExpiresAtMs: Date.now() + INVITE_DAYS * 86400000,
      });
      return code;
    },

    watchCouple(id, cb, onErr) {
      return onSnapshot(doc(db, 'couples', id), (s) => cb(s.exists() ? { id: s.id, ...s.data() } : null), onErr);
    },
    updateCouple: (id, patch) => fail(updateDoc(doc(db, 'couples', id), patch)),

    watchEvents(id, cb, onErr) {
      let synced = false;
      return onSnapshot(collection(db, 'couples', id, 'events'), { includeMetadataChanges: true }, (qs) => {
        const changes = synced
          ? qs.docChanges()
            .filter((c) => !c.doc.metadata.hasPendingWrites)
            .map((c) => ({ type: c.type, ev: { id: c.doc.id, ...c.doc.data() } }))
          : [];
        if (!qs.metadata.fromCache) synced = true;
        cb(qs.docs.map((d) => ({ id: d.id, ...d.data() })), { fromCache: qs.metadata.fromCache, changes });
      }, onErr);
    },

    // 쓰기는 기다리지 않습니다: 오프라인이어도 화면에는 즉시 반영되고, 연결되면 자동 전송됩니다.
    saveEvent(cid, ev) {
      const { id, ...data } = ev;
      const ref = id ? doc(db, 'couples', cid, 'events', id) : doc(collection(db, 'couples', cid, 'events'));
      fail(setDoc(ref, data));
      return ref.id;
    },
    // ---- 범용(게시판·댓글·장소) ----
    watchCol(cid, path, cb, onErr) {
      let synced = false;
      return onSnapshot(colRef(cid, path), { includeMetadataChanges: true }, (qs) => {
        const changes = synced
          ? qs.docChanges()
            .filter((c) => !c.doc.metadata.hasPendingWrites)
            .map((c) => ({ type: c.type, ev: { id: c.doc.id, ...c.doc.data() } }))
          : [];
        if (!qs.metadata.fromCache) synced = true;
        cb(qs.docs.map((d) => ({ id: d.id, ...d.data() })), { fromCache: qs.metadata.fromCache, changes });
      }, onErr);
    },
    putDoc(cid, path, data) {
      const { id, ...d } = data;
      const ref = id ? docRef(cid, `${path}/${id}`) : doc(colRef(cid, path));
      fail(setDoc(ref, d));
      return ref.id;
    },
    patchDoc: (cid, path, patch) => fail(updateDoc(docRef(cid, path), conv(patch))),
    delDoc: (cid, path) => fail(deleteDoc(docRef(cid, path))),
    async listOnce(cid, path) {
      return (await getDocs(colRef(cid, path))).docs.map((d) => ({ id: d.id, ...d.data() }));
    },

    deleteEvent: (cid, id) => fail(deleteDoc(doc(db, 'couples', cid, 'events', id))),

    addPhoto(cid, data, uid) {
      const ref = doc(collection(db, 'couples', cid, 'photos'));
      fail(setDoc(ref, { data, createdBy: uid, createdAtMs: Date.now() }));
      return ref.id;
    },
    async getPhoto(cid, id) {
      const s = await getDoc(doc(db, 'couples', cid, 'photos', id));
      return s.exists() ? s.data().data : null;
    },
    deletePhoto: (cid, id) => fail(deleteDoc(doc(db, 'couples', cid, 'photos', id))),

    async pushSupported() {
      return !!cfg.vapidKey && (await isSupported().catch(() => false));
    },
    async enablePush(uid, onStep = () => {}) {
      // 단계마다 제한 시간을 두어, 멈춘 지점을 화면에 알려 준다.
      const within = (p, ms, msg) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(msg)), ms))]);
      if (!cfg.vapidKey) throw new Error('알림 키(VAPID)가 아직 설정되지 않았습니다.');
      onStep('지원 확인 중…');
      if (!(await within(isSupported(), 8000, '[0단계] 이 브라우저의 알림 지원 여부를 확인하지 못했습니다. 크롬으로 열어 주세요.'))) throw new Error('이 브라우저는 푸시 알림을 지원하지 않습니다.');
      onStep('1/4 허용 확인…');
      const perm = await within(Notification.requestPermission(), 30000, '[1단계] 알림 허용 창이 뜨지 않았습니다. 휴대폰 설정에서 이 앱(또는 크롬)의 알림을 허용해 주세요.');
      if (perm !== 'granted') throw new Error('알림 권한이 꺼져 있습니다. 휴대폰 설정에서 허용해 주세요.');
      onStep('2/4 앱 준비…');
      navigator.serviceWorker.register('./sw.js').catch(() => {});
      const reg = await within(navigator.serviceWorker.ready, 15000, '[2단계] 앱 준비가 끝나지 않았습니다. 앱을 완전히 닫았다가 다시 열어 주세요.');
      const messaging = getMessaging(app);
      onStep('3/4 기기 등록…');
      const token = await within(getToken(messaging, { vapidKey: cfg.vapidKey, serviceWorkerRegistration: reg }), 25000, '[3단계] 알림 서버 응답이 없습니다. 인터넷 연결을 확인하고 다시 눌러 주세요.');
      if (!token) throw new Error('[3단계] 기기 등록 값을 받지 못했습니다. 다시 눌러 주세요.');
      onStep('4/4 저장…');
      await within(setDoc(doc(db, 'users', uid), { fcmTokens: arrayUnion(token) }, { merge: true }), 15000, '[4단계] 등록 정보를 저장하지 못했습니다. 인터넷 연결을 확인해 주세요.');
      return token;
    },
    async refreshPush(uid, onForeground) {
      if (!cfg.vapidKey || !(await isSupported().catch(() => false))) return null;
      if (Notification.permission !== 'granted') return null;
      const reg = await navigator.serviceWorker.ready;
      const messaging = getMessaging(app);
      const token = await getToken(messaging, { vapidKey: cfg.vapidKey, serviceWorkerRegistration: reg });
      if (token) await setDoc(doc(db, 'users', uid), { fcmTokens: arrayUnion(token) }, { merge: true });
      if (onForeground && !this._fg) {
        this._fg = true;
        onMessage(messaging, (p) => onForeground(p.notification || p.data || {}));
      }
      return token;
    },
  };
}
