
const WK = '일월화수목금토';
const DAY = 864e5, T0 = Date.UTC(2025, 0, 1), T1 = Date.UTC(2037, 1, 28);
const N = Math.round((T1 - T0) / DAY) + 1;
const Y = new Int16Array(N), M = new Int8Array(N), D = new Int8Array(N), WD = new Int8Array(N);
for (let i = 0; i < N; i++) { const t = new Date(T0 + i * DAY); Y[i] = t.getUTCFullYear(); M[i] = t.getUTCMonth() + 1; D[i] = t.getUTCDate(); WD[i] = t.getUTCDay(); }
const ix = (y, m, d) => Math.round((Date.UTC(y, m - 1, d) - T0) / DAY);
const YEARS = [2027, 2028, 2029, 2030, 2031, 2032, 2033, 2034, 2035, 2036];

const S = { tab: 'map', k: 2, year: 2027, L: 15, ML: 5, C: 5, elec: true, sel: null, useMine: true, win: null };
let HOL, OFF, W, ANCH, CACHE = {};
const cardSel = {};

/* ---------- 데이터 준비 ---------- */
function rebuild() {
  HOL = new Array(N).fill(null);
  for (const y in RAW) for (const [ds, name, kind] of RAW[y]) {
    if (kind === 'election' && !S.elec && +y >= 2027) continue;
    const [a, b, c] = ds.split('-').map(Number); const i = ix(a, b, c);
    if (i < 0 || i >= N) continue;
    (HOL[i] || (HOL[i] = [])).push({ name, kind });
  }
  OFF = new Uint8Array(N); W = new Int32Array(N + 1);
  for (let i = 0; i < N; i++) { OFF[i] = (WD[i] === 0 || WD[i] === 6 || HOL[i]) ? 1 : 0; W[i + 1] = W[i] + (OFF[i] ? 0 : 1); }
  ANCH = {};
  let i = 0;
  while (i < N) {
    if (!OFF[i]) { i++; continue; }
    const a = i; while (i < N && OFF[i]) i++; const b = i - 1;
    let key = -1; for (let j = a; j <= b; j++) if (HOL[j] && WD[j] > 0 && WD[j] < 6) { key = j; break; }
    if (key >= 0) { const k = Y[key] * 100 + M[key]; (ANCH[k] || (ANCH[k] = [])).push({ a, b }); }
  }
  CACHE = {};
}

// 공휴일 묶음 [a,b]에 연차 최대 k일을 붙여 만들 수 있는 가장 긴 연속 휴무
function bestWindow(a, b, k) {
  let best = null;
  for (let s = a; s >= Math.max(1, a - 18); s--) {
    if (W[a] - W[s] > k) break;
    for (let e = b; e <= Math.min(N - 2, b + 18); e++) {
      const wd = W[e + 1] - W[s]; if (wd > k) break;
      let ss = s, ee = e; while (ss > 0 && OFF[ss - 1]) ss--; while (ee < N - 1 && OFF[ee + 1]) ee++;
      const len = ee - ss + 1, used = W[ee + 1] - W[ss];
      if (!best || len > best.len || (len === best.len && used < best.wd)) best = { s: ss, e: ee, len, wd: used };
    }
  }
  return best;
}
function monthBest(y, m, k) {
  const key = y * 100 + m + ':' + k; if (key in CACHE) return CACHE[key];
  let best = null;
  for (const { a, b } of (ANCH[y * 100 + m] || [])) {
    const o = bestWindow(a, b, k);
    if (o && (!best || o.len > best.len || (o.len === best.len && o.wd < best.wd))) best = o;
  }
  return CACHE[key] = best;
}
function monthRows(y, m) {
  const rows = [];
  for (let k = 0; k <= 4; k++) { const o = monthBest(y, m, k); if (o && (!rows.length || o.len > rows[rows.length - 1].len)) rows.push(o); }
  return rows;
}

/* ---------- 표기 ---------- */
const simp = n => n.replace(' 연휴', '').replace(/^대체공휴일.*/, '대체공휴일');
const tileNote = n => ({ '설날 연휴': '설', '추석 연휴': '추석', '부처님오신날': '부처님', '어린이날': '어린이', '국회의원선거': '선거', '대통령선거': '선거', '전국동시지방선거': '선거' }[n] || (n.startsWith('대체') ? '대체' : n));
const fmt = i => `${M[i]}월 ${D[i]}일(${WK[WD[i]]})`;
const fmtS = i => `${M[i]}/${D[i]}(${WK[WD[i]]})`;
function range(s, e) {
  const ys = Y[s] !== Y[e] ? `${Y[s]}년 ` : '';
  const ye = Y[s] !== Y[e] ? `${Y[e]}년 ` : '';
  if (M[s] === M[e] && Y[s] === Y[e]) return `${M[s]}월 ${D[s]}일–${D[e]}일`;
  return `${ys}${M[s]}월 ${D[s]}일–${ye}${M[e]}월 ${D[e]}일`;
}
const workdays = (s, e) => { const r = []; for (let j = s; j <= e; j++) if (!OFF[j]) r.push(j); return r; };
function namesIn(s, e) {
  const set = []; let sub = false;
  for (let j = s; j <= e; j++) if (HOL[j]) for (const h of HOL[j]) { if (h.kind === 'sub') { sub = true; continue; } const n = simp(h.name); if (!set.includes(n)) set.push(n); }
  return set.join(', ') + (sub ? ' (대체공휴일 포함)' : '');
}
function monthTitle(y, m) {
  const anc = ANCH[y * 100 + m] || []; const set = []; let sub = false;
  for (const { a, b } of anc) for (let j = a; j <= b; j++) if (HOL[j]) for (const h of HOL[j]) { if (h.kind === 'sub') { sub = true; continue; } const n = simp(h.name); if (!set.includes(n)) set.push(n); }
  return set.join(', ') + (sub ? ' (대체공휴일 포함)' : '');
}
const lvl = n => n >= 10 ? 6 : n >= 8 ? 5 : n >= 6 ? 4 : n >= 5 ? 3 : n >= 4 ? 2 : 1;

function strip(s, e, leave) {
  const a = s - 1, b = e + 1; let h = `<div class="strip" role="img" aria-label="${range(s, e)} ${e - s + 1}일 연속 휴무">`;
  for (let j = a; j <= b; j++) {
    const c = ['tile', (j < s || j > e) ? 'ctx' : 'in']; const hol = HOL[j];
    if (WD[j] === 0 || hol) c.push('red'); else if (WD[j] === 6) c.push('sat');
    const lv = leave.has(j); if (lv) c.push('leave');
    const mo = (j === a || D[j] === 1) ? `${M[j]}월` : '';
    const title = hol ? hol.map(x => x.name).join(', ') : (lv ? '연차' : '');
    h += `<div class="${c.join(' ')}" title="${title}"><span class="mo">${mo}</span><span class="wd">${WK[WD[j]]}</span><span class="dn">${D[j]}</span><span class="nt">${lv ? '연차' : (hol ? tileNote(hol[0].name) : '')}</span></div>`;
  }
  return h + '</div>';
}
function leaveLine(o) {
  const w = workdays(o.s, o.e);
  if (!w.length) return `<p class="lv">연차 없이 ${o.len}일 이어서 쉽니다.</p>`;
  return `<p class="lv"><mark>${w.map(fmtS).join(', ')}</mark>에 연차를 내면 ${range(o.s, o.e)} ${o.len}일 쉽니다.</p>`;
}

