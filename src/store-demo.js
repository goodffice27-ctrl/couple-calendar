// 데모 모드: Firebase 설정 전, 이 기기 안에서만 동작하는 미리보기용 저장소.
// 같은 브라우저의 두 탭을 각각 "나 / 상대" 시점으로 열면 실시간 동기화를 흉내 냅니다.
import { toNum, toStr } from './recur.js';

const KEY = 'cc-demo-v2';

function localToday() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function seed() {
  const t = toNum(localToday());
  const d = (k) => toStr(t + k);
  const base = { photos: [], memo: '', remind: null, repeat: 'none', notifyPending: false, nextReminderAt: null };
  const ev = (id, o) => ({ id, ...base, endDate: o.date, ...o });
  return {
    couple: {
      id: 'demo',
      members: ['demo-a', 'demo-b'],
      names: { 'demo-a': '민준', 'demo-b': '서연' },
      colors: { 'demo-a': '#4C6EF5', 'demo-b': '#F06595', both: '#845EF7' },
      birthdays: { 'demo-b': d(9).slice(5) },
      startDate: toStr(t - 279),
      inviteCode: 'DEMO26',
    },
    events: [
      ev('e1', { title: '저녁 데이트', date: d(0), allDay: false, time: '19:00', endTime: '21:30', owner: 'both', memo: '성수동 파스타집 예약 완료', remind: 60, createdBy: 'demo-a', updatedBy: 'demo-a' }),
      ev('e2', { title: '팀 회식', date: d(2), allDay: false, time: '18:30', endTime: '21:00', owner: 'demo-a', createdBy: 'demo-a', updatedBy: 'demo-a' }),
      ev('e3', { title: '필라테스', date: d(-3), allDay: false, time: '07:30', endTime: '08:20', owner: 'demo-b', repeat: 'weekly', createdBy: 'demo-b', updatedBy: 'demo-b' }),
      ev('e4', { title: '부산 여행', date: d(12), endDate: d(14), allDay: true, owner: 'both', memo: 'KTX 08:00 출발', remind: 1440, notice: true, createdBy: 'demo-b', updatedBy: 'demo-b' }),
      ev('e5', { title: '엄마 생신 저녁', date: d(5), allDay: false, time: '12:00', endTime: '14:00', owner: 'demo-b', createdBy: 'demo-b', updatedBy: 'demo-b' }),
    ],
    photos: {},
    cols: {
      posts: [
        { id: 'p1', body: '이번 주말에 볼 영화 후보 정리했어!\n1. 위키드 2\n2. 주토피아 2\n둘 중에 골라줘 😊', photos: [], pinned: false, hearts: { 'demo-a': true }, commentCount: 1, createdBy: 'demo-b', createdAtMs: Date.now() - 3 * 3600000, updatedBy: 'demo-b', updatedAtMs: Date.now() - 3 * 3600000, lastAction: 'post', notifyPending: false },
        { id: 'p0', body: '우리 규칙 📌\n- 싸워도 그날 화해하기\n- 한 달에 한 번은 새로운 곳 가보기', photos: [], pinned: true, hearts: { 'demo-a': true, 'demo-b': true }, commentCount: 0, createdBy: 'demo-a', createdAtMs: Date.now() - 40 * 86400000, updatedBy: 'demo-a', updatedAtMs: Date.now() - 40 * 86400000, lastAction: 'post', notifyPending: false },
      ],
      'posts/p1/comments': [
        { id: 'c1', body: '주토피아 2 가자!', createdBy: 'demo-a', createdAtMs: Date.now() - 2 * 3600000 },
      ],
      places: [
        { id: 'l1', name: '오스테리아 문', url: 'https://naver.me/example1', address: '서울 성동구 서울숲2길', lat: 37.5469, lng: 127.0430, r1: '서울', r2: '성동구', category: '맛집', status: 'visited', rating: 5, visitedDate: d(-20), memo: '트러플 파스타 최고. 창가 자리 예약하기', photos: [], createdBy: 'demo-a', createdAtMs: Date.now() - 20 * 86400000, updatedBy: 'demo-a', updatedAtMs: Date.now() - 20 * 86400000, lastAction: 'create', notifyPending: false },
        { id: 'l2', name: '카페 온화', url: 'https://naver.me/example2', address: '서울 종로구 북촌로', lat: 37.5826, lng: 126.9837, r1: '서울', r2: '종로구', category: '카페', status: 'want', rating: 0, visitedDate: '', memo: '한옥 루프탑 카페', photos: [], createdBy: 'demo-b', createdAtMs: Date.now() - 2 * 86400000, updatedBy: 'demo-b', updatedAtMs: Date.now() - 2 * 86400000, lastAction: 'create', notifyPending: false },
        { id: 'l3', name: '강릉 안목해변', url: '', address: '강원 강릉시 창해로', lat: 37.7717, lng: 128.9475, r1: '강원', r2: '강릉시', category: '여행', status: 'want', rating: 0, visitedDate: '', memo: '커피거리 + 일출', photos: [], createdBy: 'demo-b', createdAtMs: Date.now() - 86400000, updatedBy: 'demo-b', updatedAtMs: Date.now() - 86400000, lastAction: 'create', notifyPending: false },
      ],
    },
  };
}

