import { createFirebaseStore } from './store-firebase.js';
import { createDemoStore } from './store-demo.js';
import { toNum, toStr, occurrencesBetween, spanDays, nextReminderAt, milestonesOn, daysTogether, kstTodayStr } from './recur.js';
import { HOLIDAYS } from './holidays.js';
import { initLock, lockSettingsHtml, bindLockSettings, resetLock } from './lock.js';
import { MAP_PROVIDER, parseRegion, regionLabel, REGION_ORDER, distanceM, fmtDist, parseShared, naverSearchUrl, kakaoMapRouteUrl, startKakaoNavi, geocode, reverseGeocode, createMap, getPosition } from './geo.js';

const CFG = self.APP_CONFIG || {};
const APP_NAME = CFG.appName || '날잡고';
// 상단 이름·D-day 표시 여부 (기기별, 기본 숨김)
const showNames = () => localStorage.getItem('cc-show-names') === '1';
const store = CFG.firebase && CFG.firebase.apiKey ? createFirebaseStore(CFG) : createDemoStore();
const $app = document.getElementById('app');
// 앱 잠금 (설정되어 있으면 화면을 그리기 전에 잠금 화면부터 표시)
initLock({ appName: APP_NAME, onForgot: () => store.signOut() });
const $sheetRoot = document.getElementById('sheet-root');

const PALETTE = ['#4C6EF5', '#F06595', '#845EF7', '#20C997', '#FAB005', '#FF922B', '#22B8CF', '#868E96'];
const DOW = ['일', '월', '화', '수', '목', '금', '토'];
const REPEAT = { none: '반복 안 함', weekly: '매주', monthly: '매월', yearly: '매년' };
const REMIND_TIMED = [['', '알림 없음'], ['0', '일정 시작 시'], ['10', '10분 전'], ['30', '30분 전'], ['60', '1시간 전'], ['1440', '하루 전']];
const REMIND_ALLDAY = [['', '알림 없음'], ['0', '당일 오전 9시'], ['1440', '전날 오전 9시']];

const ICON = {
  gear: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  left: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
  right: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>',
  plus: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  heart: '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.1 0 3.6 1.2 4.3 2.4h2c.7-1.2 2.2-2.4 4.3-2.4 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z"/></svg>',
  repeat: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/></svg>',
  bell: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>',
  cal: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4.5" width="18" height="16.5" rx="3"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/></svg>',
  board: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M8 8.5h8M8 12.5h5"/></svg>',
  pin: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
  comment: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.6A8 8 0 1 1 21 12z"/></svg>',
  heartO: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M12 20.5s-7.5-4.6-9.6-9.2C.9 7.9 3 4 6.7 4c2.1 0 3.6 1.2 4.3 2.4h2C13.7 5.2 15.2 4 17.3 4 21 4 23.1 7.9 21.6 11.3 19.5 15.9 12 20.5 12 20.5z"/></svg>',
  send: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"/></svg>',
  locate: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>',
  more: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>',
  camera: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>',
};

// ---------- 유틸 ----------
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
function localToday() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function dowOf(n) { return new Date(n * 86400000).getUTCDay(); }
function fmtDate(s, withDow = true) {
  const n = toNum(s);
  return `${Number(s.slice(5, 7))}월 ${Number(s.slice(8))}일${withDow ? ` (${DOW[dowOf(n)]})` : ''}`;
}
function fmtTime(t) {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  const ap = h < 12 ? '오전' : '오후';
  const hh = h % 12 === 0 ? 12 : h % 12;
  return `${ap} ${hh}${m ? `:${pad(m)}` : '시'}`;
}
function tint(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

let toastTimer;
function toast(msg, ms = 2600) {
  const t = document.getElementById('toast');
  t.onclick = null; t.classList.remove('tap');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}

// ---------- 상태 ----------
const S = {
  user: null, profile: null, couple: null, events: [], eventsLoaded: false, offline: false,
  y: 0, m: 0, sel: localToday(), photoCache: new Map(),
  tab: localStorage.getItem('cc-tab') || 'cal',
  posts: [], places: [],
  placeView: 'list', placeStatus: 'all', placeR1: 'all', radiusKm: 5, myPos: null,
};
const pendingShare = (() => {
  const q = new URLSearchParams(location.search);
  if (!q.has('sx') && !q.has('su') && !q.has('st')) return null;
  history.replaceState(null, '', location.pathname);
  return parseShared(q.get('sx') || '', q.get('su') || '', q.get('st') || '');
})();
if (pendingShare) S.tab = 'places';
{ const t = localToday(); S.y = Number(t.slice(0, 4)); S.m = Number(t.slice(5, 7)) - 1; }
let rootSubs = [];
let coupleSubs = [];
let deferredInstall = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstall = e; });

const me = () => S.user && S.user.uid;
const partnerUid = () => (S.couple?.members || []).find((u) => u !== me()) || null;
const nameOf = (uid) => (uid === 'both' ? '함께' : (S.couple?.names || {})[uid] || (uid === me() ? '나' : '상대'));
const colorOf = (owner) => {
  const c = S.couple?.colors || {};
  if (owner === 'both') return c.both || '#845EF7';
  return c[owner] || (owner === me() ? '#4C6EF5' : '#F06595');
};
const ownerLabel = (owner) => (owner === 'both' ? '함께' : owner === me() ? '나' : nameOf(owner));

// ---------- 버전·업데이트 ----------
const APP_VERSION = __APP_VERSION__;
const APP_BUILT = __APP_BUILT__;
async function latestVersion() {
  const r = await fetch('./version.json', { cache: 'no-store' });
  if (!r.ok) throw new Error('버전 정보를 확인하지 못했습니다.');
  return r.json();
}
async function applyUpdate() {
  const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : null;
  if (reg) await reg.update().catch(() => {});
  location.reload();
}
const pushPerm = () => (typeof Notification === 'undefined' ? 'unsupported' : Notification.permission);
function pushStateHtml() {
  const p = pushPerm();
  if (p === 'granted') return '<span class="state on"><i></i>켜짐 · 이 기기로 알림이 옵니다</span>';
  if (p === 'denied') return '<span class="state bad"><i></i>차단됨 · 휴대폰 설정에서 알림을 허용해 주세요</span>';
  if (p === 'unsupported') return '<span class="state off"><i></i>이 브라우저는 알림을 지원하지 않습니다</span>';
  return '<span class="state off"><i></i>꺼짐 · 오른쪽 버튼을 눌러 켜 주세요</span>';
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function runUpdate(btn, box) {
  if (!box || btn.disabled) return;
  const bar = box.querySelector('.upd-bar i'), msg = box.querySelector('.upd-msg');
  const step = (pct, text, cls) => { bar.style.width = pct + '%'; msg.textContent = text; box.className = 'upd' + (cls ? ' ' + cls : ''); };
  btn.disabled = true; btn.textContent = '확인 중…';
  box.hidden = false; step(0, '', 'run');
  box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  await wait(30); step(35, '새 버전이 있는지 확인하고 있습니다…', 'run');
  try {
    const [v] = await Promise.all([latestVersion(), wait(700)]);
    if (v.version && v.version !== APP_VERSION) {
      step(65, `새 버전 ${v.version}을 내려받는 중입니다…`, 'run');
      const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : null;
      if (reg) await reg.update().catch(() => {});
      await wait(600); step(100, `새 버전 ${v.version} 준비 완료 · 곧 다시 열립니다`, 'ok');
      await wait(900); location.reload(); return;
    }
    step(100, `✓ 이미 최신 버전입니다 (${APP_VERSION})`, 'ok');
  } catch (e) {
    step(100, navigator.onLine ? (e.message || '확인하지 못했습니다.') : '인터넷 연결을 확인해 주세요.', 'err');
  }
  btn.disabled = false; btn.textContent = '다시 확인';
}
// 새 버전 안내 카드: 앱 아이콘 + 버전 + 업데이트 버튼
function showUpdateCard(version) {
  document.querySelector('.upd-card')?.remove();
  const el = document.createElement('div');
  el.className = 'upd-card';
  el.innerHTML = `
    <span class="upd-ic"><img src="icons/icon-192-v4.png" alt=""></span>
    <span class="upd-tx"><b>새 버전이 준비됐어요</b><small>${esc(APP_VERSION)} → <em>${esc(version)}</em></small></span>
    <button type="button" class="upd-go">업데이트</button>
    <button type="button" class="upd-x" aria-label="닫기">×</button>`;
  document.body.appendChild(el);
  const close = () => { el.classList.remove('show'); setTimeout(() => el.remove(), 300); };
  el.querySelector('.upd-x').onclick = close;
  el.querySelector('.upd-go').onclick = () => { el.classList.add('busy'); el.querySelector('.upd-go').textContent = '적용 중…'; applyUpdate(); };
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(close, 15000);
}
// 자동 업데이트: 새 버전이 있으면 스스로 적용. 글을 쓰는 중이거나 잠금 화면이면 끝날 때까지 기다림.
function autoUpdate(version, tries = 0, force = false) {
  // 같은 버전을 이미 한 번 시도했는데도 그대로면(받기 실패) 반복하지 않고 안내 카드만 표시
  if (sessionStorage.getItem('cc-auto-upd') === version) return showUpdateCard(version);
  const busyNow = $sheetRoot.classList.contains('open') || document.documentElement.classList.contains('app-locked') || document.visibilityState !== 'visible';
  if (busyNow && !force) { if (tries < 150) setTimeout(() => autoUpdate(version, tries + 1), 2000); return; }
  sessionStorage.setItem('cc-auto-upd', version);
  if (!document.documentElement.classList.contains('app-locked')) sessionStorage.setItem('cc-skip-lock', String(Date.now()));
  toast(`새 버전(${version})으로 업데이트합니다…`, 4000);
  setTimeout(applyUpdate, force ? 0 : 900);
}
async function checkUpdate(manual, force = false) {
  try {
    const v = await latestVersion();
    if (v.version && v.version !== APP_VERSION) {
      if (manual) { toast(`새 버전(${v.version})으로 업데이트합니다`); setTimeout(applyUpdate, 700); return; }
      autoUpdate(v.version, 0, force);
    } else if (manual) toast(`최신 버전입니다 (${APP_VERSION})`);
  } catch (e) { if (manual) toast(navigator.onLine ? e.message : '인터넷 연결을 확인해 주세요.'); }
}
let lastUpdateCheck = 0;
lastUpdateCheck = Date.now(); checkUpdate(false, true); // 앱을 열면 기다리지 않고 바로 최신 버전 적용
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && Date.now() - lastUpdateCheck > 60000) { lastUpdateCheck = Date.now(); checkUpdate(false); }
});

// ---------- 시작 ----------
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});

store.onAuth((user) => {
  rootSubs.forEach((f) => f && f()); rootSubs = [];
  coupleSubs.forEach((f) => f && f()); coupleSubs = [];
  Object.assign(S, { user, profile: null, couple: null, events: [], eventsLoaded: false });
  Object.assign(synced, { events: false, posts: false, places: false }); newsShown = false; quietUntil = Date.now() + 4000;
  if (!user) return renderLogin();
  renderLoading();
  let curCid = null;
  rootSubs.push(store.watchProfile(user.uid, (prof) => {
    S.profile = prof || {};
    if (!S.profile.coupleId) { curCid = null; renderSetup(); return; }
    if (curCid !== S.profile.coupleId) { curCid = S.profile.coupleId; subscribeCouple(curCid); }
  }, () => renderError('계정 정보를 불러오지 못했습니다.')));
  store.refreshPush(user.uid, (n) => toast(`${n.title || ''} ${n.body || ''}`.trim(), 4000)).catch(() => {});
});

// ---------- 앱에 들어올 때 한 번: 그동안의 새 소식 요약 ----------
const synced = { events: false, posts: false, places: false };
let newsShown = false;
let quietUntil = 0;
const openKey = () => `cc-open-seen-${me()}`;
function markOpenSeen() { if (S.user) localStorage.setItem(openKey(), String(Date.now())); }
// 앱을 열면 쌓인 알림을 지워 홈 화면 아이콘의 숫자도 함께 사라지게 한다.
function clearBadge() {
  try {
    if (navigator.clearAppBadge) navigator.clearAppBadge().catch(() => {});
    if ('serviceWorker' in navigator) navigator.serviceWorker.getRegistration().then((r) => r && r.getNotifications && r.getNotifications().then((ns) => ns.forEach((n) => n.close()))).catch(() => {});
  } catch (e) { /* 지원하지 않는 기기 */ }
}
function maybeShowNews() {
  if (newsShown || !S.user || !synced.events || !synced.posts || !synced.places) return;
  newsShown = true;
  clearBadge();
  const raw = localStorage.getItem(openKey());
  markOpenSeen();
  if (raw === null) return; // 처음 사용: 기준 시각만 저장
  const seen = Number(raw);
  const fresh = (l) => l.filter((d) => d.updatedBy && d.updatedBy !== me() && (d.updatedAtMs || 0) > seen);
  const n = (list, f) => list.filter(f).length;
  const cnt = (k) => (k > 1 ? ` ${k}건이` : '이');
  const ev = fresh(S.events), po = fresh(S.posts), pl = fresh(S.places);
  const lines = [];
  let k;
  if ((k = n(ev, (d) => d.lastAction === 'create'))) lines.push(['📅', `새로운 일정${cnt(k)} 등록되었습니다`]);
  if ((k = n(ev, (d) => d.lastAction === 'update'))) lines.push(['✏️', `일정${cnt(k)} 변경되었습니다`]);
  if ((k = n(ev, (d) => d.lastAction === 'rsvp'))) lines.push(['🙋', `일정 참여 응답${cnt(k)} 도착했습니다`]);
  if ((k = n(po, (d) => d.lastAction === 'post'))) lines.push(['📝', `게시판에 새 글${cnt(k)} 등록되었습니다`]);
  if ((k = n(po, (d) => d.lastAction === 'comment'))) lines.push(['💬', `게시판에 새 댓글${cnt(k)} 등록되었습니다`]);
  if ((k = n(pl, (d) => d.lastAction === 'create'))) lines.push(['📍', `장소 앨범에 새 장소${k > 1 ? ` ${k}곳이` : '가'} 등록되었습니다`]);
  if ((k = n(pl, (d) => d.lastAction === 'visited'))) lines.push(['✅', `다녀온 곳${k > 1 ? ` ${k}곳이` : '이'} 기록되었습니다`]);
  if (!lines.length || document.querySelector('.news')) return;
  const el = document.createElement('div');
  el.className = 'news';
  el.innerHTML = `<div class="news-card" role="dialog" aria-label="새 소식"><h3>새 소식</h3><ul>${lines.map(([i, t]) => `<li><span>${i}</span>${esc(t)}</li>`).join('')}</ul><button class="btn primary">확인</button></div>`;
  el.addEventListener('click', (e) => { if (e.target === el || e.target.closest('button')) el.remove(); });
  document.body.appendChild(el);
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') { markOpenSeen(); newsShown = false; return; }
  quietUntil = Date.now() + 4000; // 다시 들어온 직후에는 개별 안내 대신 요약 창 하나만
  setTimeout(maybeShowNews, 2500);
});

function subscribeCouple(cid) {
  coupleSubs.forEach((f) => f && f());
  coupleSubs = [
    store.watchCouple(cid, (c) => { S.couple = c; render(); }, () => renderError('달력 정보를 불러오지 못했습니다.')),
    store.watchEvents(cid, (evs, meta = {}) => {
      S.events = evs;
      S.eventsLoaded = true;
      S.offline = !!meta.fromCache;
      if (!meta.fromCache) { synced.events = true; setTimeout(maybeShowNews, 0); }
      for (const ch of meta.changes || []) {
        const ev = ch.ev;
        if (ev.updatedBy && ev.updatedBy !== me() && ch.type !== 'removed' && Date.now() > quietUntil) {
          const r = (ev.rsvp || {})[ev.updatedBy];
          if (ev.lastAction === 'rsvp') { if (r) toast(`${nameOf(ev.updatedBy)}님이 '${ev.title}' 일정에 ${r.s === 'yes' ? '참여로' : '불참으로'} 응답했어요`); }
          else toast(`${nameOf(ev.updatedBy)}님이 '${ev.title}' 일정을 ${ch.type === 'added' ? '추가' : '수정'}했어요`);
        }
      }
      render();
    }, () => renderError('일정을 불러오지 못했습니다.')),
    store.watchCol(cid, 'posts', (docs, meta = {}) => {
      notifyChanges(S.posts, meta.changes, (d, isNew) => (d.lastAction === 'comment'
        ? `${nameOf(d.updatedBy)}님이 게시글에 댓글을 남겼어요`
        : `${nameOf(d.updatedBy)}님이 게시판에 ${isNew ? '새 글을 올렸어요' : '글을 수정했어요'}`));
      S.posts = docs;
      if (!meta.fromCache) { synced.posts = true; setTimeout(maybeShowNews, 0); }
      if (S.tab === 'board') markSeen('board');
      render();
      if (sheetRefresh) sheetRefresh();
    }),
    store.watchCol(cid, 'places', (docs, meta = {}) => {
      notifyChanges(S.places, meta.changes, (d, isNew) => `${nameOf(d.updatedBy)}님이 장소 '${d.name}'을(를) ${isNew ? '저장했어요' : '수정했어요'}`);
      S.places = docs;
      if (!meta.fromCache) { synced.places = true; setTimeout(maybeShowNews, 0); }
      if (S.tab === 'places') markSeen('places');
      render();
      if (sheetRefresh) sheetRefresh();
    }),
  ];
}

