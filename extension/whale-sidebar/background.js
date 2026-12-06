// 툴바 아이콘 배지: 다음 '평일 공휴일'(쉬는 날이 실제로 생기는 날)까지 D-day
importScripts('data.js');

const WK = '일월화수목금토';
function nextHoliday() {
  const now = new Date();
  const t0 = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  let best = null;
  for (const y in RAW) {
    for (const [ds, name] of RAW[y]) {
      const [a, b, c] = ds.split('-').map(Number);
      const t = Date.UTC(a, b - 1, c), wd = new Date(t).getUTCDay();
      if (t < t0 || wd === 0 || wd === 6) continue;
      if (!best || t < best.t) best = { t, name, wd, m: b, d: c };
    }
  }
  if (best) best.days = Math.round((best.t - t0) / 864e5);
  return best;
}

// 주소창 옆 아이콘(chrome.action)과 웨일 사이드바(whale.sidebarAction) 중 있는 쪽에 표시
function call(obj, fn, arg) { // 없거나 실패하는 기능은 조용히 건너뜀
  try { const r = typeof obj[fn] === 'function' ? obj[fn](arg) : null; if (r && typeof r.catch === 'function') r.catch(() => {}); } catch (e) {}
}
function badge(text, title) {
  const targets = [];
  if (typeof chrome !== 'undefined' && chrome.action) targets.push(chrome.action);
  if (typeof whale !== 'undefined' && whale.sidebarAction) targets.push(whale.sidebarAction);
  for (const t of targets) {
    call(t, 'setBadgeText', { text });
    call(t, 'setBadgeBackgroundColor', { color: '#E03A2F' });
    call(t, 'setBadgeTextColor', { color: '#FFFFFF' });
    if (title) call(t, 'setTitle', { title });
  }
}

function update() {
  const n = nextHoliday();
  if (!n) { badge('', ''); return; }
  const name = n.name.replace(/\(.*\)$/, '');
  badge(
    n.days === 0 ? '휴' : n.days < 100 ? `D-${n.days}` : `${n.days}`,
    n.days === 0
      ? `황금연휴 달력: 오늘은 ${name}`
      : `황금연휴 달력: 다음 빨간날 ${n.m}월 ${n.d}일(${WK[n.wd]}) ${name}, ${n.days}일 남음`
  );
}

chrome.runtime.onInstalled.addListener(() => { chrome.alarms.create('tick', { periodInMinutes: 60 }); update(); });
chrome.runtime.onStartup.addListener(() => { chrome.alarms.create('tick', { periodInMinutes: 60 }); update(); });
chrome.alarms.onAlarm.addListener(update);
update();
