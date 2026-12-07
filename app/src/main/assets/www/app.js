(() => {
'use strict';
const $ = s => document.querySelector(s);
const Native = window.Android || null;
const WD = ['일','월','화','수','목','금','토'];
const pad2 = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad2(d.getMonth()+1)}-${pad2(d.getDate())}`;
const fmtNum = (n, max = 2) => Number(n).toLocaleString('ko-KR', {minimumFractionDigits: 0, maximumFractionDigits: max});

function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 1800);
}
let dialogCb = null;
function confirmDialog(msg, onYes) {
  $('#dialog-msg').textContent = msg; dialogCb = onYes; $('#dialog').classList.add('show');
}
function closeDialog() { $('#dialog').classList.remove('show'); dialogCb = null; }
$('#dialog-no').onclick = closeDialog;
$('#dialog').onclick = e => { if (e.target.id === 'dialog') closeDialog(); };
$('#dialog-yes').onclick = () => { const cb = dialogCb; closeDialog(); cb && cb(); };

const store = {
  get(k, def) { try { const v = localStorage.getItem(k); return v == null ? def : JSON.parse(v); } catch (e) { return def; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};

/* ---------- 탭 ---------- */
let curTab = 'cal';
function showTab(p) {
  curTab = p;
  document.querySelectorAll('.page').forEach(el => el.classList.toggle('active', el.id === 'page-' + p));
  document.querySelectorAll('#tabbar button').forEach((b, i) => { b.classList.toggle('on', b.dataset.p === p); if (b.dataset.p === p) $('#tab-ind').style.left = (i * 25 + 3.5) + '%'; });
  if (p === 'alarm') renderAlarms();
  if (p === 'fx') fxStart(); else fxStop();
  if (p === 'cal') renderCal();
}
document.querySelectorAll('#tabbar button').forEach(b => b.onclick = () => showTab(b.dataset.p));

/* ---------- 달력 ---------- */
const today0 = () => { const d = new Date(); d.setHours(0,0,0,0); return d; };
let calY, calM, calSel;
(function initCal() { const t = today0(); calY = t.getFullYear(); calM = t.getMonth(); calSel = t; })();

function lunarOf(d) {
  const L = window.LUNAR_MONTHS || []; const key = ymd(d);
  let lo = 0, hi = L.length - 1, idx = -1;
  while (lo <= hi) { const mid = (lo + hi) >> 1; if (L[mid][0] <= key) { idx = mid; lo = mid + 1; } else hi = mid - 1; }
  if (idx < 0) return null;
  const [s, m, leap] = L[idx]; const sd = new Date(s + 'T00:00:00');
  const day = Math.round((d - sd) / 864e5) + 1;
  return {m, d: day, leap: !!leap};
}
function holidaysOf(d) {
  const k = ymd(d); const out = [];
  (window.KR_HOLIDAYS[k] || []).forEach(n => out.push({n, red: true}));
  (window.KR_NATIONAL_ONLY[k] || []).forEach(n => out.push({n, red: false}));
  return out;
}
function renderCal() {
  const t = today0();
  $('#today-badge').textContent = t.getDate();
  $('#cal-ym').textContent = `${calY}년 ${calM + 1}월`;
  const first = new Date(calY, calM, 1);
  const start = new Date(calY, calM, 1 - first.getDay());
  const days = new Date(calY, calM + 1, 0).getDate();
  const rows = Math.ceil((first.getDay() + days) / 7);
  const g = $('#cal-grid'); g.innerHTML = '';
  g.style.gridTemplateRows = `repeat(${rows},1fr)`;
  for (let i = 0; i < rows * 7; i++) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    const hs = holidaysOf(d); const red = hs.some(h => h.red);
    const c = document.createElement('div');
    c.className = 'cell' + (d.getMonth() !== calM ? ' other' : '') + (+d === +t ? ' today' : '') + (calSel && +d === +calSel ? ' sel' : '');
    const wd = d.getDay();
    const col = red || wd === 0 ? 'sun' : wd === 6 ? 'sat' : '';
    let html = `<div class="num ${col}">${d.getDate()}</div>`;
    if (wd === 0) { const l = lunarOf(d); if (l) html += `<div class="lunar">${l.m}.${l.d}</div>`; }
    hs.forEach(h => { html += `<div class="tag${h.red ? '' : ' nat'}">${/대체/.test(h.n) ? '대체휴일' : h.n}</div>`; });
    c.innerHTML = html;
    c.onclick = () => {
      calSel = d;
      if (d.getMonth() !== calM) { calY = d.getFullYear(); calM = d.getMonth(); }
      renderCal();
    };
    g.appendChild(c);
  }
  renderCalInfo();
}
function renderCalInfo() {
  const d = calSel || today0(); const l = lunarOf(d); const hs = holidaysOf(d);
  const diff = Math.round((d - today0()) / 864e5);
  let right;
  if (hs.length) right = `<div class="h${hs.every(h => !h.red) ? ' nat' : ''}">${hs.map(h => h.n).join('<br>')}</div>`;
  else right = `<div class="dd">${diff === 0 ? '오늘' : diff > 0 ? diff + '일 후' : -diff + '일 전'}</div>`;
  let pill;
  if (hs.length) pill = `<div class="pill${hs.every(h => !h.red) ? ' nat' : ''}">${hs.map(h => h.n).join(' · ')}</div>`;
  else pill = `<div class="pill dd">${diff === 0 ? '오늘' : diff > 0 ? diff + '일 후' : -diff + '일 전'}</div>`;
  const ico = '<svg class="ci-ico" viewBox="0 0 24 24"><rect x="3" y="4.5" width="15" height="15" rx="3"/><path d="M3 9h15M7 2.5v4M14 2.5v4"/><circle cx="17.5" cy="17.5" r="4.2" fill="#fff"/><path d="M17.5 15.6v2l1.3 1"/></svg>';
  const sub = hs.length ? hs.map(h => h.n).join(', ') + (l ? ` · 음력 ${l.leap ? '윤' : ''}${l.m}.${l.d}` : '') : (l ? `음력 ${l.leap ? '윤' : ''}${l.m}월 ${l.d}일` : '');
  $('#cal-info').innerHTML = `${ico}<div><div class="d">${d.getMonth()+1}월 ${d.getDate()}일 (${WD[d.getDay()]})</div><div class="l">${sub}</div></div>${pill}`;
}
function moveMonth(n) { calM += n; if (calM < 0) { calM = 11; calY--; } if (calM > 11) { calM = 0; calY++; } renderCal(); }
$('#cal-prev').onclick = () => moveMonth(-1);
$('#cal-next').onclick = () => moveMonth(1);
let ymY;
function renderYM() {
  $('#ym-y').textContent = ymY + '년';
  $('#ym-months').innerHTML = Array.from({length: 12}, (_, i) => `<button data-m="${i}" class="${ymY === calY && i === calM ? 'on' : ''}">${i + 1}월</button>`).join('');
  $('#ym-months').querySelectorAll('button').forEach(b => b.onclick = () => { calY = ymY; calM = +b.dataset.m; closeYM(); renderCal(); });
}
function closeYM() { $('#ym-picker').classList.remove('show'); }
$('#cal-title').onclick = () => { ymY = calY; renderYM(); $('#ym-picker').classList.add('show'); };
$('#ym-prev').onclick = () => { ymY--; renderYM(); };
$('#ym-next').onclick = () => { ymY++; renderYM(); };
$('#ym-picker').onclick = e => { if (e.target.id === 'ym-picker') closeYM(); };
$('#cal-today').onclick = () => { const t = today0(); calY = t.getFullYear(); calM = t.getMonth(); calSel = t; renderCal(); };
(() => {
  const g = $('#cal-grid'); let sx = 0, sy = 0, tracking = false;
  g.addEventListener('touchstart', e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; tracking = true; }, {passive: true});
  g.addEventListener('touchend', e => {
    if (!tracking) return; tracking = false;
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) moveMonth(dx < 0 ? 1 : -1);
    else if (Math.abs(dy) > 60 && Math.abs(dy) > Math.abs(dx) * 1.3) moveMonth(dy < 0 ? 1 : -1);
  });
  g.addEventListener('wheel', e => { if (Math.abs(e.deltaY) > 20) moveMonth(e.deltaY > 0 ? 1 : -1); }, {passive: true});
})();

/* ---------- 알람 ---------- */
let alarms = [];
function loadAlarms() {
  try { alarms = Native ? JSON.parse(Native.getAlarms() || '[]') : store.get('alarms', []); } catch (e) { alarms = []; }
}
function saveAlarms() {
  if (Native) Native.saveAlarms(JSON.stringify(alarms)); else store.set('alarms', alarms);
}
function nextFire(a, from = new Date()) {
  const rep = a.days && a.days.some(Boolean);
  for (let i = 0; i < 8; i++) {
    const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i, a.h, a.m, 0, 0);
    if (d <= from) continue;
    if (!rep || a.days[d.getDay()]) return d;
  }
  return null;
}
function apText(h) { return h < 12 ? '오전' : '오후'; }
function h12(h) { const x = h % 12; return x === 0 ? 12 : x; }
function untilText(ms) {
  const mins = Math.ceil(ms / 60000); const d = Math.floor(mins / 1440), h = Math.floor(mins % 1440 / 60), m = mins % 60;
  if (d) return `${d}일 ${h}시간 후`;
  if (h) return `${h}시간 ${m}분 후`;
  return `${m}분 후`;
}
function dayLabel(d) {
  const t = today0(); const dd = new Date(d); dd.setHours(0,0,0,0);
  const diff = Math.round((dd - t) / 864e5);
  const base = `${d.getMonth()+1}월 ${d.getDate()}일 (${WD[d.getDay()]})`;
  return diff === 0 ? '오늘 ' + base : diff === 1 ? '내일 ' + base : base;
}
let selecting = false; const picked = new Set();
function renderAlarms() {
  const list = $('#alarm-list');
  alarms.sort((a, b) => (a.h * 60 + a.m) - (b.h * 60 + b.m));
  const now = new Date();
  let best = null;
  alarms.forEach(a => { if (a.on) { const f = nextFire(a, now); if (f && (!best || f < best)) best = f; } });
  if (best) {
    $('#alarm-next').innerHTML = untilText(best - now).replace(/(\d+(일|시간|분))/g, '<em>$1</em>') + '에\n알람이 울립니다';
    $('#alarm-next-sub').innerHTML = '<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4M9 15l2 2 4-4"/></svg>' + `${best.getMonth()+1}월 ${best.getDate()}일 (${WD[best.getDay()]}) ${apText(best.getHours())} ${h12(best.getHours())}:${pad2(best.getMinutes())}`;
  } else { $('#alarm-next').textContent = '켜진 알람이\n없습니다'; $('#alarm-next-sub').innerHTML = ''; }
  list.classList.toggle('selecting', selecting);
  $('#select-bar').classList.toggle('show', selecting);
  $('#sel-count').textContent = picked.size + '개 선택됨';
  list.innerHTML = alarms.length ? '' : '<div class="empty">+ 버튼을 눌러 알람을 추가하세요</div>';
  alarms.forEach(a => {
    const rep = a.days && a.days.some(Boolean);
    const c = document.createElement('div');
    c.className = 'acard' + (a.on ? '' : ' off') + (picked.has(a.id) ? ' picked' : '');
    let right;
    if (rep) right = '<div class="days">' + WD.map((w, i) => `<b class="${a.days[i] ? 'on' : ''}${i === 0 ? ' s' : ''}">${w}</b>`).join('') + '</div>';
    else { const f = nextFire(a, now); right = `<div class="days once">${f ? `${f.getMonth()+1}월 ${f.getDate()}일 (${WD[f.getDay()]})` : ''}</div>`; }
    c.innerHTML = `<div class="chk"></div><div class="main">${a.label ? `<div class="lbl"><svg viewBox="0 0 24 24"><path d="M6 16V11a6 6 0 0112 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 004 0"/></svg>${esc(a.label)}</div>` : ''}<div class="row"><span class="ap">${apText(a.h)}</span><span class="hm">${h12(a.h)}:${pad2(a.m)}</span>${right}</div></div><label class="switch"><input type="checkbox" ${a.on ? 'checked' : ''}><i></i></label>`;
    const sw = c.querySelector('input');
    c.querySelector('.switch').onclick = e => e.stopPropagation();
    sw.onchange = () => {
      a.on = sw.checked; saveAlarms(); renderAlarms();
      if (a.on) { const f = nextFire(a); f && toast(untilText(f - new Date()) + '에 알람이 울립니다'); }
    };
    let lp = null, moved = false;
    c.addEventListener('touchstart', () => { moved = false; lp = setTimeout(() => { lp = null; if (!selecting) { selecting = true; picked.clear(); picked.add(a.id); renderAlarms(); } }, 550); }, {passive: true});
    c.addEventListener('touchmove', () => { moved = true; clearTimeout(lp); }, {passive: true});
    c.addEventListener('touchend', () => clearTimeout(lp));
    c.addEventListener('contextmenu', e => e.preventDefault());
    c.onclick = () => {
      if (moved) return;
      if (selecting) { picked.has(a.id) ? picked.delete(a.id) : picked.add(a.id); renderAlarms(); }
      else openEditor(a);
    };
    list.appendChild(c);
  });
}
function esc(s) { return String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }
function exitSelect() { selecting = false; picked.clear(); renderAlarms(); }
$('#alarm-select').onclick = () => { if (!alarms.length) return toast('알람이 없습니다'); selecting = !selecting; picked.clear(); renderAlarms(); };
$('#sel-all').onclick = () => { if (picked.size === alarms.length) picked.clear(); else alarms.forEach(a => picked.add(a.id)); renderAlarms(); };
$('#sel-del').onclick = () => {
  if (!picked.size) return;
  confirmDialog(`알람 ${picked.size}개를 삭제할까요?`, () => { alarms = alarms.filter(a => !picked.has(a.id)); saveAlarms(); exitSelect(); toast('삭제했습니다'); });
};
$('#alarm-add').onclick = () => openEditor(null);

// 휠 피커
function buildWheel(el, items, onChange) {
  const IH = 70;
  el.innerHTML = `<div class="pad" style="height:${IH}px"></div>` + items.map(x => `<div>${x}</div>`).join('') + `<div class="pad" style="height:${IH}px"></div>`;
  let t = null;
  const get = () => Math.max(0, Math.min(items.length - 1, Math.round(el.scrollTop / IH)));
  const mark = () => { const g = get(); el.querySelectorAll('div:not(.pad)').forEach((d, i) => d.classList.toggle('cur', i === g)); };
  el.onscroll = () => { mark(); clearTimeout(t); t = setTimeout(onChange, 80); };
  return { get, set: i => { el.scrollTop = i * IH; mark(); } };
}
const HOURS = Array.from({length: 12}, (_, i) => i + 1);
const MINS = Array.from({length: 60}, (_, i) => pad2(i));
let wAp, wH, wM, editing = null, edDays = [0,0,0,0,0,0,0];
function edValue() { const ap = wAp.get(), h = HOURS[wH.get()] % 12 + (ap ? 12 : 0); return {h, m: wM.get()}; }
function updateWhen() {
  const {h, m} = edValue();
  const tmp = {h, m, days: edDays};
  const f = nextFire(tmp);
  const rep = edDays.some(Boolean);
  $('#ed-when').innerHTML = f ? (rep ? '매주 <em>' + WD.filter((_, i) => edDays[i]).join(', ') + '</em> · ' : dayLabel(f) + ' · ') + untilText(f - new Date()) : '';
}
function renderDays() {
  $('#ed-days').innerHTML = WD.map((w, i) => `<button data-i="${i}" class="${edDays[i] ? 'on' : ''}${i === 0 ? ' s' : i === 6 ? ' t' : ''}">${w}</button>`).join('');
  $('#ed-days').querySelectorAll('button').forEach(b => b.onclick = () => { edDays[b.dataset.i] = edDays[b.dataset.i] ? 0 : 1; renderDays(); updateWhen(); });
}
function openEditor(a) {
  editing = a;
  $('#ed-title').textContent = a ? '알람 수정' : '알람 추가';
  const now = new Date();
  const h = a ? a.h : (now.getHours() + 1) % 24, m = a ? a.m : 0;
  edDays = a ? a.days.slice() : [0,0,0,0,0,0,0];
  $('#ed-label').value = a ? a.label || '' : '';
  $('#ed-sound').checked = a ? a.sound !== false : true;
  $('#ed-vib').checked = a ? a.vib !== false : true;
  $('#ed-snooze').checked = a ? a.snooze !== false : true;
  $('#alarm-editor').classList.add('show');
  wAp = buildWheel($('#w-ampm'), ['오전', '오후'], updateWhen);
  wH = buildWheel($('#w-hour'), HOURS, updateWhen);
  wM = buildWheel($('#w-min'), MINS, updateWhen);
  requestAnimationFrame(() => { wAp.set(h >= 12 ? 1 : 0); wH.set(h12(h) - 1); wM.set(m); renderDays(); updateWhen(); });
}
function closeEditor() { $('#alarm-editor').classList.remove('show'); editing = null; $('#ed-label').blur(); }
$('#ed-cancel').onclick = closeEditor;
$('#ed-back').onclick = closeEditor;
$('#ed-save').onclick = () => {
  const {h, m} = edValue();
  const data = {h, m, days: edDays.slice(), label: $('#ed-label').value.trim(), on: true,
    sound: $('#ed-sound').checked, vib: $('#ed-vib').checked, snooze: $('#ed-snooze').checked};
  if (editing) Object.assign(editing, data);
  else alarms.push(Object.assign({id: Date.now()}, data));
  saveAlarms(); closeEditor(); renderAlarms();
  const f = nextFire(data); f && toast(untilText(f - new Date()) + '에 알람이 울립니다');
};
setInterval(() => { if (curTab === 'alarm' && !selecting) renderAlarms(); }, 30000);

/* ---------- 계산기 ---------- */
let expr = '';
let justEvaluated = false;
const KEYS = [
  ['C','fn','C'],['( )','fn','()'],['%','fn','%'],['÷','op','÷'],
  ['7','','7'],['8','','8'],['9','','9'],['×','op','×'],
  ['4','','4'],['5','','5'],['6','','6'],['−','op','−'],
  ['1','','1'],['2','','2'],['3','','3'],['+','op','+'],
  ['+/−','sm','neg'],['0','','0'],['.','','.'],['=','eq','=']
];
const pad = $('#calc-pad');
KEYS.forEach(([t, cls, v]) => {
  const b = document.createElement('button'); b.className = 'key ' + cls; b.textContent = t;
  b.onclick = () => calcKey(v); pad.appendChild(b);
});
const isOp = c => '+−×÷'.includes(c);
function lastNumSpan() { const m = expr.match(/(\d*\.?\d+|\d+\.)$/); return m ? m[0] : ''; }
function calcKey(v) {
  if (justEvaluated && /[\d.]/.test(v)) expr = '';
  justEvaluated = false;
  const last = expr.slice(-1);
  if (v === 'C') expr = '';
  else if (/\d/.test(v)) {
    const n = lastNumSpan();
    if (n === '0') expr = expr.slice(0, -1);
    if (n.replace('.', '').length >= 15) return toast('최대 15자리까지 입력할 수 있습니다');
    if (last === ')' || last === '%') expr += '×';
    expr += v;
  } else if (v === '.') {
    const n = lastNumSpan();
    if (n.includes('.')) return;
    if (!n) { if (last === ')' || last === '%') expr += '×'; expr += '0'; }
    expr += '.';
  } else if (isOp(v)) {
    if (!expr) { if (v === '−') expr = '(−'; return render(); }
    if (last === '(') { if (v === '−') expr += '−'; return render(); }
    if (isOp(last)) expr = expr.slice(0, -1);
    if (last === '.') expr = expr.slice(0, -1);
    expr += v;
  } else if (v === '%') {
    if (/[\d)]/.test(last)) expr += '%';
  } else if (v === '()') {
    const open = (expr.match(/\(/g) || []).length - (expr.match(/\)/g) || []).length;
    if (!expr || isOp(last) || last === '(') expr += '(';
    else if (open > 0) expr += ')';
    else expr += '×(';
  } else if (v === 'neg') {
    const n = lastNumSpan();
    if (!n) { expr += '(−'; }
    else {
      const before = expr.slice(0, expr.length - n.length);
      if (before.endsWith('(−')) expr = before.slice(0, -2) + n;
      else expr = before + '(−' + n;
    }
  } else if (v === 'back') {
    expr = expr.slice(0, -1);
  } else if (v === '=') {
    const r = evaluate(expr);
    if (r == null) return toast('올바른 수식이 아닙니다');
    if (!isFinite(r)) return toast('0으로 나눌 수 없습니다');
    const hist = store.get('calcHist', []);
    hist.unshift({e: prettyExpr(expr, true), r: fmtResult(r)}); store.set('calcHist', hist.slice(0, 100));
    expr = numToExpr(r); justEvaluated = true;
  }
  render();
}
function numToExpr(r) { const s = fmtRaw(r); return s.startsWith('-') ? '(−' + s.slice(1) : s; }
function fmtRaw(r) {
  if (Math.abs(r) < 1e-12) r = 0;
  let s = String(parseFloat(r.toPrecision(15)));
  if (s.includes('e')) s = r.toPrecision(10).replace(/\.?0+e/, 'e');
  return s;
}
function fmtResult(r) {
  const s = fmtRaw(r); if (s.includes('e')) return s;
  const [i, f] = s.split('.');
  return Number(i).toLocaleString('en-US') .replace(/^-?/, m => m) + (f ? '.' + f : '');
}
function prettyExpr(e, plain) {
  return e.replace(/\d+(\.\d*)?/g, m => { const [i, f] = m.split('.'); return Number(i).toLocaleString('en-US') + (f !== undefined ? '.' + f : ''); })
    .replace(/[+−×÷]/g, m => plain ? ` ${m} ` : `<span class="op">${m}</span>`);
}
function evaluate(e) {
  if (!e) return null;
  let s = e;
  const open = (s.match(/\(/g) || []).length - (s.match(/\)/g) || []).length;
  if (open > 0) s += ')'.repeat(open);
  while (s && (isOp(s.slice(-1)) || s.slice(-1) === '(' )) s = s.slice(0, -1);
  const toks = s.match(/\d*\.?\d+|\d+\.|[+−×÷()%]/g); if (!toks) return null;
  let p = 0;
  const peek = () => toks[p], next = () => toks[p++];
  function primary() {
    let t = next(), v;
    if (t === '(') { v = add(); if (next() !== ')') throw 0; }
    else if (t === '−') v = -primary();
    else if (t !== undefined && /\d|\./.test(t)) v = parseFloat(t);
    else throw 0;
    while (peek() === '%') { next(); v /= 100; }
    return v;
  }
  function mul() { let v = primary(); while (peek() === '×' || peek() === '÷') { const o = next(), r = primary(); v = o === '×' ? v * r : v / r; } return v; }
  function add() {
    let v = mul();
    while (peek() === '+' || peek() === '−') {
      const o = next(); const pctStart = p; let r = mul();
      // a + b% → a + a×b%
      if (toks[p - 1] === '%' && p - pctStart === 2) r = v * r;
      v = o === '+' ? v + r : v - r;
    }
    return v;
  }
  try { const v = add(); if (p !== toks.length) return null; return v; } catch (x) { return null; }
}
function render() {
  const ex = $('#calc-expr'); ex.innerHTML = prettyExpr(expr) || '<span style="color:var(--faint)">0</span>';
  ex.classList.toggle('sm', expr.length > 12);
  const r = /[+−×÷%]/.test(expr.replace(/^\(−/, '')) ? evaluate(expr) : null;
  $('#calc-preview').textContent = r != null && isFinite(r) && !justEvaluated ? fmtResult(r) : '';
}
$('#calc-back').onclick = () => { justEvaluated = false; calcKey('back'); };
function renderHist() {
  const h = store.get('calcHist', []);
  $('#hist-list').innerHTML = h.length ? h.map((x, i) => `<div class="hist-item" data-i="${i}"><div class="e">${x.e}</div><div class="r">= ${x.r}</div></div>`).join('') : '<div class="empty">계산 기록이 없습니다</div>';
  $('#hist-list').querySelectorAll('.hist-item').forEach(el => el.onclick = () => {
    expr = numToExpr(parseFloat(h[el.dataset.i].r.replace(/,/g, ''))); justEvaluated = true; closeHist(); render();
  });
}
function openHist() {
  const pr = $('#calc-pad').getBoundingClientRect(), pg = $('#page-calc').getBoundingClientRect();
  $('#calc-history').style.bottom = (pg.bottom - pr.top) + 'px';
  renderHist(); $('#calc-history').classList.add('show');
}
function closeHist() { $('#calc-history').classList.remove('show'); }
$('#calc-hist-btn').onclick = () => $('#calc-history').classList.contains('show') ? closeHist() : openHist();
$('#hist-clear').onclick = () => { store.set('calcHist', []); renderHist(); };
$('#calc-fx-btn').onclick = () => {
  if (!fx.price) { fxQuote(); return toast('환율 정보를 불러오는 중입니다'); }
  const v = evaluate(expr); if (v == null) return toast('달러 금액을 입력하세요');
  const r = v * fx.price;
  expr = numToExpr(Math.round(r * 100) / 100); justEvaluated = true; render();
  toast(`$${fmtNum(v)} → ₩${fmtNum(r, 0)} (1$=${fmtNum(fx.price)}원)`);
};
render();

/* ---------- 환율 ---------- */
const fx = {price: store.get('fxPrice', 0), prev: 0, range: '1d', timer: null, cache: {}};
const RANGES = {'1d': '5m', '5d': '30m', '1mo': '60m', '3mo': '1d', '1y': '1d', '5y': '1wk'};
const httpCbs = {}; let httpSeq = 0;
window.__http = (id, ok, body) => { const cb = httpCbs[id]; delete httpCbs[id]; cb && cb(ok, body); };
function httpGet(url) {
  return new Promise((res, rej) => {
    if (Native && Native.httpGet) {
      const id = ++httpSeq;
      httpCbs[id] = (ok, body) => ok ? res(body) : rej(body);
      Native.httpGet(url, id);
    } else fetch(url).then(r => r.ok ? r.text() : Promise.reject(r.status)).then(res, rej);
  });
}
const yUrl = (range, interval) => `https://query1.finance.yahoo.com/v8/finance/chart/KRW=X?range=${range}&interval=${interval}&includePrePost=false`;
async function yahoo(range) {
  const j = JSON.parse(await httpGet(yUrl(range, RANGES[range])));
  const r = j.chart.result[0];
  const q = r.indicators.quote[0];
  const pts = [];
  (r.timestamp || []).forEach((t, i) => { const v = q.close[i]; if (v != null && v > 0) pts.push([t * 1000, v]); });
  return {meta: r.meta, pts};
}
function kst(ms, withDate = true, withYear = false) {
  const o = {timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hour12: false};
  if (withDate) { o.month = 'numeric'; o.day = 'numeric'; }
  if (withYear) { o.year = 'numeric'; delete o.hour; delete o.minute; }
  return new Intl.DateTimeFormat('ko-KR', o).format(new Date(ms));
}
async function fxQuote() {
  try {
    const d = await yahoo('1d');
    fx.cache['1d'] = {t: Date.now(), d};
    fx.price = d.meta.regularMarketPrice; fx.prev = d.meta.chartPreviousClose || d.meta.previousClose;
    fx.time = d.meta.regularMarketTime * 1000;
    store.set('fxPrice', fx.price);
    $('#fx-live').classList.remove('err');
    renderFxHead();
    if (fx.range === '1d') drawChart(d);
    syncConv('usd');
  } catch (e) {
    $('#fx-live').classList.add('err');
    if (!fx.price) $('#fx-time').textContent = '환율을 불러오지 못했습니다. 인터넷 연결을 확인하세요.';
  }
}
function renderFxHead() {
  $('#fx-price').innerHTML = fmtNum(fx.price) + '<small>원</small>';
  if (fx.prev) {
    const ch = fx.price - fx.prev, pct = ch / fx.prev * 100;
    const el = $('#fx-change'); el.className = 'fx-change ' + (ch > 0 ? 'up' : ch < 0 ? 'down' : '');
    el.textContent = `${ch > 0 ? '▲' : ch < 0 ? '▼' : ''} ${fmtNum(Math.abs(ch))} (${pct > 0 ? '+' : ''}${pct.toFixed(2)}%)  전일 대비`;
  }
  if (fx.time) $('#fx-time').textContent = kst(fx.time) + ' 기준 (한국시간)';
}
async function fxRange(r) {
  fx.range = r;
  document.querySelectorAll('#fx-ranges button').forEach(b => b.classList.toggle('on', b.dataset.r === r));
  const c = fx.cache[r];
  if (c && Date.now() - c.t < 5 * 60e3) return drawChart(c.d);
  try { const d = await yahoo(r); fx.cache[r] = {t: Date.now(), d}; if (fx.range === r) drawChart(d); }
  catch (e) { toast('차트를 불러오지 못했습니다'); }
}
document.querySelectorAll('#fx-ranges button').forEach(b => b.onclick = () => fxRange(b.dataset.r));
let chartData = null;
function drawChart(d) {
  chartData = d;
  const svg = $('#fx-chart'); const W = svg.clientWidth || 360, H = svg.clientHeight || 200;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const pts = d.pts; if (pts.length < 2) { svg.innerHTML = ''; return; }
  const vals = pts.map(p => p[1]);
  let mn = Math.min(...vals), mx = Math.max(...vals);
  const base = fx.range === '1d' ? fx.prev : null;
  if (base) { mn = Math.min(mn, base); mx = Math.max(mx, base); }
  const padv = (mx - mn) * 0.12 || 1; mn -= padv; mx += padv;
  const L = 16, R = 16, T = 30, B = 22;
  const X = i => L + (W - L - R) * i / (pts.length - 1);
  const Y = v => T + (H - T - B) * (1 - (v - mn) / (mx - mn));
  const up = vals[vals.length - 1] >= (base || vals[0]);
  const col = getComputedStyle(document.documentElement).getPropertyValue(up ? '--up' : '--down').trim();
  let line = pts.map((p, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(p[1]).toFixed(1)}`).join('');
  const area = line + `L${X(pts.length - 1)},${H - B}L${L},${H - B}Z`;
  const hiI = vals.indexOf(Math.max(...vals)), loI = vals.indexOf(Math.min(...vals));
  const lbl = (i, v, above) => {
    const x = Math.max(L + 24, Math.min(W - R - 24, X(i)));
    return `<text x="${x}" y="${Y(v) + (above ? -8 : 16)}" text-anchor="middle" font-size="11" font-weight="700" fill="var(--sub)">${fmtNum(v)}</text>`;
  };
  const fmtAxis = ms => fx.range === '1d' ? kst(ms, false) : fx.range === '5y' || fx.range === '1y' ? kst(ms, false, true) : kst(ms, true).split(' ').slice(0, 2).join(' ');
  svg.innerHTML = `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".22"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient></defs>
    ${base ? `<line x1="${L}" x2="${W - R}" y1="${Y(base)}" y2="${Y(base)}" stroke="var(--faint)" stroke-dasharray="3 4" stroke-width="1"/>` : ''}
    <path d="${area}" fill="url(#g)" stroke="none"/>
    <path d="${line}" stroke="${col}" stroke-width="2.2" fill="none"/>
    ${lbl(hiI, vals[hiI], true)}${lbl(loI, vals[loI], false)}
    <circle cx="${X(pts.length - 1)}" cy="${Y(vals[vals.length - 1])}" r="4" fill="${col}"/>
    <text x="${L}" y="${H - 5}" font-size="11" fill="var(--faint)">${fmtAxis(pts[0][0])}</text>
    <text x="${W - R}" y="${H - 5}" font-size="11" fill="var(--faint)" text-anchor="end">${fmtAxis(pts[pts.length - 1][0])}</text>
    <g id="scrub" style="display:none"><line id="sc-l" y1="${T - 10}" y2="${H - B}" stroke="var(--sub)" stroke-width="1"/><circle id="sc-c" r="5" fill="${col}" stroke="var(--card)" stroke-width="2"/></g>`;
  chartData.geo = {X, Y, L, R, W};
  const first = vals[0], last = vals[vals.length - 1], ch = last - first;
  $('#fx-stats').innerHTML = `<div>최고 <b>${fmtNum(Math.max(...vals))}</b></div><div>최저 <b>${fmtNum(Math.min(...vals))}</b></div>` +
    `<div>${base ? '전일 종가' : '기간 시작'} <b>${fmtNum(base || first)}</b></div><div>기간 변동 <b style="color:var(${(last - (base || first)) >= 0 ? '--up' : '--down'})">${(last - (base || first)) >= 0 ? '+' : ''}${fmtNum(last - (base || first))}</b></div>`;
}
(() => {
  const svg = $('#fx-chart'), tip = $('#fx-tip');
  const move = e => {
    if (!chartData || !chartData.geo) return;
    const rect = svg.getBoundingClientRect(); const {X, Y, L, R, W} = chartData.geo; const pts = chartData.pts;
    const x = (e.clientX - rect.left) * (W / rect.width);
    const i = Math.max(0, Math.min(pts.length - 1, Math.round((x - L) / (W - L - R) * (pts.length - 1))));
    const g = $('#scrub'); if (!g) return; g.style.display = '';
    $('#sc-l').setAttribute('x1', X(i)); $('#sc-l').setAttribute('x2', X(i));
    $('#sc-c').setAttribute('cx', X(i)); $('#sc-c').setAttribute('cy', Y(pts[i][1]));
    const daily = ['3mo', '1y', '5y'].includes(fx.range);
    tip.textContent = `${fmtNum(pts[i][1])}원 · ${daily ? kst(pts[i][0], false, true) + ' ' + kst(pts[i][0], true).split(' ').slice(0, 2).join(' ') : kst(pts[i][0])}`;
    tip.style.display = 'block';
    const px = X(i) * rect.width / W; tip.style.left = Math.max(4, Math.min(rect.width - tip.offsetWidth - 4, px - tip.offsetWidth / 2)) + 'px';
  };
  const end = () => { const g = $('#scrub'); if (g) g.style.display = 'none'; tip.style.display = 'none'; };
  svg.addEventListener('pointerdown', e => { svg.setPointerCapture(e.pointerId); move(e); });
  svg.addEventListener('pointermove', e => { if (e.buttons || e.pointerType === 'touch') move(e); });
  svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
})();
function syncConv(src) {
  if (!fx.price) return;
  const u = $('#conv-usd'), k = $('#conv-krw');
  const num = el => parseFloat(el.value.replace(/,/g, '')) || 0;
  if (src === 'usd') { if (document.activeElement !== k) k.value = fmtNum(num(u) * fx.price, 2); }
  else u.value = fmtNum(num(k) / fx.price, 2);
}
const fmtInput = el => { const raw = el.value.replace(/[^\d.]/g, ''); const [i, f] = raw.split('.'); el.value = (i ? Number(i).toLocaleString('en-US') : '') + (f !== undefined ? '.' + f : ''); };
$('#conv-usd').oninput = e => { fmtInput(e.target); syncConv('usd'); };
$('#conv-krw').oninput = e => { fmtInput(e.target); syncConv('krw'); };
function fxStart() {
  if (fx.price) renderFxHead();
  fxQuote(); if (fx.range !== '1d') fxRange(fx.range);
  clearInterval(fx.timer); fx.timer = setInterval(fxQuote, 30000);
}
function fxStop() { clearInterval(fx.timer); fx.timer = null; }
window.addEventListener('resize', () => { if (chartData && curTab === 'fx') drawChart(chartData); });

/* ---------- 뒤로가기 / 생명주기 ---------- */
window.onBack = () => {
  if ($('#dialog').classList.contains('show')) return closeDialog();
  if ($('#ym-picker').classList.contains('show')) return closeYM();
  if ($('#alarm-editor').classList.contains('show')) return closeEditor();
  if ($('#calc-history').classList.contains('show')) return closeHist();
  if (selecting) return exitSelect();
  if (curTab !== 'cal') return showTab('cal');
  confirmDialog('앱을 종료하겠습니까?', () => { Native ? Native.exitApp() : toast('종료'); });
};
function checkRinging() {
  let r = null;
  try { r = Native && Native.getRinging ? JSON.parse(Native.getRinging() || 'null') : null; } catch (e) { r = null; }
  $('#ring-banner').classList.toggle('show', !!r);
  if (!r) return;
  $('#rb-time').textContent = `${apText(r.h)} ${h12(r.h)}:${pad2(r.m)}`;
  $('#rb-label').textContent = r.label || '알람이 울리고 있어요';
  $('#rb-snooze').style.display = r.snooze ? '' : 'none';
}
window.onRingChange = () => { checkRinging(); loadAlarms(); if (curTab === 'alarm') renderAlarms(); };
$('#rb-off').onclick = () => { Native && Native.stopRinging(false); $('#ring-banner').classList.remove('show'); };
$('#rb-snooze').onclick = () => { Native && Native.stopRinging(true); $('#ring-banner').classList.remove('show'); toast('5분 뒤에 다시 울립니다'); };
window.onAppResume = () => {
  checkRinging();
  loadAlarms();
  if (curTab === 'alarm') renderAlarms();
  if (curTab === 'fx') fxStart();
  if (curTab === 'cal') renderCal();
};
window.onAppPause = () => fxStop();
$('#fx-back').onclick = () => window.onBack();
document.addEventListener('keydown', e => { if (e.key === 'Escape') window.onBack(); });

loadAlarms();
const startTab = (location.hash || '').slice(1);
showTab(['cal', 'alarm', 'calc', 'fx'].includes(startTab) ? startTab : 'cal');
window.__app = {showTab, calcKey, openEditor, setAlarms: a => { alarms = a; renderAlarms(); }, fxRange, goMonth:(y,m,d)=>{calY=y;calM=m;calSel=new Date(y,m,d);renderCal();}};
})();