/* ---------- 월 카드 ---------- */
function monthCard(y, m, withYear) {
  const rows = monthRows(y, m); if (!rows.length) return '';
  const key = y * 100 + m;
  let sel = cardSel[key];
  if (sel == null || sel >= rows.length) { sel = 0; rows.forEach((r, i) => { if (r.wd <= Math.max(S.k, 0) || i === 0) sel = i; }); }
  const o = rows[sel];
  return `<article class="mcard" data-key="${key}">
    <header class="mc-h"><h3>${withYear ? `<small>${y}</small>` : ''}${m}월</h3><p>${monthTitle(y, m)}</p></header>
    <div class="rows" role="group" aria-label="연차 일수별 연휴">${rows.map((r, i) => `<button class="row${i === sel ? ' on' : ''}" data-i="${i}" aria-pressed="${i === sel}">
      <span class="rk">${r.wd ? `연차 ${r.wd}일` : '연차 없이'}</span><span class="rl"><b>${r.len}</b>일</span><span class="rd">${range(r.s, r.e)}</span></button>`).join('')}</div>
    <div class="mc-strip">${strip(o.s, o.e, new Set(workdays(o.s, o.e)))}${leaveLine(o)}</div>
  </article>`;
}

/* ---------- 히어로 ---------- */
function renderHero() {
  const y = 2027; let best = null, bm = 0;
  for (let m = 1; m <= 12; m++) { const o = monthBest(y, m, 2); if (o && (!best || o.len > best.len || (o.len === best.len && o.wd < best.wd))) { best = o; bm = m; } }
  const st = yearStats(y);
  const w = workdays(best.s, best.e);
  const ttl = monthTitle(y, bm).replace(' (대체공휴일 포함)', '');
  document.getElementById('hero').innerHTML = `
    <h2>${y}년 ${ttl}, 연차 ${best.wd}일로 ${best.len}일 쉬기</h2>
    <p>${w.map(fmt).join('과 ')}에 연차를 내면 ${fmt(best.s)}부터 ${fmt(best.e)}까지 이어서 쉽니다.</p>
    ${strip(best.s, best.e, new Set(w))}
    <p class="facts">${y}년 휴일 <b>${st.off}</b>일(주 5일 근무), 공휴일 <b>${st.pub}</b>일, 사흘 이상 연휴 <b>${st.runs3}</b>번</p>`;
}

/* ---------- 10년 한눈에 ---------- */
function seg() {
  return `<div class="seg" role="group" aria-label="연차 일수">${[0, 1, 2].map(k => `<button data-k="${k}" class="${S.k === k ? 'on' : ''}" aria-pressed="${S.k === k}">${k ? `연차 ${k}일` : '연차 없이'}</button>`).join('')}</div>`;
}
function renderMap() {
  if (!S.sel) { let best = null; for (let m = 1; m <= 12; m++) { const o = monthBest(2027, m, S.k); if (o && (!best || o.len > best.o.len)) best = { y: 2027, m, o }; } S.sel = best ? { y: 2027, m: best.m } : { y: 2027, m: 1 }; }
  let h = `<div class="bar"><h2 class="sec">연차를 며칠 붙일까요?</h2>${seg()}</div>
  <p class="hint">칸의 숫자는 그 달 공휴일에 주말과 연차${S.k ? `(최대 ${S.k}일)` : ''}를 이어 붙여 연속으로 쉴 수 있는 가장 긴 날수입니다. 칸을 누르면 날짜가 나옵니다.</p>
  <div class="heat" role="grid" aria-label="연도별 월별 최장 연휴"><div class="hh"></div>`;
  for (let m = 1; m <= 12; m++) h += `<div class="hh">${m}월</div>`;
  for (const y of YEARS) {
    h += `<div class="hy">${y}</div>`;
    for (let m = 1; m <= 12; m++) {
      const o = monthBest(y, m, S.k); const on = S.sel && S.sel.y === y && S.sel.m === m;
      h += o ? `<button class="cell l${lvl(o.len)}${on ? ' on' : ''}" data-y="${y}" data-m="${m}" aria-label="${y}년 ${m}월 최대 ${o.len}일, 연차 ${o.wd}일">${o.len}</button>`
             : `<button class="cell nil" disabled aria-label="${y}년 ${m}월 평일 공휴일 없음">·</button>`;
    }
  }
  h += `</div><div class="legend" aria-hidden="true">연속 휴무일 <span style="background:var(--h1)">3</span><span style="background:var(--h2)">4</span><span style="background:var(--h3)">5</span><span class="d" style="background:var(--h4)">6–7</span><span class="d" style="background:var(--h5)">8–9</span><span class="d" style="background:var(--h6)">10+</span></div>`;
  h += `<div id="mapDetail">${monthCard(S.sel.y, S.sel.m, true)}</div>`;
  // 순위
  const all = [];
  for (const y of YEARS) for (let m = 1; m <= 12; m++) { const o = monthBest(y, m, S.k); if (o) all.push({ y, m, o }); }
  all.sort((p, q) => q.o.len - p.o.len || p.o.wd - q.o.wd || p.o.s - q.o.s);
  h += `<h2 class="sec" style="margin-top:22px">10년 동안 가장 긴 연휴 ${S.k ? `(연차 ${S.k}일 이내)` : '(연차 없이)'}</h2><ol class="rank">${all.slice(0, 12).map((r, i) => `<li><button data-y="${r.y}" data-m="${r.m}"><span class="n">${i + 1}</span><span class="w">${r.y}년 ${r.m}월 ${monthTitle(r.y, r.m).replace(' (대체공휴일 포함)', '')}<small>${range(r.o.s, r.o.e)}</small></span><span class="v"><b>${r.o.len}</b>일 / 연차 ${r.o.wd}일</span></button></li>`).join('')}</ol>`;
  document.getElementById('p-map').innerHTML = h;
}

