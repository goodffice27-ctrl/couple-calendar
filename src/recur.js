// 날짜·반복·알림·기념일 계산 (앱과 알림 스크립트가 함께 사용)
// 날짜는 'YYYY-MM-DD' 문자열, 내부 계산은 "일 번호"(1970-01-01 기준 일수)로 처리합니다.
// 알림 시각은 한국 표준시(KST, UTC+9) 기준입니다.

export const KST_OFFSET_MIN = 540;
const DAY = 86400000;

export function toNum(s) {
  const [y, m, d] = s.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / DAY);
}

export function toStr(n) {
  return new Date(n * DAY).toISOString().slice(0, 10);
}

export function kstTodayStr(now = Date.now()) {
  return new Date(now + KST_OFFSET_MIN * 60000).toISOString().slice(0, 10);
}

export function spanDays(ev) {
  return ev.endDate && ev.endDate > ev.date ? toNum(ev.endDate) - toNum(ev.date) : 0;
}

// n일이 이 일정의 (반복 포함) 시작일인지
export function isStart(ev, n) {
  const s = toNum(ev.date);
  if (n < s) return false;
  switch (ev.repeat) {
    case 'weekly':
      return (n - s) % 7 === 0;
    case 'monthly':
      return toStr(n).slice(8) === ev.date.slice(8);
    case 'yearly':
      return toStr(n).slice(5) === ev.date.slice(5);
    default:
      return n === s;
  }
}

// a~b 구간(일 번호, 포함)과 겹치는 일정 시작일 목록
export function occurrencesBetween(ev, a, b) {
  const span = spanDays(ev);
  const out = [];
  if (!ev.repeat || ev.repeat === 'none') {
    const s = toNum(ev.date);
    if (s <= b && s + span >= a) out.push(s);
    return out;
  }
  for (let n = a - span; n <= b; n++) if (isStart(ev, n)) out.push(n);
  return out;
}

// 특정 회차의 알림 시각(UTC ms). 종일 일정은 오전 9시 기준.
export function reminderAtFor(ev, startNum) {
  if (ev.remind === null || ev.remind === undefined || ev.remind === '') return null;
  const t = ev.allDay ? '09:00' : ev.time || '09:00';
  const [hh, mm] = t.split(':').map(Number);
  return startNum * DAY + (hh * 60 + mm - KST_OFFSET_MIN) * 60000 - Number(ev.remind) * 60000;
}

// afterMs 이후 가장 가까운 알림 시각 (없으면 null)
export function nextReminderAt(ev, afterMs) {
  if (ev.remind === null || ev.remind === undefined || ev.remind === '') return null;
  const s = toNum(ev.date);
  const repeating = ev.repeat && ev.repeat !== 'none';
  if (!repeating) {
    const r = reminderAtFor(ev, s);
    return r > afterMs ? r : null;
  }
  const from = Math.max(s, Math.floor((afterMs + KST_OFFSET_MIN * 60000) / DAY) - 2);
  for (let n = from; n <= from + 800; n++) {
    if (!isStart(ev, n)) continue;
    const r = reminderAtFor(ev, n);
    if (r > afterMs) return r;
  }
  return null;
}

// n일의 기념일(사귄 날 기준 100일 단위·주년, 생일)
export function milestonesOn(n, couple) {
  const out = [];
  if (!couple) return out;
  const sd = couple.startDate;
  const ds = toStr(n);
  if (sd) {
    const s = toNum(sd);
    const k = n - s + 1; // 사귄 날 = 1일
    if (k === 1) out.push({ label: '처음 만난 날', kind: 'anniv' });
    else if (k > 1 && k % 100 === 0) out.push({ label: `${k}일`, kind: 'anniv' });
    if (n > s && ds.slice(5) === sd.slice(5)) {
      out.push({ label: `${Number(ds.slice(0, 4)) - Number(sd.slice(0, 4))}주년`, kind: 'anniv' });
    }
  }
  const bd = couple.birthdays || {};
  const names = couple.names || {};
  for (const uid of Object.keys(bd)) {
    if (bd[uid] && bd[uid] === ds.slice(5)) out.push({ label: `${names[uid] || ''} 생일`.trim(), kind: 'bday' });
  }
  return out;
}

export function daysTogether(couple, todayNum) {
  if (!couple || !couple.startDate) return null;
  return todayNum - toNum(couple.startDate) + 1;
}