// 상대방의 의미 있는 변경(작성·수정·댓글)만 알림. 하트 등은 제외(updatedAtMs가 바뀔 때만).
function notifyChanges(prevList, changes, msg) {
  const prev = new Map(prevList.map((d) => [d.id, d]));
  for (const ch of changes || []) {
    const d = ch.ev;
    if (ch.type === 'removed' || !d.updatedBy || d.updatedBy === me() || Date.now() < quietUntil) continue;
    const p = prev.get(d.id);
    if (ch.type === 'added' || !p || p.updatedAtMs !== d.updatedAtMs) toast(msg(d, ch.type === 'added' || !p));
  }
}
const seenKey = (tab) => `cc-seen-${tab}-${me()}`;
function markSeen(tab) { localStorage.setItem(seenKey(tab), String(Date.now())); }
function unread(tab) {
  const seen = Number(localStorage.getItem(seenKey(tab)) || 0);
  const list = tab === 'board' ? S.posts : S.places;
  return list.filter((d) => d.updatedBy && d.updatedBy !== me() && (d.updatedAtMs || 0) > seen).length;
}

// ---------- 화면: 로딩/오류/로그인/연결 ----------
function renderLoading() {
  $app.innerHTML = `<div class="center"><div class="spinner"></div></div>`;
}
function renderError(msg) {
  $app.innerHTML = `<div class="center"><p class="muted">${esc(msg)}</p><button class="btn" onclick="location.reload()">다시 시도</button></div>`;
}

function authError(e) {
  const code = e && e.code;
  const map = {
    'auth/invalid-credential': '이메일 또는 비밀번호가 올바르지 않습니다.',
    'auth/wrong-password': '비밀번호가 올바르지 않습니다.',
    'auth/user-not-found': '가입되지 않은 이메일입니다.',
    'auth/email-already-in-use': '이미 가입된 이메일입니다. 로그인해 주세요.',
    'auth/weak-password': '비밀번호는 6자 이상으로 정해 주세요.',
    'auth/invalid-email': '이메일 형식을 확인해 주세요.',
    'auth/popup-closed-by-user': '로그인 창이 닫혔습니다.',
    'auth/popup-blocked': '팝업이 차단되었습니다. 이메일 로그인을 이용해 주세요.',
    'auth/unauthorized-domain': '이 주소가 Firebase 승인 도메인에 등록되지 않았습니다.',
    'auth/network-request-failed': '네트워크 연결을 확인해 주세요.',
  };
  return map[code] || (e && e.message) || '로그인에 실패했습니다.';
}

function renderLogin() {
  $app.innerHTML = `
  <div class="login">
    <div class="brand"><span class="brand-mark">${ICON.cal}</span></div>
    <h1>${esc(APP_NAME)}</h1>
    <p class="muted">일정과 메모를 함께 관리하세요</p>
    ${self.__inApp ? `<div class="inapp-box"><b>${self.__inApp === 'kakao' ? '카카오톡' : '앱'} 안의 창에서는 구글 로그인이 되지 않습니다.</b><span>아래 버튼으로 크롬에서 열어 주세요.</span><button class="btn primary wide" data-act="ext">크롬으로 열기</button><button class="link" data-act="copyurl">주소 복사</button></div>` : ''}
    <button class="btn ${self.__inApp ? '' : 'primary'} wide" data-act="google">Google 계정으로 시작하기</button>
    <details class="email-login">
      <summary>이메일로 로그인</summary>
      <form id="emailForm">
        <input type="email" name="email" placeholder="이메일" autocomplete="email" required>
        <input type="password" name="pw" placeholder="비밀번호 (6자 이상)" autocomplete="current-password" required minlength="6">
        <div class="row gap">
          <button class="btn wide" type="submit" value="login">로그인</button>
          <button class="btn wide" type="submit" value="signup">회원가입</button>
        </div>
      </form>
    </details>
  </div>`;
  $app.querySelector('[data-act=google]').onclick = () => store.signInGoogle().catch((e) => toast(authError(e)));
  const ext = $app.querySelector('[data-act=ext]');
  if (ext) {
    ext.onclick = () => self.__openExternal();
    $app.querySelector('[data-act=copyurl]').onclick = () => navigator.clipboard.writeText(location.href).then(() => toast('주소를 복사했습니다. 크롬 주소창에 붙여 넣어 주세요.'), () => toast(location.href, 6000));
  }
  const f = $app.querySelector('#emailForm');
  f.onsubmit = (e) => {
    e.preventDefault();
    const create = e.submitter && e.submitter.value === 'signup';
    store.signInEmail(f.email.value.trim(), f.pw.value, create).catch((er) => toast(authError(er)));
  };
}

function renderSetup() {
  const defName = (S.user.displayName || '').split(' ')[0];
  $app.innerHTML = `
  <div class="setup">
    <h1>달력 연결하기</h1>
    <p class="muted">한 사람이 새 달력을 만들고, 다른 사람은 초대 코드로 연결합니다.</p>
    <form class="card" id="createForm">
      <h2>새 달력 만들기</h2>
      <label>내 이름 <input name="name" value="${esc(defName)}" placeholder="예: 민준" required maxlength="12"></label>
      <label>처음 만난 날 <input type="date" name="start"></label>
      <button class="btn primary wide">만들기</button>
    </form>
    <form class="card" id="joinForm">
      <h2>초대 코드로 연결</h2>
      <label>내 이름 <input name="name" value="${esc(defName)}" placeholder="예: 서연" required maxlength="12"></label>
      <label>초대 코드 <input name="code" placeholder="6자리 코드" required maxlength="6" autocapitalize="characters" class="code-input"></label>
      <button class="btn primary wide">연결하기</button>
    </form>
    <button class="link" data-act="logout">다른 계정으로 로그인</button>
  </div>`;
  const cf = $app.querySelector('#createForm');
  cf.onsubmit = async (e) => {
    e.preventDefault();
    cf.querySelector('button').disabled = true;
    try {
      await store.createCouple(me(), { name: cf.name.value.trim(), startDate: cf.start.value, color: PALETTE[0], bothColor: PALETTE[2] });
      setTimeout(openInvite, 600);
    } catch (er) { toast(er.message || '만들지 못했습니다.'); cf.querySelector('button').disabled = false; }
  };
  const jf = $app.querySelector('#joinForm');
  jf.onsubmit = async (e) => {
    e.preventDefault();
    jf.querySelector('button').disabled = true;
    try {
      await store.joinCouple(me(), jf.code.value, { name: jf.name.value.trim(), color: PALETTE[1] });
      toast('연결되었습니다');
    } catch (er) { toast(er.message || '연결하지 못했습니다.'); jf.querySelector('button').disabled = false; }
  };
  $app.querySelector('[data-act=logout]').onclick = () => store.signOut();
}

// ---------- 화면: 메인 달력 ----------
function itemsForRange(a, b) {
  const map = new Map();
  const push = (n, it) => { if (!map.has(n)) map.set(n, []); map.get(n).push(it); };
  for (const ev of S.events) {
    if (!ev.date) continue;
    const span = spanDays(ev);
    for (const s of occurrencesBetween(ev, a, b)) {
      for (let n = Math.max(s, a); n <= Math.min(s + span, b); n++) push(n, { ev, start: s, first: n === s });
    }
  }
  for (const list of map.values()) {
    list.sort((x, y) => (x.ev.allDay === y.ev.allDay ? (x.ev.time || '').localeCompare(y.ev.time || '') : x.ev.allDay ? -1 : 1));
  }
  return map;
}

function render() {
  if (!S.couple || !S.eventsLoaded) return renderLoading();
  if (mapCtl && S.tab === 'places' && S.placeView === 'map' && document.getElementById('placeMap')) {
    refreshPlaceMap();
    const listEl = $app.querySelector('.near-list');
    if (listEl) listEl.innerHTML = nearListHtml();
    bindNearList();
    return;
  }
  destroyPlaceMap();
  const body = S.tab === 'board' ? boardHtml() : S.tab === 'places' ? placesHtml() : calHtml();
  $app.innerHTML = headerHtml() + body + tabbarHtml();
  bindCommon();
  if (S.tab === 'board') bindBoard();
  else if (S.tab === 'places') bindPlaces();
  else bindMain();
  if (pendingShareOnce()) setTimeout(() => openPlaceEditor(null, pendingShare), 300);
}

let shareUsed = false;
function pendingShareOnce() { if (!pendingShare || shareUsed) return false; shareUsed = true; return true; }

function headerHtml() {
  const pName = partnerUid() ? nameOf(partnerUid()) : null;
  const dd = daysTogether(S.couple, toNum(localToday()));
  const pin = !showNames();
  const brand = `<button class="couple" data-act="anniv">
      ${pin
        ? `<img class="brand-pin" src="icons/pin-spin-alpha.webp" width="44" height="44" alt="${esc(APP_NAME)}">`
        : `<span class="names">${esc(nameOf(me()))} · ${esc(pName || '?')}</span>${dd && dd > 0 ? `<span class="dday">D+${dd}</span>` : ''}`}
    </button>`;
  const band = noticeBandHtml();
  return `
  <header class="top">
    ${band && pin ? `<div class="pin-band">${band}${brand}</div>` : `${brand}${band}`}
    <div class="top-actions">
      ${store.mode === 'demo' ? '<span class="pill">데모</span>' : ''}
      ${S.offline ? '<span class="pill warn">오프라인</span>' : ''}
      <button class="icon" data-act="settings" aria-label="설정">${ICON.gear}</button>
    </div>
  </header>
  ${!pName ? `<button class="invite-banner" data-act="invite">상대와 연결하기 · 초대 코드 보기 / 받은 코드 입력</button>` : ''}`;
}

// ---------- 상단 공지: '공지'로 설정한 일정 중 아직 끝나지 않은 것을 핀 옆 띠에 순서대로 띄움 ----------
const NOTICE_AHEAD = 400; // 반복 일정은 이 일수 안의 다음 회차를 찾음
// 일정이 지난 공지는 자동으로 내림 (일정 자체는 달력에 그대로 남고 '공지' 표시만 해제)
const noticeCleared = new Set();
function clearPastNotice(ev) {
  if (noticeCleared.has(ev.id) || !S.couple?.id) return;
  noticeCleared.add(ev.id);
  setTimeout(() => {
    const cur = (S.events || []).find((x) => x.id === ev.id);
    if (!cur || !cur.notice) return;
    Promise.resolve(store.saveEvent(S.couple.id, { ...cur, notice: false, notifyPending: false })).catch(() => noticeCleared.delete(ev.id));
  }, 0);
}
function noticeItems() {
  const t = toNum(localToday());
  const d = new Date(); const hhmm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  const out = [];
  for (const ev of S.events || []) {
    if (!ev.notice) continue;
    // 끝난 회차는 제외: 마지막 날이 오늘이고 끝나는 시각(없으면 시작 시각)이 지났으면 끝난 것으로 봄
    const alive = (st) => {
      const endDay = st + spanDays(ev);
      return endDay > t || (endDay === t && (ev.allDay || (ev.endTime || ev.time || '99:99') > hhmm));
    };
    const occ = occurrencesBetween(ev, t, t + NOTICE_AHEAD).filter(alive);
    if (occ.length) out.push({ ev, start: occ[0] });
    else if (!occurrencesBetween(ev, t, t + 3700).some(alive)) clearPastNotice(ev); // 먼 미래 회차도 없을 때만 내림
  }
  return out.sort((a, b) => a.start - b.start || (a.ev.allDay ? -1 : 1) - (b.ev.allDay ? -1 : 1) || (a.ev.time || '').localeCompare(b.ev.time || ''));
}
function noticeWhen({ ev, start }) {
  const t = toNum(localToday());
  if (start > t) { const ds = toStr(start); return { dd: `D-${start - t}`, day: `${Number(ds.slice(5, 7))}/${Number(ds.slice(8))}(${DOW[dowOf(start)]})` }; }
  if (start === t) return { dd: '오늘', day: ev.allDay ? '종일' : fmtTime(ev.time) };
  return { dd: '진행 중', day: `~ ${fmtDate(toStr(start + spanDays(ev)), false)}` };
}
// 흐르는 띠: 공지 전체를 한 줄로 이어 계속 왼쪽으로 흘려보냄. 핀이 있으면 글자가 핀 뒤로 들어감
const NOTICE_PX_PER_S = 38;
const NOTICE_MAX = 3; // 공지는 최대 3개
const noticeFull = (exceptId) => noticeItems().filter((x) => x.ev.id !== exceptId).length >= NOTICE_MAX;
const NOTICE_FULL_MSG = `공지는 최대 ${NOTICE_MAX}개까지 등록할 수 있습니다. 다른 공지를 내린 뒤 등록해 주세요`;
function noticeBandHtml() {
  const list = noticeItems();
  if (!list.length) return '';
  const one = list.map((it) => {
    const w = noticeWhen(it);
    return `<span class="nb-item" data-nid="${esc(it.ev.id)}"><b class="nb-dd">${esc(w.dd)}</b><span class="nb-title">${esc(it.ev.title)}</span><span class="nb-day">${esc(w.day)}</span><i class="nb-dot" aria-hidden="true"></i></span>`;
  }).join('');
  // 공지가 1개면 흐르지 않고 멈춰 있고, 2개부터 흐름
  if (list.length === 1) {
    return `<button class="notice-band still" data-act="notice" aria-label="공지 일정 1개 · 눌러서 자세히 보기"><span class="nb-win"><span class="nb-run">${one}</span></span></button>`;
  }
  const chars = list.reduce((n, it) => n + it.ev.title.length + 12, 0);
  const reps = Math.max(1, Math.ceil(40 / chars));          // 짧으면 반복해 띠를 채움
  const half = one.repeat(reps);
  const dur = Math.max(9, Math.round((chars * reps * 8.5) / NOTICE_PX_PER_S));
  const delay = -((Date.now() / 1000) % dur).toFixed(2);    // 화면을 다시 그려도 흐름이 끊기지 않게
  return `<button class="notice-band" data-act="notice" aria-label="공지 일정 ${list.length}개 · 눌러서 자세히 보기">
    <span class="nb-win"><span class="nb-run" style="animation-duration:${dur}s;animation-delay:${delay}s">${half}${half}</span></span>
  </button>`;
}
function openNoticeDetail(id) {
  const ev = S.events.find((e) => e.id === id);
  if (!ev) return;
  const it = noticeItems().find((x) => x.ev.id === id) || { ev, start: toNum(ev.date) };
  const c = colorOf(ev.owner);
  const span = spanDays(ev);
  const s = toStr(it.start);
  let when = span ? `${fmtDate(s)} – ${fmtDate(toStr(it.start + span))}` : fmtDate(s);
  when += ev.allDay ? ' · 종일' : ` · ${fmtTime(ev.time)}${ev.endTime ? ` – ${fmtTime(ev.endTime)}` : ''}`;
  const w = noticeWhen(it);
  const rows = [
    ['구분', `<span style="color:${c};font-weight:800">${esc(ownerLabel(ev.owner))}</span>`],
    ev.repeat && ev.repeat !== 'none' ? ['반복', esc(REPEAT[ev.repeat])] : null,
    ev.remind !== null && ev.remind !== undefined && ev.remind !== '' ? ['알림', esc(((ev.allDay ? REMIND_ALLDAY : REMIND_TIMED).find(([v]) => v === String(ev.remind)) || [, '설정됨'])[1])] : null,
    ['작성', esc(nameOf(ev.createdBy || ev.owner))],
  ].filter(Boolean);
  const photos = ev.photos || [];
  openSheet(`
    <div class="nd" style="--c:${c}">
      <div class="nd-top"><span class="ntk-tag">공지</span><b class="nd-dd">${esc(w.dd)}</b></div>
      <h3 class="nd-title">${esc(ev.title)}</h3>
      <p class="nd-when">${esc(when)}</p>
      ${ev.memo ? `<p class="nd-memo">${esc(ev.memo)}</p>` : ''}
      ${photos.length ? `<div class="nd-photos">${photos.map((p, i) => `<img src="${esc(p.thumb)}" data-i="${i}" alt="">`).join('')}</div>` : ''}
      <dl class="nd-rows">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
      ${rsvpHtml(ev)}
      <div class="nd-btns">
        <button type="button" class="btn" data-x="go">달력에서 보기</button>
        <button type="button" class="btn primary" data-x="edit">수정</button>
      </div>
      <button type="button" class="link nd-off" data-x="off">공지에서 내리기</button>
    </div>`, (root) => {
    root.querySelectorAll('.nd-photos img').forEach((im) => { im.onclick = () => viewPhoto(photos[Number(im.dataset.i)]); });
    root.querySelectorAll('[data-rsvp]').forEach((b) => { b.onclick = () => { setRsvp(ev, b.dataset.rsvp); closeSheet(); }; });
    root.querySelector('[data-x=go]').onclick = () => {
      closeSheet();
      S.tab = 'cal'; localStorage.setItem('cc-tab', 'cal');
      S.sel = s; S.y = Number(s.slice(0, 4)); S.m = Number(s.slice(5, 7)) - 1;
      render();
    };
    root.querySelector('[data-x=edit]').onclick = () => openEditor(ev);
    root.querySelector('[data-x=off]').onclick = () => {
      setNotice(ev, false);
      closeSheet();
    };
  });
}