/* ---------- 연도별 ---------- */
function yearStats(y) {
  const i0 = ix(y, 1, 1), i1 = ix(y, 12, 31); let off = 0, sun = 0, hns = 0, sub = 0, runs3 = 0, run = 0, nh = 0;
  for (let i = i0; i <= i1; i++) {
    if (OFF[i]) off++;
    if (WD[i] === 0) sun++; else if (HOL[i]) hns++;
    if (HOL[i]) { nh++; if (HOL[i].some(h => h.kind === 'sub')) sub++; }
    if (OFF[i]) run++; else { if (run >= 3) runs3++; run = 0; }
  }
  if (run >= 3) runs3++;
  return { off, pub: sun + hns, sub, runs3, nh };
}
function yearChips() { return `<div class="chips" role="group" aria-label="연도">${YEARS.map(y => `<button class="chip${S.year === y ? ' on' : ''}" data-year="${y}" aria-pressed="${S.year === y}">${y}</button>`).join('')}</div>`; }
function cal12(y, leave) {
  let h = '<div class="cal12">';
  for (let m = 1; m <= 12; m++) {
    const f = ix(y, m, 1), n = new Date(Date.UTC(y, m, 0)).getUTCDate();
    h += `<div class="mcal"><h4>${m}월</h4><div class="g">` + [...WK].map((w, i) => `<span class="gh">${w}</span>`).join('');
    for (let k = 0; k < WD[f]; k++) h += '<span></span>';
    for (let d = 1; d <= n; d++) {
      const i = f + d - 1, hol = HOL[i];
      const c = leave.has(i) ? 'lv' : (WD[i] === 0 || hol) ? 'red' : WD[i] === 6 ? 'sat' : '';
      const t = hol ? hol.map(x => x.name).join(', ') : leave.has(i) ? '연차' : '';
      h += `<span class="${c}"${t ? ` title="${t}"` : ''}>${d}</span>`;
    }
    h += '</div></div>';
  }
  return h + '</div>';
}
function renderYear() {
  const y = S.year, st = yearStats(y);
  let h = yearChips();
  h += `<div class="stats">
    <div class="stat"><b>${st.off}</b><span>휴일(주 5일)</span></div>
    <div class="stat"><b>${st.pub}</b><span>공휴일(일요일 포함)</span></div>
    <div class="stat"><b>${st.runs3}</b><span>사흘 이상 연휴</span></div>
    <div class="stat"><b>${st.sub}</b><span>대체공휴일</span></div></div>`;
  const empty = [];
  for (let m = 1; m <= 12; m++) { const c = monthCard(y, m, false); if (c) h += c; else empty.push(m + '월'); }
  if (empty.length) h += `<p class="none">평일 공휴일이 없는 달: ${empty.join(', ')}. 이 달에는 연차 1일로 3일, 2일로 4일까지 쉴 수 있습니다.</p>`;
  const list = [];
  for (let i = ix(y, 1, 1); i <= ix(y, 12, 31); i++) if (HOL[i]) for (const x of HOL[i]) list.push({ i, x });
  h += `<details class="list"><summary>${y}년 공휴일 전체 목록 (${list.length}개)</summary><table class="htable"><tbody>${list.map(({ i, x }) => `<tr><td class="${WD[i] === 0 || WD[i] === 6 ? 'red' : ''}">${M[i]}.${String(D[i]).padStart(2, '0')} ${WK[WD[i]]}</td><td>${x.name}</td><td class="k">${({ fixed: '양력', lunar: '음력', sub: '대체', election: '선거(예정)', extra: '임시' }[x.kind] || '')}</td></tr>`).join('')}</tbody></table></details>`;
  h += `<h3 class="calh">${y}년 달력</h3>` + cal12(y, new Set());
  document.getElementById('p-year').innerHTML = h;
}