export function createDemoStore() {
  const listeners = new Set();
  const load = () => {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { s = null; }
    if (!s) { s = seed(); localStorage.setItem(KEY, JSON.stringify(s)); }
    return s;
  };
  const emit = () => listeners.forEach((f) => f());
  const save = (s) => { localStorage.setItem(KEY, JSON.stringify(s)); emit(); };
  window.addEventListener('storage', (e) => { if (e.key === KEY) emit(); });
  const uid = sessionStorage.getItem('cc-demo-uid') || 'demo-a';
  const sub = (fn) => { listeners.add(fn); fn(); return () => listeners.delete(fn); };

  return {
    mode: 'demo',
    onAuth(cb) { setTimeout(() => cb({ uid, displayName: '', email: '' }), 0); return () => {}; },
    signInGoogle: async () => {},
    signInEmail: async () => {},
    signOut: async () => { localStorage.removeItem(KEY); location.reload(); },
    switchUser() {
      sessionStorage.setItem('cc-demo-uid', uid === 'demo-a' ? 'demo-b' : 'demo-a');
      location.reload();
    },
    watchProfile(u, cb) { setTimeout(() => cb({ coupleId: 'demo' }), 0); return () => {}; },
    watchCouple(id, cb) { return sub(() => cb(load().couple)); },
    updateCouple(id, patch) {
      const s = load();
      for (const [k, v] of Object.entries(patch)) {
        const parts = k.split('.');
        let o = s.couple;
        while (parts.length > 1) { const p = parts.shift(); o[p] = o[p] || {}; o = o[p]; }
        o[parts[0]] = v;
      }
      save(s);
    },
    watchEvents(id, cb) {
      let prev = null;
      return sub(() => {
        const evs = load().events;
        const changes = [];
        if (prev) {
          for (const e of evs) {
            const p = prev.get(e.id);
            if (!p) changes.push({ type: 'added', ev: e });
            else if (JSON.stringify(p) !== JSON.stringify(e)) changes.push({ type: 'modified', ev: e });
          }
        }
        prev = new Map(evs.map((e) => [e.id, e]));
        cb(JSON.parse(JSON.stringify(evs)), { fromCache: false, changes });
      });
    },
    saveEvent(cid, ev) {
      const s = load();
      const id = ev.id || 'e' + Date.now().toString(36);
      const i = s.events.findIndex((e) => e.id === id);
      const data = { ...ev, id };
      if (i >= 0) s.events[i] = data; else s.events.push(data);
      save(s);
      return id;
    },
    async regenerateInvite() {
      const s = load();
      s.couple.inviteCode = Math.random().toString(36).slice(2, 8).toUpperCase();
      s.couple.inviteExpiresAtMs = Date.now() + 7 * 86400000;
      save(s);
      return s.couple.inviteCode;
    },
    // ---- 범용(게시판·댓글·장소) ----
    watchCol(cid, path, cb) {
      let prev = null;
      return sub(() => {
        const docs = (load().cols || {})[path] || [];
        const changes = [];
        if (prev) {
          for (const e of docs) {
            const p = prev.get(e.id);
            if (!p) changes.push({ type: 'added', ev: e });
            else if (JSON.stringify(p) !== JSON.stringify(e)) changes.push({ type: 'modified', ev: e });
          }
        }
        prev = new Map(docs.map((e) => [e.id, e]));
        cb(JSON.parse(JSON.stringify(docs)), { fromCache: false, changes });
      });
    },
    putDoc(cid, path, data) {
      const s = load();
      s.cols = s.cols || {};
      const list = (s.cols[path] = s.cols[path] || []);
      const id = data.id || 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
      const i = list.findIndex((e) => e.id === id);
      if (i >= 0) list[i] = { ...data, id }; else list.push({ ...data, id });
      save(s);
      return id;
    },
    patchDoc(cid, path, patch) {
      const s = load();
      const parts = path.split('/'); const id = parts.pop(); const col = parts.join('/');
      const d = ((s.cols || {})[col] || []).find((e) => e.id === id);
      if (!d) return;
      for (const [k, v] of Object.entries(patch)) {
        const ks = k.split('.'); let o = d;
        while (ks.length > 1) { const x = ks.shift(); o[x] = o[x] || {}; o = o[x]; }
        const last = ks[0];
        if (v && typeof v === 'object' && '__inc' in v) o[last] = (o[last] || 0) + v.__inc;
        else if (v && typeof v === 'object' && v.__del) delete o[last];
        else o[last] = v;
      }
      save(s);
    },
    delDoc(cid, path) {
      const s = load();
      const parts = path.split('/'); const id = parts.pop(); const col = parts.join('/');
      if (s.cols && s.cols[col]) s.cols[col] = s.cols[col].filter((e) => e.id !== id);
      save(s);
    },
    async listOnce(cid, path) { return JSON.parse(JSON.stringify((load().cols || {})[path] || [])); },
    deleteEvent(cid, id) { const s = load(); s.events = s.events.filter((e) => e.id !== id); save(s); },
    addPhoto(cid, data) {
      const s = load();
      const id = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      s.photos[id] = data;
      try { save(s); } catch { delete s.photos[id]; throw new Error('데모 저장 공간이 부족합니다.'); }
      return id;
    },
    async getPhoto(cid, id) { return load().photos[id] || null; },
    deletePhoto(cid, id) { const s = load(); delete s.photos[id]; save(s); },
    async pushSupported() { return 'Notification' in window; },
    async enablePush() {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') throw new Error('알림 권한이 꺼져 있습니다.');
      new Notification('달력', { body: '알림이 이렇게 표시됩니다. (데모)' });
      return 'demo';
    },
    async refreshPush() { return null; },
  };
}