function tabbarHtml() {
  const b = (t) => { const n = S.tab === t ? 0 : unread(t); return n ? `<i class="badge">${n > 9 ? '9+' : n}</i>` : ''; };
  return `<nav class="tabbar">
    <button data-tab="cal" class="${S.tab === 'cal' ? 'on' : ''}">${ICON.cal}<span>달력</span></button>
    <button data-tab="board" class="${S.tab === 'board' ? 'on' : ''}">${ICON.board}<span>게시판</span>${b('board')}</button>
    <button data-tab="places" class="${S.tab === 'places' ? 'on' : ''}">${ICON.pin}<span>장소</span>${b('places')}</button>
  </nav>`;
}

function bindCommon() {
  const act = (name, fn) => { const el = $app.querySelector(`[data-act=${name}]`); if (el) el.onclick = fn; };
  act('settings', openSettings);
  act('anniv', openAnniv);
  act('invite', openInvite);
  act('notice', (e) => { const id = e.target.closest('[data-nid]')?.dataset.nid || noticeItems()[0]?.ev.id; if (id) openNoticeDetail(id); });
  $app.querySelectorAll('[data-tab]').forEach((el) => {
    el.onclick = () => {
      S.tab = el.dataset.tab;
      localStorage.setItem('cc-tab', S.tab);
      if (S.tab !== 'cal') markSeen(S.tab);
      window.scrollTo(0, 0);
      render();
    };
  });
}

// ---------- 참여 응답(RSVP) ----------
// 상대가 만든 일정에 '참여/불참'으로 응답. 응답은 ev.rsvp[uid] = { s: 'yes'|'no', at }
const otherOf = (uid) => (S.couple?.members || []).find((u) => u !== uid) || null;
const responderOf = (ev) => otherOf(ev.createdBy || ev.owner);     // 응답하는 사람 = 만든 사람이 아닌 쪽
const responseOf = (ev) => { const r = responderOf(ev); return r ? ((ev.rsvp || {})[r] || null) : null; };
const RSVP_MARK = { yes: '<i class="rv rv-yes" aria-label="참여">✓</i>', no: '<i class="rv rv-no" aria-label="불참">✕</i>' };
function setRsvp(ev, status) {
  const cur = ((ev.rsvp || {})[me()] || {}).s;
  const s = cur === status ? null : status; // 같은 버튼을 다시 누르면 응답 취소
  const rsvp = { ...(ev.rsvp || {}) };
  if (s) rsvp[me()] = { s, at: Date.now() }; else delete rsvp[me()];
  const { id, ...rest } = ev;
  store.saveEvent(S.couple.id, { ...rest, id, rsvp, updatedBy: me(), updatedAtMs: Date.now(), lastAction: 'rsvp', notifyPending: !!s });
  toast(s ? (s === 'yes' ? '참여로 응답했습니다' : '불참으로 응답했습니다') : '응답을 취소했습니다');
}
function rsvpHtml(ev) {
  const resp = responseOf(ev);
  if (!partnerUid()) return '';
  if (responderOf(ev) === me()) {
    const s = resp && resp.s;
    return `<div class="rsvp"><span class="rsvp-q">${s ? (s === 'yes' ? '참여하기로 했어요' : '불참으로 응답했어요') : `${esc(nameOf(ev.createdBy))}님 일정 · 참여할까요?`}</span>
      <button type="button" class="rv-btn ${s === 'yes' ? 'on yes' : ''}" data-rsvp="yes" data-id="${esc(ev.id)}">참여</button>
      <button type="button" class="rv-btn ${s === 'no' ? 'on no' : ''}" data-rsvp="no" data-id="${esc(ev.id)}">불참</button></div>`;
  }
  const who = esc(nameOf(responderOf(ev)));
  return `<div class="rsvp"><span class="rsvp-q">${resp ? `${who}님 ${resp.s === 'yes' ? `<b class="ok">참여 ✓</b>` : `<b class="ng">불참 ✕</b>`}` : `${who}님 응답 대기 중`}</span></div>`;
}

function calHtml() {
  const today = localToday();
  const tNum = toNum(today);
  const first = toNum(`${S.y}-${pad(S.m + 1)}-01`);
  const daysInMonth = new Date(Date.UTC(S.y, S.m + 1, 0)).getUTCDate();
  const gridStart = first - dowOf(first);
  const weeks = Math.ceil((dowOf(first) + daysInMonth) / 7);
  const gridEnd = gridStart + weeks * 7 - 1;
  const items = itemsForRange(gridStart, gridEnd);

  let cells = '';
  for (let n = gridStart; n <= gridEnd; n++) {
    const ds = toStr(n);
    const dow = dowOf(n);
    const hol = HOLIDAYS[ds];
    const ms = milestonesOn(n, S.couple);
    const list = items.get(n) || [];
    const cls = ['cell'];
    const cy = cycleOn(n);
    if (cy) cls.push(`cy-${cy.kind}`);
    if (Number(ds.slice(5, 7)) !== S.m + 1) cls.push('out');
    if (ds === today) cls.push('today');
    if (ds === S.sel) cls.push('sel');
    if (dow === 0 || hol) cls.push('sun');
    else if (dow === 6) cls.push('sat');
    const chips = [];
    for (const m of ms) chips.push(`<span class="chip chip-m">${esc(m.label)}</span>`);
    for (const it of list) {
      const c = colorOf(it.ev.owner);
      const r = responseOf(it.ev);
      chips.push(`<span class="chip${r ? ` has-rv rv-${r.s}` : ''}" style="background:${tint(c, 0.16)};border-left-color:${c}">${r ? RSVP_MARK[r.s] : ''}${esc(it.ev.title)}</span>`);
    }
    const max = 3;
    const shown = chips.slice(0, max).join('') + (chips.length > max ? `<span class="more">+${chips.length - max}</span>` : '');
    cells += `<button class="${cls.join(' ')}" data-day="${ds}"><span class="num">${Number(ds.slice(8))}</span>${cy ? `<i class="cy${cy.predicted ? ' pred' : ''}" aria-label="${esc(cy.label)}"></i>` : ''}${hol ? `<span class="hol">${esc(hol)}</span>` : ''}<span class="chips">${shown}</span></button>`;
  }


  return `
  <div class="monthbar">
    <button class="icon" data-act="prev" aria-label="이전 달">${ICON.left}</button>
    <h1>${S.y}년 ${S.m + 1}월</h1>
    <button class="icon" data-act="next" aria-label="다음 달">${ICON.right}</button>
    <span class="spacer"></span>
    <button class="today-btn" data-act="today">오늘</button>
  </div>
  <div class="dow">${DOW.map((d, i) => `<span class="${i === 0 ? 'sun' : i === 6 ? 'sat' : ''}">${d}</span>`).join('')}</div>
  <div class="grid" style="grid-template-rows:repeat(${weeks},1fr)">${cells}</div>
  <section class="agenda">${renderAgenda(items)}</section>
  <button class="fab" data-act="add" aria-label="일정 추가">${ICON.plus}</button>`;
}

function renderAgenda(itemsMap) {
  const n = toNum(S.sel);
  let list = itemsMap.get(n);
  if (!list) list = itemsForRange(n, n).get(n) || [];
  const hol = HOLIDAYS[S.sel];
  const ms = milestonesOn(n, S.couple);
  const tags = [
    ...(hol ? [`<span class="tag tag-hol">${esc(hol)}</span>`] : []),
    ...ms.map((m) => `<span class="tag tag-m">${esc(m.label)}</span>`),
  ].join('');
  const cards = list.map(({ ev, start }) => {
    const c = colorOf(ev.owner);
    const span = spanDays(ev);
    let when = ev.allDay ? '종일' : `${fmtTime(ev.time)}${ev.endTime ? ` – ${fmtTime(ev.endTime)}` : ''}`;
    if (span) when += ` · ${fmtDate(toStr(start), false)} – ${fmtDate(toStr(start + span), false)}`;
    const meta = [
      ev.repeat && ev.repeat !== 'none' ? `<span class="meta">${ICON.repeat} ${REPEAT[ev.repeat]}</span>` : '',
      ev.remind !== null && ev.remind !== undefined && ev.remind !== '' ? `<span class="meta">${ICON.bell}</span>` : '',
    ].join('');
    const thumbs = (ev.photos || []).slice(0, 4).map((p) => `<img src="${esc(p.thumb)}" alt="">`).join('');
    const rv = responseOf(ev);
    return `<div class="ev-wrap"><button class="card ev" data-act="edit" data-id="${esc(ev.id)}" style="--c:${c}">
      <span class="bar"></span>
      <span class="ev-body">
        <span class="ev-top"><span class="ev-when">${esc(when)}</span><span class="owner" style="color:${c}">${esc(ownerLabel(ev.owner))}</span></span>
        <span class="ev-title">${rv ? RSVP_MARK[rv.s] : ''}${ev.notice ? '<i class="ev-notice">공지</i>' : ''}${esc(ev.title)} ${meta}</span>
        ${ev.memo ? `<span class="ev-memo">${esc(ev.memo)}</span>` : ''}
        ${thumbs ? `<span class="thumbs">${thumbs}</span>` : ''}
      </span>
    </button>${rsvpHtml(ev)}</div>`;
  }).join('');
  const cyS = cycleOn(toNum(S.sel));
  const cyTag = cyS ? `<span class="tag tag-cy cy-${cyS.kind}">${esc(cyS.label)}</span>` : '';
  return `<div class="agenda-head"><h2>${fmtDate(S.sel)}</h2>${tags}${cyTag}</div>
    ${cards || `<p class="empty">일정이 없어요. <b>+</b> 버튼으로 추가해 보세요.</p>`}`;
}

// ---------- 생리 주기: 마지막 시작일·주기·기간으로 예정일을 계산해 달력에 표시 (참고용 예측) ----------
function cycleCfg() {
  const c = S.couple && S.couple.cycle;
  if (!c || !c.last || c.show === false) return null;
  const len = Math.min(45, Math.max(20, Number(c.len) || 28));
  const days = Math.min(10, Math.max(2, Number(c.days) || 5));
  return { last: toNum(c.last), len, days };
}
function cycleOn(n) {
  const c = cycleCfg();
  if (!c || n < c.last) return null;
  const idx = Math.floor((n - c.last) / c.len);
  if (idx > 12) return null; // 1년 정도까지만 예측
  const k = (n - c.last) % c.len;
  const ov = c.len - 14; // 다음 생리 예정일 14일 전을 배란 예정일로 봄
  if (k < c.days) return { kind: 'period', predicted: idx > 0, label: `${idx > 0 ? '마법 예정' : '마법'} ${k + 1}일째` };
  if (k === ov) return { kind: 'ovul', predicted: true, label: '빨콩데이' };
  if (k >= ov - 5 && k <= ov + 1) return { kind: 'fertile', predicted: true, label: '벙커존' };
  return null;
}
function cycleNextText() {
  const c = cycleCfg();
  if (!c) return '';
  const t = toNum(kstTodayStr());
  let next = c.last; while (next <= t) next += c.len;
  const d = next - t;
  return `다음 예정일 ${fmtDate(toStr(next))} · ${d}일 남음`;
}

function moveMonth(d) {
  S.m += d;
  if (S.m < 0) { S.m = 11; S.y--; }
  if (S.m > 11) { S.m = 0; S.y++; }
  const t = localToday();
  S.sel = Number(t.slice(0, 4)) === S.y && Number(t.slice(5, 7)) === S.m + 1 ? t : `${S.y}-${pad(S.m + 1)}-01`;
  render();
}