/* ---------- 연차 분배 (동적계획법) ---------- */
// 목표: 'ML일 이상 이어지는 연휴'에 속한 쉬는 날 수를 최대화. 한 연휴에 쓰는 연차는 C일 이하.
const EMPTY = new Set();
function allocate(y, L, ML, C, extra = EMPTY, win = null) {
  const i0 = win ? win[0] : ix(y, 1, 1), i1 = win ? win[1] : ix(y, 12, 31), td = todayIdx();
  const offAt = i => OFF[i] || extra.has(i);
  let a = i0; while (a > 0 && offAt(a - 1)) a--;
  let b = i1; while (b < N - 1 && offAt(b + 1)) b++;
  const R = ML + 1, CC = C + 1, SZ = (L + 1) * R * CC, days = b - a + 1;
  let cur = new Int32Array(SZ).fill(-1), nxt = new Int32Array(SZ);
  const par = new Int32Array(days * SZ);
  cur[0] = 0;
  const gain = r => r === ML ? 1 : (r + 1 === ML ? ML : 0);
  for (let t = 0; t < days; t++) {
    const i = a + t, off = offAt(i), can = !off && i >= i0 && i <= i1 && i > td; nxt.fill(-1);
    const base = t * SZ;
    for (let st = 0; st < SZ; st++) {
      const v = cur[st]; if (v < 0) continue;
      const c = st % CC, r = ((st / CC) | 0) % R, k = (st / (CC * R)) | 0;
      if (off) {
        const ns = (k * R + Math.min(r + 1, ML)) * CC + c, nv = v + gain(r);
        if (nv > nxt[ns]) { nxt[ns] = nv; par[base + ns] = st * 2; }
      } else {
        const ns = (k * R) * CC; if (v > nxt[ns]) { nxt[ns] = v; par[base + ns] = st * 2; }
        if (can && k < L && c < C) {
          const ns2 = ((k + 1) * R + Math.min(r + 1, ML)) * CC + c + 1, nv = v + gain(r);
          if (nv > nxt[ns2]) { nxt[ns2] = nv; par[base + ns2] = st * 2 + 1; }
        }
      }
    }
    const tmp = cur; cur = nxt; nxt = tmp;
  }
  let bst = -1, bv = -1;
  for (let st = 0; st < SZ; st++) { if (cur[st] < 0) continue; const k = (st / (CC * R)) | 0; const sc = cur[st] * 64 - k; if (sc > bv) { bv = sc; bst = st; } }
  const leave = new Set(); let st = bst;
  for (let t = days - 1; t >= 0; t--) { const p = par[t * SZ + st]; if (p & 1) leave.add(a + t); st = p >> 1; }
  return { leave, value: cur[bst], used: leave.size, a, b };
}
function breaksOf(res, extra = EMPTY) {
  const isOff = j => OFF[j] || res.leave.has(j) || extra.has(j); const out = [];
  let j = res.a;
  while (j <= res.b) {
    if (!isOff(j)) { j++; continue; }
    const s = j; while (j <= res.b && isOff(j)) j++; const e = j - 1;
    const lv = [], mine = []; for (let q = s; q <= e; q++) { if (res.leave.has(q)) lv.push(q); else if (extra.has(q)) mine.push(q); }
    if (lv.length || mine.length || e - s + 1 >= S.ML) out.push({ s, e, len: e - s + 1, lv, mine });
  }
  return out;
}
let PLAN = null;
// 분배 범위: 연도 전체, 또는 '내 연차'에서 넘어온 연차 기간(S.win)
const planRange = () => S.win ? [S.win.s, S.win.e] : [ix(S.year, 1, 1), ix(S.year, 12, 31)];
function calRange(i0, i1, leave) {
  let y = Y[i0], m = M[i0], h = '<div class="cal12">';
  while (y * 100 + m <= Y[i1] * 100 + M[i1]) {
    const f = ix(y, m, 1), n = new Date(Date.UTC(y, m, 0)).getUTCDate();
    h += `<div class="mcal"><h4>${Y[i0] !== Y[i1] ? `${y}.` : ''}${m}월</h4><div class="g">` + [...WK].map(w => `<span class="gh">${w}</span>`).join('');
    for (let k = 0; k < WD[f]; k++) h += '<span></span>';
    for (let d = 1; d <= n; d++) {
      const i = f + d - 1, hol = HOL[i], out = i < i0 || i > i1;
      const c = leave.has(i) ? 'lv' : (WD[i] === 0 || hol) ? 'red' : WD[i] === 6 ? 'sat' : '';
      h += `<span class="${c}"${out ? ' style="opacity:.3"' : ''}${hol ? ` title="${hol.map(x => x.name).join(', ')}"` : ''}>${d}</span>`;
    }
    h += '</div></div>'; m++; if (m > 12) { m = 1; y++; }
  }
  return h + '</div>';
}
function renderPlan() {
  const p = document.getElementById('p-plan');
  const [r0, r1] = planRange();
  const nMine = Object.entries(MY.days).filter(([k, v]) => { if (v !== 1) return false; const [a, b, c] = k.split('-').map(Number); const i = ix(a, b, c); return i >= r0 && i <= r1 && !OFF[i]; }).length;
  const head = S.win
    ? `<p class="warn ok">내 연차 기간 중 남은 날(${range(r0, r1)})에만 연차를 나눠 씁니다. 이 기간이 지나면 남은 연차는 사라지기 때문입니다. <button class="linkbtn" id="winOff">연도별로 계획하기</button></p>`
    : yearChips();
  p.innerHTML = `${head}
  <div class="ctrl">
    <div class="field"><div class="lab"><label for="L">${S.useMine && nMine ? '새로 나눠 쓸 연차' : (S.win ? '남은 연차' : '올해 쓸 연차')}</label><output id="Lout">${S.L}일</output></div>
      <input type="range" id="L" min="1" max="25" step="1" value="${S.L}"></div>
    ${nMine ? `<div class="field"><label class="chk"><input type="checkbox" id="useMine"${S.useMine ? ' checked' : ''}> 내 연차 달력에 이미 표시한 연차 ${nMine}일은 그대로 두고 계산</label></div>` : ''}
    <div class="field"><div class="lab"><span>며칠 이상이면 연휴로 칠까요?<span class="sub">이보다 짧게 이어지는 쉬는 날은 계산에서 뺍니다.</span></span></div>
      <div class="chips" role="group" aria-label="연휴 최소 길이">${[3, 4, 5, 7, 9].map(v => `<button class="chip ko${S.ML === v ? ' on' : ''}" data-ml="${v}" aria-pressed="${S.ML === v}">${v}일 이상</button>`).join('')}</div></div>
    <div class="field"><div class="lab"><span>한 번에 붙이는 연차<span class="sub">한 연휴에 연차를 몰아 쓰는 정도를 정합니다.</span></span></div>
      <div class="chips" role="group" aria-label="한 연휴 최대 연차">${[1, 2, 3, 5, 10].map(v => `<button class="chip ko${S.C === v ? ' on' : ''}" data-c="${v}" aria-pressed="${S.C === v}">${v === 10 ? '제한 없음' : `최대 ${v}일`}</button>`).join('')}</div></div>
  </div>
  <div id="planOut" aria-live="polite"></div>`;
  renderPlanOut();
}
function renderPlanOut() {
  const y = S.year, win = S.win ? planRange() : null, [r0, r1] = planRange();
  const ex = mineSet(r0, r1), res = allocate(y, S.L, S.ML, S.C, ex, win), base = allocate(y, 0, S.ML, S.C, ex, win);
  const brs = breaksOf(res, ex); PLAN = { y, brs, title: win ? `${dfmtS(Date.UTC(Y[r0], M[r0] - 1, D[r0]))}~${dfmtS(Date.UTC(Y[r1], M[r1] - 1, D[r1]))}` : `${y}년` };
  const per = win ? '이 기간에' : `${y}년에`;
  const longs = brs.filter(b => b.len >= S.ML);
  let h = `<div class="sum"><div class="big">연차 ${res.used}일로 ${S.ML}일 이상 연휴 ${longs.length}번, 모두 <b>${res.value}</b>일</div>
    <p>${ex.size ? `내 달력에 표시한 연차 ${ex.size}일을 넣고 계산했습니다. 새 연차를 더 쓰지 않으면` : '연차를 쓰지 않으면'} ${per} ${S.ML}일 이상 이어지는 쉬는 날은 ${base.value}일입니다. 연차 ${res.used}일로 ${res.value - base.value}일을 더 쉽니다.${res.used < S.L ? ` 남는 연차 ${S.L - res.used}일은 이 조건으로는 연휴를 더 늘리지 못합니다. 원하는 때 쓰거나 '한 번에 붙이는 연차'를 늘려 보세요.` : ''}</p></div>`;
  h += brs.map(br => `<div class="brk"><h3><b>${br.len}</b>일 쉬기 <span style="font-weight:500;color:var(--ink2)">${br.lv.length ? `연차 ${br.lv.length}일` : (br.mine.length ? '' : '연차 없이')}${br.mine.length ? `${br.lv.length ? ' + ' : ''}표시한 연차 ${br.mine.length}일` : ''}</span></h3>
     <p class="meta">${range(br.s, br.e)}${namesIn(br.s, br.e) ? `, ${namesIn(br.s, br.e)}` : ', 주말에 연차를 붙인 휴가'}</p>
     ${strip(br.s, br.e, new Set([...br.lv, ...br.mine]))}${br.lv.length ? `<p class="lv">${br.mine.length ? '새로 낼 ' : ''}연차 <mark>${br.lv.map(fmtS).join(', ')}</mark></p>` : ''}${br.mine.length ? `<p class="lv">이미 표시한 연차 ${br.mine.map(fmtS).join(', ')}</p>` : ''}</div>`).join('');
  h += `<div class="actions"><button class="btn" id="ics">캘린더 파일(.ics) 받기</button><button class="btn ghost" id="addMine">내 연차 달력에 담기</button><button class="btn ghost" id="copy">연차 날짜 복사</button><span class="status" id="status" role="status"></span></div>`;
  h += win ? `<h3 class="calh">연차 표시 달력</h3>` + calRange(r0, r1, new Set([...res.leave, ...ex]))
           : `<h3 class="calh">${y}년 연차 표시 달력</h3>` + cal12(y, new Set([...res.leave, ...ex]));
  document.getElementById('planOut').innerHTML = h;
}
function planText() {
  const { brs, title } = PLAN; const lines = [`${title} 연차 계획 (황금연휴 달력)`];
  for (const br of brs) lines.push(`- ${range(br.s, br.e)} ${br.len}일 쉬기` + (br.lv.length ? ` / 연차 ${br.lv.length}일: ${br.lv.map(fmtS).join(', ')}` : ' (연차 없이)'));
  return lines.join('\n');
}
function downloadICS() {
  const { y, brs } = PLAN; const p = n => String(n).padStart(2, '0');
  const dt = i => `${Y[i]}${p(M[i])}${p(D[i])}`;
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//golden-holidays//KO', 'CALSCALE:GREGORIAN', `X-WR-CALNAME:${PLAN.title} 연차 계획`];
  brs.forEach((br, n) => {
    L.push('BEGIN:VEVENT', `UID:brk-${y}-${n}-${dt(br.s)}@golden-holidays`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${dt(br.s)}`, `DTEND;VALUE=DATE:${dt(br.e + 1)}`,
      `SUMMARY:연휴 ${br.len}일` + (br.lv.length ? ` (연차 ${br.lv.length}일)` : ''), ...(br.lv.length ? [`DESCRIPTION:연차: ${br.lv.map(fmtS).join('\\, ')}`] : []), 'TRANSP:TRANSPARENT', 'END:VEVENT');
    br.lv.forEach(i => L.push('BEGIN:VEVENT', `UID:leave-${dt(i)}@golden-holidays`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${dt(i)}`, `DTEND;VALUE=DATE:${dt(i + 1)}`, 'SUMMARY:연차', 'END:VEVENT'));
  });
  L.push('END:VCALENDAR');
  const blob = new Blob([L.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `연차계획_${y}.ics`;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  setStatus('캘린더 파일을 저장했습니다');
}
function setStatus(t) { const s = document.getElementById('status'); if (s) { s.textContent = t; setTimeout(() => { if (s.textContent === t) s.textContent = ''; }, 2500); } }
async function copyPlan() {
  const t = planText();
  try { await navigator.clipboard.writeText(t); }
  catch (e) { const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (_) {} ta.remove(); }
  setStatus('연차 날짜를 복사했습니다');
}


/* ---------- 내 연차: 근로기준법 제60조 기준 발생·사용·계획 ---------- */
const MY_KEY = 'gh-myleave';
let MY = { hire: '', basis: 'hire', adj: 0, days: {} };
const MV = { y: 0, m: 0, mode: 1 };
const DKEY = /^\d{4}-\d{2}-\d{2}$/;

function sanitizeMy(o) {
  const r = { hire: '', basis: 'hire', adj: 0, days: {} };
  if (!o || typeof o !== 'object') return r;
  if (DKEY.test(o.hire || '')) r.hire = o.hire;
  if (o.basis === 'fiscal') r.basis = 'fiscal';
  const a = Number(o.adj); if (Number.isFinite(a)) r.adj = Math.max(-50, Math.min(50, Math.round(a * 2) / 2));
  if (o.days && typeof o.days === 'object') for (const [k, v] of Object.entries(o.days)) if (DKEY.test(k) && (v === 1 || v === 0.5)) r.days[k] = v;
  return r;
}
function loadMy() { try { MY = sanitizeMy(JSON.parse(localStorage.getItem(MY_KEY) || 'null')); } catch (e) {} }
function saveMy() { try { localStorage.setItem(MY_KEY, JSON.stringify(MY)); } catch (e) {} }

// 날짜 계산(UTC 자정 숫자). 타임라인 밖 날짜도 다루기 위해 별도로 둔다.
const dnum = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
const dparts = t => { const x = new Date(t); return [x.getUTCFullYear(), x.getUTCMonth() + 1, x.getUTCDate()]; };
const dkey = t => { const [y, m, d] = dparts(t); return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`; };
const dfmt = t => { const [y, m, d] = dparts(t); return `${y}년 ${m}월 ${d}일`; };
const dfmtS = t => { const [y, m, d] = dparts(t); return `${y}.${String(m).padStart(2, '0')}.${String(d).padStart(2, '0')}`; };
const dim = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
// 입사일부터 k개월 뒤 같은 날(그 달에 같은 날이 없으면 다음 달 1일): 연차가 생기는 날
function anniv(h, k) {
  const [y, m, d] = dparts(h); const tm = m - 1 + k; const ty = y + Math.floor(tm / 12), tmm = ((tm % 12) + 12) % 12 + 1;
  return d <= dim(ty, tmm) ? Date.UTC(ty, tmm - 1, d) : Date.UTC(ty, tmm, 1);
}
function todayNum() { const t = new Date(); return Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()); }
function todayIdx() { const t = new Date(); return ix(t.getFullYear(), t.getMonth() + 1, t.getDate()); }
const fullYears = (h, t) => { let n = 0; while (anniv(h, 12 * (n + 1)) <= t) n++; return n; };
const legalDays = n => Math.min(25, 15 + Math.floor((n - 1) / 2));
const r1 = v => Math.round(v * 10) / 10;
const nfmt = v => (Math.round(v * 10) / 10).toString();

function sumDays(from, to) { // [from, to] 날짜 숫자 범위의 표시한 연차 합계(사용/계획 구분)
  const td = todayNum(); let used = 0, plan = 0; const list = [];
  for (const [k, v] of Object.entries(MY.days)) { const t = dnum(k); if (t < from || t > to) continue; if (t <= td) used += v; else plan += v; list.push([t, v]); }
  list.sort((a, b) => a[0] - b[0]);
  return { used, plan, list };
}

// 현재 연차 기간과 발생 일수
function entitlement() {
  if (!MY.hire) return null;
  const H = dnum(MY.hire), T = todayNum();
  if (T < H) return { before: true, H };
  const svc = fullYears(H, T); const out = { H, T, svc, lines: [], upcoming: [], warn: [] };
  const monthsDone = (() => { let k = 0; while (anniv(H, k + 1) <= T) k++; return k; })();
  out.svcText = `근속 ${svc}년 ${monthsDone - svc * 12}개월`;
  const y1 = anniv(H, 12);
  const monthly = (from, to) => { const r = []; for (let k = 1; k <= 11; k++) { const t = anniv(H, k); if (t >= from && t <= to && t < y1) r.push(t); } return r; };

  if (MY.basis === 'hire') {
    if (T < y1) {
      out.ps = H; out.pe = y1 - DAY;
      const all = monthly(H, out.pe), got = all.filter(t => t <= T);
      out.ent = all.length; out.accrued = got.length; out.monthlyDates = all;
      out.lines.push(`입사 1년 미만: 1개월 개근할 때마다 1일씩 생깁니다. 지금까지 ${got.length}일, 1년 동안 최대 ${all.length}일.`);
      const nx = all.find(t => t > T); if (nx) out.lines.push(`다음 연차는 ${dfmt(nx)}에 1일 생깁니다.`);
      out.lines.push(`이 연차는 ${dfmt(out.pe)}까지 쓰지 않으면 사라집니다.`);
    } else {
      out.ps = anniv(H, 12 * svc); out.pe = anniv(H, 12 * (svc + 1)) - DAY; out.ent = legalDays(svc);
      out.lines.push(`기본 15일${out.ent > 15 ? ` + 근속 가산 ${out.ent - 15}일` : ''} (만 ${svc}년 근속, 1년간 80% 이상 출근 기준).`);
      out.lines.push(`이 연차는 ${dfmt(out.pe)}까지 써야 합니다.`);
    }
    for (let j = Math.max(1, svc + 1); j <= svc + 5; j++) out.upcoming.push([anniv(H, 12 * j), legalDays(j), `만 ${j}년`]);
    if (svc + 5 < 21) out.upcoming.push([anniv(H, 12 * 21), 25, '만 21년, 최대치']);
  } else {
    const [Y] = dparts(T), [Y0] = dparts(H);
    out.ps = Date.UTC(Y, 0, 1); out.pe = Date.UTC(Y, 11, 31);
    const fiscalEnt = (Y_, lines) => {
      const Jan1 = Date.UTC(Y_, 0, 1), Dec31 = Date.UTC(Y_, 11, 31);
      if (Y_ === Y0) { const all = monthly(H, Dec31); if (lines) lines.push(`입사한 해: 1개월 개근할 때마다 1일씩, 올해 안에 ${all.length}일 생깁니다.`); return { ent: all.length, monthly: all }; }
      if (Y_ === Y0 + 1 && dparts(H)[1] * 100 + dparts(H)[2] !== 101) {
        const days = Math.round((Date.UTC(Y0, 11, 31) - H) / DAY) + 1;
        const prop = r1(15 * days / 365);
        const all = monthly(Jan1, Dec31);
        const prevMonthly = monthly(H, Date.UTC(Y0, 11, 31)).length;
        const usedPrev = sumDays(H, Date.UTC(Y0, 11, 31)).used + sumDays(H, Date.UTC(Y0, 11, 31)).plan;
        const carry = Math.max(0, prevMonthly - usedPrev);
        if (lines) {
          lines.push(`비례 연차 ${nfmt(prop)}일 = 15일 × 입사한 해 재직 ${days}일 ÷ 365 (회사에 따라 올림·반올림할 수 있습니다).`);
          if (all.length) lines.push(`1년 미만 월 개근 연차 ${all.length}일이 ${dfmt(y1)} 전까지 더 생깁니다.`);
          if (carry) lines.push(`지난해 쓰지 않은 월 개근 연차 ${nfmt(carry)}일도 ${dfmt(y1 - DAY)}까지 쓸 수 있습니다.`);
        }
        return { ent: r1(prop + all.length + carry), monthly: all };
      }
      const n = fullYears(H, Jan1);
      const e = n >= 1 ? legalDays(n) : 15;
      if (lines) lines.push(`${Y_}년 1월 1일 기준 만 ${n}년 근속: 기본 15일${e > 15 ? ` + 근속 가산 ${e - 15}일` : ''}.`);
      return { ent: e, monthly: [] };
    };
    const cur = fiscalEnt(Y, out.lines); out.ent = cur.ent;
    if (cur.monthly.length) { out.monthlyDates = cur.monthly; out.accrued = cur.monthly.filter(t => t <= T).length + (cur.ent - cur.monthly.length); }
    out.lines.push(`회계연도(1월 1일~12월 31일) 기준입니다. 퇴사할 때 입사일 기준보다 적으면 그 차이를 정산받을 수 있습니다.`);
    for (let j = Y + 1; j <= Y + 5; j++) out.upcoming.push([Date.UTC(j, 0, 1), fiscalEnt(j).ent, `${j}년`]);
  }
  out.ent = r1(out.ent);
  const s = sumDays(out.ps, out.pe); Object.assign(out, s);
  out.total = r1(out.ent + MY.adj); out.left = r1(out.total - s.used - s.plan);
  // 생기기 전에 쓴(당겨 쓴) 연차 확인: 1년 미만 구간
  if (out.monthlyDates && out.monthlyDates.length) {
    const base = out.ent - out.monthlyDates.length; let cum = 0, early = 0;
    for (const [t, v] of s.list) { cum += v; const acc = base + out.monthlyDates.filter(x => x <= t).length + Math.max(0, MY.adj); if (cum > acc + 1e-9) early += v; }
    if (early) out.warn.push(`아직 생기지 않은 연차를 당겨서 표시한 날이 ${nfmt(early)}일 있습니다. 회사가 허용하는지 확인하세요.`);
  }
  if (out.left < 0) out.warn.push(`표시한 연차가 발생 연차보다 ${nfmt(-out.left)}일 많습니다.`);
  return out;
}

function mineSet(i0, i1) { // 분배 범위 안에서 내가 표시한 하루 연차(반차 제외)
  const out = new Set(); if (!S.useMine) return out;
  for (const [k, v] of Object.entries(MY.days)) { if (v !== 1) continue; const [a, b, c] = k.split('-').map(Number); const i = ix(a, b, c); if (i >= i0 && i <= i1 && i >= 0 && i < N && !OFF[i]) out.add(i); }
  return out;
}

function mineCal() {
  const { y, m } = MV; const f = ix(y, m, 1), n = dim(y, m), td = todayIdx();
  const minI = ix(2025, 1, 1), maxI = ix(2036, 12, 1);
  let h = `<div class="mcal1"><div class="mnav"><button id="mPrev" aria-label="이전 달"${f <= minI ? ' disabled' : ''}>‹</button><h3>${y}년 ${m}월</h3><button id="mNext" aria-label="다음 달"${f >= maxI ? ' disabled' : ''}>›</button></div>
  <div class="mtools"><div class="seg" role="group" aria-label="표시 단위">${[[1, '연차 1일'], [0.5, '반차 0.5일']].map(([v, l]) => `<button data-mode="${v}" class="${MV.mode === v ? 'on' : ''}" aria-pressed="${MV.mode === v}">${l}</button>`).join('')}</div>
  <span class="lg"><i class="u"></i>사용 <i class="p"></i>계획</span></div>
  <div class="g1">` + [...WK].map((w, i) => `<span class="gh${i === 0 ? ' red' : i === 6 ? ' sat' : ''}">${w}</span>`).join('');
  for (let k = 0; k < WD[f]; k++) h += '<span></span>';
  for (let d = 1; d <= n; d++) {
    const i = f + d - 1, hol = HOL[i], key = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const isToday = i === td ? ' today' : '';
    if (WD[i] === 0 || WD[i] === 6 || hol) {
      const c = (WD[i] === 0 || hol) ? 'red' : 'sat';
      h += `<span class="dc ${c}${isToday}"${hol ? ` title="${hol.map(x => x.name).join(', ')}"` : ''}>${d}<small>${hol ? tileNote(hol[0].name) : ''}</small></span>`;
    } else {
      const v = MY.days[key]; const st = v ? (i <= td ? ' used' : ' plan') : ''; const half = v === 0.5 ? ' half' : '';
      h += `<button class="dc${st}${half}${isToday}" data-dkey="${key}" aria-pressed="${!!v}" aria-label="${m}월 ${d}일${v ? (v === 1 ? ' 연차' : ' 반차') : ''}">${d}<small>${v ? (v === 1 ? '연차' : '반차') : ''}</small></button>`;
    }
  }
  return h + '</div><p class="hint" style="margin:8px 0 0">평일을 누르면 연차가 표시되고, 한 번 더 누르면 지워집니다. 오늘까지는 사용, 내일부터는 계획으로 셉니다.</p></div>';
}

function renderMine(msg) {
  const p = document.getElementById('p-mine'); const e = entitlement();
  if (!MV.y) { const t = new Date(); MV.y = Math.max(2025, Math.min(2036, t.getFullYear())); MV.m = t.getMonth() + 1; }
  let h = `<div class="ctrl">
    <div class="field"><div class="lab"><label for="hire">입사일</label></div><input class="inp" type="date" id="hire" value="${MY.hire}" min="1970-01-01" max="2036-12-31"></div>
    <div class="field"><div class="lab"><span>연차 기준<span class="sub">회사 취업규칙에서 정한 방식을 고르세요. 모르면 입사일 기준(법 원칙)입니다.</span></span></div>
      <div class="chips" role="group" aria-label="연차 기준">${[['hire', '입사일 기준'], ['fiscal', '회계연도 기준(1월 1일)']].map(([v, l]) => `<button class="chip ko${MY.basis === v ? ' on' : ''}" data-basis="${v}" aria-pressed="${MY.basis === v}">${l}</button>`).join('')}</div></div>
    <div class="field"><div class="lab"><label for="adj">더하거나 뺄 연차<span class="sub">이월 연차나 회사가 더 주는 휴가는 더하고(+), 빼야 할 것은 빼세요(−). 0.5일 단위.</span></label></div><input class="inp" type="number" id="adj" step="0.5" min="-50" max="50" value="${MY.adj}" inputmode="decimal"></div>
  </div>`;
  if (msg) h += `<p class="warn ok" role="status">${msg}</p>`;
  if (!e) h += `<div class="sum"><div class="big">입사일을 넣으면 내 연차가 계산됩니다</div><p>근로기준법 기준으로 올해 생긴 연차와 앞으로 생길 연차를 알려 드립니다. 아래 달력에 쓴 연차와 쓸 연차를 표시하면 남은 연차가 바로 계산됩니다.</p></div>`;
  else if (e.before) h += `<div class="sum"><div class="big">입사 전입니다</div><p>${dfmt(e.H)} 입사 뒤 1개월을 개근하면 첫 연차 1일이 생깁니다.</p></div>`;
  else {
    h += `<div class="sum"><div class="big">남은 연차 <b>${nfmt(e.left)}</b>일</div>
      <p>${dfmtS(e.ps)}–${dfmtS(e.pe)} 기간, ${e.svcText}. 발생 ${nfmt(e.ent)}일${MY.adj ? `${MY.adj > 0 ? ' + ' : ' − '}조정 ${nfmt(Math.abs(MY.adj))}일` : ''}에서 사용 ${nfmt(e.used)}일, 계획 ${nfmt(e.plan)}일을 뺀 값입니다.</p></div>
    <div class="stats">
      <div class="stat"><b>${nfmt(e.total)}</b><span>${e.accrued != null && e.accrued < e.ent ? `받을 연차(현재 ${nfmt(e.accrued)})` : '받은 연차'}</span></div>
      <div class="stat"><b>${nfmt(e.used)}</b><span>사용</span></div>
      <div class="stat"><b>${nfmt(e.plan)}</b><span>계획</span></div>
      <div class="stat"><b>${nfmt(e.left)}</b><span>남음</span></div></div>
    <ul class="why">${e.lines.map(l => `<li>${l}</li>`).join('')}</ul>`;
    for (const w of e.warn) h += `<p class="warn">${w}</p>`;
  }
  h += mineCal();
  if (e && !e.before && e.list.length) {
    const td = todayNum(); const u = e.list.filter(([t]) => t <= td), pl = e.list.filter(([t]) => t > td);
    const fm = ([t, v]) => { const [, m, d] = dparts(t); return `${m}/${d}(${WK[new Date(t).getUTCDay()]})${v === 0.5 ? ' 반차' : ''}`; };
    h += `<div class="brk"><h3>이번 기간에 표시한 연차</h3>
      ${u.length ? `<p class="lv">사용 ${nfmt(e.used)}일: ${u.map(fm).join(', ')}</p>` : ''}
      ${pl.length ? `<p class="lv">계획 <mark>${nfmt(e.plan)}일: ${pl.map(fm).join(', ')}</mark></p>` : ''}</div>`;
  }
  if (e && !e.before && e.upcoming.length) {
    h += `<details class="list"><summary>앞으로 받을 연차</summary><table class="htable"><tbody>${e.upcoming.map(([t, v, l]) => `<tr><td>${dfmtS(t)}</td><td>${nfmt(v)}일</td><td class="k">${l}</td></tr>`).join('')}</tbody></table></details>`;
  }
  const canPlan = e && !e.before && e.left >= 1;
  h += `<div class="actions">${canPlan ? `<button class="btn" id="toPlan">남은 ${Math.floor(e.left)}일로 연차 분배 해 보기</button>` : ''}
    <button class="btn ghost" id="mIcs">내 연차 캘린더 파일</button>
    <button class="btn ghost" id="bkSave">백업 저장</button>
    <label class="btn ghost" for="bkFile">백업 불러오기</label><input type="file" id="bkFile" accept="application/json,.json" hidden>
    <span class="status" id="mstatus" role="status"></span></div>
  <p class="hint">표시한 내용은 이 브라우저에만 저장됩니다. 휴대폰을 바꾸거나 다른 기기에서 쓰려면 백업 파일을 저장해 두었다가 불러오세요.</p>`;
  p.innerHTML = h;
}

function mineStatus(t) { const s = document.getElementById('mstatus'); if (s) { s.textContent = t; setTimeout(() => { if (s.textContent === t) s.textContent = ''; }, 2500); } }
function download(name, text, type) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
function mineICS() {
  const keys = Object.keys(MY.days).sort(); if (!keys.length) { mineStatus('표시한 연차가 없습니다'); return; }
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//golden-holidays//KO', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:내 연차'];
  for (const k of keys) { const t = dnum(k), c = k.replace(/-/g, ''); L.push('BEGIN:VEVENT', `UID:my-${c}@golden-holidays`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${c}`, `DTEND;VALUE=DATE:${dkey(t + DAY).replace(/-/g, '')}`, `SUMMARY:${MY.days[k] === 1 ? '연차' : '반차'}`, 'END:VEVENT'); }
  L.push('END:VCALENDAR');
  download('내연차.ics', L.join('\r\n'), 'text/calendar;charset=utf-8'); mineStatus('캘린더 파일을 저장했습니다');
}

