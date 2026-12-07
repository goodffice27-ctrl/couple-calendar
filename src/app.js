import { createFirebaseStore } from './store-firebase.js';
import { createDemoStore } from './store-demo.js';
import { toNum, toStr, occurrencesBetween, spanDays, nextReminderAt, milestonesOn, daysTogether } from './recur.js';
import { HOLIDAYS } from './holidays.js';

const CFG = self.APP_CONFIG || {};
const APP_NAME = CFG.appName || '우리 달력';
const store = CFG.firebase && CFG.firebase.apiKey ? createFirebaseStore(CFG) : createDemoStore();
const $app = document.getElementById('app');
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
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}

// ---------- 상태 ----------
const S = {
  user: null, profile: null, couple: null, events: [], eventsLoaded: false, offline: false,
  y: 0, m: 0, sel: localToday(), photoCache: new Map(),
};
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

// ---------- 시작 ----------
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});

store.onAuth((user) => {
  rootSubs.forEach((f) => f && f()); rootSubs = [];
  coupleSubs.forEach((f) => f && f()); coupleSubs = [];
  Object.assign(S, { user, profile: null, couple: null, events: [], eventsLoaded: false });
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

function subscribeCouple(cid) {
  coupleSubs.forEach((f) => f && f());
  coupleSubs = [
    store.watchCouple(cid, (c) => { S.couple = c; render(); }, () => renderError('달력 정보를 불러오지 못했습니다.')),
    store.watchEvents(cid, (evs, meta = {}) => {
      S.events = evs;
      S.eventsLoaded = true;
      S.offline = !!meta.fromCache;
      for (const ch of meta.changes || []) {
        const ev = ch.ev;
        if (ev.updatedBy && ev.updatedBy !== me() && ch.type !== 'removed') {
          toast(`${nameOf(ev.updatedBy)}님이 '${ev.title}' 일정을 ${ch.type === 'added' ? '추가' : '수정'}했어요`);
        }
      }
      render();
    }, () => renderError('일정을 불러오지 못했습니다.')),
  ];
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
    <div class="brand"><span class="brand-mark">${ICON.heart}</span></div>
    <h1>${esc(APP_NAME)}</h1>
    <p class="muted">두 사람의 일정을 실시간으로 함께 관리하세요</p>
    <button class="btn primary wide" data-act="google">Google 계정으로 시작하기</button>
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
  const today = localToday();
  const tNum = toNum(today);
  const first = toNum(`${S.y}-${pad(S.m + 1)}-01`);
  const daysInMonth = new Date(Date.UTC(S.y, S.m + 1, 0)).getUTCDate();
  const gridStart = first - dowOf(first);
  const weeks = Math.ceil((dowOf(first) + daysInMonth) / 7);
  const gridEnd = gridStart + weeks * 7 - 1;
  const items = itemsForRange(gridStart, gridEnd);
  const pName = partnerUid() ? nameOf(partnerUid()) : null;
  const dd = daysTogether(S.couple, tNum);

  let cells = '';
  for (let n = gridStart; n <= gridEnd; n++) {
    const ds = toStr(n);
    const dow = dowOf(n);
    const hol = HOLIDAYS[ds];
    const ms = milestonesOn(n, S.couple);
    const list = items.get(n) || [];
    const cls = ['cell'];
    if (Number(ds.slice(5, 7)) !== S.m + 1) cls.push('out');
    if (ds === today) cls.push('today');
    if (ds === S.sel) cls.push('sel');
    if (dow === 0 || hol) cls.push('sun');
    else if (dow === 6) cls.push('sat');
    const chips = [];
    for (const m of ms) chips.push(`<span class="chip chip-m">${esc(m.label)}</span>`);
    for (const it of list) {
      const c = colorOf(it.ev.owner);
      chips.push(`<span class="chip" style="background:${tint(c, 0.16)};border-left-color:${c}">${esc(it.ev.title)}</span>`);
    }
    const max = 3;
    const shown = chips.slice(0, max).join('') + (chips.length > max ? `<span class="more">+${chips.length - max}</span>` : '');
    cells += `<button class="${cls.join(' ')}" data-day="${ds}"><span class="num">${Number(ds.slice(8))}</span>${hol ? `<span class="hol">${esc(hol)}</span>` : ''}<span class="chips">${shown}</span></button>`;
  }

  $app.innerHTML = `
  <header class="top">
    <button class="couple" data-act="anniv">
      <span class="names">${esc(nameOf(me()))} <span class="heart">${ICON.heart}</span> ${esc(pName || '?')}</span>
      ${dd && dd > 0 ? `<span class="dday">D+${dd}</span>` : ''}
    </button>
    <div class="top-actions">
      ${store.mode === 'demo' ? '<span class="pill">데모</span>' : ''}
      ${S.offline ? '<span class="pill warn">오프라인</span>' : ''}
      <button class="icon" data-act="settings" aria-label="설정">${ICON.gear}</button>
    </div>
  </header>
  ${!pName ? `<button class="invite-banner" data-act="invite">상대를 초대해 주세요 · 초대 코드 보기</button>` : ''}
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

  bindMain();
}

function renderAgenda(itemsMap) {
  const n = toNum(S.sel);
  let list = itemsMap.get(n);
  if (!list) list = itemsForRange(n, n).get(n) || [];
  const hol = HOLIDAYS[S.sel];
  const ms = milestonesOn(n, S.couple);
  const tags = [
    ...(hol ? [`<span class="tag tag-hol">${esc(hol)}</span>`] : []),
    ...ms.map((m) => `<span class="tag tag-m">${ICON.heart} ${esc(m.label)}</span>`),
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
    return `<button class="card ev" data-act="edit" data-id="${esc(ev.id)}" style="--c:${c}">
      <span class="bar"></span>
      <span class="ev-body">
        <span class="ev-top"><span class="ev-when">${esc(when)}</span><span class="owner" style="color:${c}">${esc(ownerLabel(ev.owner))}</span></span>
        <span class="ev-title">${esc(ev.title)} ${meta}</span>
        ${ev.memo ? `<span class="ev-memo">${esc(ev.memo)}</span>` : ''}
        ${thumbs ? `<span class="thumbs">${thumbs}</span>` : ''}
      </span>
    </button>`;
  }).join('');
  return `<div class="agenda-head"><h2>${fmtDate(S.sel)}</h2>${tags}</div>
    ${cards || `<p class="empty">일정이 없어요. <b>+</b> 버튼으로 추가해 보세요.</p>`}`;
}

function moveMonth(d) {
  S.m += d;
  if (S.m < 0) { S.m = 11; S.y--; }
  if (S.m > 11) { S.m = 0; S.y++; }
  const t = localToday();
  S.sel = Number(t.slice(0, 4)) === S.y && Number(t.slice(5, 7)) === S.m + 1 ? t : `${S.y}-${pad(S.m + 1)}-01`;
  render();
}

function bindMain() {
  $app.querySelectorAll('.cell').forEach((el) => {
    el.onclick = () => {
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
  act('settings', openSettings);
  act('anniv', openAnniv);
  act('invite', openInvite);
  $app.querySelectorAll('[data-act=edit]').forEach((el) => {
    el.onclick = () => { const ev = S.events.find((e) => e.id === el.dataset.id); if (ev) openEditor(ev); };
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
function openSheet(html, mount, cls = '') {
  $sheetRoot.innerHTML = `<div class="backdrop"></div><div class="sheet ${cls}" role="dialog"><div class="grab"></div>${html}</div>`;
  requestAnimationFrame(() => $sheetRoot.classList.add('open'));
  $sheetRoot.querySelector('.backdrop').onclick = () => closeSheet();
  if (!sheetOpen) { history.pushState({ sheet: 1 }, ''); sheetOpen = true; }
  mount && mount($sheetRoot.querySelector('.sheet'));
}
function closeSheet(fromPop) {
  if (!sheetOpen) return;
  sheetOpen = false;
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
function openEditor(ev, date) {
  const isNew = !ev;
  const pid = partnerUid();
  const d = ev ? { ...ev } : {
    title: '', date, endDate: date, allDay: true, time: '12:00', endTime: '13:00',
    owner: me(), repeat: 'none', remind: null, memo: '', photos: [],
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
    <div class="field row between"><span>시작</span><span class="row gap"><input type="date" name="date" value="${esc(d.date)}" required><input type="time" name="time" value="${esc(d.time || '12:00')}" class="t"></span></div>
    <div class="field row between"><span>종료</span><span class="row gap"><input type="date" name="endDate" value="${esc(d.endDate || d.date)}"><input type="time" name="endTime" value="${esc(d.endTime || '13:00')}" class="t"></span></div>
    <div class="field row between"><span>반복</span><select name="repeat">${Object.entries(REPEAT).map(([v, l]) => `<option value="${v}" ${d.repeat === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    <div class="field row between"><span>알림</span><select name="remind"></select></div>
    <textarea name="memo" rows="3" placeholder="메모" maxlength="1000">${esc(d.memo || '')}</textarea>
    <div class="photos"></div>
    <input type="file" accept="image/*" multiple hidden name="file">
    ${!isNew && d.repeat && d.repeat !== 'none' ? '<p class="hint">반복 일정은 전체 회차가 함께 수정됩니다.</p>' : ''}
    ${!isNew ? '<button type="button" class="btn danger wide" data-x="delete">일정 삭제</button>' : ''}
  </form>`, (root) => {
    const f = root.querySelector('#evForm');
    const syncAllDay = () => {
      const all = f.allDay.checked;
      f.querySelectorAll('.t').forEach((x) => { x.hidden = all; });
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
        memo: f.memo.value.trim(), photos: savedPhotos,
        createdBy: d.createdBy || me(), updatedBy: me(), updatedAtMs: Date.now(),
        lastAction: isNew ? 'create' : 'update', notifyPending: true,
      };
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
  const msg = `${APP_NAME}에 초대합니다 ♥\n앱 주소: ${location.origin}${location.pathname}\n초대 코드: ${code}`;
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
    </div>`, (root) => {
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
        <div class="muted">${esc(nameOf(me()))} ${ICON.heart} ${esc(partnerUid() ? nameOf(partnerUid()) : '?')}</div>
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
      <div class="field row between"><span>연결 상태</span>${pid ? `<span class="muted">${esc(nameOf(pid))}님과 연결됨</span>` : `<button class="btn small" data-x="invite">초대 코드 보기</button>`}</div>
      <h4>알림·설치</h4>
      <div class="field row between"><span>푸시 알림</span><button class="btn small" data-x="push">${typeof Notification !== 'undefined' && Notification.permission === 'granted' ? '알림 켜짐 · 다시 등록' : '알림 켜기'}</button></div>
      ${deferredInstall ? '<div class="field row between"><span>홈 화면에 설치</span><button class="btn small primary" data-x="install">설치</button></div>' : ''}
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
      const b = e.currentTarget; b.disabled = true;
      try { await store.enablePush(uid); toast('알림을 켰습니다'); b.textContent = '알림 켜짐 · 다시 등록'; } catch (er) { toast(er.message || '알림을 켜지 못했습니다.'); }
      b.disabled = false;
    });
    on('install', async () => { deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall = null; closeSheet(); });
    on('switch', () => store.switchUser());
    on('logout', () => { if (confirm(store.mode === 'demo' ? '데모 데이터를 초기화할까요?' : '로그아웃할까요?')) { closeSheet(); store.signOut(); } });
  });
}
