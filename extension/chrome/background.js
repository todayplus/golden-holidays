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

function update() {
  const n = nextHoliday();
  if (!n) { chrome.action.setBadgeText({ text: '' }); return; }
  const name = n.name.replace(/\(.*\)$/, '');
  chrome.action.setBadgeText({ text: n.days === 0 ? '휴' : n.days < 100 ? `D-${n.days}` : `${n.days}` });
  chrome.action.setBadgeBackgroundColor({ color: '#E03A2F' });
  if (chrome.action.setBadgeTextColor) chrome.action.setBadgeTextColor({ color: '#FFFFFF' });
  chrome.action.setTitle({
    title: n.days === 0
      ? `황금연휴 달력: 오늘은 ${name}`
      : `황금연휴 달력: 다음 빨간날 ${n.m}월 ${n.d}일(${WK[n.wd]}) ${name}, ${n.days}일 남음`
  });
}

chrome.runtime.onInstalled.addListener(() => { chrome.alarms.create('tick', { periodInMinutes: 60 }); update(); });
chrome.runtime.onStartup.addListener(() => { chrome.alarms.create('tick', { periodInMinutes: 60 }); update(); });
chrome.alarms.onAlarm.addListener(update);
update();