document.addEventListener('click', e => {
  const t = e.target;
  const dc = t.closest('button[data-dkey]');
  if (dc) { const k = dc.dataset.dkey; if (MY.days[k] === MV.mode) delete MY.days[k]; else MY.days[k] = MV.mode; saveMy(); renderMine(); return; }
  const md = t.closest('.seg button[data-mode]'); if (md) { MV.mode = +md.dataset.mode; renderMine(); return; }
  const bs = t.closest('.chip[data-basis]'); if (bs) { MY.basis = bs.dataset.basis; saveMy(); renderMine(); return; }
  if (t.closest('#mPrev')) { MV.m--; if (MV.m < 1) { MV.m = 12; MV.y--; } renderMine(); return; }
  if (t.closest('#mNext')) { MV.m++; if (MV.m > 12) { MV.m = 1; MV.y++; } renderMine(); return; }
  if (t.closest('#toPlan')) {
    const en = entitlement(); const [a, b, c] = dparts(en.pe); const td = todayIdx();
    S.win = { s: Math.max(td + 1, 0), e: Math.min(ix(a, b, c), N - 1) };
    if (S.win.s > S.win.e) S.win = null;
    S.L = Math.max(1, Math.min(25, Math.floor(en.left))); S.useMine = true; showTab('plan'); return;
  }
  if (t.closest('#winOff')) { S.win = null; const ty = new Date().getFullYear(); S.year = Math.max(2027, Math.min(2036, ty)); renderPlan(); save(); return; }
  if (t.closest('#mIcs')) { mineICS(); return; }
  if (t.closest('#bkSave')) { const d = new Date(); download(`내연차_백업_${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}.json`, JSON.stringify({ app: 'golden-holidays', v: 1, ...MY }, null, 1), 'application/json'); mineStatus('백업 파일을 저장했습니다'); return; }
  if (t.closest('#addMine')) {
    let n = 0; for (const br of PLAN.brs) for (const i of br.lv) { const k = `${Y[i]}-${String(M[i]).padStart(2, '0')}-${String(D[i]).padStart(2, '0')}`; if (!MY.days[k]) { MY.days[k] = 1; n++; } else if (MY.days[k] === 0.5) { MY.days[k] = 1; n += 0.5; } }
    saveMy(); const first = PLAN.brs.find(b => b.lv.length); if (first) { MV.y = Y[first.lv[0]]; MV.m = M[first.lv[0]]; }
    showTab('mine'); renderMine(n ? `연차 분배 결과 ${nfmt(n)}일을 내 달력에 계획으로 담았습니다.` : '이미 모두 담겨 있습니다.'); return;
  }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'hire') { MY.hire = DKEY.test(t.value) ? t.value : ''; saveMy(); renderMine(); }
  else if (t.id === 'adj') { MY = sanitizeMy({ ...MY, adj: t.value }); saveMy(); renderMine(); }
  else if (t.id === 'useMine') { S.useMine = t.checked; renderPlan(); save(); }
  else if (t.id === 'bkFile' && t.files && t.files[0]) {
    t.files[0].text().then(txt => {
      const o = sanitizeMy(JSON.parse(txt));
      if (!o.hire && !Object.keys(o.days).length) throw new Error('empty');
      if (Object.keys(MY.days).length && !confirm('불러오면 지금 표시한 내용이 백업 파일 내용으로 바뀝니다. 계속할까요?')) return;
      MY = o; saveMy(); renderMine('백업을 불러왔습니다.');
    }).catch(() => renderMine('백업 파일을 읽지 못했습니다. 이 앱에서 저장한 .json 파일인지 확인하세요.'));
  }
});

