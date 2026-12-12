// 앱 잠금: 비밀번호(숫자 4자리) 또는 지문(휴대폰 생체 인증)
// - 설정은 기기별로 이 휴대폰에만 저장됩니다 (localStorage).
// - 지문은 웹 표준 생체 인증(WebAuthn, 휴대폰 자체 잠금장치)을 사용하며, 지문이 안 될 때를 위해 비밀번호도 함께 둡니다.
// - 비밀번호를 잊으면 다시 로그인(본인 확인)한 뒤 잠금을 새로 설정합니다.

const KEY = 'cc-lock';
const FAIL_KEY = 'cc-lock-fail';
const PIN_LEN = 4;

const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };
const write = (o) => localStorage.setItem(KEY, JSON.stringify(o));
export const lockMode = () => read().mode || 'none';

const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const rand = (n) => crypto.getRandomValues(new Uint8Array(n));

async function hashPin(pin, saltB64) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unb64(saltB64), iterations: 60000 }, key, 256);
  return b64(bits);
}
async function setPinHash(pin) {
  const salt = b64(rand(16));
  write({ ...read(), salt, pinHash: await hashPin(pin, salt) });
}
async function checkPin(pin) {
  const c = read();
  return !!c.pinHash && (await hashPin(pin, c.salt)) === c.pinHash;
}

// ---------- 지문(생체 인증) ----------
export async function bioAvailable() {
  try {
    return !!(window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable());
  } catch { return false; }
}
let busy = false; // 지문 창이 떠 있는 동안에는 자동 잠금하지 않음
async function registerBio(appName) {
  busy = true;
  try {
    const cred = await navigator.credentials.create({
      publicKey: {
        challenge: rand(32),
        rp: { name: appName, id: location.hostname },
        user: { id: rand(16), name: `${appName} 잠금`, displayName: `${appName} 잠금` },
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
        authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
        attestation: 'none',
        timeout: 60000,
      },
    });
    write({ ...read(), credId: b64(cred.rawId) });
  } finally { setTimeout(() => { busy = false; }, 800); }
}
async function verifyBio() {
  const c = read();
  if (!c.credId) return false;
  busy = true;
  try {
    const r = await navigator.credentials.get({
      publicKey: {
        challenge: rand(32),
        allowCredentials: [{ type: 'public-key', id: unb64(c.credId), transports: ['internal'] }],
        userVerification: 'required',
        timeout: 60000,
      },
    });
    return !!r;
  } catch { return false; } finally { setTimeout(() => { busy = false; }, 800); }
}

// ---------- 숫자 입력 화면 ----------
let overlay = null;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const FP = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M12 11v3.5c0 2.2-.6 4.2-1.7 5.9"/><path d="M8.6 9.6A3.5 3.5 0 0 1 15.5 11v2.5c0 1.6-.2 3.2-.7 4.7"/><path d="M5.6 7.6A7 7 0 0 1 19 11v2c0 .9-.1 1.8-.2 2.6"/><path d="M5 11v2.5c0 1.6-.4 3.1-1 4.4"/><path d="M8.5 13.5c0 2.6-.8 4.9-2.1 6.6"/></svg>';
const DEL = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5h11v14H9l-6-7z"/><path d="M13 9.5l5 5M18 9.5l-5 5"/></svg>';