// ---------- 날짜 칸을 2초 누르면: 그날 일정을 말풍선으로 크게 보여 줌 + 풍선 부푸는 소리 ----------
let audioCtx = null;
function getAudio() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!audioCtx) audioCtx = new AC();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  } catch (e) { return null; }
}
// 풍선에 바람이 들어가는 소리: 점점 높아지는 바람 소리 + 고무가 늘어나는 음 + 마지막 '퐁'
function playInflate() {
  const ac = getAudio(); if (!ac) return;
  const t = ac.currentTime, dur = 0.62;
  const out = ac.createGain(); out.gain.value = 0.5; out.connect(ac.destination);
  const buf = ac.createBuffer(1, Math.floor(ac.sampleRate * dur), ac.sampleRate);
  const ch = buf.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
  const noise = ac.createBufferSource(); noise.buffer = buf;
  const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.4;
  bp.frequency.setValueAtTime(320, t); bp.frequency.exponentialRampToValueAtTime(1900, t + dur);
  const ng = ac.createGain(); ng.gain.setValueAtTime(0.0001, t); ng.gain.exponentialRampToValueAtTime(0.5, t + dur * 0.75); ng.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  noise.connect(bp); bp.connect(ng); ng.connect(out); noise.start(t); noise.stop(t + dur);
  const o = ac.createOscillator(); o.type = 'triangle';
  o.frequency.setValueAtTime(170, t); o.frequency.exponentialRampToValueAtTime(560, t + dur);
  const og = ac.createGain(); og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(0.16, t + dur * 0.6); og.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(og); og.connect(out); o.start(t); o.stop(t + dur);
  const p = ac.createOscillator(); p.type = 'sine';
  p.frequency.setValueAtTime(880, t + dur); p.frequency.exponentialRampToValueAtTime(1320, t + dur + 0.09);
  const pg = ac.createGain(); pg.gain.setValueAtTime(0.0001, t + dur); pg.gain.exponentialRampToValueAtTime(0.28, t + dur + 0.02); pg.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.22);
  p.connect(pg); pg.connect(out); p.start(t + dur); p.stop(t + dur + 0.25);
}
// 화면이 다시 그려지거나(실시간 동기화) 브라우저가 터치를 가로채도(pointercancel) 끊기지 않도록,
// 칸마다 붙이지 않고 문서 전체에서 터치·마우스를 직접 추적합니다.
let lpTimer = null, lpDay = '', lpX = 0, lpY = 0, lpHeldAt = 0;
const lpCell = (day) => $app.querySelector(`.cell[data-day="${day}"]`);
function lpCancel() {
  if (lpTimer) { clearTimeout(lpTimer); lpTimer = null; }
  document.querySelectorAll('.cell.holding').forEach((c) => c.classList.remove('holding'));
}
function lpStart(target, x, y) {
  lpCancel();
  const el = target && target.closest ? target.closest('.cell[data-day]') : null;
  if (!el || !$app.contains(el)) return;
  const day = el.dataset.day; const n = toNum(day);
  if (!(itemsForRange(n, n).get(n) || []).length) return;
  try { getAudio(); } catch (er) { /* 소리 준비 실패는 무시 */ } // 소리는 손가락이 닿은 순간에 준비해 둬야 재생됨
  lpDay = day; lpX = x; lpY = y;
  el.classList.add('holding');
  lpTimer = setTimeout(() => {
    lpTimer = null;
    const cell = lpCell(lpDay); if (!cell) return;
    cell.classList.remove('holding');
    const list = itemsForRange(n, n).get(n) || [];
    if (!list.length) return;
    lpHeldAt = Date.now();
    try { if (navigator.vibrate) navigator.vibrate(45); } catch (er) { /* 진동 미지원 */ }
    try { playInflate(); } catch (er) { /* 소리 실패는 무시 */ }
    showDayBubble(cell, list);
  }, 2000);
}
const lpMove = (x, y) => { if (lpTimer && Math.hypot(x - lpX, y - lpY) > 22) lpCancel(); };
// 터치 기기는 터치 뒤에 가짜 마우스 이벤트를 함께 보내므로, 터치 중·직후의 마우스 이벤트는 무시
let lpTouching = false, lpTouchAt = 0;
const lpMouseOk = () => !lpTouching && Date.now() - lpTouchAt > 1500;
document.addEventListener('touchstart', (e) => { lpTouching = true; lpTouchAt = Date.now(); if (e.touches.length === 1) lpStart(e.target, e.touches[0].clientX, e.touches[0].clientY); else lpCancel(); }, { passive: true });
document.addEventListener('touchmove', (e) => lpMove(e.touches[0].clientX, e.touches[0].clientY), { passive: true });
const lpTouchEnd = (e) => { lpTouching = e.touches.length > 0; lpTouchAt = Date.now(); lpCancel(); };
document.addEventListener('touchend', lpTouchEnd, { passive: true });
// 안드로이드는 길게 누르면(약 0.5초) 자체 '길게 누르기' 동작을 시작하면서 touchcancel을 보내는 경우가 있음.
// 이때 타이머를 끊으면 2초 누르기가 영영 완성되지 않으므로 끊지 않고, 실제로 화면이 스크롤될 때만 끊음.
document.addEventListener('touchcancel', (e) => { lpTouching = e.touches.length > 0; lpTouchAt = Date.now(); }, { passive: true });
window.addEventListener('scroll', lpCancel, { passive: true, capture: true });
document.addEventListener('mousedown', (e) => { if (!e.button && lpMouseOk()) lpStart(e.target, e.clientX, e.clientY); });
document.addEventListener('mousemove', (e) => { if (lpMouseOk()) lpMove(e.clientX, e.clientY); });
document.addEventListener('mouseup', () => { if (lpMouseOk()) lpCancel(); });
document.addEventListener('contextmenu', (e) => { if (e.target.closest && e.target.closest('.cell[data-day]')) e.preventDefault(); });
// 길게 눌러 뜬 말풍선에서 일정을 바로 상단 공지로 등록·해제
function noticeBtnHtml(ev) {
  return `<button type="button" class="bb-nt${ev.notice ? ' on' : ''}" data-nt="${esc(ev.id)}" aria-pressed="${ev.notice ? 'true' : 'false'}">${ICON.pin}<span>${ev.notice ? '공지 중' : '공지 등록'}</span></button>`;
}
function setNotice(ev, on) {
  const { id, ...rest } = ev;
  store.saveEvent(S.couple.id, { ...rest, id, notice: on, updatedBy: me(), updatedAtMs: Date.now(), lastAction: 'update', notifyPending: false });
  toast(on ? '상단 공지로 등록했습니다' : '공지에서 내렸습니다');
}
function showDayBubble(cell, list) {
  document.querySelectorAll('.bubble-ov').forEach((x) => x.remove());
  const ds = cell.dataset.day, n = toNum(ds);
  const hol = HOLIDAYS[ds];
  const cy = cycleOn(n);
  const tags = [
    ...(hol ? [`<span class="tag tag-hol">${esc(hol)}</span>`] : []),
    ...milestonesOn(n, S.couple).map((m) => `<span class="tag tag-m">${esc(m.label)}</span>`),
    ...(cy ? [`<span class="tag tag-cy cy-${cy.kind}">${esc(cy.label)}</span>`] : []),
  ].join('');
  const rows = list.map(({ ev }) => {
    const when = ev.allDay ? '종일' : `${fmtTime(ev.time)}${ev.endTime ? ` – ${fmtTime(ev.endTime)}` : ''}`;
    return `<div class="bb-row"><button class="bb-ev" data-id="${esc(ev.id)}" style="--c:${colorOf(ev.owner)}"><i></i><span><small>${esc(when)} · ${esc(ownerLabel(ev.owner))}</small><b>${esc(ev.title)}</b>${ev.memo ? `<em>${esc(ev.memo)}</em>` : ''}</span></button>${noticeBtnHtml(ev)}</div>`;
  }).join('');
  const ov = document.createElement('div');
  ov.className = 'bubble-ov';
  ov.innerHTML = `<div class="bubble" role="dialog" aria-label="${esc(fmtDate(ds))} 일정"><div class="bb-head"><h3>${esc(fmtDate(ds))}</h3><span class="bb-n">${list.length}건</span></div>${tags ? `<div class="bb-tags">${tags}</div>` : ''}<div class="bb-list">${rows}</div><p class="bb-hint">공지로 등록하면 일정이 끝날 때까지 맨 위 핀 옆 띠에 흘러갑니다.</p><i class="bb-tail"></i></div>`;
  document.body.appendChild(ov);
  const bb = ov.querySelector('.bubble'), tail = ov.querySelector('.bb-tail');
  const r = cell.getBoundingClientRect(), vw = window.innerWidth, vh = window.innerHeight;
  const w = Math.min(340, vw - 24); bb.style.width = `${w}px`;
  const cx = r.left + r.width / 2;
  const left = Math.max(12, Math.min(vw - w - 12, cx - w / 2));
  const below = r.top < vh * 0.42;
  bb.style.left = `${left}px`;
  if (below) { bb.style.top = `${r.bottom + 14}px`; bb.classList.add('below'); } else { bb.style.bottom = `${vh - r.top + 14}px`; }
  const tx = Math.max(26, Math.min(w - 26, cx - left));
  tail.style.left = `${tx}px`;
  bb.style.transformOrigin = `${tx}px ${below ? '-14px' : 'calc(100% + 14px)'}`;
  bb.style.maxHeight = `${Math.max(160, (below ? vh - r.bottom : r.top) - 40)}px`;
  const close = () => { ov.classList.add('out'); setTimeout(() => ov.remove(), 180); };
  // 길게 누르던 손가락을 떼는 순간의 클릭이 말풍선을 바로 닫아 버리지 않도록, 손을 뗀 뒤부터 클릭을 받음
  let armed = false;
  const arm = () => setTimeout(() => { armed = true; }, 350);
  ['touchend', 'touchcancel', 'mouseup'].forEach((t) => document.addEventListener(t, arm, { once: true, passive: true }));
  setTimeout(() => { armed = true; }, 1500); // 손 떼는 신호가 오지 않는 기기 대비
  ov.addEventListener('click', (e) => {
    if (!armed) return;
    const nt = e.target.closest('.bb-nt');
    if (nt) {
      const ev = S.events.find((x) => x.id === nt.dataset.nt);
      if (!ev) return;
      const on = !ev.notice;
      if (on && noticeFull(ev.id)) return toast(NOTICE_FULL_MSG, 3600);
      setNotice(ev, on);
      nt.outerHTML = noticeBtnHtml({ ...ev, notice: on });
      return;
    }
    const b = e.target.closest('.bb-ev');
    if (b) { const ev = S.events.find((x) => x.id === b.dataset.id); ov.remove(); if (ev) openEditor(ev); return; }
    if (!e.target.closest('.bubble')) close();
  });
}

function bindMain() {
  $app.querySelectorAll('.cell').forEach((el) => {
    el.onclick = () => {
      if (Date.now() - lpHeldAt < 1200) return; // 길게 눌러 말풍선을 띄운 직후의 클릭은 무시
      const ds = el.dataset.day;
      if (ds === S.sel) return openEditor(null, ds);
      S.sel = ds;
      const y = Number(ds.slice(0, 4)); const m = Number(ds.slice(5, 7)) - 1;
      if (y !== S.y || m !== S.m) { S.y = y; S.m = m; }
      render();
    };
  });
  const act = (name, fn) => { const el = $app.querySelector(`[data-act=${name}]`); if (el) el.onclick = fn; };
  act('prev', () => moveMonth(-1));
  act('next', () => moveMonth(1));
  act('today', () => { const t = localToday(); S.y = Number(t.slice(0, 4)); S.m = Number(t.slice(5, 7)) - 1; S.sel = t; render(); });
  act('add', () => openEditor(null, S.sel));
  $app.querySelectorAll('[data-act=edit]').forEach((el) => {
    el.onclick = () => { const ev = S.events.find((e) => e.id === el.dataset.id); if (ev) openEditor(ev); };
  });
  $app.querySelectorAll('[data-rsvp]').forEach((el) => {
    el.onclick = () => { const ev = S.events.find((e) => e.id === el.dataset.id); if (ev) setRsvp(ev, el.dataset.rsvp); };
  });
  // 좌우 스와이프로 월 이동
  const grid = $app.querySelector('.grid');
  let sx = 0, sy = 0;
  grid.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  grid.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - sx; const dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) moveMonth(dx < 0 ? 1 : -1);
  }, { passive: true });
}

// ---------- 하단 시트 ----------
let sheetOpen = false;
let sheetCleanup = null;
let sheetRefresh = null;
function runSheetCleanup() { if (sheetCleanup) { try { sheetCleanup(); } catch {} } sheetCleanup = null; sheetRefresh = null; }
function openSheet(html, mount, cls = '') {
  runSheetCleanup();
  $sheetRoot.innerHTML = `<div class="backdrop"></div><div class="sheet ${cls}" role="dialog"><div class="grab"></div>${html}</div>`;
  requestAnimationFrame(() => $sheetRoot.classList.add('open'));
  $sheetRoot.querySelector('.backdrop').onclick = () => closeSheet();
  if (!sheetOpen) { history.pushState({ sheet: 1 }, ''); sheetOpen = true; }
  const c = mount && mount($sheetRoot.querySelector('.sheet'));
  if (typeof c === 'function') sheetCleanup = c;
}
function closeSheet(fromPop) {
  if (activeRec) { try { activeRec.stop(); } catch (e) { /* 이미 끝남 */ } }
  if (!sheetOpen) return;
  sheetOpen = false;
  runSheetCleanup();
  $sheetRoot.classList.remove('open');
  setTimeout(() => { if (!sheetOpen) $sheetRoot.innerHTML = ''; }, 220);
  if (!fromPop) history.back();
}
window.addEventListener('popstate', () => { if (sheetOpen) closeSheet(true); });

// ---------- 사진 압축 ----------
async function compress(file, max, quality) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * scale); const h = Math.round(bmp.height * scale);
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  cv.getContext('2d').drawImage(bmp, 0, 0, w, h);
  bmp.close && bmp.close();
  return cv.toDataURL('image/jpeg', quality);
}
async function preparePhoto(file) {
  let full = await compress(file, 1280, 0.75);
  if (full.length > 900000) full = await compress(file, 1024, 0.6);
  const thumb = await compress(file, 200, 0.6);
  return { full, thumb };
}

// ---------- 일정 편집 ----------
function openEditor(ev, date, preset) {
  const isNew = !ev;
  const pid = partnerUid();
  const nh = Math.min(new Date().getHours() + 1, 22);
  const d = ev ? { ...ev } : {
    title: '', date, endDate: date, allDay: false, time: `${pad(nh)}:00`, endTime: `${pad(nh + 1)}:00`,
    owner: me(), repeat: 'none', remind: null, memo: '', photos: [], ...(preset || {}),
  };
  const photos = [...(d.photos || [])];
  const removed = [];
  const remindStr = d.remind === null || d.remind === undefined ? '' : String(d.remind);
  const owners = [[me(), '나'], [pid || 'partner', pid ? nameOf(pid) : '상대'], ['both', '함께']];

  openSheet(`
  <form class="editor" id="evForm" autocomplete="off">
    <div class="sheet-head">
      <button type="button" class="link" data-x="cancel">취소</button>
      <h3>${isNew ? '새 일정' : '일정 수정'}</h3>
      <button type="submit" class="link strong">저장</button>
    </div>
    <input class="title-input" name="title" placeholder="일정 제목" value="${esc(d.title)}" maxlength="60" required>
    <div class="seg" role="radiogroup">
      ${owners.map(([v, l]) => `<label style="--c:${colorOf(v === 'partner' ? '' : v)}"><input type="radio" name="owner" value="${esc(v)}" ${d.owner === v ? 'checked' : ''} ${v === 'partner' ? 'disabled' : ''}><span>${esc(l)}</span></label>`).join('')}
    </div>
    <div class="field row between"><span>종일</span><label class="switch"><input type="checkbox" name="allDay" ${d.allDay ? 'checked' : ''}><span></span></label></div>
    <div class="tbox-row">
      <div class="tbox on" data-t="time"><small>시작</small><input type="date" name="date" value="${esc(d.date)}" required><b class="t-row"></b></div>
      <div class="tbox" data-t="endTime"><small>종료</small><input type="date" name="endDate" value="${esc(d.endDate || d.date)}"><b class="t-row"></b></div>
    </div>
    <input type="hidden" name="time" value="${esc(d.time || '12:00')}">
    <input type="hidden" name="endTime" value="${esc(d.endTime || '13:00')}">
    <div class="wheel t-row" aria-label="시간 선택"><div class="wheel-band"></div><div class="wcol" data-k="ap"></div><div class="wcol" data-k="h"></div><div class="wcol" data-k="m"></div></div>
    <p class="wheel-sum t-row"></p>
    ${!isNew && responderOf(d) ? `<div class="field row between"><span>${esc(nameOf(responderOf(d)))}님 응답</span><span class="muted">${(() => { const r = responseOf(d); return r ? (r.s === 'yes' ? '참여 ✓' : '불참 ✕') : '아직 없음'; })()}</span></div>` : ''}
    <div class="field row between"><span>반복</span><select name="repeat">${Object.entries(REPEAT).map(([v, l]) => `<option value="${v}" ${d.repeat === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    <div class="field row between"><span>알림</span><select name="remind"></select></div>
    <div class="field row between"><span>상단 공지로 띄우기<br><span class="muted small">일정이 끝날 때까지 맨 위 핀 옆에 표시됩니다</span></span><label class="switch"><input type="checkbox" name="notice" ${d.notice ? 'checked' : ''}><span></span></label></div>
    <textarea name="memo" rows="3" placeholder="메모" maxlength="1000">${esc(d.memo || '')}</textarea>
    <div class="photos"></div>
    <input type="file" accept="image/*" multiple hidden name="file">
    ${!isNew && d.repeat && d.repeat !== 'none' ? '<p class="hint">반복 일정은 전체 회차가 함께 수정됩니다.</p>' : ''}
    ${!isNew ? '<button type="button" class="btn danger wide" data-x="delete">일정 삭제</button>' : ''}
  </form>`, (root) => {
    const f = root.querySelector('#evForm');
    const syncAllDay = () => {
      const all = f.allDay.checked;
      f.querySelectorAll('.t-row').forEach((x) => { x.hidden = all; });
      const opts = all ? REMIND_ALLDAY : REMIND_TIMED;
      const cur = f.remind.value || remindStr;
      f.remind.innerHTML = opts.map(([v, l]) => `<option value="${v}">${l}</option>`).join('');
      f.remind.value = opts.some(([v]) => v === cur) ? cur : '';
    };
    f.allDay.onchange = syncAllDay;
    f.remind.innerHTML = `<option value="${esc(remindStr)}"></option>`;
    f.remind.value = remindStr;
    syncAllDay();
    f.date.onchange = () => { if (!f.endDate.value || f.endDate.value < f.date.value) f.endDate.value = f.date.value; };
    // ----- 시간 휠: 상자 폭 전체를 쓰는 오전/오후·시·분 3열, 값이 바뀔 때마다 짧은 진동 -----
    const IT = 50;
    const mins = (v) => { const [h, m] = v.split(':').map(Number); return h * 60 + m; };
    const toV = (t) => `${pad(Math.floor(t / 60))}:${pad(t % 60)}`;
    const fmt12 = (v) => { const [h, m] = v.split(':').map(Number); return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${pad(m)}`; };
    const HOURS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    const col = {}; root.querySelectorAll('.wcol').forEach((c) => { col[c.dataset.k] = c; });
    let active = 'time';
    let minList = [];
    const buzz = () => { try { if (navigator.vibrate) navigator.vibrate(8); } catch (e) { /* 진동 미지원 */ } };
    const mark = (c, i) => { c._i = i; [...c.children].forEach((x, k) => x.classList.toggle('s', k === i)); };
    const fill = (c, items, i) => {
      c.innerHTML = items.map((t) => `<span>${t}</span>`).join('');
      mark(c, i); c.scrollTop = i * IT;
    };
    const drawBoxes = () => {
      root.querySelectorAll('.tbox').forEach((bx) => {
        bx.classList.toggle('on', bx.dataset.t === active && !f.allDay.checked);
        bx.querySelector('b').textContent = fmt12(f[bx.dataset.t].value);
      });
      const multi = f.endDate.value && f.endDate.value !== f.date.value;
      root.querySelector('.wheel-sum').textContent = `${fmt12(f.time.value)} ~ ${multi ? '다음 날짜 ' : ''}${fmt12(f.endTime.value)}`;
    };
    const setWheel = () => {
      const [h, m] = f[active].value.split(':').map(Number);
      minList = [...new Set([0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, m])].sort((x, y) => x - y);
      fill(col.ap, ['오전', '오후'], h < 12 ? 0 : 1);
      fill(col.h, HOURS, h % 12);
      fill(col.m, minList.map(pad), minList.indexOf(m));
      drawBoxes();
    };
    const commit = () => {
      const prev = f[active].value;
      const v = `${pad(col.ap._i * 12 + col.h._i)}:${pad(minList[col.m._i])}`;
      if (v === prev) return;
      f[active].value = v;
      // 시작을 바꾸면 같은 날 일정은 종료도 같은 간격으로 따라 움직임
      if (active === 'time' && f.endDate.value === f.date.value) {
        let dur = mins(f.endTime.value) - mins(prev);
        if (dur <= 0) dur = 60;
        f.endTime.value = toV(Math.min(mins(v) + dur, 23 * 60 + 55));
      }
      drawBoxes();
    };
    Object.values(col).forEach((c) => {
      c.addEventListener('scroll', () => {
        const i = Math.max(0, Math.min(c.children.length - 1, Math.round(c.scrollTop / IT)));
        if (i === c._i) return;
        mark(c, i); buzz(); commit();
      }, { passive: true });
      c.addEventListener('click', (e) => {
        const sp = e.target.closest('span'); if (!sp) return;
        c.scrollTo({ top: [...c.children].indexOf(sp) * IT, behavior: 'smooth' });
      });
    });
    root.querySelectorAll('.tbox').forEach((bx) => {
      bx.addEventListener('click', (e) => {
        if (e.target.tagName === 'INPUT' || f.allDay.checked || active === bx.dataset.t) return;
        active = bx.dataset.t; buzz(); setWheel();
      });
    });
    f.endDate.onchange = drawBoxes;
    f.date.addEventListener('change', drawBoxes);
    const syncAllDay0 = f.allDay.onchange;
    f.allDay.onchange = () => { syncAllDay0(); requestAnimationFrame(setWheel); };
    requestAnimationFrame(setWheel);

    const $ph = root.querySelector('.photos');
    const drawPhotos = () => {
      $ph.innerHTML = photos.map((p, i) => `<span class="ph"><img src="${esc(p.thumb)}" data-i="${i}" alt=""><button type="button" class="ph-x" data-rm="${i}" aria-label="사진 삭제">×</button></span>`).join('')
        + `<button type="button" class="ph-add" aria-label="사진 추가">${ICON.camera}</button>`;
      $ph.querySelector('.ph-add').onclick = () => f.file.click();
      $ph.querySelectorAll('[data-rm]').forEach((b) => { b.onclick = () => { const [p] = photos.splice(Number(b.dataset.rm), 1); if (p.id) removed.push(p.id); drawPhotos(); }; });
      $ph.querySelectorAll('img').forEach((im) => { im.onclick = () => viewPhoto(photos[Number(im.dataset.i)]); });
    };
    drawPhotos();
    f.file.onchange = async () => {
      const files = [...f.file.files].slice(0, 10 - photos.length);
      if (!files.length) return;
      toast('사진을 준비하고 있어요…');
      for (const file of files) {
        try { photos.push(await preparePhoto(file)); } catch { toast('사진을 불러오지 못했습니다.'); }
      }
      f.file.value = '';
      drawPhotos();
    };

    root.querySelector('[data-x=cancel]').onclick = () => closeSheet();
    const del = root.querySelector('[data-x=delete]');
    if (del) del.onclick = () => {
      if (!confirm(`'${d.title}' 일정을 삭제할까요?${d.repeat !== 'none' ? '\n반복 일정 전체가 삭제됩니다.' : ''}`)) return;
      const cid = S.couple.id;
      store.deleteEvent(cid, d.id);
      for (const p of d.photos || []) if (p.id) store.deletePhoto(cid, p.id);
      closeSheet();
      toast('삭제했습니다');
    };

    f.onsubmit = (e) => {
      e.preventDefault();
      const title = f.title.value.trim();
      if (!title) return toast('제목을 입력해 주세요');
      if (f.notice.checked && !(ev && ev.notice) && noticeFull(ev && ev.id)) return toast(NOTICE_FULL_MSG, 3600);
      const cid = S.couple.id;
      const allDay = f.allDay.checked;
      let endDate = f.endDate.value || f.date.value;
      if (endDate < f.date.value) endDate = f.date.value;
      let time = allDay ? '' : f.time.value || '12:00';
      let endTime = allDay ? '' : f.endTime.value || '';
      if (!allDay && endDate === f.date.value && endTime && endTime < time) endTime = time;
      let savedPhotos;
      try {
        savedPhotos = photos.map((p) => (p.id ? p : { id: store.addPhoto(cid, p.full, me()), thumb: p.thumb }));
      } catch (er) { return toast(er.message || '사진을 저장하지 못했습니다.'); }
      for (const id of removed) store.deletePhoto(cid, id);
      const data = {
        title, date: f.date.value, endDate, allDay, time, endTime,
        owner: f.owner.value || me(), repeat: f.repeat.value,
        remind: f.remind.value === '' ? null : Number(f.remind.value),
        memo: f.memo.value.trim(), photos: savedPhotos, notice: f.notice.checked,
        createdBy: d.createdBy || me(), updatedBy: me(), updatedAtMs: Date.now(),
        lastAction: isNew ? 'create' : 'update', notifyPending: true,
      };
      const moved = !isNew && ['date', 'endDate', 'allDay', 'time', 'endTime'].some((k) => (d[k] ?? '') !== (data[k] ?? ''));
      data.rsvp = isNew || moved ? {} : (d.rsvp || {});
      data.nextReminderAt = nextReminderAt(data, Date.now());
      if (!isNew) data.id = d.id;
      store.saveEvent(cid, data);
      S.sel = data.date;
      closeSheet();
      toast(isNew ? '일정을 추가했습니다' : '수정했습니다');
    };
    if (isNew) setTimeout(() => f.title.focus(), 250);
  });
}

