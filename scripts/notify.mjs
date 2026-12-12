// 푸시 알림 발송기 (GitHub Actions에서 5분마다 실행)
// 1) 일정 알림(n분 전)  2) 상대의 일정 변경·게시판 글/댓글·장소 저장  3) 기념일·생일(당일·7일 전, 오전 9시 이후 1회)
import admin from 'firebase-admin';
import { nextReminderAt, kstTodayStr, toNum, milestonesOn } from '../src/recur.js';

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

const tokenCache = new Map();
async function tokensOf(uid) {
  if (!tokenCache.has(uid)) {
    const s = await db.doc(`users/${uid}`).get();
    tokenCache.set(uid, s.exists ? s.get('fcmTokens') || [] : []);
  }
  return tokenCache.get(uid);
}

// 잠금화면에 내용이 드러나지 않도록 알림 문구는 일반적인 표현만 사용 (자세한 내용은 앱에서 확인)
const APP_TITLE = process.env.APP_NAME || '날잡고';

// key: 알림마다 다른 값이면 알림이 겹쳐지지 않고 따로 쌓여, 홈 화면 아이콘의 숫자가 건수만큼 올라간다.
async function send(uids, title, body, key) {
  const pairs = [];
  for (const uid of uids) for (const t of await tokensOf(uid)) pairs.push({ uid, t });
  console.log(`→ [${uids.length}명/${pairs.length}기기] ${title} | ${body}`);
  if (!pairs.length || DRY) return;
  const res = await fcm.sendEachForMulticast({
    tokens: pairs.map((p) => p.t),
    webpush: {
      notification: {
        title, body,
        ...(APP_URL ? { icon: `${APP_URL}icons/icon-192-v4.png`, badge: `${APP_URL}icons/icon-192-v4.png` } : {}),
        tag: String(key || `${now}-${Math.random()}`).slice(0, 60),
      },
      ...(APP_URL ? { fcmOptions: { link: APP_URL } } : {}),
    },
  });
  // 만료된 기기 토큰 정리
  const dead = ['messaging/registration-token-not-registered', 'messaging/invalid-registration-token'];
  res.responses.forEach((r) => { if (!r.success) console.log('발송 실패:', r.error?.code || r.error?.message); });
  console.log(`발송: ${res.successCount}건 성공, ${res.failureCount}건 실패`);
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
  const events = c.ref.collection('events');
  // 점검용: 인원과 알림 등록 기기 수만 기록 (개인 정보 없음)
  console.log(`달력: ${members.length}명, 알림 등록 기기 ${(await Promise.all(members.map(tokensOf))).map((t) => t.length).join('+')}대`);

  // 1) 일정 알림
  const due = await events.where('nextReminderAt', '<=', now).get();
  for (const d of due.docs) {
    const ev = d.data();
    const at = ev.nextReminderAt;
    if (now - at <= STALE_MS) {
      const lead = ev.allDay
        ? (Number(ev.remind) === 1440 ? '내일' : '오늘')
        : ({ 0: '지금', 10: '10분 후', 30: '30분 후', 60: '1시간 후', 1440: '내일' }[ev.remind] || '');
      await send(members, APP_TITLE, `${lead ? `${lead} ` : ''}예정된 일정이 있습니다`, `r-${d.id}-${at}`);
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
      const verb = ev.lastAction === 'create' ? '추가' : '수정';
      await send(others, APP_TITLE, ev.lastAction === 'rsvp' ? '일정에 참여 여부가 등록되었습니다' : verb === '추가' ? '새로운 일정이 등록되었습니다' : '일정이 변경되었습니다', `e-${d.id}-${ev.updatedAtMs}`);
    }
    if (!DRY) await d.ref.update({ notifyPending: false });
  }

  // 2-2) 게시판: 새 글·댓글
  const posts = await c.ref.collection('posts').where('notifyPending', '==', true).get();
  for (const d of posts.docs) {
    const p = d.data();
    const others = members.filter((u) => u !== p.updatedBy);
    if (others.length && now - (p.updatedAtMs || 0) <= CHANGE_MAX_AGE_MS) {
      if (p.lastAction === 'comment') await send(others, APP_TITLE, '게시판에 새 댓글이 등록되었습니다', `c-${d.id}-${p.updatedAtMs}`);
      else if (p.lastAction === 'post') await send(others, APP_TITLE, '게시판에 새 글이 등록되었습니다', `p-${d.id}`);
    }
    if (!DRY) await d.ref.update({ notifyPending: false });
  }

  // 2-3) 장소 앨범: 새 장소·방문 기록
  const places = await c.ref.collection('places').where('notifyPending', '==', true).get();
  for (const d of places.docs) {
    const p = d.data();
    const others = members.filter((u) => u !== p.updatedBy);
    if (others.length && now - (p.updatedAtMs || 0) <= CHANGE_MAX_AGE_MS) {
      if (p.lastAction === 'create') await send(others, APP_TITLE, '장소 앨범에 새 장소가 등록되었습니다', `l-${d.id}`);
      else if (p.lastAction === 'visited') await send(others, APP_TITLE, '장소 앨범에 다녀온 곳이 기록되었습니다', `v-${d.id}`);
    }
    if (!DRY) await d.ref.update({ notifyPending: false });
  }

  // 3) 기념일·생일 (매일 오전 9시 이후 1회)
  if (kstHour >= 9 && couple.lastDailyNotice !== today) {
    const t = toNum(today);
    for (const m of milestonesOn(t, couple)) {
      await send(members, APP_TITLE, '오늘 등록된 기념일이 있습니다');
    }
    for (const m of milestonesOn(t + 7, couple)) {
      await send(members, APP_TITLE, '일주일 후 기념일이 있습니다');
    }
    if (!DRY) await c.ref.update({ lastDailyNotice: today });
  }
}
console.log(`완료: 커플 ${couples.size}쌍 확인`);