// opts: { title, sub, bio(boolean), cancel(boolean), forgot(boolean), onDone(pin) -> Promise<true|string> (문자열이면 오류 문구) }
function pinPad(opts) {
  return new Promise((resolve) => {
    if (overlay) overlay.remove();
    const ov = document.createElement('div');
    ov.className = 'lock-ov';
    ov.innerHTML = `
      <div class="lock-box">
        <div class="lock-title">${esc(opts.title)}</div>
        <div class="lock-sub">${esc(opts.sub || '')}</div>
        <div class="lock-dots">${'<i></i>'.repeat(PIN_LEN)}</div>
        <div class="lock-msg"></div>
        <div class="lock-pad">
          ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button data-n="${n}">${n}</button>`).join('')}
          ${opts.bio ? `<button class="aux" data-bio aria-label="지문으로 열기">${FP}</button>` : '<span></span>'}
          <button data-n="0">0</button>
          <button class="aux" data-del aria-label="지우기">${DEL}</button>
        </div>
        <div class="lock-links">
          ${opts.cancel ? '<button data-cancel>취소</button>' : ''}
          ${opts.forgot ? '<button data-forgot>비밀번호를 잊었어요</button>' : ''}
        </div>
      </div>`;
    document.body.appendChild(ov);
    overlay = ov;
    let pin = '';
    const dots = [...ov.querySelectorAll('.lock-dots i')];
    const msg = ov.querySelector('.lock-msg');
    const paint = () => dots.forEach((d, i) => d.classList.toggle('on', i < pin.length));
    const close = (v) => { ov.remove(); if (overlay === ov) overlay = null; resolve(v); };
    const fail = (text) => {
      msg.textContent = text; pin = ''; paint();
      ov.querySelector('.lock-dots').classList.remove('shake'); void ov.offsetWidth; ov.querySelector('.lock-dots').classList.add('shake');
      if (navigator.vibrate) navigator.vibrate(80);
    };
    const press = async (n) => {
      if (pin.length >= PIN_LEN) return;
      const wait = waitLeft();
      if (opts.limit && wait) { msg.textContent = `${wait}초 후에 다시 시도해 주세요`; return; }
      pin += n; paint(); msg.textContent = '';
      if (pin.length === PIN_LEN) {
        const r = await opts.onDone(pin);
        if (r === true) close(true); else fail(r || '다시 입력해 주세요');
      }
    };
    ov.querySelectorAll('[data-n]').forEach((b) => { b.onclick = () => press(b.dataset.n); });
    ov.querySelector('[data-del]').onclick = () => { pin = pin.slice(0, -1); paint(); };
    const bioBtn = ov.querySelector('[data-bio]');
    const tryBio = async () => { if (await verifyBio()) { clearFails(); close(true); } else msg.textContent = '지문이 확인되지 않았어요. 비밀번호를 입력해 주세요'; };
    if (bioBtn) { bioBtn.onclick = tryBio; if (opts.autoBio) setTimeout(tryBio, 350); }
    const c = ov.querySelector('[data-cancel]'); if (c) c.onclick = () => close(false);
    const f = ov.querySelector('[data-forgot]'); if (f) f.onclick = () => close('forgot');
  });
}

// 연속 5회 틀리면 30초씩 대기 (틀릴 때마다 대기 시간 증가)
function fails() { try { return JSON.parse(localStorage.getItem(FAIL_KEY) || '{}'); } catch { return {}; } }
function waitLeft() { const f = fails(); return f.until && f.until > Date.now() ? Math.ceil((f.until - Date.now()) / 1000) : 0; }
function addFail() {
  const f = fails(); const n = (f.n || 0) + 1;
  const until = n >= 5 ? Date.now() + 30000 * (n - 4) : 0;
  localStorage.setItem(FAIL_KEY, JSON.stringify({ n, until }));
  return until;
}
function clearFails() { localStorage.removeItem(FAIL_KEY); }

// ---------- 잠금 화면 ----------
let cfg = { appName: '', onForgot: () => {} };
let locked = false;
let hiddenAt = 0;
const isUnfolded = () => Math.min(window.screen?.width || 0, window.screen?.height || 0) >= 520;
let wasOpen = isUnfolded();

export async function showLock() {
  if (lockMode() === 'none' || locked) return;
  locked = true;
  document.documentElement.classList.add('app-locked');
  const bio = lockMode() === 'bio' && !!read().credId;
  const r = await pinPad({
    title: cfg.appName,
    sub: bio ? '지문 또는 비밀번호로 열어 주세요' : '비밀번호를 입력해 주세요',
    bio, autoBio: bio, forgot: true, limit: true,
    onDone: async (pin) => {
      if (await checkPin(pin)) { clearFails(); return true; }
      const until = addFail();
      return until ? `여러 번 틀렸습니다. ${Math.ceil((until - Date.now()) / 1000)}초 후에 다시 시도해 주세요` : '비밀번호가 맞지 않습니다';
    },
  });
  if (r === 'forgot') {
    if (confirm('비밀번호를 잊으셨나요?\n\n다시 로그인하면 잠금이 해제되고 새로 설정할 수 있습니다. 일정 등 데이터는 그대로 남습니다.')) {
      write({}); clearFails();
      locked = false; document.documentElement.classList.remove('app-locked');
      cfg.onForgot();
      return;
    }
    locked = false; return showLock();
  }
  locked = false;
  document.documentElement.classList.remove('app-locked');
}

export function initLock(options) {
  cfg = { ...cfg, ...options };
  // 자동 업데이트로 다시 열린 직후(15초 이내)에는 비밀번호를 다시 묻지 않음
  const skip = Number(sessionStorage.getItem('cc-skip-lock') || 0);
  sessionStorage.removeItem('cc-skip-lock');
  if (lockMode() !== 'none' && !(skip && Date.now() - skip < 15000)) showLock();
  document.addEventListener('visibilitychange', () => {
    if (lockMode() === 'none' || busy) return;
    // 창 이동, 알림창 내리기, 펼치기 같은 짧은 가림에는 잠그지 않음 (최소 15초). 단, 펼친 상태에서 접으면 바로 잠금.
    const after = Math.max(15, Number(read().after || 0));
    if (document.visibilityState === 'hidden') { hiddenAt = Date.now(); return; }
    const folded = wasOpen && !isUnfolded();
    wasOpen = isUnfolded();
    if (folded || (hiddenAt && Date.now() - hiddenAt >= after * 1000)) showLock();
  });
  // 접힘 감지: 펼친 화면(짧은 변 520 이상) → 커버 화면으로 바뀌면 잠금. 펼칠 때는 그대로 사용.
  const onFold = () => {
    const open = isUnfolded();
    if (wasOpen && !open && lockMode() !== 'none' && !busy) showLock();
    wasOpen = open;
  };
  window.addEventListener('resize', onFold);
  if (window.screen?.addEventListener) window.screen.addEventListener('change', onFold);
}

// 로그아웃할 때 잠금 설정도 지움 (다음 사람이 잠기지 않도록)
export function resetLock() { write({}); clearFails(); }

// ---------- 설정 화면 ----------
export function lockSettingsHtml() {
  const m = lockMode(); const after = Number(read().after || 0);
  const seg = (v, t) => `<button type="button" data-lock="${v}" class="${m === v ? 'on' : ''}">${t}</button>`;
  return `
    <h4>보안</h4>
    <div class="field"><span>앱 잠금</span><div class="lock-seg">${seg('none', '사용 안 함')}${seg('pin', '비밀번호')}${seg('bio', '지문')}</div>
      <span class="state ${m === 'none' ? 'off' : 'on'}"><i></i>${m === 'bio' ? '지문 잠금 사용 중' : m === 'pin' ? '비밀번호 잠금 사용 중' : '잠금 꺼짐'}</span><br><span class="muted small">${m === 'bio' ? '지문으로 열고, 안 될 때는 비밀번호로 엽니다.' : m === 'pin' ? '앱을 열 때 숫자 4자리를 입력합니다.' : '앱을 열 때 잠금 없이 바로 열립니다.'}</span></div>
    ${m !== 'none' ? `
    <label class="field row between"><span>자동 잠금</span><select name="lockAfter">
      ${[[0, '앱을 나가고 15초 후'], [60, '1분 후'], [300, '5분 후']].map(([v, t]) => `<option value="${v}" ${after === v ? 'selected' : ''}>${t}</option>`).join('')}
    </select></label>
    <div class="field row between"><span>비밀번호 변경</span><button class="btn small" data-x="pinChange">변경</button></div>` : ''}`;
}

async function newPin(title) {
  let first = '';
  const ok1 = await pinPad({ title, sub: '숫자 4자리를 입력해 주세요', cancel: true, onDone: async (p) => { first = p; return true; } });
  if (ok1 !== true) return false;
  const ok2 = await pinPad({ title, sub: '한 번 더 입력해 주세요', cancel: true, onDone: async (p) => (p === first ? true : '처음 입력한 번호와 다릅니다. 다시 입력해 주세요') });
  if (ok2 !== true) return false;
  await setPinHash(first);
  return true;
}
const confirmCurrent = () => pinPad({
  title: '현재 비밀번호 확인', sub: '설정을 바꾸려면 현재 비밀번호를 입력해 주세요', cancel: true, limit: true,
  onDone: async (p) => { if (await checkPin(p)) { clearFails(); return true; } const u = addFail(); return u ? `${Math.ceil((u - Date.now()) / 1000)}초 후에 다시 시도해 주세요` : '비밀번호가 맞지 않습니다'; },
});

// root: 설정 화면, refresh: 설정 화면 다시 그리기, toast: 안내 문구
export function bindLockSettings(root, { refresh, toast }) {
  root.querySelectorAll('[data-lock]').forEach((b) => {
    b.onclick = async () => {
      const target = b.dataset.lock; const cur = lockMode();
      if (target === cur) return;
      // 잠금 해제나 방식 변경은 현재 비밀번호 확인 후
      if (cur !== 'none' && (await confirmCurrent()) !== true) return;
      if (target === 'none') { write({}); toast('앱 잠금을 껐습니다'); return refresh(); }
      if (target === 'bio') {
        if (!(await bioAvailable())) { toast('이 휴대폰에서는 지문 잠금을 쓸 수 없습니다. 휴대폰 설정에서 지문을 먼저 등록해 주세요.', 4500); return; }
        if (!read().pinHash && !(await newPin('예비 비밀번호 설정'))) return;
        try { await registerBio(cfg.appName); } catch { toast('지문 등록이 취소되었습니다'); return refresh(); }
        write({ ...read(), mode: 'bio' }); toast('지문 잠금을 켰습니다'); return refresh();
      }
      // target === 'pin'
      if (!read().pinHash && !(await newPin('비밀번호 설정'))) return;
      write({ ...read(), mode: 'pin' }); toast('비밀번호 잠금을 켰습니다'); return refresh();
    };
  });
  const sel = root.querySelector('[name=lockAfter]');
  if (sel) sel.onchange = () => { write({ ...read(), after: Number(sel.value) }); toast('자동 잠금 시간을 바꿨습니다'); };
  const ch = root.querySelector('[data-x=pinChange]');
  if (ch) ch.onclick = async () => {
    if ((await confirmCurrent()) !== true) return;
    if (await newPin('새 비밀번호 설정')) toast('비밀번호를 바꿨습니다');
  };
}