/* ---------- 상태·이벤트 ---------- */
function save() {
  try { localStorage.setItem('gh-settings', JSON.stringify({ L: S.L, ML: S.ML, C: S.C, elec: S.elec })); } catch (e) {}
  const q = `tab=${S.tab}&y=${S.year}&k=${S.k}&L=${S.L}&ML=${S.ML}&C=${S.C}&e=${S.elec ? 1 : 0}`;
  try { history.replaceState(null, '', '#' + q); } catch (e) {}
}
function load() {
  try { const o = JSON.parse(localStorage.getItem('gh-settings') || '{}'); Object.assign(S, pick(o)); } catch (e) {}
  const h = new URLSearchParams(location.hash.slice(1));
  const num = (k, lo, hi) => { const v = +h.get(k); return h.has(k) && v >= lo && v <= hi ? v : null; };
  if (['map', 'year', 'plan', 'mine'].includes(h.get('tab'))) S.tab = h.get('tab');
  const yy = num('y', 2027, 2036); if (yy) S.year = yy;
  const kk = num('k', 0, 2); if (kk != null) S.k = kk;
  const L = num('L', 1, 25); if (L) S.L = L;
  const ML = num('ML', 3, 9); if (ML) S.ML = ML;
  const C = num('C', 1, 10); if (C) S.C = C;
  if (h.has('e')) S.elec = h.get('e') !== '0';
}
function pick(o) { const r = {}; if (o.L >= 1 && o.L <= 25) r.L = o.L; if ([3, 4, 5, 7, 9].includes(o.ML)) r.ML = o.ML; if ([1, 2, 3, 5, 10].includes(o.C)) r.C = o.C; if (typeof o.elec === 'boolean') r.elec = o.elec; return r; }