async function viewPhoto(p) {
  const ov = document.createElement('div');
  ov.className = 'viewer';
  ov.innerHTML = `<img src="${esc(p.full || p.thumb)}" alt=""><button class="viewer-x" aria-label="닫기">×</button>`;
  document.body.appendChild(ov);
  ov.onclick = () => ov.remove();
  if (!p.full && p.id) {
    let src = S.photoCache.get(p.id);
    if (!src) { src = await store.getPhoto(S.couple.id, p.id).catch(() => null); if (src) S.photoCache.set(p.id, src); }
    if (src && ov.isConnected) ov.querySelector('img').src = src;
  }
}

// ---------- 초대 ----------
function openInvite() {
  const c = S.couple || {};
  const code = c.inviteCode || '';
  const exp = c.inviteExpiresAtMs || 0;
  const valid = code && (!exp || exp > Date.now());
  const expTxt = exp ? `${fmtDate(new Date(exp).toISOString().slice(0, 10), false)}까지 유효` : '';
  const msg = `${APP_NAME}에 초대합니다\n앱 주소: ${location.origin}${location.pathname}\n초대 코드: ${code}`;
  openSheet(`
    <div class="sheet-body center-text">
      <h3>상대를 초대해 주세요</h3>
      <p class="muted">상대방이 앱에 로그인한 뒤 아래 코드를 입력하면 달력이 연결됩니다.<br>코드는 연결이 끝나면 자동으로 폐기됩니다.</p>
      <div class="big-code ${valid ? '' : 'expired'}">${valid ? esc(code) : '만료됨'}</div>
      <p class="muted small">${valid ? esc(expTxt) : '새 코드를 발급해 주세요'}</p>
      ${valid ? `<div class="row gap">
        <button class="btn wide" data-x="copy">코드 복사</button>
        <button class="btn primary wide" data-x="share">공유하기</button>
      </div>` : ''}
      <button class="link" data-x="regen">새 코드 발급</button>
      <form class="join-box" id="joinLater" autocomplete="off">
        <b>초대 코드를 받으셨나요?</b>
        <span class="muted small">상대에게 받은 6자리 코드를 넣으면 상대의 달력으로 연결됩니다.</span>
        <div class="row gap"><input name="code" placeholder="6자리 코드" required maxlength="6" autocapitalize="characters" class="code-input"><button class="btn primary">연결하기</button></div>
      </form>
    </div>`, (root) => {
    const jl = root.querySelector('#joinLater');
    jl.onsubmit = async (e) => {
      e.preventDefault();
      const mine = S.events.length + S.places.length + S.posts.length;
      if (mine && !confirm('상대의 달력으로 옮기면 지금 이 달력에 혼자 등록한 내용은 더 이상 보이지 않습니다. 계속할까요?')) return;
      const btn = jl.querySelector('button'); btn.disabled = true;
      try {
        await store.joinCouple(me(), jl.code.value, { name: nameOf(me()) || (S.user.displayName || '').split(' ')[0] || '나', color: PALETTE[1] });
        closeSheet(); toast('연결되었습니다');
      } catch (er) { toast(er.message || '연결하지 못했습니다.'); btn.disabled = false; }
    };
    const on = (x, fn) => { const el = root.querySelector(`[data-x=${x}]`); if (el) el.onclick = fn; };
    on('copy', () => navigator.clipboard.writeText(code).then(() => toast('복사했습니다')));
    on('share', () => {
      if (navigator.share) navigator.share({ text: msg }).catch(() => {});
      else navigator.clipboard.writeText(msg).then(() => toast('초대 문구를 복사했습니다'));
    });
    on('regen', async (e) => {
      e.currentTarget.disabled = true;
      try {
        await store.regenerateInvite(me(), S.couple);
        closeSheet();
        setTimeout(openInvite, 300);
        toast('새 코드를 발급했습니다. 이전 코드는 더 이상 쓸 수 없습니다.');
      } catch (er) { toast(er.message || '발급하지 못했습니다.'); e.currentTarget.disabled = false; }
    });
  });
}

// ---------- 기념일 ----------
function openAnniv() {
  const tNum = toNum(localToday());
  const dd = daysTogether(S.couple, tNum);
  const up = [];
  for (let n = tNum; n <= tNum + 1100 && up.length < 14; n++) {
    for (const m of milestonesOn(n, S.couple)) up.push({ n, ...m });
  }
  const startTxt = S.couple.startDate ? `${S.couple.startDate.replace(/-/g, '.')} 부터` : '설정에서 처음 만난 날을 입력해 주세요';
  openSheet(`
    <div class="sheet-body">
      <div class="anniv-hero">
        <div class="muted">${esc(nameOf(me()))} · ${esc(partnerUid() ? nameOf(partnerUid()) : '?')}</div>
        <div class="anniv-big">${dd && dd > 0 ? `${dd.toLocaleString()}일째` : '—'}</div>
        <div class="muted small">${esc(startTxt)}</div>
      </div>
      <h4>다가오는 기념일</h4>
      <ul class="anniv-list">
        ${up.map((u) => `<li><span class="${u.kind}">${esc(u.label)}</span><span class="muted">${fmtDate(toStr(u.n))}</span><b>${u.n === tNum ? '오늘' : `D-${u.n - tNum}`}</b></li>`).join('') || '<li class="muted">처음 만난 날과 생일을 설정해 주세요</li>'}
      </ul>
    </div>`);
}

// ---------- 설정 ----------
function openSettings() {
  const c = S.couple;
  const uid = me();
  const pid = partnerUid();
  const swatches = (key) => `<div class="swatches" data-key="${key}">${PALETTE.map((p) => `<button type="button" style="background:${p}" data-c="${p}" class="${colorOf(key) === p ? 'on' : ''}" aria-label="색상"></button>`).join('')}</div>`;
  const bday = (c.birthdays || {})[uid] || '';
  const cyc = c.cycle || {};
  openSheet(`
    <div class="sheet-body settings">
      <div class="sheet-head"><span></span><h3>설정</h3><button class="link strong" data-x="close">완료</button></div>
      <h4>내 정보</h4>
      <label class="field row between"><span>내 이름</span><input name="myName" value="${esc(nameOf(uid))}" maxlength="12"></label>
      <label class="field row between"><span>내 생일</span><input type="date" name="bday" value="${bday ? `2000-${esc(bday)}` : ''}"></label>
      <div class="field"><span>내 일정 색</span>${swatches(uid)}</div>
      <h4>우리</h4>
      <label class="field row between"><span>처음 만난 날</span><input type="date" name="start" value="${esc(c.startDate || '')}"></label>
      ${pid ? `<div class="field"><span>${esc(nameOf(pid))} 일정 색</span>${swatches(pid)}</div>` : ''}
      <div class="field"><span>함께하는 일정 색</span>${swatches('both')}</div>
      <div class="field row between"><span>연결 상태</span>${pid ? `<span class="state on"><i></i>${esc(nameOf(pid))}님과 연결됨</span>` : `<button class="btn small" data-x="invite">초대 코드 보기 · 입력</button>`}</div>
      <h4>마법 주기</h4>
      <div class="field row between"><span>달력에 표시<br><span class="muted small">마법 예정일·벙커존·빨콩데이를 날짜 아래 점으로 표시합니다</span></span><label class="switch"><input type="checkbox" name="cyShow" ${cyc.last && cyc.show !== false ? 'checked' : ''}><span></span></label></div>
      <div class="field row between"><span>마지막 마법 시작일</span><span class="row gap"><button type="button" class="btn small" data-x="cyToday">오늘 시작</button><input type="date" name="cyLast" value="${esc(cyc.last || '')}"></span></div>
      <div class="field row between"><span>마법 주기</span><span class="stepper" data-k="cyLen" data-min="20" data-max="45"><button type="button" data-d="-1">−</button><b>${Number(cyc.len) || 28}</b><i>일</i><button type="button" data-d="1">+</button></span></div>
      <div class="field row between"><span>마법 기간</span><span class="stepper" data-k="cyDays" data-min="2" data-max="10"><button type="button" data-d="-1">−</button><b>${Number(cyc.days) || 5}</b><i>일</i><button type="button" data-d="1">+</button></span></div>
      <p class="hint cy-hint"><span id="cyNext">${esc(cycleNextText())}</span><br>표시: <i class="cy lg"></i> 마법 <i class="cy lg pred"></i> 마법 예정 <i class="cy lg fert"></i> 벙커존 <i class="cy lg ovul"></i> 빨콩데이<br>입력값으로 계산한 참고용 예측이며 실제와 다를 수 있습니다. 연결된 두 사람 모두에게 보입니다.</p>
      <h4>알림·설치</h4>
      <div class="field row between"><span>푸시 알림<br><span id="pushState">${pushStateHtml()}</span></span><button class="btn small ${pushPerm() === 'granted' ? '' : 'primary'}" data-x="push">${pushPerm() === 'granted' ? '다시 등록' : '알림 켜기'}</button></div>
      ${deferredInstall ? '<div class="field row between"><span>홈 화면에 설치</span><button class="btn small primary" data-x="install">설치</button></div>' : ''}
      ${lockSettingsHtml()}
      <h4>화면</h4>
      <div class="field row between"><span>상단에 이름·D-day 표시<br><span class="muted small">끄면 앱 이름만 보입니다 (이 기기에만 적용)</span></span><label class="switch"><input type="checkbox" name="showNames" ${showNames() ? 'checked' : ''}><span></span></label></div>
      <h4>앱 정보</h4>
      <div class="field row between"><span>버전 ${esc(APP_VERSION)}<br><span class="muted small">${esc(APP_BUILT)} 업데이트</span></span><button class="btn small" data-x="update">업데이트 확인</button></div>
      <div class="upd" id="updBox" hidden><div class="upd-bar"><i></i></div><p class="upd-msg"></p></div>
      <h4>계정</h4>
      ${store.mode === 'demo'
        ? '<div class="field row between"><span>데모 시점 전환</span><button class="btn small" data-x="switch">상대 시점으로 보기</button></div><div class="field row between"><span>데모 초기화</span><button class="btn small" data-x="logout">초기화</button></div>'
        : `<div class="field row between"><span class="muted small">${esc(S.user.email || '')}</span><button class="btn small" data-x="logout">로그아웃</button></div>`}
    </div>`, (root) => {
    const cid = c.id;
    root.querySelector('[data-x=close]').onclick = () => closeSheet();
    const nm = root.querySelector('[name=myName]');
    nm.onchange = () => { const v = nm.value.trim(); if (v) store.updateCouple(cid, { [`names.${uid}`]: v }); };
    const bd = root.querySelector('[name=bday]');
    bd.onchange = () => store.updateCouple(cid, { [`birthdays.${uid}`]: bd.value ? bd.value.slice(5) : '' });
    // 생리 주기 입력
    const cyGet = () => ({ ...(S.couple.cycle || {}) });
    const cySave = (patch) => {
      const next = { len: 28, days: 5, show: true, ...cyGet(), ...patch };
      S.couple.cycle = next;
      store.updateCouple(cid, { cycle: next });
      const nx = root.querySelector('#cyNext'); if (nx) nx.textContent = cycleNextText();
      render();
    };
    const cyLast = root.querySelector('[name=cyLast]');
    const cyShow = root.querySelector('[name=cyShow]');
    cyLast.onchange = () => { cySave({ last: cyLast.value || '', show: !!cyLast.value }); cyShow.checked = !!cyLast.value; };
    cyShow.onchange = () => {
      if (cyShow.checked && !cyLast.value) { cyShow.checked = false; return toast('마지막 마법 시작일을 먼저 입력해 주세요'); }
      cySave({ show: cyShow.checked });
    };
    root.querySelector('[data-x=cyToday]').onclick = () => { cyLast.value = kstTodayStr(); cyShow.checked = true; cySave({ last: cyLast.value, show: true }); toast('오늘을 시작일로 기록했습니다'); };
    root.querySelectorAll('.stepper').forEach((sp) => {
      const out = sp.querySelector('b');
      sp.querySelectorAll('button').forEach((b) => {
        b.onclick = () => {
          const v = Math.min(Number(sp.dataset.max), Math.max(Number(sp.dataset.min), Number(out.textContent) + Number(b.dataset.d)));
          if (String(v) === out.textContent) return;
          out.textContent = v;
          try { if (navigator.vibrate) navigator.vibrate(8); } catch (e) { /* 진동 미지원 */ }
          cySave({ [sp.dataset.k === 'cyLen' ? 'len' : 'days']: v });
        };
      });
    });
    const st = root.querySelector('[name=start]');
    st.onchange = () => store.updateCouple(cid, { startDate: st.value || '' });
    root.querySelectorAll('.swatches').forEach((sw) => {
      sw.querySelectorAll('button').forEach((b) => {
        b.onclick = () => {
          store.updateCouple(cid, { [`colors.${sw.dataset.key}`]: b.dataset.c });
          sw.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
        };
      });
    });
    const on = (x, fn) => { const el = root.querySelector(`[data-x=${x}]`); if (el) el.onclick = fn; };
    on('invite', () => { closeSheet(); setTimeout(openInvite, 260); });
    on('push', async (e) => {
      const b = e.currentTarget; b.disabled = true; b.textContent = '등록 중…';
      let fail = '';
      try { await store.enablePush(uid, (t) => { b.textContent = t; }); toast('알림이 켜졌습니다 · 기기 등록 완료'); } catch (er) { fail = er.message || '알림을 켜지 못했습니다.'; toast(fail, 6000); }
      b.disabled = false;
      const on = pushPerm() === 'granted';
      b.textContent = on ? '다시 등록' : '알림 켜기'; b.classList.toggle('primary', !on);
      const st = root.querySelector('#pushState');
      if (st) st.innerHTML = fail ? `<span class="state bad"><i></i>${esc(fail)}</span>` : pushStateHtml();
    });
    on('install', async () => { deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall = null; closeSheet(); });
    on('update', (e) => runUpdate(e.currentTarget, root.querySelector('#updBox')));
    bindLockSettings(root, {
      toast,
      refresh: () => {
        const y = (document.querySelector('#sheet-root .sheet') || {}).scrollTop || 0;
        openSettings();
        requestAnimationFrame(() => { const sh = document.querySelector('#sheet-root .sheet'); if (sh) sh.scrollTop = y; });
      },
    });
    const sn = root.querySelector('[name=showNames]');
    sn.onchange = () => { localStorage.setItem('cc-show-names', sn.checked ? '1' : '0'); render(); };
    on('switch', () => store.switchUser());
    on('logout', () => { if (confirm(store.mode === 'demo' ? '데모 데이터를 초기화할까요?' : '로그아웃할까요?')) { closeSheet(); resetLock(); store.signOut(); } });
  });
}

