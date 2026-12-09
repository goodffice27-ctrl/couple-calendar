// 푸시 알림 발송기 (GitHub Actions에서 5분마다 실행)
// 1) 일정 알림(n분 전)  2) 상대의 일정 변경·게시판 글/댓글·장소 저장  3) 기념일·생일(당일·7일 전, 오전 9시 이후 1회)
import admin from 'firebase-admin';
import { nextReminderAt, kstTodayStr, toNum, toStr, milestonesOn } from '../src/recur.js';

const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
if (!raw) { console.log('FIREBASE_SERVICE_ACCOUNT 미설정: 알림 발송을 건너뜁니다.'); process.exit(0); }
admin.initializeApp({ credential: admin.credential.cert(JSON.parse(raw)) });
const db = admin.firestore();
const fcm = admin.messaging();
const APP_URL = process.env.APP_URL || '';
const now = Date.now();
const STALE_MS = 90 * 60000; // 90분 이상 지난 알림은 보내지 않음
const CHANGE_MAX_AGE_MS = 6 * 3600000;
const DRY = process.env.DRY_RUN === '1';

const pad = (n) => String(n).padStart(2, '0');
const fmtDay = (s) => `${Number(s.slice(5, 7))}월 ${Number(s.slice(8))}일`;
function fmtTime(t) {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}${m ? `:${pad(m)}` : '시'}`;
}
function whenText(ev, startStr) {
  return `${fmtDay(startStr)} ${ev.allDay ? '종일' : fmtTime(ev.time)}`.trim();
}

const tokenCache = new Map();
async function tokensOf(uid) {
  if (!tokenCache.has(uid)) {
    const s = await db.doc(`users/${uid}`).get();
    tokenCache.set(uid, s.exists ? s.get('fcmTokens') || [] : []);
  }
  return tokenCache.get(uid);
}

async function send(uids, title, body) {
  const pairs = [];
  for (const uid of uids) for (const t of await tokensOf(uid)) pairs.push({ uid, t });
  console.log(`→ [${uids.length}명/${pairs.length}기기] ${title} | ${body}`);
  if (!pairs.length || DRY) return;
  const res = await fcm.sendEachForMulticast({
    tokens: pairs.map((p) => p.t),
    webpush: {
      notification: {
        title, body,
        ...(APP_URL ? { icon: `${APP_URL}icons/icon-192.png`, badge: `${APP_URL}icons/icon-192.png` } : {}),
        tag: `${title}-${body}`.slice(0, 60),
      },
      ...(APP_URL ? { fcmOptions: { link: APP_URL } } : {}),
    },
  });
  // 만료된 기기 토큰 정리
  const dead = ['messaging/registration-token-not-registered', 'messaging/invalid-registration-token', 'messaging/invalid-argument'];
  await Promise.all(res.responses.map((r, i) => {
    if (r.success || !dead.includes(r.error?.code)) return null;
    const { uid, t } = pairs[i];
    tokenCache.set(uid, (tokenCache.get(uid) || []).filter((x) => x !== t));
    return db.doc(`users/${uid}`).update({ fcmTokens: admin.firestore.FieldValue.arrayRemove(t) });
  }));
}

const kstHour = new Date(now + 9 * 3600000).getUTCHours();
const today = kstTodayStr(now);
const couples = await db.collection('couples').get();

for (const c of couples.docs) {
  const couple = c.data();
  const members = couple.members || [];
  const names = couple.names || {};
  const events = c.ref.collection('events');

  // 1) 일정 알림
  const due = await events.where('nextReminderAt', '<=', now).get();
  for (const d of due.docs) {
    const ev = d.data();
    const at = ev.nextReminderAt;
    if (now - at <= STALE_MS) {
      const startMs = at + Number(ev.remind) * 60000;
      const startStr = toStr(Math.floor((startMs + 9 * 3600000) / 86400000));
      const lead = ev.allDay
        ? (Number(ev.remind) === 1440 ? '내일' : '오늘')
        : ({ 0: '지금', 10: '10분 후', 30: '30분 후', 60: '1시간 후', 1440: '내일' }[ev.remind] || '');
      await send(members, `${ev.title}`, `${lead ? `${lead} · ` : ''}${whenText(ev, startStr)}`);
    }
    const next = nextReminderAt(ev, now);
    if (!DRY) await d.ref.update({ nextReminderAt: next ?? null });
  }

  // 2) 상대방 변경 알림
  const pend = await events.where('notifyPending', '==', true).get();
  for (const d of pend.docs) {
    const ev = d.data();
    const others = members.filter((u) => u !== ev.updatedBy);
    if (others.length && now - (ev.updatedAtMs || 0) <= CHANGE_MAX_AGE_MS) {
      const who = names[ev.updatedBy] || '상대';
      const verb = ev.lastAction === 'create' ? '추가' : '수정';
      await send(others, `${who}님이 일정을 ${verb}했어요`, `${ev.title} · ${whenText(ev, ev.date)}`);
    }
    if (!DRY) await d.ref.update({ notifyPending: false });
  }

  // 2-2) 게시판: 새 글·댓글
  const posts = await c.ref.collection('posts').where('notifyPending', '==', true).get();
  for (const d of posts.docs) {
    const p = d.data();
    const others = members.filter((u) => u !== p.updatedBy);
    if (others.length && now - (p.updatedAtMs || 0) <= CHANGE_MAX_AGE_MS) {
      const who = names[p.updatedBy] || '상대';
      if (p.lastAction === 'comment') await send(others, `${who}님이 댓글을 남겼어요`, p.lastSnippet || '');
      else if (p.lastAction === 'post') await send(others, `${who}님이 게시판에 글을 올렸어요`, String(p.body || '사진').slice(0, 80));
    }
    if (!DRY) await d.ref.update({ notifyPending: false });
  }

  // 2-3) 장소 앨범: 새 장소·방문 기록
  const places = await c.ref.collection('places').where('notifyPending', '==', true).get();
  for (const d of places.docs) {
    const p = d.data();
    const others = members.filter((u) => u !== p.updatedBy);
    if (others.length && now - (p.updatedAtMs || 0) <= CHANGE_MAX_AGE_MS) {
      const who = names[p.updatedBy] || '상대';
      const where = [p.r1, p.r2].filter(Boolean).join(' ');
      if (p.lastAction === 'create') await send(others, `${who}님이 장소를 저장했어요`, `${p.name}${where ? ` · ${where}` : ''}`);
      else if (p.lastAction === 'visited') await send(others, `${who}님이 다녀온 곳을 기록했어요`, `${p.name}${p.rating ? ` · ${'★'.repeat(p.rating)}` : ''}`);
    }
    if (!DRY) await d.ref.update({ notifyPending: false });
  }

  // 3) 기념일·생일 (매일 오전 9시 이후 1회)
  if (kstHour >= 9 && couple.lastDailyNotice !== today) {
    const t = toNum(today);
    for (const m of milestonesOn(t, couple)) {
      await send(members, m.kind === 'bday' ? `오늘은 ${m.label}이에요 🎂` : `오늘은 ${m.label}이에요 ♥`, '함께 축하해 주세요');
    }
    for (const m of milestonesOn(t + 7, couple)) {
      await send(members, `${m.label}까지 일주일 남았어요`, `${fmtDay(toStr(t + 7))} · 미리 준비해 보세요`);
    }
    if (!DRY) await c.ref.update({ lastDailyNotice: today });
  }
}
console.log(`완료: 커플 ${couples.size}쌍 확인`);