function showTab(t) {
  S.tab = t;
  for (const b of document.querySelectorAll('.tabs button')) b.setAttribute('aria-selected', b.dataset.tab === t);
  for (const id of ['map', 'year', 'plan', 'mine']) document.getElementById('p-' + id).hidden = id !== t;
  ({ map: renderMap, year: renderYear, plan: renderPlan, mine: () => renderMine() })[t]();
  save();
}
function renderAll() { renderHero(); showTab(S.tab); }

document.querySelector('.tabs').addEventListener('click', e => { const b = e.target.closest('button[data-tab]'); if (b) showTab(b.dataset.tab); });
document.getElementById('elec').addEventListener('change', e => { S.elec = e.target.checked; rebuild(); renderAll(); });
document.addEventListener('click', e => {
  const t = e.target;
  const kb = t.closest('.seg button[data-k]'); if (kb) { S.k = +kb.dataset.k; for (const k in cardSel) delete cardSel[k]; renderMap(); save(); return; }
  const cell = t.closest('.cell[data-y], .rank button[data-y]');
  if (cell) { S.sel = { y: +cell.dataset.y, m: +cell.dataset.m }; delete cardSel[S.sel.y * 100 + S.sel.m]; renderMap(); const d = document.getElementById('mapDetail'); if (d && cell.closest('.rank')) d.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' }); return; }
  const row = t.closest('.mcard .row');
  if (row) { const card = row.closest('.mcard'); const key = +card.dataset.key; cardSel[key] = +row.dataset.i; card.outerHTML = monthCard(Math.floor(key / 100), key % 100, !!card.closest('#mapDetail')); return; }
  const yc = t.closest('.chip[data-year]'); if (yc) { S.year = +yc.dataset.year; S.win = null; (S.tab === 'plan' ? renderPlan : renderYear)(); save(); return; }
  const ml = t.closest('.chip[data-ml]'); if (ml) { S.ML = +ml.dataset.ml; renderPlan(); save(); return; }
  const cc = t.closest('.chip[data-c]'); if (cc) { S.C = +cc.dataset.c; renderPlan(); save(); return; }
  if (t.closest('#ics')) { downloadICS(); return; }
  if (t.closest('#copy')) { copyPlan(); return; }
});
document.addEventListener('input', e => {
  if (e.target.id === 'L') { S.L = +e.target.value; document.getElementById('Lout').textContent = S.L + '일'; renderPlanOut(); save(); }
});

load();
loadMy();
document.getElementById('elec').checked = S.elec;
rebuild();
renderAll();

/* ---------- PWA: 설치 안내·오프라인 ---------- */
(() => {
  const bar = document.getElementById('install');
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const dismissed = () => { try { return localStorage.getItem('gh-install-dismissed') === '1'; } catch (e) { return false; } };
  const hide = () => { bar.hidden = true; };
  let prompt = null;
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault(); prompt = e;
    if (!standalone && !dismissed()) { document.getElementById('installBtn').hidden = false; bar.hidden = false; }
  });
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (isIOS && !standalone && !dismissed()) {
    document.getElementById('installText').textContent = 'Safari 아래쪽 공유 버튼을 누르고 \'홈 화면에 추가\'를 고르면 앱처럼 쓸 수 있습니다.';
    document.getElementById('installBtn').hidden = true; bar.hidden = false;
  }
  document.getElementById('installBtn').addEventListener('click', async () => {
    if (!prompt) return;
    prompt.prompt();
    try { await prompt.userChoice; } catch (e) {}
    prompt = null; hide();
  });
  document.getElementById('installClose').addEventListener('click', () => {
    hide(); try { localStorage.setItem('gh-install-dismissed', '1'); } catch (e) {}
  });
  window.addEventListener('appinstalled', hide);
  window.addEventListener('hashchange', () => {
    const t = new URLSearchParams(location.hash.slice(1)).get('tab');
    if (['map', 'year', 'plan', 'mine'].includes(t) && t !== S.tab) showTab(t);
  });
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
})();