// ======================================================================
// 게시판
// ======================================================================
function relTime(ms) {
  const d = Date.now() - (ms || 0);
  if (d < 60000) return '방금';
  if (d < 3600000) return `${Math.floor(d / 60000)}분 전`;
  if (d < 86400000) return `${Math.floor(d / 3600000)}시간 전`;
  const t = new Date(ms); const n = new Date();
  return t.getFullYear() === n.getFullYear() ? `${t.getMonth() + 1}월 ${t.getDate()}일` : `${t.getFullYear()}.${t.getMonth() + 1}.${t.getDate()}`;
}
const linkify = (text) => esc(text).replace(/https:\/\/[^\s<]+/g, (u) => `<a href="${u}" target="_blank" rel="noopener noreferrer">${u}</a>`);
const avatar = (uid) => `<span class="avatar" style="background:${colorOf(uid)}">${esc(nameOf(uid).slice(0, 1))}</span>`;
function photoStrip(photos, max = 3) {
  if (!photos || !photos.length) return '';
  const shown = photos.slice(0, max);
  return `<div class="pstrip n${shown.length}">${shown.map((ph, i) => `<span><img src="${esc(ph.thumb)}" alt="">${i === max - 1 && photos.length > max ? `<b>+${photos.length - max}</b>` : ''}</span>`).join('')}</div>`;
}

function boardHtml() {
  const list = [...S.posts].sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.createdAtMs || 0) - (a.createdAtMs || 0));
  const cards = list.map((p) => {
    const hearts = Object.keys(p.hearts || {}).length;
    const mine = !!(p.hearts || {})[me()];
    return `<article class="post" data-post="${esc(p.id)}">
      <div class="post-head">${avatar(p.createdBy)}<span class="post-who">${esc(nameOf(p.createdBy))}</span><span class="muted small">${relTime(p.createdAtMs)}${p.editedAtMs ? ' · 수정됨' : ''}</span>${p.pinned ? '<span class="pin-badge">고정</span>' : ''}</div>
      <div class="post-body clamp">${linkify(p.body)}</div>
      ${photoStrip(p.photos)}
      <div class="post-foot">
        <button class="react ${mine ? 'on' : ''}" data-heart="${esc(p.id)}">${mine ? ICON.heart : ICON.heartO}<span>${hearts || ''}</span></button>
        <span class="react">${ICON.comment}<span>${p.commentCount || ''}</span></span>
      </div>
    </article>`;
  }).join('');
  return `<div class="page-head"><h1>게시판</h1></div>
    <section class="feed">${cards || '<p class="empty">첫 글을 남겨 보세요.<br>데이트 후기, 가고 싶은 곳, 서로에게 하고 싶은 말 무엇이든 좋아요.</p>'}</section>
    <button class="fab" data-act="newpost" aria-label="글쓰기">${ICON.plus}</button>`;
}

function toggleHeart(p) {
  const on = !(p.hearts || {})[me()];
  store.patchDoc(S.couple.id, `posts/${p.id}`, { [`hearts.${me()}`]: on ? true : { __del: 1 } });
}

function bindBoard() {
  const add = $app.querySelector('[data-act=newpost]');
  if (add) add.onclick = () => openPostEditor(null);
  $app.querySelectorAll('[data-post]').forEach((el) => {
    el.onclick = (e) => {
      if (e.target.closest('a')) return;
      const hb = e.target.closest('[data-heart]');
      const p = S.posts.find((x) => x.id === el.dataset.post);
      if (!p) return;
      if (hb) { e.stopPropagation(); toggleHeart(p); return; }
      openPost(p.id);
    };
  });
}

function photoPicker(root, photos, removed, input) {
  const $ph = root.querySelector('.photos');
  const draw = () => {
    $ph.innerHTML = photos.map((p, i) => `<span class="ph"><img src="${esc(p.thumb)}" data-i="${i}" alt=""><button type="button" class="ph-x" data-rm="${i}" aria-label="사진 삭제">×</button></span>`).join('')
      + `<button type="button" class="ph-add" aria-label="사진 추가">${ICON.camera}</button>`;
    $ph.querySelector('.ph-add').onclick = () => input.click();
    $ph.querySelectorAll('[data-rm]').forEach((b) => { b.onclick = () => { const [p] = photos.splice(Number(b.dataset.rm), 1); if (p.id) removed.push(p.id); draw(); }; });
    $ph.querySelectorAll('img').forEach((im) => { im.onclick = () => viewPhoto(photos[Number(im.dataset.i)]); });
  };
  input.onchange = async () => {
    const files = [...input.files].slice(0, 10 - photos.length);
    if (!files.length) return;
    toast('사진을 준비하고 있어요…');
    for (const file of files) { try { photos.push(await preparePhoto(file)); } catch { toast('사진을 불러오지 못했습니다.'); } }
    input.value = '';
    draw();
  };
  draw();
}
function savePhotos(photos, removed) {
  const cid = S.couple.id;
  const out = photos.map((p) => (p.ext ? { ext: true, thumb: p.thumb, full: p.full || p.thumb }
    : p.id ? { id: p.id, thumb: p.thumb } : { id: store.addPhoto(cid, p.full, me()), thumb: p.thumb }));
  for (const id of removed) store.deletePhoto(cid, id);
  return out;
}

// ---------- 글쓰기 도구: 말로 입력(음성 인식) · 인공지능 글 다듬기 ----------
const MIC_SVG = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10v1a7 7 0 0 0 14 0v-1"/><path d="M12 18v4"/></svg>';
let activeRec = null;
function bindMic(btn, input) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { btn.onclick = () => toast('이 브라우저는 말로 입력을 지원하지 않습니다. 크롬에서 사용해 주세요.'); return; }
  btn.onclick = () => {
    if (activeRec) { activeRec.stop(); return; }
    const rec = new SR();
    rec.lang = 'ko-KR'; rec.interimResults = true; rec.continuous = true;
    const base = input.value ? input.value.replace(/\s+$/, '') + ' ' : '';
    let finalText = '';
    rec.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) finalText += t; else interim += t;
      }
      input.value = (base + finalText + interim).slice(0, input.maxLength > 0 ? input.maxLength : 3000);
      input.scrollTop = input.scrollHeight;
    };
    rec.onerror = (e) => {
      toast(e.error === 'not-allowed' || e.error === 'service-not-allowed' ? '마이크 사용을 허용해 주세요.' : e.error === 'no-speech' ? '소리가 들리지 않았습니다.' : '말로 입력을 사용할 수 없습니다.');
    };
    rec.onend = () => { activeRec = null; btn.classList.remove('rec'); const sp = btn.querySelector('span'); if (sp) sp.textContent = '말로 입력'; };
    try { rec.start(); } catch (er) { return toast('말로 입력을 시작하지 못했습니다.'); }
    activeRec = rec; btn.classList.add('rec');
    const sp = btn.querySelector('span'); if (sp) sp.textContent = '듣는 중 · 눌러서 끝내기';
    try { if (navigator.vibrate) navigator.vibrate(12); } catch (er) { /* 진동 미지원 */ }
  };
}
function bindWriteTools(root, input) {
  bindMic(root.querySelector('[data-x=mic]'), input);
  const wc = root.querySelector('.wcount');
  const count = () => { const n = input.value.trim().length; wc.textContent = `${n.toLocaleString()} / 2,000자`; wc.classList.toggle('over', n > 2000); };
  input.addEventListener('input', count); count();
  const tick = setInterval(() => { if (document.contains(wc)) count(); else clearInterval(tick); }, 800); // 말로 입력·다듬기로 바뀐 글자 수도 반영
  const undo = root.querySelector('[data-x=undo]');
  let before = null;
  undo.onclick = () => { if (before !== null) { input.value = before; before = null; undo.hidden = true; toast('원래 글로 되돌렸습니다'); } };
  root.querySelectorAll('[data-ai]').forEach((b) => {
    b.onclick = async () => {
      const text = input.value.trim();
      if (!text) return toast('먼저 글을 입력해 주세요');
      if (!CFG.placeApi) return toast('글 다듬기 서버가 설정되지 않았습니다.');
      if (text.length > 2000) return toast('2,000자 이하의 글만 다듬을 수 있습니다.');
      const all = root.querySelectorAll('[data-ai]');
      const label = b.textContent;
      all.forEach((x) => { x.disabled = true; }); b.classList.add('busy'); b.textContent = '다듬는 중…';
      try {
        const r = await fetch(new URL('ai', CFG.placeApi), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ mode: b.dataset.ai, text }) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || !j.text) throw new Error(j.error || '글 다듬기에 실패했습니다.');
        before = input.value; input.value = j.text; undo.hidden = false;
        input.classList.remove('flash'); void input.offsetWidth; input.classList.add('flash');
        toast('글을 다듬었습니다 · 마음에 안 들면 되돌리기');
      } catch (er) { toast(navigator.onLine ? (er.message || '글 다듬기에 실패했습니다.') : '인터넷 연결을 확인해 주세요.'); }
      all.forEach((x) => { x.disabled = false; }); b.classList.remove('busy'); b.textContent = label;
    };
  });
}

function openPostEditor(post) {
  const isNew = !post;
  const photos = [...((post && post.photos) || [])];
  const removed = [];
  openSheet(`
  <form class="editor" id="postForm" autocomplete="off">
    <div class="sheet-head">
      <button type="button" class="link" data-x="cancel">취소</button>
      <h3>${isNew ? '새 글' : '글 수정'}</h3>
      <button type="submit" class="link strong">${isNew ? '올리기' : '저장'}</button>
    </div>
    <textarea name="body" rows="7" placeholder="무엇이든 남겨 보세요" maxlength="3000" class="post-input">${esc(post ? post.body : '')}</textarea>
    <div class="wtools">
      <button type="button" class="wbtn mic" data-x="mic">${MIC_SVG}<span>말로 입력</span></button>
      <button type="button" class="wbtn" data-ai="fix">✨ 맞춤법</button>
      <button type="button" class="wbtn" data-ai="smooth">✨ 자연스럽게</button>
      <button type="button" class="wbtn" data-ai="short">✨ 짧게</button>
      <button type="button" class="wbtn" data-ai="warm">✨ 다정하게</button>
      <button type="button" class="wbtn undo" data-x="undo" hidden>↩ 되돌리기</button>
    </div>
    <p class="hint wtools-hint">✨ 다듬기는 한 번에 2,000자까지입니다. <b class="wcount">0 / 2,000자</b><br>글을 인공지능 서버로 보내 다듬으며, 마음에 안 들면 "되돌리기"를 누르세요.</p>
    <div class="photos"></div>
    <input type="file" accept="image/*" multiple hidden name="file">
    <div class="field row between"><span>상단에 고정</span><label class="switch"><input type="checkbox" name="pinned" ${post && post.pinned ? 'checked' : ''}><span></span></label></div>
  </form>`, (root) => {
    const f = root.querySelector('#postForm');
    bindWriteTools(root, f.body);
    photoPicker(root, photos, removed, f.file);
    root.querySelector('[data-x=cancel]').onclick = () => closeSheet();
    f.onsubmit = (e) => {
      e.preventDefault();
      const body = f.body.value.trim();
      if (!body && !photos.length) return toast('내용을 입력해 주세요');
      let saved;
      try { saved = savePhotos(photos, removed); } catch (er) { return toast(er.message || '사진을 저장하지 못했습니다.'); }
      const now = Date.now();
      const cid = S.couple.id;
      if (isNew) {
        store.putDoc(cid, 'posts', {
          body, photos: saved, pinned: f.pinned.checked, hearts: {}, commentCount: 0,
          createdBy: me(), createdAtMs: now, updatedBy: me(), updatedAtMs: now, lastAction: 'post', notifyPending: true,
        });
      } else {
        store.patchDoc(cid, `posts/${post.id}`, {
          body, photos: saved, pinned: f.pinned.checked, editedAtMs: now,
          updatedBy: me(), updatedAtMs: now, lastAction: 'post-edit',
        });
      }
      closeSheet();
      toast(isNew ? '글을 올렸습니다' : '수정했습니다');
    };
    if (isNew) setTimeout(() => f.body.focus(), 250);
  });
}

function openPost(id) {
  const cid = S.couple.id;
  let comments = [];
  openSheet(`
  <div class="post-detail">
    <div class="sheet-head">
      <button type="button" class="link" data-x="close">닫기</button>
      <h3>게시글</h3>
      <button type="button" class="icon" data-x="menu" aria-label="더보기">${ICON.more}</button>
    </div>
    <div class="menu" hidden></div>
    <div class="pd"></div>
    <h4 class="cm-title">댓글</h4>
    <div class="comments"></div>
    <form class="comment-bar" autocomplete="off">
      <input name="c" placeholder="댓글 달기" maxlength="500">
      <button type="button" class="cmic" data-x="cmic" aria-label="말로 입력">${MIC_SVG}</button>
      <button aria-label="보내기">${ICON.send}</button>
    </form>
  </div>`, (root) => {
    const post = () => S.posts.find((x) => x.id === id);
    const drawPost = () => {
      const p = post();
      if (!p) { closeSheet(); return; }
      const hearts = Object.keys(p.hearts || {}).length;
      const mine = !!(p.hearts || {})[me()];
      root.querySelector('.pd').innerHTML = `
        <div class="post-head">${avatar(p.createdBy)}<span class="post-who">${esc(nameOf(p.createdBy))}</span><span class="muted small">${relTime(p.createdAtMs)}${p.editedAtMs ? ' · 수정됨' : ''}</span>${p.pinned ? '<span class="pin-badge">고정</span>' : ''}</div>
        <div class="post-body">${linkify(p.body)}</div>
        ${(p.photos || []).length ? `<div class="pd-photos">${p.photos.map((ph, i) => `<img src="${esc(ph.thumb)}" data-i="${i}" alt="">`).join('')}</div>` : ''}
        <div class="post-foot"><button class="react ${mine ? 'on' : ''}" data-x="heart">${mine ? ICON.heart : ICON.heartO}<span>${hearts ? `좋아요 ${hearts}` : '좋아요'}</span></button></div>`;
      root.querySelector('[data-x=heart]').onclick = () => toggleHeart(p);
      root.querySelectorAll('.pd-photos img').forEach((im) => { im.onclick = () => viewPhoto(p.photos[Number(im.dataset.i)]); });
      const menu = root.querySelector('.menu');
      const mineP = p.createdBy === me();
      menu.innerHTML = `${mineP ? '<button data-m="edit">수정</button>' : ''}<button data-m="pin">${p.pinned ? '고정 해제' : '상단 고정'}</button>${mineP ? '<button data-m="del" class="danger-t">삭제</button>' : ''}`;
      menu.querySelectorAll('[data-m]').forEach((b) => {
        b.onclick = async () => {
          menu.hidden = true;
          if (b.dataset.m === 'edit') { closeSheet(); setTimeout(() => openPostEditor(p), 260); }
          if (b.dataset.m === 'pin') store.patchDoc(cid, `posts/${id}`, { pinned: !p.pinned });
          if (b.dataset.m === 'del' && confirm('이 글을 삭제할까요? 댓글도 함께 삭제됩니다.')) {
            closeSheet();
            const cs = await store.listOnce(cid, `posts/${id}/comments`).catch(() => []);
            for (const c of cs) store.delDoc(cid, `posts/${id}/comments/${c.id}`);
            for (const ph of p.photos || []) store.deletePhoto(cid, ph.id);
            store.delDoc(cid, `posts/${id}`);
            toast('삭제했습니다');
          }
        };
      });
    };
    const drawComments = () => {
      const box = root.querySelector('.comments');
      box.innerHTML = comments.map((c) => `
        <div class="cm">${avatar(c.createdBy)}
          <div class="cm-main"><div class="cm-head"><b>${esc(nameOf(c.createdBy))}</b><span class="muted small">${relTime(c.createdAtMs)}</span>${c.createdBy === me() ? `<button class="cm-del" data-del="${esc(c.id)}">삭제</button>` : ''}</div>
          <div class="cm-body">${linkify(c.body)}</div></div>
        </div>`).join('') || '<p class="muted small cm-empty">첫 댓글을 남겨 보세요</p>';
      box.querySelectorAll('[data-del]').forEach((b) => {
        b.onclick = () => {
          if (!confirm('댓글을 삭제할까요?')) return;
          store.delDoc(cid, `posts/${id}/comments/${b.dataset.del}`);
          store.patchDoc(cid, `posts/${id}`, { commentCount: { __inc: -1 } });
        };
      });
    };
    drawPost();
    drawComments();
    sheetRefresh = drawPost;
    root.querySelector('[data-x=close]').onclick = () => closeSheet();
    root.querySelector('[data-x=menu]').onclick = () => { const m = root.querySelector('.menu'); m.hidden = !m.hidden; };
    const form = root.querySelector('.comment-bar');
    bindMic(form.querySelector('[data-x=cmic]'), form.c);
    form.onsubmit = (e) => {
      e.preventDefault();
      const body = form.c.value.trim();
      if (!body) return;
      const now = Date.now();
      store.putDoc(cid, `posts/${id}/comments`, { body, createdBy: me(), createdAtMs: now });
      store.patchDoc(cid, `posts/${id}`, {
        commentCount: { __inc: 1 }, updatedBy: me(), updatedAtMs: now,
        lastAction: 'comment', lastSnippet: body.slice(0, 80), notifyPending: true,
      });
      form.c.value = '';
    };
    const unsub = store.watchCol(cid, `posts/${id}/comments`, (docs) => {
      comments = docs.sort((a, b) => (a.createdAtMs || 0) - (b.createdAtMs || 0));
      drawComments();
    });
    return unsub;
  }, 'tall');
}

// ======================================================================
// 장소 앨범 (네이버 플레이스 저장, 지역별 정리, 내 주변 지도, 길안내)
// ======================================================================
const CATS = ['맛집', '카페', '술집', '데이트', '여행', '숙소', '기타'];
const STATUS = { want: '가고 싶은 곳', visited: '다녀온 곳' };
const STATUS_COLOR = { want: '#3655BB', visited: '#007558' };
const RADII = [1, 3, 5, 10];
const DEFAULT_CENTER = { lat: 37.5665, lng: 126.978 }; // 서울시청
let mapCtl = null;
let mapInitToken = 0;

const stars = (n) => (n ? `<span class="stars">${'★'.repeat(n)}<i>${'★'.repeat(5 - n)}</i></span>` : '');
function filteredPlaces() {
  return S.places.filter((p) => (S.placeStatus === 'all' || p.status === S.placeStatus));
}

function placesHtml() {
  const head = `<div class="page-head"><h1>장소 앨범</h1>
    <div class="seg-sm"><button data-pv="list" class="${S.placeView === 'list' ? 'on' : ''}">목록</button><button data-pv="map" class="${S.placeView === 'map' ? 'on' : ''}">내 주변 지도</button></div></div>`;
  const cnt = (st) => S.places.filter((p) => st === 'all' || p.status === st).length;
  const statusChips = `<div class="chips-row">${[['all', '전체'], ['want', STATUS.want], ['visited', STATUS.visited]].map(([v, l]) => `<button class="fchip ${S.placeStatus === v ? 'on' : ''}" data-st="${v}">${l} <i>${cnt(v)}</i></button>`).join('')}</div>`;

  if (S.placeView === 'map') {
    return `${head}${statusChips}
      <div class="chips-row radius">${RADII.map((r) => `<button class="fchip ${S.radiusKm === r ? 'on' : ''}" data-r="${r}">${r}km</button>`).join('')}</div>
      <div class="map-wrap"><div id="placeMap" class="place-map"></div><button class="map-locate" data-act="locate" aria-label="내 위치">${ICON.locate}</button></div>
      <p class="hint map-hint">지도에는 저장한 모든 장소가 표시됩니다. 핀을 누르면 카카오내비가 바로 실행됩니다.</p>
      <div class="near-list">${nearListHtml()}</div>`;
  }

  const list = filteredPlaces();
  const r1s = REGION_ORDER.filter((r) => list.some((p) => p.r1 === r));
  if (list.some((p) => !p.r1)) r1s.push('');
  if (S.placeR1 !== 'all' && !r1s.includes(S.placeR1)) S.placeR1 = 'all';
  const regionChips = r1s.length > 1 ? `<div class="chips-row">${[['all', '전국'], ...r1s.map((r) => [r, r || '미확인'])].map(([v, l]) => `<button class="fchip ${S.placeR1 === v ? 'on' : ''}" data-r1="${esc(v)}">${esc(l)}</button>`).join('')}</div>` : '';
  const shown = list.filter((p) => S.placeR1 === 'all' || (p.r1 || '') === S.placeR1);
  const groups = new Map();
  for (const p of shown) { const k = regionLabel(p); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(p); }
  const order = (k) => { const r = k.split(' ')[0]; const i = REGION_ORDER.indexOf(r); return i < 0 ? 99 : i; };
  const keys = [...groups.keys()].sort((a, b) => order(a) - order(b) || a.localeCompare(b, 'ko'));
  const sections = keys.map((k) => `
    <section class="region"><h2>${esc(k)} <span>${groups.get(k).length}</span></h2>
      <div class="album">${groups.get(k).sort((a, b) => (b.updatedAtMs || 0) - (a.updatedAtMs || 0)).map(placeCard).join('')}</div>
    </section>`).join('');
  return `${head}${statusChips}${regionChips}
    ${sections || `<p class="empty place-empty">아직 저장한 장소가 없어요.<br>네이버 지도에서 장소를 <b>공유 → ${esc(APP_NAME)}</b>로 보내거나<br><b>+</b> 버튼으로 추가해 보세요.</p>`}
    <button class="fab" data-act="addplace" aria-label="장소 추가">${ICON.plus}</button>`;
}

function placeCard(p) {
  const cover = (p.photos || [])[0];
  return `<button class="pcard" data-place="${esc(p.id)}">
    <span class="pcover" style="--c:${STATUS_COLOR[p.status] || '#868E96'}">${cover ? `<img src="${esc(cover.thumb)}" alt="">` : `<em>${esc(p.category || '장소')}</em>`}
      <span class="pstatus ${p.status}">${STATUS[p.status] || ''}</span></span>
    <span class="pname">${esc(p.name)}</span>
    <span class="pmeta">${esc(p.category || '')}${p.lat == null ? ' · <i class="warn-t">위치 미확인</i>' : ''}</span>
    ${p.status === 'visited' ? stars(p.rating) : ''}
  </button>`;
}

function nearItems() {
  const pos = S.myPos;
  const withPos = filteredPlaces().filter((p) => p.lat != null && p.lng != null);
  if (!pos) return { near: withPos.map((p) => ({ p, d: null })), noCoord: filteredPlaces().length - withPos.length };
  const r = S.radiusKm * 1000;
  const near = withPos.map((p) => ({ p, d: distanceM(pos, p) })).filter((x) => x.d <= r).sort((a, b) => a.d - b.d);
  return { near, noCoord: filteredPlaces().length - withPos.length };
}
function nearListHtml() {
  const { near, noCoord } = nearItems();
  const head = S.myPos
    ? `<h2>내 주변 ${S.radiusKm}km <span>${near.length}곳</span></h2>`
    : '<h2>내 위치 확인 중</h2><p class="muted small">위치 권한을 허용하면 내 주변 장소를 거리순으로 보여 드려요.</p>';
  const rows = near.map(({ p, d }) => `<button class="near" data-place="${esc(p.id)}">
      <span class="dot" style="background:${STATUS_COLOR[p.status]}"></span>
      <span class="near-main"><b>${esc(p.name)}</b><span class="muted small">${esc([p.category, STATUS[p.status], regionLabel(p)].filter(Boolean).join(' · '))}</span></span>
      <span class="near-d">${d != null ? fmtDist(d) : ''}</span></button>`).join('');
  const empty = S.myPos && !near.length ? `<p class="empty">반경 ${S.radiusKm}km 안에 저장한 장소가 없어요.</p>` : '';
  return head + rows + empty + (noCoord ? `<p class="muted small note">주소로 위치를 찾지 못한 장소 ${noCoord}곳은 지도에 표시되지 않습니다. 장소 수정에서 주소를 보완해 주세요.</p>` : '');
}
function bindNearList() {
  $app.querySelectorAll('.near-list [data-place]').forEach((el) => { el.onclick = () => openPlace(el.dataset.place); });
}

function circleBounds(pos, rM) {
  const dLat = rM / 111320;
  const dLng = rM / (111320 * Math.cos((pos.lat * Math.PI) / 180));
  return [{ lat: pos.lat - dLat, lng: pos.lng - dLng }, { lat: pos.lat + dLat, lng: pos.lng + dLng }];
}
function refreshPlaceMap(fit) {
  if (!mapCtl) return;
  const { near } = nearItems();
  // 지도에는 다녀온 곳을 포함해 저장된 모든 장소를 핀으로 표시하고, 핀을 누르면 카카오내비를 바로 실행합니다
  const all = S.places.filter((p) => p.lat != null && p.lng != null);
  mapCtl.setMarkers(all.map((p) => ({ id: p.id, lat: p.lat, lng: p.lng, label: p.name, icon: true, color: STATUS_COLOR[p.status] || '#868E96' })), (id) => {
    const p = S.places.find((x) => x.id === id);
    if (!p) return;
    toast(`'${p.name}' 카카오내비를 실행합니다`);
    startKakaoNavi(p);
  });
  if (S.myPos) {
    mapCtl.setMe(S.myPos.lat, S.myPos.lng);
    mapCtl.setCircle(S.myPos.lat, S.myPos.lng, S.radiusKm * 1000);
    if (fit) mapCtl.fit(circleBounds(S.myPos, S.radiusKm * 1000));
  } else if (fit && all.length) mapCtl.fit(all);
}
function destroyPlaceMap() {
  mapInitToken++;
  if (mapCtl) { try { mapCtl.destroy(); } catch {} mapCtl = null; }
}
async function initPlaceMap() {
  const token = ++mapInitToken;
  const el = document.getElementById('placeMap');
  if (!el) return;
  const start = S.myPos || DEFAULT_CENTER;
  try {
    const ctl = await createMap(el, { lat: start.lat, lng: start.lng, zoom: 13 });
    if (token !== mapInitToken) { ctl.destroy(); return; }
    mapCtl = ctl;
    refreshPlaceMap(true);
  } catch (e) {
    el.innerHTML = `<p class="map-err">${esc(e.message || '지도를 불러오지 못했습니다.')}</p>`;
  }
  locateMe(true);
}
async function locateMe(fit) {
  try {
    S.myPos = await getPosition();
    if (S.tab !== 'places' || S.placeView !== 'map') return;
    refreshPlaceMap(fit);
    const listEl = $app.querySelector('.near-list');
    if (listEl) { listEl.innerHTML = nearListHtml(); bindNearList(); }
  } catch (e) { toast(e.message); }
}

function bindPlaces() {
  const q = (sel, fn) => $app.querySelectorAll(sel).forEach((el) => { el.onclick = () => fn(el); });
  q('[data-pv]', (el) => { S.placeView = el.dataset.pv; render(); });
  q('[data-st]', (el) => { S.placeStatus = el.dataset.st; if (S.placeView === 'map') { destroyPlaceMap(); } render(); });
  q('[data-r1]', (el) => { S.placeR1 = el.dataset.r1; render(); });
  q('[data-act=addplace]', () => openPlaceEditor(null));
  q('.album [data-place]', (el) => openPlace(el.dataset.place));
  if (S.placeView === 'map') {
    q('[data-r]', (el) => {
      S.radiusKm = Number(el.dataset.r);
      $app.querySelectorAll('[data-r]').forEach((b) => b.classList.toggle('on', b === el));
      refreshPlaceMap(true);
      const listEl = $app.querySelector('.near-list');
      listEl.innerHTML = nearListHtml(); bindNearList();
    });
    q('[data-act=locate]', () => locateMe(true));
    bindNearList();
    initPlaceMap();
  }
}

function openPlace(id) {
  const draw = (root) => {
    const p = S.places.find((x) => x.id === id);
    if (!p) { closeSheet(); return; }
    const dist = S.myPos && p.lat != null ? fmtDist(distanceM(S.myPos, p)) : '';
    root.querySelector('.place-detail').innerHTML = `
      <div class="sheet-head"><button class="link" data-x="close">닫기</button><h3>장소</h3><button class="link strong" data-x="edit">수정</button></div>
      ${(p.photos || []).length ? `<div class="pd-photos">${p.photos.map((ph, i) => `<img src="${esc(ph.thumb)}" data-i="${i}" alt="">`).join('')}</div>` : ''}
      <div class="pl-title"><h2>${esc(p.name)}</h2><span class="pstatus ${p.status}">${STATUS[p.status]}</span></div>
      <div class="pl-sub">${esc([p.category, regionLabel(p)].filter(Boolean).join(' · '))}${dist ? ` · 내 위치에서 ${dist}` : ''}</div>
      ${p.status === 'visited' ? `<div class="pl-sub">${stars(p.rating)} ${p.visitedDate ? `${esc(p.visitedDate.replace(/-/g, '.'))} 방문` : ''}</div>` : ''}
      ${p.address ? `<div class="pl-addr"><span>${esc(p.address)}</span><button class="link" data-x="copy">복사</button></div>` : ''}
      ${p.phone || p.hours || p.breakTime ? `<dl class="pl-info">
        ${p.phone ? `<dt>연락처</dt><dd><a href="tel:${esc(p.phone.replace(/[^\d+]/g, ''))}">${esc(p.phone)}</a></dd>` : ''}
        ${p.hours ? `<dt>영업시간</dt><dd>${esc(p.hours).replace(/\n/g, '<br>')}</dd>` : ''}
        ${p.breakTime ? `<dt>브레이크타임</dt><dd>${esc(p.breakTime).replace(/\n/g, '<br>')}</dd>` : ''}
      </dl>` : ''}
      ${p.memo ? `<div class="pl-memo">${linkify(p.memo)}</div>` : ''}
      <div class="pl-actions">
        ${p.lat != null ? '<button class="btn primary" data-x="nav">길안내 시작</button><button class="btn kakao" data-x="knavi">카카오내비</button><a class="btn" href="' + esc(kakaoMapRouteUrl(p)) + '" target="_blank" rel="noopener noreferrer">카카오맵 길찾기</a>' : ''}
        <a class="btn" href="${esc(p.url && /^https:\/\//.test(p.url) ? p.url : naverSearchUrl(p))}" target="_blank" rel="noopener noreferrer">${/goo\.gl|google\./.test(p.url || '') ? '구글 지도' : '네이버 지도'}</a>
        <button class="btn" data-x="event">일정 만들기</button>
        <button class="btn" data-x="status">${p.status === 'visited' ? '가고 싶은 곳으로' : '다녀왔어요'}</button>
      </div>
      <p class="muted small">${esc(nameOf(p.createdBy))}님이 ${relTime(p.createdAtMs)} 저장</p>
      <button class="btn danger wide" data-x="del">장소 삭제</button>`;
    const on = (x, fn) => { const el = root.querySelector(`[data-x=${x}]`); if (el) el.onclick = fn; };
    on('close', () => closeSheet());
    on('edit', () => { closeSheet(); setTimeout(() => openPlaceEditor(p), 260); });
    on('copy', () => navigator.clipboard.writeText(p.address).then(() => toast('주소를 복사했습니다')));
    on('nav', () => { closeSheet(); setTimeout(() => openNav(p), 260); });
    on('knavi', () => startKakaoNavi(p));
    on('event', () => {
      closeSheet();
      setTimeout(() => openEditor(null, S.sel || localToday(), { title: p.name, owner: 'both', memo: [p.address, p.url || naverSearchUrl(p)].filter(Boolean).join('\n') }), 260);
    });
    on('status', () => {
      if (p.status === 'visited') {
        store.patchDoc(S.couple.id, `places/${p.id}`, { status: 'want', updatedBy: me(), updatedAtMs: Date.now(), lastAction: 'update' });
      } else { closeSheet(); setTimeout(() => openPlaceEditor(p, { status: 'visited', visitedDate: localToday() }), 260); }
    });
    on('del', () => {
      if (!confirm(`'${p.name}'을(를) 앨범에서 삭제할까요?`)) return;
      for (const ph of p.photos || []) if (ph.id) store.deletePhoto(S.couple.id, ph.id);
      store.delDoc(S.couple.id, `places/${p.id}`);
      closeSheet();
      toast('삭제했습니다');
    });
    root.querySelectorAll('.pd-photos img').forEach((im) => { im.onclick = () => viewPhoto(p.photos[Number(im.dataset.i)]); });
  };
  openSheet('<div class="place-detail"></div>', (root) => { draw(root); sheetRefresh = () => draw(root); }, 'tall');
}

function openPlaceEditor(place, preset) {
  const isNew = !place;
  const d = { name: '', url: '', address: '', phone: '', hours: '', breakTime: '', category: '맛집', status: 'want', rating: 0, visitedDate: '', memo: '', photos: [], ...(place || {}), ...(preset || {}) };
  const photos = [...(d.photos || [])];
  const removed = [];
  let manualPos = null;
  openSheet(`
  <form class="editor" id="plForm" autocomplete="off">
    <div class="sheet-head">
      <button type="button" class="link" data-x="cancel">취소</button>
      <h3>${isNew ? '장소 저장' : '장소 수정'}</h3>
      <button type="submit" class="link strong">저장</button>
    </div>
    ${isNew ? `<div class="paste-box">
      <textarea name="paste" rows="2" placeholder="네이버 지도 '공유' 링크를 붙여 넣으세요 (상호·주소·연락처·영업시간·사진 자동 입력). 구글 지도 링크는 상호·주소만 채워집니다."></textarea>
      <button type="button" class="btn small" data-x="parse">가져오기</button>
    </div>` : ''}
    <input class="title-input" name="name" placeholder="장소 이름" value="${esc(d.name)}" maxlength="60" required>
    <label class="field row between"><span>주소</span><input name="address" value="${esc(d.address)}" placeholder="예: 서울 성동구 서울숲2길 32"></label>
    <div class="field row between"><span>지도 링크</span><span class="url-row"><input name="url" value="${esc(d.url)}" placeholder="링크를 넣으면 자동으로 불러옵니다" inputmode="url"></span></div>
    <label class="field row between"><span>연락처</span><input name="phone" value="${esc(d.phone || '')}" placeholder="02-123-4567" inputmode="tel" maxlength="30"></label>
    <label class="field"><span>영업시간</span><textarea name="hours" rows="2" maxlength="300" placeholder="예: 월~토 11:00~22:00">${esc(d.hours || '')}</textarea></label>
    <label class="field"><span>브레이크타임</span><textarea name="breakTime" rows="1" maxlength="200" placeholder="예: 평일 15:00~17:00">${esc(d.breakTime || '')}</textarea></label>
    <div class="field"><span>분류</span><div class="chips-row tight">${CATS.map((c) => `<label class="fchip-r"><input type="radio" name="category" value="${c}" ${d.category === c ? 'checked' : ''}><span>${c}</span></label>`).join('')}</div></div>
    <div class="seg" role="radiogroup" style="margin-top:12px">
      ${Object.entries(STATUS).map(([v, l]) => `<label style="--c:${STATUS_COLOR[v]}"><input type="radio" name="status" value="${v}" ${d.status === v ? 'checked' : ''}><span>${l}</span></label>`).join('')}
    </div>
    <div class="visited-only">
      <div class="field row between"><span>별점</span><span class="star-pick">${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-star="${n}">★</button>`).join('')}</span></div>
      <label class="field row between"><span>방문일</span><input type="date" name="visitedDate" value="${esc(d.visitedDate || '')}"></label>
    </div>
    <textarea name="memo" rows="3" placeholder="메모 (추천 메뉴, 예약 팁 등)" maxlength="1000">${esc(d.memo || '')}</textarea>
    <div class="photos"></div>
    <input type="file" accept="image/*" multiple hidden name="file">
    <div class="field row between"><span class="muted small pos-txt">${d.lat != null ? '지도 위치 확인됨' : '저장할 때 주소로 위치를 찾습니다'}</span><button type="button" class="btn small" data-x="here">지금 여기로 지정</button></div>
  </form>`, (root) => {
    const f = root.querySelector('#plForm');
    let rating = d.rating || 0;
    const drawStars = () => root.querySelectorAll('[data-star]').forEach((b) => b.classList.toggle('on', Number(b.dataset.star) <= rating));
    root.querySelectorAll('[data-star]').forEach((b) => { b.onclick = () => { rating = Number(b.dataset.star) === rating ? 0 : Number(b.dataset.star); drawStars(); }; });
    drawStars();
    const syncStatus = () => {
      const v = f.status.value === 'visited';
      root.querySelector('.visited-only').hidden = !v;
      if (v && !f.visitedDate.value) f.visitedDate.value = localToday();
    };
    f.querySelectorAll('[name=status]').forEach((r) => { r.onchange = syncStatus; });
    syncStatus();
    photoPicker(root, photos, removed, f.file);
    const redrawPhotos = () => photoPicker(root, photos, removed, f.file);
    let naverPos = null;
    const fill = (x) => {
      if (x.name) f.name.value = x.name;
      if (x.address) f.address.value = x.address;
      if (x.url) f.url.value = x.url;
      if (!x.name && !x.address && !x.url) toast('장소 정보를 찾지 못했어요. 직접 입력해 주세요.');
    };
    // 네이버 장소 정보 서버(Cloudflare)로 상호·주소·연락처·영업시간·사진을 채웁니다
    let lastFetched = isNew ? '' : (d.url || ''), fetching = false;
    const fetchNaver = async (text, btn) => {
      // 'https://'가 빠진 링크(naver.me/…)나 http 링크도 받아 줌
      let link = (String(text).match(/https?:\/\/[^\s]+/) || String(text).match(/(?:naver\.me|map\.naver\.com|maps\.app\.goo\.gl|share\.google|(?:www\.|maps\.)?google\.[a-z.]+)\/[^\s]+/) || [''])[0];
      if (link && !/^https?:/.test(link)) link = `https://${link}`;
      link = link.replace(/^http:/, 'https:');
      if (!link || link === lastFetched || fetching) return false;
      if (!CFG.placeApi || !link || !/naver\.(me|com)|goo\.gl|google\.(com|co\.kr)/.test(link)) return false;
      if (btn) { btn.disabled = true; btn.textContent = '불러오는 중…'; }
      fetching = true; f.url.classList.add('loading');
      try {
        const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 15000);
        const r = await fetch(`${CFG.placeApi}?url=${encodeURIComponent(link)}`, { signal: ctl.signal });
        clearTimeout(t);
        const x = await r.json().catch(() => ({}));
        if (!r.ok || !x.name) throw new Error(x.error || '정보를 가져오지 못했습니다');
        f.name.value = x.name;
        if (x.address) f.address.value = x.address;
        else if (x.source === 'google' && x.lat != null) { const a = await reverseGeocode(x.lat, x.lng); if (a) f.address.value = a; }
        f.url.value = link; lastFetched = link;
        if (x.phone) f.phone.value = x.phone;
        if (x.hours) f.hours.value = x.hours;
        if (x.source !== 'google') f.breakTime.value = x.breakTime || '';
        const cr = f.querySelector(`[name=category][value="${x.cat}"]`); if (cr) cr.checked = true;
        if (x.lat != null && x.lng != null) { naverPos = { lat: x.lat, lng: x.lng }; root.querySelector('.pos-txt').textContent = x.source === 'google' ? '구글 지도 위치 확인됨' : '네이버 지도 위치 확인됨'; }
        const have = new Set(photos.map((p) => p.full || p.thumb));
        for (const ph of x.photos || []) if (photos.length < 10 && !have.has(ph.full)) photos.push({ ext: true, thumb: ph.thumb, full: ph.full });
        redrawPhotos();
        toast(x.source === 'google' ? `'${x.name}' 상호와 위치를 불러왔어요. 연락처·영업시간은 직접 입력해 주세요.`
          : `'${x.name}' 정보를 불러왔어요${(x.photos || []).length ? ` · 사진 ${x.photos.length}장` : ''}. 확인 후 저장해 주세요.`, 3500);
        return true;
      } catch (e) {
        toast(e.name === 'AbortError' ? '응답이 늦어 중단했어요. 잠시 후 다시 시도해 주세요.' : e.message, 3500);
        return false;
      } finally { fetching = false; f.url.classList.remove('loading'); if (btn) { btn.disabled = false; btn.textContent = '가져오기'; } }
    };
    const parseBtn = root.querySelector('[data-x=parse]');
    if (parseBtn) parseBtn.onclick = async () => {
      const shared = parseShared(f.paste.value);
      fill(shared);
      lastFetched = ''; // 버튼을 직접 누르면 같은 링크라도 다시 불러옴
      const ok = await fetchNaver(f.paste.value, parseBtn) || await fetchNaver(f.url.value, parseBtn);
      if (!ok && !CFG.placeApi) toast('장소 정보 서버가 아직 연결되지 않았습니다');
    };
    // 붙여 넣거나 입력을 멈추면 버튼을 누르지 않아도 자동으로 불러옴
    let autoT = null;
    const autoFetch = (el, ms) => { clearTimeout(autoT); autoT = setTimeout(() => { if (el.name === 'paste') { fill(parseShared(el.value)); } fetchNaver(el.value, parseBtn).then((ok) => { if (!ok && el.name === 'paste') fetchNaver(f.url.value, parseBtn); }); }, ms); };
    if (f.paste) { f.paste.addEventListener('paste', () => autoFetch(f.paste, 150)); f.paste.addEventListener('input', () => autoFetch(f.paste, 900)); }
    f.url.addEventListener('paste', () => autoFetch(f.url, 150));
    f.url.addEventListener('input', () => autoFetch(f.url, 1200));
    f.url.addEventListener('change', () => autoFetch(f.url, 0));
    if (preset && (preset.name || preset.address || preset.url) && isNew) {
      if (preset.url && CFG.placeApi) fetchNaver(preset.url, parseBtn);
      else toast('네이버 지도에서 받은 정보를 채웠어요. 확인 후 저장해 주세요.', 3500);
    }
    root.querySelector('[data-x=cancel]').onclick = () => closeSheet();
    root.querySelector('[data-x=here]').onclick = async () => {
      try { manualPos = await getPosition(); root.querySelector('.pos-txt').textContent = '현재 위치로 지정됨'; } catch (e) { toast(e.message); }
    };

    f.onsubmit = async (e) => {
      e.preventDefault();
      const name = f.name.value.trim();
      if (!name) return toast('장소 이름을 입력해 주세요');
      let url = f.url.value.trim();
      if (url && !/^https:\/\//.test(url)) { url = ''; toast('링크는 https:// 로 시작해야 해서 제외했습니다'); }
      const address = f.address.value.trim();
      const btn = f.querySelector('[type=submit]');
      btn.disabled = true;
      let loc = { lat: d.lat ?? null, lng: d.lng ?? null, ...parseRegion(address) };
      if (manualPos) loc = { ...loc, lat: manualPos.lat, lng: manualPos.lng };
      else if (naverPos) loc = { ...loc, lat: naverPos.lat, lng: naverPos.lng };
      else if (address !== (place ? place.address : '') || d.lat == null) {
        toast('주소로 위치를 확인하는 중…');
        const g = await Promise.race([geocode({ address, name }).catch(() => null), new Promise((r) => setTimeout(() => r(null), 9000))]);
        if (g) loc = { lat: g.lat, lng: g.lng, r1: g.r1 || loc.r1, r2: g.r2 || loc.r2 };
        else { loc = { ...loc, lat: null, lng: null }; toast('주소로 위치를 찾지 못했어요. 목록에는 저장되고 지도에는 표시되지 않습니다.', 3500); }
      }
      let saved;
      try { saved = savePhotos(photos, removed); } catch (er) { btn.disabled = false; return toast(er.message || '사진을 저장하지 못했습니다.'); }
      const visited = f.status.value === 'visited';
      const now = Date.now();
      const data = {
        name, url, address, phone: f.phone.value.trim(), hours: f.hours.value.trim(), breakTime: f.breakTime.value.trim(), category: f.category.value || '기타', status: f.status.value,
        rating: visited ? rating : 0, visitedDate: visited ? f.visitedDate.value : '',
        memo: f.memo.value.trim(), photos: saved,
        lat: loc.lat, lng: loc.lng, r1: loc.r1 || '', r2: loc.r2 || '',
        createdBy: (place && place.createdBy) || me(), createdAtMs: (place && place.createdAtMs) || now,
        updatedBy: me(), updatedAtMs: now, lastAction: isNew ? 'create' : (visited && place && place.status !== 'visited' ? 'visited' : 'update'),
        notifyPending: true,
      };
      if (!isNew) data.id = place.id;
      store.putDoc(S.couple.id, 'places', data);
      closeSheet();
      toast(isNew ? `'${name}'을(를) ${regionLabel(loc)}에 저장했습니다` : '수정했습니다');
    };
    if (isNew && !preset) setTimeout(() => f.paste && f.paste.focus(), 250);
  }, 'tall');
}

// ---------- 길안내: 내 위치를 지도 중앙에 고정 ----------
let navState = null;
function openNav(place) {
  const ov = document.createElement('div');
  ov.className = 'navview';
  ov.innerHTML = `
    <div id="navMap" class="nav-map"></div>
    <div class="nav-top">
      <button class="nav-x" aria-label="닫기">×</button>
      <div class="nav-dest"><b>${esc(place.name)}</b><span class="muted small">${esc(regionLabel(place))}</span></div>
    </div>
    <div class="nav-bottom">
      <div class="nav-dist"><span class="muted small">남은 거리(직선)</span><b data-d>위치 확인 중…</b></div>
      <div class="nav-arrive" hidden>도착했어요! <button class="btn small primary" data-x="visited">다녀온 곳으로 기록</button></div>
      <div class="nav-btns">
        <button class="btn kakao wide" data-x="knavi">카카오내비 실행</button>
        <a class="btn wide" href="${esc(kakaoMapRouteUrl(place))}" target="_blank" rel="noopener noreferrer">카카오맵 길찾기</a>
      </div>
      <p class="hint">화면이 켜져 있는 동안 내 위치를 지도 중앙에 맞춰 따라갑니다.</p>
    </div>`;
  document.body.appendChild(ov);
  history.pushState({ nav: 1 }, '');
  const st = { ov, watch: null, wake: null, ctl: null, first: true, closed: false };
  navState = st;

  const requestWake = async () => { try { if ('wakeLock' in navigator && document.visibilityState === 'visible') st.wake = await navigator.wakeLock.request('screen'); } catch {} };
  const onVis = () => { if (document.visibilityState === 'visible' && !st.closed) requestWake(); };
  document.addEventListener('visibilitychange', onVis);
  requestWake();

  st.close = (fromPop) => {
    if (st.closed) return;
    st.closed = true;
    if (st.watch != null) navigator.geolocation.clearWatch(st.watch);
    if (st.wake) st.wake.release().catch(() => {});
    document.removeEventListener('visibilitychange', onVis);
    if (st.ctl) st.ctl.destroy();
    ov.remove();
    navState = null;
    if (!fromPop) history.back();
  };
  ov.querySelector('.nav-x').onclick = () => st.close();
  ov.querySelector('[data-x=knavi]').onclick = () => startKakaoNavi(place);
  ov.querySelector('[data-x=visited]').onclick = () => { st.close(); setTimeout(() => openPlaceEditor(place, { status: 'visited', visitedDate: localToday() }), 300); };

  createMap(ov.querySelector('#navMap'), { lat: place.lat, lng: place.lng, zoom: 16 }).then((ctl) => {
    if (st.closed) { ctl.destroy(); return; }
    st.ctl = ctl;
    ctl.setMarkers([{ id: place.id, lat: place.lat, lng: place.lng, label: place.name, color: STATUS_COLOR[place.status] || '#191b1f' }]);
    if (!navigator.geolocation) { ov.querySelector('[data-d]').textContent = '위치 기능을 쓸 수 없는 기기입니다'; return; }
    st.watch = navigator.geolocation.watchPosition((pos) => {
      const meP = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      S.myPos = meP;
      ctl.setMe(meP.lat, meP.lng);
      ctl.setLine(meP, place);
      if (st.first) { ctl.setView(meP.lat, meP.lng, 16); st.first = false; } else ctl.panTo(meP.lat, meP.lng); // 항상 내 위치를 중앙에
      const dm = distanceM(meP, place);
      ov.querySelector('[data-d]').textContent = fmtDist(dm);
      ov.querySelector('.nav-arrive').hidden = !(dm <= 60 && place.status !== 'visited');
    }, (e) => {
      ov.querySelector('[data-d]').textContent = e.code === 1 ? '위치 권한을 허용해 주세요' : '위치를 확인하지 못했습니다';
    }, { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 });
  }).catch((e) => { ov.querySelector('#navMap').innerHTML = `<p class="map-err">${esc(e.message || '지도를 불러오지 못했습니다.')}</p>`; });
}
window.addEventListener('popstate', () => { if (navState) navState.close(true); });
