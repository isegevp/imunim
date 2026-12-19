'use strict';
(() => {
const C = Core, { S, D } = C, DEMO = !!window.DEMO;
const $ = q => document.querySelector(q), app = $('#app'), over = $('#over');
const esc = x => String(x ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const n1 = x => x === null || x === undefined || x === '' ? '' : String(Math.round(x * 100) / 100);
const ltr = x => '<span class="ltr num">' + x + '</span>';
const box = { getItem: k => { try { return localStorage.getItem('imun.' + k); } catch { return null; } }, setItem: (k, v) => localStorage.setItem('imun.' + k, v) };
const CODE = window.CODE && !/^__/.test(window.CODE) ? window.CODE : ''; // נפתח מתוך הסקריפט של הגיליון
const link = () => DEMO ? '' : CODE || box.getItem('link') || '';
const empty = { sets: [], day: [], ex: {}, plan: [], goals: [], start: 0 };
async function send(u, body) {
  if (CODE && window.google?.script?.run) return new Promise((ok, no) => google.script.run.withSuccessHandler(x => { try { ok(JSON.parse(x)); } catch { no(new Error(String(x).slice(0, 90))); } }).withFailureHandler(() => no(new Error('אין חיבור כרגע'))).api(CODE, JSON.stringify(body)));
  const url = new URL(u), code = url.searchParams.get('code'); url.search = '';
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), 40000);
  try { const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ ...body, code }), signal: ac.signal }); const x = await r.text(); try { return JSON.parse(x); } catch { throw new Error(x.slice(0, 90)); } }
  catch (e) { throw new Error(e.name === 'AbortError' || e instanceof TypeError ? 'אין חיבור כרגע' : e.message); } finally { clearTimeout(t); }
}
const st = C.Store(box, DEMO ? window.SEED : empty, link, send);
// אימון שעובר את חצות נשאר באותו יום. היום מתחלף ב-03:00, חוץ מרישום השינה
const today = () => C.iso(new Date(Date.now() - 3 * 36e5)), date = () => C.iso(new Date());
const ui = { tab: 'today', day: null, i: 0, kg: null, reps: null, kgL: null, repsL: null, side: 'R', meso: 0, all: false, cw: null, edit: null };
const MON = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'], DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
const dm = s => { const d = C.at(s); return d.getDate() + ' ב' + MON[d.getMonth()]; }, sh = s => { const d = C.at(s); return d.getDate() + '.' + (d.getMonth() + 1); };
const FIVE = ['גרוע', 'לא טוב', 'סביר', 'טוב', 'מצוין'];
const I = { home: '<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>', gym: '<path d="M3 12h18M6 7v10M18 7v10M3.5 9.5v5M20.5 9.5v5"/>', up: '<path d="M4 18l5-6 4 3 7-9M15 6h5v5"/>', moon: '<path d="M19 14.5A8 8 0 0 1 9.5 5a7.500 7.500 0 1 0 9.500 9.500z"/>', next: '<path d="M15 5l-7 7 7 7"/>', back: '<path d="M9 5l7 7-7 7"/>', list: '<path d="M5 7h14M5 12h14M5 17h14"/>', swap: '<path d="M7 7h12M15 3l4 4-4 4M17 17H5M9 13l-4 4 4 4"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.100 2.100M16.300 16.300l2.100 2.100M18.400 5.600l-2.100 2.100M7.700 16.300l-2.100 2.100"/>', pin: '<path d="M5 19l1-4L16 5l3 3L9 18z"/>' };
const ic = k => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`;
const he = ex => { const p = st.db.plan.find(p => p[3] === ex); return p ? p[4] : C.exInfo(st.db, ex)[0]; };
const dayRow = d => st.db.day.find(x => x[0] === d), dv = (k, d = today()) => { const r = dayRow(d); return r ? r[D[k]] : ''; };
const setDay = (v, d = today()) => st.do({ op: 'day', date: d, v });

/* ---------- תרשימים ---------- */
function lineChart(pts, o = {}) { // pts: [x, y, label]. קו מקווקו כשיש רווח
  const W = 342, H = o.h || 186, L = o.axis ? 30 : 12, R = 12, T = 26, B = 28, ys = pts.map(p => p[1]), xs = pts.map(p => p[0]);
  let lo = Math.min(...ys), hi = Math.max(...ys); const pad = Math.max((hi - lo) * .12, o.min || .5); lo -= pad; hi += pad;
  const x0 = Math.min(...xs), x1 = Math.max(...xs), X = v => x1 === x0 ? W / 2 : L + (v - x0) / (x1 - x0) * (W - L - R), Y = v => T + (hi - v) / (hi - lo) * (H - T - B), col = o.color || 'var(--w)';
  let g = ''; if (o.axis) { const step = hi - lo > 8 ? 5 : hi - lo > 4 ? 2 : 1; for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) g += `<line x1="${L}" x2="${W}" y1="${Y(v)}" y2="${Y(v)}" stroke="#1F2B36"/><text x="0" y="${Y(v) + 4}">${v}</text>`; }
  let seg = [], cur = [pts[0]]; for (let i = 1; i < pts.length; i++) { if (o.gap && pts[i][0] - pts[i - 1][0] > o.gap) { seg.push(cur); g += `<line x1="${X(pts[i - 1][0])}" y1="${Y(pts[i - 1][1])}" x2="${X(pts[i][0])}" y2="${Y(pts[i][1])}" stroke="var(--m)" stroke-width="1.5" stroke-linecap="round" stroke-dasharray="2 6" class="area"/>`; cur = []; } cur.push(pts[i]); } seg.push(cur);
  const P = a => a.map(p => X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1)).join(' ');
  if (o.fill && pts.length > 1) g += `<polygon class="area" points="${X(x0).toFixed(1)},${H - B + 4} ${P(pts)} ${X(x1).toFixed(1)},${H - B + 4}" fill="#3A2A20"/>`;
  seg.forEach(a => g += a.length > 1 ? `<polyline class="line" pathLength="1" points="${P(a)}" fill="none" stroke="${col}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>` : `<circle cx="${X(a[0][0])}" cy="${Y(a[0][1])}" r="2.500" fill="${col}"/>`);
  const bi = ys.indexOf(Math.max(...ys)), li = pts.length - 1;
  (o.dots ? pts.map((_, i) => i) : [...new Set([bi, li])]).forEach(i => g += `<circle class="dot" cx="${X(pts[i][0])}" cy="${Y(pts[i][1])}" r="${i === li || i === bi && !o.dots ? 6 : 3.5}" fill="${i === bi && !o.dots ? 'var(--w)' : o.dots ? col : 'var(--t)'}"/>`);
  const tx = (i, up) => { const x = X(pts[i][0]); return `<text class="hi" x="${Math.min(W - 2, Math.max(28, x))}" y="${Y(pts[i][1]) + (up ? -12 : 22)}" text-anchor="${x > W - 40 ? 'end' : 'middle'}">${esc(pts[i][2])}</text>`; };
  if (li === bi || o.dots) g += tx(li, true); else g += tx(bi, true) + tx(li, pts[li][1] >= pts[li - 1][1]);
  (o.ticks || []).forEach(t => g += `<text x="${Math.min(W, X(t[0]))}" y="${H - 4}" text-anchor="${X(t[0]) > W - 24 ? 'end' : X(t[0]) < 24 ? 'start' : 'middle'}">${esc(t[1])}</text>`);
  return `<svg class="ch" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.label || '')}">${g}</svg>`;
}
const dnum = s => Math.round(C.at(s) / 864e5);
const dTicks = a => { if (a.length < 2) return a.map(s => [dnum(s), sh(s)]); const k = [a[0], a[a.length - 1]], mid = a[Math.floor(a.length / 2)], span = dnum(k[1]) - dnum(k[0]); if (dnum(mid) - dnum(k[0]) > span * .22 && dnum(k[1]) - dnum(mid) > span * .22) k.splice(1, 0, mid); return k.map(s => [dnum(s), span > 60 ? MON[C.at(s).getMonth()] : sh(s)]); };

/* ---------- מסכים ---------- */
const V = {};
V.today = () => {
  const db = st.db, T = today(), d = ui.day ??= C.nextDay(db, T), pl = plan(d), full = C.minutes(base(d)), mins = C.minutes(pl), t0 = tmp(), mx0 = +t0.day === +d ? t0.max || 0 : 0, lastD = db.sets.map(s => s[S.date] || s[S.week]).filter(Boolean).sort().pop(), gap = lastD ? Math.round((C.at(T) - C.at(lastD)) / 864e5) : 0, days = [...new Map(db.plan.map(p => [+p[0], p[1]]))];
  const done = db.sets.filter(s => s[S.date] === T && +s[S.day] === +d).length, all = pl.reduce((a, p) => a + C.parseScheme(p[5]).length, 0);
  const W = C.weeks(db, T), tot = W.reduce((a, x) => a + x[1], 0), mx = Math.max(1, ...W.map(x => x[1])), now = new Date(), h = now.getHours();
  const un = db.sets.length - tot, q = +dv('quality');
  const eve = h >= 18, ask = eve && !dv('energy') ? ['energy', 'איך הייתה האנרגיה היום?'] : !q && h < 18 ? ['quality', 'איך ישנת?'] : null;
  return `<header class="top row"><h1>היום</h1><p class="sm mut">יום ${DAYS[C.at(T).getDay()]}, ${dm(T)}</p></header>${syncLine()}
  ${gap > 13 && pl.length ? `<p class="mut" style="padding:14px 24px 0;font-size:15px">לא נרשם אימון מאז ${MON[C.at(lastD).getMonth()]}. ממשיכים מ-${ltr(esc(pl[0][1]))}, בלי להשלים פערים. אם המשקל הקודם מרגיש כבד, רד צעד אחד.</p>` : ''}${pl.length ? `<div class="card"><div class="pick" style="grid-template-columns:repeat(${days.length},minmax(0,1fr))" role="group" aria-label="בחירת אימון">${days.map(([k, t]) => `<button class="chip" data-a="day" data-v="${k}" aria-pressed="${+k === +d}">${ltr(esc(t))}</button>`).join('')}</div>
    <div class="row" style="margin-top:18px"><h2 style="font-size:26px;font-weight:700">${ltr(esc(pl[0][1]))}</h2><p class="sm mut">${pl.length} תרגילים, כ-${mins} דקות</p></div>
    ${starLine(pl)}<ul style="margin-top:12px;display:grid;gap:9px">${pl.slice(0, 4).map(p => `<li class="row" style="font-size:15px"><span>${esc(p[4])}</span><span class="mut num" style="flex:none">${cnt(C.parseScheme(p[5]).length)}</span></li>`).join('')}</ul>
    <div class="pick" style="grid-template-columns:repeat(3,minmax(0,1fr));margin-top:16px" role="group" aria-label="כמה זמן יש">${[[0, 'מלא'], ...[60, 45, 30].filter(x => x < full - 8).slice(0, 2).map(x => [x, x + ' דקות'])].map(([v, x]) => `<button class="chip" data-a="short" data-v="${v}" aria-pressed="${mx0 === v}">${x}</button>`).join('')}</div>
    <div class="pick" style="grid-template-columns:repeat(2,minmax(0,1fr));margin-top:6px" role="group" aria-label="איפה מתאמנים">${['בסיס', 'בית'].map(x => `<button class="chip" data-a="place" data-v="${x}" aria-pressed="${place() === x}">${x}</button>`).join('')}</div>
    <button class="btn" data-a="go" style="margin-top:18px">${done ? (done >= all ? 'האימון הושלם, לפתוח' : `להמשיך, נרשמו ${done} מתוך ${all}`) : 'התחל אימון'}</button></div>` : ''}
  ${ask ? `<section><h2 style="margin-bottom:12px">${ask[1]}</h2><div class="five">${FIVE.map((t, i) => `<button data-a="rate" data-k="${ask[0]}" data-v="${i + 1}">${t}</button>`).join('')}</div></section>` : ''}
  ${foodBox()}${streakBox()}${heatBox()}
  ${W.length ? `<section><div class="row"><h2 id="wl">סטים שרשמת מאז ${MON[C.at(W[0][0]).getMonth()]}</h2><p class="num warm" id="wv" style="font-size:28px;line-height:1;font-weight:600">${tot}</p></div>
    <div class="bars" id="wb">${W.map((x, i) => `<i style="--i:${i};height:${Math.max(2, x[1] / mx * 100)}%;${x[1] < 10 ? 'background:var(--q)' : ''}"></i>`).join('')}<input type="range" min="0" max="${W.length - 1}" value="${W.length - 1}" aria-label="בחירת שבוע" data-in="wk"></div>
    <div class="ax"><span>${sh(W[0][0])}</span><span>${sh(W[Math.floor(W.length / 2)][0])}</span><span>השבוע</span></div>${un ? `<p class="xs mut" style="margin-top:8px">ועוד ${cnt(un)} בלי תאריך ביומן של המאמן.</p>` : ''}</section>` : ''}
  <section><button class="link" data-a="daily"><span>${h < 14 ? 'רישום הבוקר' : 'רישום היום'}<span class="sm mut" style="font-weight:400;display:block">${esc(daySum())}</span></span>${ic('next')}</button>
  <button class="link" data-a="meas"><span>היקפים<span class="sm ${mdue() >= 7 ? 'warm' : 'mut'}" style="font-weight:400;display:block">${mdue() === null ? 'פעם בשבוע, שתי דקות' : mdue() >= 7 ? 'עבר שבוע, הגיע הזמן למדוד' : mdue() ? 'הבא בעוד ' + (7 - mdue() === 1 ? 'יום' : 7 - mdue() + ' ימים') : 'נמדדו היום'}</span></span>${ic('next')}</button>
  <button class="link" data-a="tab" data-v="body"><span>הגוף שלי<span class="sm mut" style="font-weight:400;display:block">משקל, קצב והיקפים לאורך זמן</span></span>${ic('next')}</button>
  <button class="link" data-a="tab" data-v="check"><span>הצ׳ק-אין השבועי</span>${ic('next')}</button>
  <button class="link" data-a="set"><span>הגדרות וחיבור</span>${ic('next')}</button></section>`;
};
const vs = (a, b) => `<span class="vs"><span class="mut">${ltr(n1(a[S.kg]) + ' × ' + a[S.reps])}</span><svg class="ic" viewBox="0 0 24 24" aria-label="עלה ל"><path d="M19 12H5M11 6l-6 6 6 6"/></svg><b class="warm">${ltr(n1(b[S.kg]) + ' × ' + b[S.reps])}</b></span>`;
const cnt = n => n === 1 ? 'סט 1' : n + ' סטים';
function daySum() { const a = []; if (dv('weight')) a.push(dv('weight') + ' ק״ג'); if (dv('hours')) a.push('שינה ' + n1(dv('hours')) + ' שעות'); if (dv('food')) a.push('תזונה: ' + dv('food')); if (dv('steps')) a.push(Number(dv('steps')).toLocaleString('he') + ' צעדים'); return a.join(', ') || 'משקל, תזונה, סטרס וצעדים'; }
function syncLine() { if (DEMO) return '<p class="demo">גרסת ניסיון עם הנתונים האמיתיים שלך. מה שתרשום כאן לא נכנס לגיליון.</p>'; if (!link()) return '<p class="demo">לא מחובר לגיליון. החיבור נמצא בהגדרות.</p>'; return st.q.length ? `<p class="demo">${st.q.length === 1 ? 'רישום אחד מחכה' : st.q.length + ' רישומים מחכים'} לחיבור. הכול שמור בטלפון.</p>` : ''; }

/* ---------- אימון ---------- */
// מה ששייך רק להיום: החלפות, סדר, קיצור ושעון הסטים. שמור בטלפון עד סוף היום
// כשהאפליקציה נפתחת מתוך הגיליון, האייפון עלול למחוק את הזיכרון שלה בסגירה, אז עותק נשמר גם בגיליון
const tmp = () => { const T = today(); try { const x = JSON.parse(box.getItem('today') || '{}'); if (x.date === T) return x; } catch { } const y = st.db.cfg?.today; return y && y.date === T ? y : { date: T, swap: {} }; };
const setTmp = o => { const v = { ...tmp(), ...o }; try { box.setItem('today', JSON.stringify(v)); } catch { } if (CODE) st.do({ op: 'cfg', key: 'today', value: v }); };
const place = () => dv('place') || box.getItem('place') || '';
const pk = p => p[0] + '/' + p[2];
const base = d => { const t = tmp(), w = t.swap || {}, l = t.later || []; const P = st.db.plan.filter(p => +p[0] === +d).map(p => { const e = w[pk(p)]; if (!e) return p; const c = [...p]; c[3] = e; c[4] = C.exInfo(st.db, e)[0]; c[7] = ''; c[9] = p[3]; c[10] = 1; return c; }); return [...P.filter(p => !l.includes(pk(p))), ...l.map(k => P.find(p => pk(p) === k)).filter(Boolean)]; };
const plan = (d = ui.day) => { const P = base(d), t = tmp(); return t.max && +t.day === +d ? C.shorten(st.db, P, t.max, p => mine(p).length) : P; }, cur = () => plan()[ui.i];
const mine = p => st.db.sets.filter(s => s[S.date] === today() && s[S.ex] === p[3] && +s[S.day] === +p[0]).sort((a, b) => a[S.n] - b[S.n]);
const sug = (p, k, m = mine(p)) => C.target(st.db, p, k, today(), place(), m);
const two = p => !!C.exInfo(st.db, p[3])[3];
const restOf = p => +(st.db.cfg?.rest || {})[p[3]] || +p[8] || 150;
const clk = s => Math.floor(s / 60) + ':' + C.pad(Math.floor(s % 60));
// שעון: אחרי סיום סט נמדדת מנוחה, אחרי התחלה נמדד הסט
const phase = () => { const t = tmp().t; if (!t || Date.now() - t.at > 36e5) return { is: '', at: 0 }; return t; };
const bound = () => { const p = cur(), m = mine(p); if (ui.edit) return m.find(s => s[S.id] === ui.edit) || null; if (m.length >= C.parseScheme(p[5]).length) return m[m.length - 1]; return phase().is === 'rest' && phase().id && m.length && m[m.length - 1][S.id] === phase().id ? m[m.length - 1] : null; };
function prime(force) { // הערכים שמופיעים בבורר: הסט שזה עתה נגמר, או היעד לסט הבא
  const p = cur(), m = mine(p), b = bound(), g = ui.sg = sug(p, m.length, m), key = [pk(p), p[3], m.length, b?.[S.id]].join(); if (!force && ui.key === key) return; ui.key = key;
  if (b) { ui.kg = b[S.kg]; ui.reps = b[S.reps]; ui.kgL = b[S.kgL] ?? b[S.kg]; ui.repsL = b[S.repsL] ?? b[S.reps]; } else { ui.kg = ui.kgL = g.kg; ui.reps = ui.repsL = g.reps; }
  if (!b) ui.side = 'R';
}
const keyOf = k => ui.side === 'L' && two(cur()) ? k + 'L' : k;
function race() { // מול האימון הקודם, לפי כל הסטים שנרשמו היום
  let a = 0, w = 0, n = 0; plan().forEach(p => mine(p).forEach((s, k) => { const r = C.won(s, C.suggest(st.db, p, k, today(), place()).prev); if (r === null) return; n++; if (r) w++; a += C.ahead(s, C.suggest(st.db, p, k, today(), place()).prev); })); return { a: Math.round(a), w, n };
}
const reps = n => n === 1 ? 'חזרה אחת' : n + ' חזרות';
function raceLine() { const r = race(); if (!r.n) return ''; return `<p class="race" aria-live="polite"><b class="${r.a > 0 ? 'warm' : r.a < 0 ? 'cool' : ''}">${r.a > 0 ? reps(r.a) + ' לפני האימון הקודם' : r.a < 0 ? reps(-r.a) + ' אחרי האימון הקודם' : 'צמוד לאימון הקודם'}</b><span class="mut">עקפת ${r.w} מתוך ${r.n === 1 ? 'סט 1' : r.n + ' סטים'}</span></p>`; }
const setTxt = s => n1(s[S.kg] || '?') + ' × ' + (s[S.reps] || '?') + (s[S.repsL] > 0 && (+s[S.repsL] !== +s[S.reps] || +s[S.kgL] !== +s[S.kg]) ? ' | ' + (+s[S.kgL] !== +s[S.kg] ? n1(s[S.kgL]) + ' × ' : '') + s[S.repsL] : '');
function beatBox() { // הפעם הקודמת, וכמה צריך עכשיו. מתעדכן כשמשנים משקל או חזרות
  const p = cur(), m = mine(p), b = bound(), k = b ? m.indexOf(b) : m.length, g = b ? C.suggest(st.db, p, k, today(), place()) : ui.sg, L = ui.side === 'L' && two(p), q0 = g.prev, q = L && q0 && q0[S.repsL] > 0 ? Object.assign([...q0], { [S.kg]: q0[S.kgL], [S.reps]: q0[S.repsL] }) : q0;
  const kg = num(ui[keyOf('kg')]), r = num(ui[keyOf('reps')]), need = C.beat(q, kg), now = Array(18).fill(''); now[S.kg] = kg; now[S.reps] = r; const w = C.won(now, q), rest = b && b[S.rest] > 0 && q0 && q0[S.rest] > 0 && Math.abs(b[S.rest] - q0[S.rest]) >= 30 ? Math.abs(b[S.rest] - q0[S.rest]) : 0;
  const line = need === null ? (q ? 'בפעם הקודמת לא נרשם משקל, אז אין מה לעקוף.' : 'אין רישום קודם לסט הזה. הפעם אתה קובע את הרף.') : b ? (w ? 'עקפת את הפעם הקודמת' : r === need - 1 ? 'חסרה חזרה אחת כדי לעקוף' : 'חסרות ' + (need - r) + ' חזרות כדי לעקוף') + (rest ? ', עם ' + clk(rest) + (b[S.rest] > q0[S.rest] ? ' יותר' : ' פחות') + ' מנוחה' : '') : 'עם ' + ltr(n1(kg)) + ' ק״ג צריך ' + reps(need) + ' כדי לעקוף';
  return `<div class="beat ${b && w ? 'won' : ''}"><div><span class="xs mut">${q ? 'פעם קודמת, סט ' + (k + 1) : 'סט ' + (k + 1)}</span><b class="num">${q ? ltr(n1(q[S.kg] || '?') + ' × ' + (q[S.reps] || '?')) : 'אין'}</b></div><div><span class="xs mut">${b ? 'יצא' : 'לעקוף'}</span><b class="num ${w || !b ? 'warm' : ''} ${b ? '' : 'one'}">${b ? ltr(n1(kg) + ' × ' + (r ?? '?')) : need === null ? ltr(g.rg[0] + '–' + g.rg[1]) : need}</b></div><p aria-live="polite">${line}<span class="mut" style="display:block">טווח של המאמן: ${ltr(g.rg[0] + '–' + g.rg[1])}${q && q[S.note] ? '. אז כתבת: ' + esc(q[S.note]) : ''}</span></p></div>`;
}
const lit = (v, hi) => { if (!(v > .02)) return hi ? '#31414F' : '#1B2630'; const a = [[43, 37, 36], [150, 84, 44], [255, 181, 122]], x = Math.min(1, .18 + v * .82) * 2, i = x >= 2 ? 1 : Math.floor(x), f = x - i; return 'rgb(' + a[i].map((c, j) => Math.round(c + (a[i + 1][j] - c) * f)) + ')'; };
// גוף אחד, מלפנים או מאחור. h הוא החום של כל שריר, hit השריר שזה עתה עבד
const FRONT = new Set(BODY.F.flatMap(x => x[0].split('|')));
function figure(side, h, o = {}) { return `<svg class="body ${o.cls || ''}" viewBox="${o.box || '20 40 322 640'}" aria-hidden="true">${BODY[side].map(([n, d]) => { const N = n.split('|'), v = n ? Math.max(...N.map(x => h[x] || 0)) : 0, on = o.hit && N.includes(o.hit); return `<path d="${d}" ${v > .02 || on ? `fill="${lit(v, on)}"` : `class="${n ? 'm0' : 'b0'}"`} ${on ? 'class="hit"' : ''}/>`; }).join('')}${o.more || ''}</svg>`; }
const bodies = (h, o) => `<div class="bodies">${figure('F', h, o)}${figure('K', h, o)}</div>`;
const tick = 'class="ic" style="width:18px;height:18px;flex:none"', icon = k => ic(k).replace('class="ic"', tick);
V.work = () => {
  ui.day ??= C.nextDay(st.db, today()); const P = plan(); if (!P.length) return `<header class="top"><h1>אימון</h1></header><section><p class="mut">עוד אין תוכנית אימונים. אחרי החיבור לגיליון היא תופיע כאן.</p></section>`;
  ui.i = Math.min(ui.i, P.length - 1); prime();
  const p = cur(), sch = C.parseScheme(p[5]), m = mine(p), b = bound(), g = ui.sg, full = m.length >= sch.length, H = C.history(st.db, C.names(p)).filter(h => C.best(h) && h.date).slice(0, 10).reverse(), info = C.exInfo(st.db, p[3]);
  const rows = Math.max(sch.length, m.length), pin = (st.db.pins || {})[p[3]], warm = !m.length && !P.some(x => mine(x).length && C.exInfo(st.db, x[3])[1] === info[1]) ? C.warmup(ui.kg, g.step) : [], heat = C.heat(st.db, today(), true), side = FRONT.has(info[1]) ? 'F' : 'K', run = ctaState() === 'stop', last = m[m.length - 1], q = b || last;
  const pts = H.map(h => { const x = C.best(h); return [dnum(h.date), C.e1(x[S.kg], x[S.reps]), n1(x[S.kg]) + ' × ' + x[S.reps]]; }), L = two(p);
  return `<div class="prog" aria-hidden="true">${P.map((x, i) => `<i class="${i === ui.i ? 'on' : ''}"><b style="width:${Math.min(100, mine(x).length / C.parseScheme(x[5]).length * 100)}%"></b></i>`).join('')}</div>
  <div class="row sm" style="padding:10px 24px 0"><p>${ltr(esc(p[1]))}</p><button class="mut" data-a="exlist" style="min-height:32px">תרגיל ${ui.i + 1} מתוך ${P.length}, נשארו כ-${C.minutes(P.map(x => { const c = [...x], q = C.parseScheme(x[5]).slice(mine(x).length); c[5] = q.map(a => '1x' + a[0] + '-' + a[1]).join(' | '); return c; }).filter(x => x[5]))} דק׳</button></div>
  ${raceLine()}
  <div class="wh"><div><h1 class="find">${esc(p[4])}</h1><p class="xs mut ltr" style="text-align:right">${esc(p[3])}</p>${pin ? `<button data-a="pin" class="sm cool" style="min-height:36px;display:flex;gap:6px;align-items:center;text-align:right">${icon('pin')}${esc(pin)}</button>` : ''}</div><button data-a="bodysh" aria-label="מפת השרירים של האימון">${figure(side, heat, { hit: info[1], cls: ui.fresh && Date.now() - (ui.freshAt || 0) < 1500 ? 'now' : '' })}</button></div>
  <div id="beat">${beatBox()}</div>
  ${L ? `<div class="seg" role="group" aria-label="איזה צד">${[['R', 'ימין', ''], ['L', 'שמאל', 'L']].map(([v, t, x]) => `<button data-a="side" data-v="${v}" aria-pressed="${ui.side === v}">${t} <span class="ltr num" id="sd${v}">${n1(ui['kg' + x])} × ${n1(ui['reps' + x])}</span></button>`).join('')}</div>` : ''}
  <div class="steps">${[['kg', 'ק״ג', 'משקל', 'decimal'], ['reps', b ? 'כמה חזרות יצאו?' : 'חזרות', 'חזרה', 'numeric']].map(([k, t, o, im]) => `<div class="step ${b ? 'ask' : ''}"><label for="f-${k}">${t}</label><input id="f-${k}" data-in="${k}" inputmode="${im}" autocomplete="off" placeholder="0" value="${n1(ui[keyOf(k)])}"><div class="pm"><button data-h="${k}" data-v="-1" aria-label="הורד ${o}">−</button><button data-h="${k}" data-v="1" aria-label="הוסף ${o}">+</button></div></div>`).join('')}</div>
  <p class="hint">${ui.edit ? 'עריכה של סט ' + (m.indexOf(b) + 1) + '. כל שינוי נשמר מיד.' : b ? 'סט ' + m.length + ' נרשם. יצא אחרת? תקן כאן, זה נשמר לבד.' + (full ? '' : ` הבא: ${ltr(n1(g.kg) + ' × ' + g.reps)}${g.adapt ? '. ' + esc(g.why) : ''}`) : run ? 'הסט רץ. כשתסיים, לחץ למטה.' : full ? 'כל הסטים של התרגיל נרשמו.' : esc(g.why)}</p>
  ${warm.length ? `<p class="hint">חימום: ${warm.map(x => ltr(n1(x[0]) + ' × ' + x[1])).join(', ')}</p>` : ''}
  ${q ? `<div class="quick">${['נקי', 'סביר', 'כושל'].map(t => `<button data-a="qual" data-v="${t}" aria-pressed="${q[S.q] === t}">${t}</button>`).join('')}<button data-a="snote" aria-pressed="${!!q[S.note]}">${q[S.note] ? 'יש הערה' : 'הערה'}</button></div>${q[S.note] ? `<p class="hint cool">${esc(q[S.note])}</p>` : ''}` : ''}
  ${ui.edit ? `<section class="three" style="grid-template-columns:1fr;margin-top:12px"><button data-a="del" style="color:var(--bad)">מחק את הסט</button></section>` : ''}
  <div class="sets">${Array.from({ length: rows }, (_, k) => { const s = m[k], t = C.suggest(st.db, p, k, today(), place()), c = !s && k === m.length, w = s ? C.won(s, t.prev) : null;
    return `<button class="${s ? 'done' : c ? 'cur' : ''} ${s && s[S.id] === ui.fresh ? 'new' : ''}" ${s ? `data-a="edit" data-v="${esc(s[S.id])}"` : 'tabindex="-1"'}><span>סט ${k + 1}</span><span class="mut" style="font-weight:400">${t.prev ? 'קודם ' + ltr(setTxt(t.prev)) : ''}</span><span>${s ? `${w ? '<svg class="ic" style="display:inline;width:15px;height:15px;vertical-align:-2px" viewBox="0 0 24 24" aria-label="עקף"><path d="M12 19V5M6 11l6-6 6 6"/></svg> ' : ''}${ltr(setTxt(s))}` : c ? 'עכשיו ' + ltr((g.kg ? n1(g.kg) + ' × ' : '') + g.reps) : ltr(t.rg[0] + '–' + t.rg[1])}</span>${s && (s[S.rest] > 0 || s[S.note]) ? `<small>${[s[S.rest] > 0 ? 'מנוחה ' + clk(s[S.rest]) : '', s[S.dur] > 0 ? 'סט ' + s[S.dur] + ' שנ׳' : '', esc(s[S.note])].filter(Boolean).join(', ')}</small>` : ''}</button>`; }).join('')}</div>
  <div class="rowb"><span class="sm mut">התראה אחרי</span>${[120, 180].map(x => `<button class="chip" data-a="resto" data-v="${x}" aria-pressed="${restOf(p) === x}">${clk(x)}</button>`).join('')}${run ? '' : `<button class="chip" data-a="lognow" style="margin-right:auto">${full ? 'עוד סט' : 'רשום בלי שעון'}</button>`}</div>
  <section class="tools"><button data-a="swapsh">${icon('swap')}${p[9] ? 'הוחלף' : 'החלף'}</button><button data-a="later" ${ui.i === P.length - 1 ? 'disabled' : ''}>${icon('next')}אחר כך</button><button data-a="pin">${icon('pin')}הערה קבועה</button><button data-a="wnote">${icon('list')}למאמן</button></section>
  ${pts.length > 1 ? `<section>${lineChart(pts, { fill: 1, dots: 1, color: 'var(--w)', h: 150, min: 2, ticks: dTicks(H.map(h => h.date)), label: 'הסט החזק בכל אימון' })}</section>` : ''}
  <div class="dock" id="dock"><div><button class="ar" data-a="ex" data-v="-1" ${ui.i ? '' : 'disabled'} aria-label="תרגיל קודם">${ic('back')}</button>
  <button class="btn" data-a="cta" id="cta"><i class="fill"></i><span id="ctat"></span></button>
  <button class="ar" data-a="${ui.i === P.length - 1 ? 'finish' : 'ex'}" data-v="1" aria-label="${ui.i === P.length - 1 ? 'סיום האימון' : 'תרגיל הבא'}">${ic('next')}</button></div></div>`;
};
const lastEx = () => ui.i === plan().length - 1;
function ctaState() { const m = mine(cur()), f = phase(); return ui.edit ? 'edit' : f.is === 'set' && f.k === pk(cur()) ? 'stop' : m.length >= C.parseScheme(cur()[5]).length ? (lastEx() ? 'finish' : 'ex') : 'start'; }
function cta() {
  const e = $('#ctat'); if (!e || ui.tab !== 'work') return; const s = ctaState(), n = mine(cur()).length + 1, f = phase(), sec = f.at ? Math.max(0, Math.floor((Date.now() - f.at) / 1000)) : 0, R = restOf(cur()), rest = f.is === 'rest', due = rest && sec >= R && s === 'start';
  const t = { edit: 'סיום עריכה', stop: 'סיימתי סט ' + n, finish: 'סיום האימון', ex: 'התרגיל הבא', start: 'התחלתי סט ' + n }[s], sub = s === 'stop' ? 'הסט רץ ' + clk(sec) : rest && s !== 'edit' ? (due ? 'הגיע הזמן, ' + clk(sec) + ' מנוחה' : 'מנוחה ' + clk(sec) + ' מתוך ' + clk(R)) : '';
  const x = esc(t) + (sub ? `<small class="num">${sub}</small>` : ''); if (e.dataset.x !== x) { e.dataset.x = x; e.innerHTML = x; }
  const B = $('#cta'); B.classList.toggle('c', s === 'stop'); $('#dock').classList.toggle('due', due); const F = B.querySelector('.fill'); F.style.transform = `scaleX(${rest && s !== 'edit' ? Math.min(1, sec / R) : 0})`;
  if (rest && s !== 'finish') for (const k of [R, R + 30]) if (sec >= k && sec < k + 8 && ui.rang !== f.at + '/' + k) { ui.rang = f.at + '/' + k; beep(); }
}
function saveBound() { // שינוי בבורר אחרי סט נשמר ישר לסט
  const b = bound(); if (!b) return; const kg = num(ui.kg), r = num(ui.reps); if (!(r > 0 && r < 100) || kg === null || kg < 0 || kg > 600) return;
  const row = [...b]; row[S.kg] = kg; row[S.reps] = Math.round(r); if (two(cur())) { const a = num(ui.kgL), c = num(ui.repsL); if (c > 0 && c < 100 && a !== null && a >= 0 && a <= 600) { row[S.kgL] = a; row[S.repsL] = Math.round(c); } }
  if (row.some((x, i) => x !== b[i])) st.do({ op: 'set', row });
}
let sv; const later = () => { clearTimeout(sv); sv = setTimeout(() => { sv = 0; saveBound(); const e = document.activeElement; if (!(e && /INPUT|TEXTAREA/.test(e.tagName)) && ui.tab === 'work' && !over.innerHTML) draw(); }, 700); };
const flush = () => { if (sv) { clearTimeout(sv); sv = 0; saveBound(); } };
function touched(k) { // אחרי שינוי: צד ימין מושך איתו את שמאל עד ששמאל שונה בנפרד
  if (two(cur()) && ui.side !== 'L' && !ui.split) ui[k + 'L'] = ui[k]; if (ui.side === 'L') ui.split = true;
  const b = $('#beat'); if (b) b.innerHTML = beatBox(); for (const [v, x] of [['R', ''], ['L', 'L']]) { const e = $('#sd' + v); if (e) e.textContent = n1(ui['kg' + x]) + ' × ' + n1(ui['reps' + x]); } if (bound()) later();
}
function record(rest, dur) {
  const p = cur(), kg = num(ui.kg), r = num(ui.reps); if (!(r > 0 && r < 100)) return toast('כמה חזרות עשית?'), 0; if (kg === null || kg < 0 || kg > 600) return toast('מה היה המשקל?'), 0;
  const m = mine(p), T = today(), id = 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), row = [C.weekOf(T), T, C.mesoNow(st.db), C.weekNo(st.db, T), +p[0], p[1], p[3], m.length + 1, kg, Math.round(r), '', place(), '', id, rest || null, null, null, dur || null];
  if (two(p)) { row[S.kgL] = num(ui.kgL) ?? kg; row[S.repsL] = Math.round(num(ui.repsL) || r); }
  const top = C.history(st.db, C.names(p)).filter(h => h.date !== T).map(C.best).filter(Boolean).reduce((a, s) => Math.max(a, C.e1(s[S.kg], s[S.reps])), 0), ses = m.reduce((a, s) => Math.max(a, C.real(s) ? C.e1(s[S.kg], s[S.reps]) : 0), 0);
  st.do({ op: 'set', row }); ui.fresh = id; ui.freshAt = Date.now(); ui.split = two(p) && (row[S.kgL] !== kg || row[S.repsL] !== row[S.reps]); ui.side = 'R'; setTmp({ t: { is: 'rest', at: Date.now(), id } }); ui.key = ''; draw();
  if (top && C.e1(kg, r) > top * 1.001 && C.e1(kg, r) > ses) toast('שיא חדש בתרגיל הזה'); return 1;
}
let ac; const tone = () => { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch { } };
function beep() { if (!ac) return; [0, .22].forEach((t, i) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = i ? 880 : 660; g.gain.setValueAtTime(.0001, ac.currentTime + t); g.gain.exponentialRampToValueAtTime(.25, ac.currentTime + t + .02); g.gain.exponentialRampToValueAtTime(.0001, ac.currentTime + t + .2); o.connect(g).connect(ac.destination); o.start(ac.currentTime + t); o.stop(ac.currentTime + t + .22); }); try { navigator.vibrate?.(200); } catch { } }
let lock; async function wake(on) { try { if (on && !lock) { lock = await navigator.wakeLock.request('screen'); lock.onrelease = () => lock = null; } else if (!on && lock) { await lock.release(); lock = null; } } catch { } }

/* ---------- התקדמות ---------- */
V.prog = () => {
  const db = st.db, ms = [...new Set(db.sets.map(s => +s[S.meso]))].sort(), has = ms.filter(m => C.progress(db, m).length), m = ui.meso || has[has.length - 1] || 0, A = C.progress(db, m), P = A.filter(p => !p.odd), odd = A.filter(p => p.odd), G = C.muscles(db, m), G2 = G.filter(x => x[2] > 1), mx = Math.max(10, ...P.map(p => Math.abs(p.pc)));
  const W = C.weights(db).slice(-30), MW = C.muscleWeeks(db, today()), top = Math.max(1, ...MW.g.flatMap(x => x[1]));
  if (!A.length) return `<header class="top"><h1>התקדמות</h1></header><section><p class="mut">הגרפים יופיעו אחרי שלושה שבועות של רישום באותו תרגיל.</p></section>`;
  const ro = p => `<button class="ex" data-a="exd" data-v="${esc(p.ex)}"><span><b>${esc(he(p.ex))}</b><small>${esc(C.exInfo(db, p.ex)[1])}${p.gym ? ', ' + esc(p.gym) : ''}</small></span>`;
  return `<header class="top"><h1 class="find">${G2.length > 1 ? `הכי מתקדם: ${esc(G2[0][0])}.<br>הכי פחות: ${esc(G2[G2.length - 1][0])}.` : 'ההתקדמות שלך'}</h1><p class="sm mut" style="margin-top:10px">שינוי במקסימום המשוער, מהשבוע הראשון לאחרון</p></header>
  <section style="margin-top:16px"><div class="chips" style="margin:0 -24px;padding:0 24px">${has.map(x => `<button class="chip" data-a="meso" data-v="${x}" aria-pressed="${x === m}">מסו-סייקל ${x}</button>`).join('')}</div>
  <div style="margin-top:10px">${P.slice(0, ui.all ? 99 : 9).map((p, i) => ro(p) + `<span class="meter"><b style="--i:${i};width:${Math.max(2, Math.abs(p.pc) / mx * 100)}%;background:${p.pc >= 10 ? 'var(--w)' : p.pc > 0 ? 'var(--c)' : 'var(--q)'}"></b></span><span class="pc num ${p.pc >= 10 ? 'warm' : p.pc > 0 ? 'cool' : 'mut'}">${Math.round(p.pc) > 0 ? '+' : ''}${Math.round(p.pc) || 0}%</span></button>`).join('')}</div>
  ${P.length > 9 ? `<button class="btn q" style="min-height:48px;font-size:15px;margin-top:10px" data-a="all">${ui.all ? 'הצג פחות' : 'הצג את כל ' + P.length + ' התרגילים'}</button>` : ''}
  ${odd.length ? `<p class="xs mut" style="margin-top:12px">לא נספרו: ${odd.map(p => esc(he(p.ex)) + ' ' + ltr((p.pc > 0 ? '+' : '') + Math.round(p.pc) + '%')).join(', ')}. קפיצה כזאת היא בדרך כלל מכונה או כבל אחרים, לא כוח.</p>` : ''}</section>
  <section><h2>לפי שריר</h2><div style="margin-top:6px">${G.map(([n, v, k], i) => `<div class="ex" style="min-height:40px"><span><b style="font-weight:500">${esc(n)}</b></span><span class="meter"><b style="--i:${i};width:${Math.max(2, Math.abs(v) / Math.max(...G.map(x => Math.abs(x[1]))) * 100)}%;background:${v >= 10 ? 'var(--w)' : v > 0 ? 'var(--c)' : 'var(--q)'}"></b></span><span class="pc num">${Math.round(v) > 0 ? '+' : ''}${Math.round(v) || 0}%</span></div>`).join('')}</div></section>
  ${vol()}
  <section><h2 id="ml">כמה סטים לכל שריר, שבוע אחרי שבוע</h2><p class="sm mut" id="mv" style="margin-top:4px;min-height:42px">ככל שהריבוע חם יותר, עבדת על השריר יותר. עבודה עקיפה נספרת כחצי סט. גרור כדי לראות שבוע.</p>
  <div class="map" id="mm" style="grid-template-columns:repeat(${MW.w.length},minmax(0,1fr)) 78px;gap:3px 2px">${MW.g.map(([n, a], r) => a.map((v, i) => `<u data-c="${i}" style="--i:${i + r};${v ? `background:rgba(255,181,122,${(.14 + .86 * v / top).toFixed(2)})` : ''}"></u>`).join('') + `<span>${esc(n)}</span>`).join('')}<input type="range" min="0" max="${MW.w.length - 1}" value="${MW.w.length - 1}" style="width:calc(100% - 84px);right:auto" aria-label="בחירת שבוע במפה" data-in="mw"></div>
  <div class="ax" style="padding-right:84px"><span>${sh(MW.w[0])}</span><span>השבוע</span></div></section>
  ${W.length > 1 ? `<section style="border-top:1px solid var(--ln);padding-top:8px"><button data-a="tab" data-v="body" class="row" style="width:100%;min-height:44px;align-items:center"><h2>משקל גוף</h2><span class="sm mut" style="display:flex;align-items:center"><span>שיא ${ltr(C.r1(Math.max(...W.map(x => x[1]))))}, אחרון ${ltr(C.r1(W[W.length - 1][1]))}</span>${ic('next')}</span></button>${lineChart(W.map(x => [dnum(x[0]), x[1], C.r1(x[1])]), { gap: 10, color: 'var(--t)', h: 130, label: 'משקל גוף שבועי' })}</section>` : ''}
  ${links()}`;
};
function vol() { // השבוע האחרון שהיה בו אימון, מול התוכנית
  const db = st.db, w = C.weeks(db, today()).filter(x => x[1] >= 5).pop(); if (!w || !db.plan.length) return ''; const L = C.volume(db, w[0]), m = Math.max(...L.flatMap(x => x[1])), low = L.filter(x => x[1][0] < x[1][1] * .6);
  return `<section><h2>מול התוכנית, ${sh(w[0])} עד ${sh(C.addDays(w[0], 6))}</h2><p class="sm mut" style="margin-top:4px">הפס הוא מה שעשית, הקו הוא מה שהתוכנית הנוכחית נותנת בשבוע.${low.length ? ' הכי חסר: ' + low.sort((a, b) => a[1][0] / a[1][1] - b[1][0] / b[1][1]).slice(0, 2).map(x => esc(x[0])).join(', ') + '.' : ''}</p><div style="margin-top:8px">${L.map(([n, [a, b]], i) => `<div class="ex g" style="min-height:40px"><span><b style="font-weight:500">${esc(n)}</b></span><span class="meter goal"><b style="--i:${i};width:${a / m * 100}%;background:${a >= b * .8 ? 'var(--w)' : 'var(--c)'}"></b><i style="right:${b / m * 100}%"></i></span><span class="pc num">${ltr(n1(a) + '/' + n1(b))}</span></div>`).join('')}</div></section>`;
}
function links() { // קשרים בין מדדים. רק כשיש מספיק ימים
  const db = st.db, T = [['שעות שינה', 'האנרגיה', D.hours, D.energy], ['איכות השינה', 'האנרגיה', D.quality, D.energy], ['סטרס', 'איכות השינה', D.stress, D.quality]];
  const R = T.map(([a, b, x, y]) => { const p = db.day.filter(d => d[x] > 0 && d[y] > 0).map(d => [+d[x], +d[y]]), vary = new Set(p.map(q => q[0])).size > 2 && new Set(p.map(q => q[1])).size > 2; return [a, b, p.length, p.length >= 21 && vary ? C.corr(p) : null]; });
  return `<section><h2>מה משפיע על מה</h2>${R.map(([a, b, n, r]) => `<div class="li"><span>${a} ו${b}</span><span class="sm ${r !== null && Math.abs(r) > .3 ? 'warm' : 'mut'}">${r === null ? (n < 21 ? `נרשמו ${n} ימים מתוך 21` : 'צריך ימים מגוונים יותר') : Math.abs(r) < .3 ? 'אין קשר ברור' : r > 0 ? 'עולים יחד' : 'אחד עולה, השני יורד'}</span></div>`).join('')}</section>`;
}
V.body = () => {
  const W = C.weights(st.db), L = st.db.day.filter(d => d[D.weight] > 0).pop(), v = W.map(x => x[1]), k = v.indexOf(Math.max(...v)), last = v[v.length - 1], base = W.findIndex(x => x[0] >= '2026-05-01') || 0;
  const r = C.r1(v[k] - v[Math.max(0, base)]), f = C.r1(last - v[k]); ui.w ??= L ? +L[D.weight] : 75;
  return `<button class="back" data-a="tab" data-v="prog">${ic('back')}התקדמות</button><header style="padding:0 24px"><h1 class="find">${!W.length ? 'עוד אין שקילות' : f < -.2 && r > 0 ? `עלית ${r} ק״ג עד ${MON[C.at(C.addDays(W[k][0], 6)).getMonth()]}. מאז ירדת ${-f}.` : `אתה שוקל ${C.r1(last)} ק״ג בממוצע שבועי.`}</h1></header>
  <section style="margin-top:8px">${W.length > 1 ? lineChart(W.slice(-30).map(x => [dnum(x[0]), x[1], C.r1(x[1])]), { axis: 1, gap: 10, color: 'var(--t)', h: 228, ticks: dTicks(W.slice(-30).map(x => x[0])), label: 'ממוצע משקל שבועי' }) : ''}</section>
  <div class="card"><div class="row"><h2>שקילה</h2><p class="sm mut">${L ? 'קודם ' + ltr(L[D.weight]) + ', ב-' + dm(L[0]) : ''}</p></div><div class="big"><button data-h="w" data-v="-1" aria-label="הורד 100 גרם">−</button><input id="f-w" data-in="w" inputmode="decimal" aria-label="משקל בקילו" value="${n1(ui.w)}"><button data-h="w" data-v="1" aria-label="הוסף 100 גרם">+</button></div><button class="btn" style="margin-top:14px" data-a="savew">${dv('weight') ? 'עדכן את השקילה של היום' : 'שמור שקילה'}</button></div>
  ${measBody()}
  <section><h2>הקצב מול המטרה</h2><p class="sm mut" style="margin-top:4px">${(() => { const g = C.pace(st.db, today()), a = C.r1(last * .0025), b = C.r1(last * .005); return (g === null ? 'צריך לפחות 4 שקילות בחמשת השבועות האחרונים כדי לחשב קצב.' : `הקצב עכשיו: ${ltr((g > 0 ? '+' : '') + Math.round(g * 100) / 100)} ק״ג בשבוע.`) + ` התוכנית מוגדרת כעלייה. טווח מקובל הוא בערך ${ltr(a + '–' + b)} ק״ג בשבוע, והמספר הסופי הוא של המאמן.`; })()}</p></section>`;
};
V.night = () => {
  const N = st.db.day.filter(d => d[D.hours] > 0).slice(-14), on = st.db.start, h = new Date(), avg = N.length ? N.reduce((a, d) => a + +d[D.hours], 0) / N.length : 0, last = N[N.length - 1], el = on ? (Date.now() - on) / 36e5 : 0, f = on && el < 16, t = last && last[0] === date() && !f;
  const R = [...N, ...Array(0)], mx = Math.max(9, ...N.map(d => +d[D.hours]));
  return `<div class="nightbg"></div><header class="top"><p class="sm mut">${f ? 'הלכת לישון ב-' + C.hhmm(new Date(on)) : 'יום ' + DAYS[h.getDay()]}</p></header>
  <div style="padding:38px 24px 0">${t ? `<h1 style="font-size:50px;line-height:1.05;font-weight:700">${dur(last[D.hours])} שעות</h1><p class="mut" style="margin-top:12px;font-size:18px">${last[D.bed] ? last[D.bed] + ' עד ' + last[D.wake] + '. ' : ''}${last[D.quality] ? 'איכות: ' + FIVE[last[D.quality] - 1] + '.' : 'איך ישנת?'}</p>${last[D.quality] ? '' : `<div class="five" style="margin-top:16px">${FIVE.map((x, i) => `<button data-a="rate" data-k="quality" data-v="${i + 1}">${x}</button>`).join('')}</div>`}` : `<p class="clock" id="clk">${C.hhmm(h)}</p><h1 style="margin-top:14px;font-size:34px;font-weight:700">${f ? (el < .75 ? 'לילה טוב' : 'בוקר טוב') : 'לילה טוב'}</h1><p class="mut" style="margin-top:8px;font-size:17px">${f ? 'כשתקום, לחיצה אחת והשעות נרשמות.' : 'לחיצה אחת עכשיו, ואחת כשתקום.'}</p>`}</div>
  <section style="margin-top:34px"><button class="btn c" data-a="${f ? 'wake' : 'sleep'}" style="min-height:64px;font-size:20px">${f ? 'קמתי' : 'הולך לישון'}</button>${f ? '<button class="btn" style="background:none;color:var(--m);min-height:48px;font-size:15px;font-weight:400" data-a="sleep0">לחצתי בטעות</button>' : ''}</section>
  ${N.length ? `<section style="margin-top:38px"><div class="row"><h2>${N.length} הלילות האחרונים שנרשמו</h2><p class="cool num" style="font-size:24px;font-weight:600">${dur(avg)}</p></div><div class="bars night" role="img" aria-label="שעות שינה, ${N.length} לילות">${R.map((d, i) => `<i style="--i:${i * 2};height:${d[D.hours] / mx * 100}%"></i>`).join('')}</div><div class="ax"><span>${sh(N[0][0])}</span><span>${sh(last[0])}</span></div></section>` : ''}`;
};
const dur = x => { const m = Math.round(x * 60); return Math.floor(m / 60) + ':' + C.pad(m % 60); };
V.check = () => {
  const db = st.db, W = C.weeks(db, today()).map(x => x[0]); if (!W.length) return V.today(); const dd = new Set(db.day.map(d => C.weekOf(d[0]))), act = w => db.sets.some(s => C.setWeek(s) === w) || dd.has(w);
  ui.cw ??= [...W].reverse().find(act) || W[W.length - 1]; const c = C.check(db, ui.cw), i = W.indexOf(ui.cw), no = [!c.weight && 'שקילה', !c.nights && 'שינה'].filter(Boolean);
  return `<button class="back" data-a="tab" data-v="today">${ic('back')}היום</button><header style="padding:0 24px"><h1 class="find">${c.days ? `${c.days === 1 ? 'אימון אחד' : c.days + ' אימונים'}${no.length ? ', בלי ' + no.join(' ובלי ') : ' ומעקב מלא'}` : 'לא נרשמו אימונים בשבוע הזה'}</h1>
  <div class="row" style="margin-top:8px;align-items:center"><button class="ar" style="width:44px;height:44px" data-a="cw" data-v="${W[i - 1] || ''}" ${i > 0 ? '' : 'disabled'} aria-label="שבוע קודם">${ic('back')}</button><p class="mut">${dm(c.w)} עד ${dm(c.end)}</p><button class="ar" style="width:44px;height:44px" data-a="cw" data-v="${W[i + 1] || ''}" ${W[i + 1] ? '' : 'disabled'} aria-label="שבוע הבא">${ic('next')}</button></div></header>
  <section class="tiles" style="margin-top:18px">${[[c.days, 'אימונים מתוך 4'], [c.sets, 'סטים'], c.weight && [C.r1(c.weight), 'ק״ג בממוצע'], c.sleep && [dur(c.sleep), 'שעות שינה בממוצע'], c.foodN && [c.food + '/' + c.foodN, 'ימים לפי התפריט'], c.steps && [Math.round(c.steps).toLocaleString('he'), 'צעדים ביום']].filter(Boolean).map(([a, b]) => `<div class="tile"><b><span class="ltr">${a}</span></b><p>${b}</p></div>`).join('')}</section>
  ${c.better.length ? `<section><h2>מה השתפר מהרישום הקודם</h2><ul style="margin-top:4px">${c.better.slice(0, 6).map(b => `<li class="li"><span>${esc(he(b.ex))}</span>${vs(b.a, b.b)}</li>`).join('')}</ul></section>` : ''}
  ${c.notes.length || c.marks.length ? `<section><h2>מה כתבת באימונים</h2><ul style="margin-top:4px">${c.notes.map(n => `<li class="li" style="display:block;padding:10px 0"><span class="mut sm">${ltr(esc(n[2]))}, ${sh(n[0])}</span><br>${esc(n[3])}</li>`).join('')}${c.marks.map(s => `<li class="li" style="display:block;padding:10px 0"><span class="mut sm">${esc(he(s[S.ex]))}, סט ${s[S.n]}</span><br>${esc(s[S.note])}</li>`).join('')}</ul></section>` : ''}
  <section><label for="msg" style="display:block;margin-bottom:10px;font-size:17px;font-weight:600">מה תרצה להגיד למאמן?</label><textarea id="msg" rows="4" placeholder="איך הרגשת, מה כאב, מה לשנות">${esc(box.getItem('msg.' + ui.cw) || '')}</textarea><button class="btn" style="margin-top:14px" data-a="share">${navigator.share && !DEMO ? 'שתף עם המאמן' : 'העתק את הסיכום'}</button></section>`;
};
function checkText() { const c = C.check(st.db, ui.cw), t = $('#msg')?.value.trim(), L = [`סיכום שבוע ${sh(c.w)} עד ${sh(c.end)}`, `אימונים: ${c.days} מתוך 4, ${cnt(c.sets)}`];
  if (c.weight) L.push(`משקל ממוצע: ${C.r1(c.weight)} ק״ג` + (c.prevWeight ? ` (לפני כן ${C.r1(c.prevWeight)})` : '')); else L.push('משקל: לא נשקלתי');
  if (c.sleep) L.push(`שינה: ${dur(c.sleep)} שעות בממוצע, ${c.nights === 1 ? 'לילה אחד' : c.nights + ' לילות'}`); if (c.energy) L.push(`אנרגיה: ${C.r1(c.energy)} מתוך 5`); if (c.stress) L.push(`סטרס: ${C.r1(c.stress)} מתוך 5`); if (c.steps) L.push(`צעדים: ${Math.round(c.steps).toLocaleString('he')} ביום`); if (c.foodN) L.push(`תזונה לפי התפריט: ${c.food} מתוך ${c.foodN} שנרשמו`);
  if (c.better.length) L.push('', 'השתפר:', ...c.better.slice(0, 6).map(b => `${he(b.ex)}: \u2066${n1(b.a[S.kg])}×${b.a[S.reps]}\u2069 ← \u2066${n1(b.b[S.kg])}×${b.b[S.reps]}\u2069`)); if (c.notes.length || c.marks.length) L.push('', 'הערות:', ...c.notes.map(n => `\u2066${n[2]}\u2069 (${sh(n[0])}): ${n[3]}`), ...c.marks.map(s => `${he(s[S.ex])}, סט ${s[S.n]}: ${s[S.note]}`)); if (t) L.push('', t); return L.join('\n'); }

/* ---------- חלונות ---------- */
let opener; const sheet = h => { $('.toast')?.remove(); opener = document.activeElement; over.innerHTML = `<div class="veil" data-a="close"><div class="sheet" role="dialog" aria-modal="true" tabindex="-1">${h}</div></div>`; over.querySelector('.sheet').focus(); document.body.style.overflow = 'hidden'; };
const close = () => { over.innerHTML = ''; document.body.style.overflow = ''; opener?.focus?.(); };
const SH = {};
SH.daily = () => sheet(`<h2>${new Date().getHours() < 14 ? 'רישום הבוקר' : 'רישום היום'}</h2><p class="sm mut" style="margin-top:4px">כל דבר נשמר ברגע שלוחצים. אפשר לדלג על מה שרוצים.</p>
  <h3>משקל</h3><div class="big" style="margin-top:0"><button data-h="w" data-v="-1" aria-label="הורד 100 גרם">−</button><input id="f-w" data-in="w" inputmode="decimal" aria-label="משקל בקילו" value="${n1(ui.w = +dv('weight') || +(st.db.day.filter(d => d[D.weight] > 0).pop() || [])[D.weight] || 75)}"><button data-h="w" data-v="1" aria-label="הוסף 100 גרם">+</button></div><button class="btn q" style="min-height:48px;font-size:16px;margin-top:8px" data-a="savew">${dv('weight') ? 'נשמר. לעדכן?' : 'שמור משקל'}</button>
  ${[['quality', 'איך ישנת?', FIVE], ['energy', 'אנרגיה', FIVE], ['stress', 'סטרס', ['אפס', 'קצת', 'בינוני', 'הרבה', 'קיצוני']]].map(([k, t, o]) => `<h3>${t}</h3><div class="five">${o.map((x, i) => `<button data-a="rate" data-k="${k}" data-v="${i + 1}" aria-pressed="${+dv(k) === i + 1}">${x}</button>`).join('')}</div>`).join('')}
  <h3>אכלת לפי התפריט?</h3><div class="three">${['כן', 'בערך', 'לא'].map(x => `<button data-a="rate" data-k="food" data-v="${x}" aria-pressed="${dv('food') === x}">${x}</button>`).join('')}</div>
  <h3>איפה אתה?</h3><div class="three" style="grid-template-columns:repeat(2,minmax(0,1fr))">${['בסיס', 'בית'].map(x => `<button data-a="rate" data-k="place" data-v="${x}" aria-pressed="${dv('place') === x}">${x}</button>`).join('')}</div>
  <h3><label for="f-steps">צעדים</label></h3><input class="f" id="f-steps" inputmode="numeric" placeholder="למשל 8200" value="${esc(dv('steps') || '')}" data-ch="steps"><button class="btn" style="margin-top:20px" data-a="close">סגור</button>`);
SH.exd = ex => { const H = C.history(st.db, [ex]).filter(h => C.best(h) && h.date), R = [...H].reverse(), b = R.reduce((m, h) => C.e1(C.best(h)[S.kg], C.best(h)[S.reps]) > C.e1(m[S.kg], m[S.reps]) ? C.best(h) : m, C.best(R[0])), x = C.exInfo(st.db, ex);
  sheet(`<h2>${esc(he(ex))}</h2><p class="sm mut">${esc(x[1])}${x[2] ? ', וגם ' + esc(x[2]) : ''}</p>${R.length > 1 ? lineChart(R.map(h => { const s = C.best(h); return [dnum(h.date), C.e1(s[S.kg], s[S.reps]), n1(s[S.kg]) + ' × ' + s[S.reps]]; }), { fill: 1, dots: 1, min: 2, ticks: dTicks(R.map(h => h.date)), label: 'הסט החזק בכל שבוע' }) : ''}<p style="margin-top:12px">השיא שלך: ${ltr(n1(b[S.kg]) + ' × ' + b[S.reps])}, שווה ערך לכ-${ltr(Math.round(C.e1(b[S.kg], b[S.reps])))} ק״ג לחזרה אחת.</p>${(() => { const z = C.sides(st.db, ex), r = C.rests(st.db, ex); return (z ? `<p style="margin-top:8px">${z.weak ? `צד ${z.weak} חלש יותר ב-${ltr(Math.abs(C.r1(z.pc)) + '%')}` : 'ימין ושמאל שווים'}, לפי ${z.n === 1 ? 'סט אחד' : z.n + ' סטים'}.</p>` : '') + (r ? `<p style="margin-top:8px">מנוחה ממוצעת: ${clk(r)}.</p>` : ''); })()}<h3>כל האימונים</h3><ul>${H.map(h => `<li class="li"><span class="mut">${h.meso ? 'שבוע ' + h.wk + ', ' : ''}${sh(h.date)}</span><span class="num ltr">${h.sets.map(s => n1(s[S.kg] || '?') + '×' + (s[S.reps] || '?') + (s[S.repsL] > 0 && +s[S.repsL] !== +s[S.reps] ? '|' + s[S.repsL] : '')).join('&nbsp;&nbsp; ')}</span>${h.sets.some(s => s[S.note]) ? `<small class="mut" style="grid-column:1/-1">${esc([...new Set(h.sets.map(s => s[S.note]).filter(Boolean))].join('. '))}</small>` : ''}</li>`).join('')}</ul><button class="btn q" style="margin-top:18px" data-a="close">סגור</button>`); };
SH.exlist = () => sheet(`<h2>${ltr(esc(plan()[0][1]))}</h2><ul style="margin-top:10px">${plan().map((p, i) => { const k = C.parseScheme(p[5]).length, m = mine(p).length; return `<li><button class="li" style="width:100%;text-align:right;min-height:54px" data-a="jump" data-v="${i}"><span ${i === ui.i ? 'style="font-weight:700"' : ''}>${esc(p[4])}</span><span class="num ${m >= k ? 'warm' : 'mut'}">${m >= k ? 'הושלם' : ltr(m + '/' + k)}</span></button></li>`; }).join('')}</ul><button class="btn q" style="margin-top:18px" data-a="close">סגור</button>`);
SH.pin = () => sheet(`<h2>הערה קבועה</h2><p class="sm mut" style="margin:4px 0 14px">תופיע בכל פעם שתגיע ל${esc(cur()[4])}.</p><textarea id="pint" rows="3" maxlength="200" aria-label="הערה קבועה" placeholder="מושב 4, אחיזה צרה, המכונה ליד החלון">${esc((st.db.pins || {})[cur()[3]] || '')}</textarea><button class="btn" style="margin-top:14px" data-a="savepin">שמור</button>`);
// כל תרגיל אפשר להחליף בכל תרגיל. קודם מאותו שריר, אחר כך כל השאר
const lastKg = e => { const b = C.history(st.db, [e]).map(C.best).find(Boolean); return b ? ltr(n1(b[S.kg]) + ' × ' + b[S.reps]) : ''; };
SH.swap = (q = '') => { const p = cur(), o = p[9] || p[3], M = [...new Set(Object.values({ ...st.db.ex, ...(st.db.cfg?.ex || {}) }).map(x => x[1]))].sort(), m0 = C.exInfo(st.db, o)[1];
  sheet(`<h2>במקום ${esc(p[4])}</h2><div class="seg" style="margin:14px 0 0" role="group" aria-label="לכמה זמן"><button data-a="always" data-v="0" aria-pressed="${!ui.always}">רק היום</button><button data-a="always" data-v="1" aria-pressed="${!!ui.always}">תמיד</button></div>
  <p class="sm mut" style="margin:10px 0">${ui.always ? 'התוכנית בגיליון תתעדכן. הסטים והטווח נשארים כמו שהמאמן קבע, והתרגיל המקורי נשמר כדי שאפשר יהיה לחזור אליו.' : 'התוכנית לא משתנה. מחר הכול חוזר לרגיל.'}${mine(p).length ? ' הסטים שכבר רשמת נשארים תחת התרגיל הנוכחי.' : ''}</p>
  ${p[9] ? `<button class="btn q" style="margin-bottom:12px;min-height:50px;font-size:16px" data-a="swap" data-v="">חזור ל${esc(C.exInfo(st.db, p[9])[0])}</button>` : ''}
  <input class="f" id="swq" data-in="swq" placeholder="חיפוש או תרגיל חדש" aria-label="חיפוש תרגיל" autocomplete="off" value="${esc(q)}"><div id="swl"></div><button class="btn q" style="margin-top:18px" data-a="close">סגור</button><template id="swt">${M.map(m => `<option ${m === m0 ? 'selected' : ''}>${esc(m)}</option>`).join('')}</template>`); SH.swaplist(q); };
SH.swaplist = q => { const p = cur(), o = p[9] || p[3], mu = C.exInfo(st.db, o)[1], busy = new Set(plan().map(x => x[3])), all = { ...(st.db.cfg?.ex || {}), ...st.db.ex }, k = q.trim().toLowerCase(), last = {}; st.db.sets.forEach(s => { const d = s[S.date] || s[S.week]; if (d && !(last[s[S.ex]] > d)) last[s[S.ex]] = d; });
  const L = Object.keys(all).filter(e => !busy.has(e) && (!k || (e + ' ' + all[e][0] + ' ' + all[e][1]).toLowerCase().includes(k))).sort((a, b) => (all[b][1] === mu) - (all[a][1] === mu) || (last[b] || '').localeCompare(last[a] || '')); let head = '';
  $('#swl').innerHTML = `<ul>${L.slice(0, k ? 30 : 60).map(e => { const t = all[e][1] === mu ? 'אותו שריר: ' + mu : 'כל השאר', h = t !== head ? `<li><h3>${esc(head = t)}</h3></li>` : ''; return h + `<li><button class="li" style="width:100%;text-align:right;min-height:54px" data-a="swap" data-v="${esc(e)}"><span>${esc(all[e][0])}<small class="mut" style="display:block">${esc(all[e][1])}</small></span><span class="mut">${lastKg(e)}</span></button></li>`; }).join('')}</ul>${k && !Object.keys(all).some(e => e.toLowerCase() === k || all[e][0].toLowerCase() === k) ? `<h3>תרגיל חדש</h3><label class="sm mut" for="swm">איזה שריר?</label><select class="f" id="swm" style="margin:6px 0 10px">${$('#swt').innerHTML}</select><button class="btn" style="min-height:50px;font-size:16px" data-a="swap" data-n="1" data-v="${esc(q.trim())}">הוסף: ${esc(q.trim())}</button>` : ''}`; };
const TAGS = ['כאב', 'עזרו לי', 'טווח חלקי', 'היה קל', 'היה כבד', 'מכונה אחרת'];
SH.snote = () => { const s = bound() || mine(cur()).pop(); if (!s) return; ui.ns = s[S.id]; const a = String(s[S.note] || '').split(', '), t = a.filter(x => TAGS.includes(x)), r = a.filter(x => !TAGS.includes(x)).join(', ');
  sheet(`<h2>הערה לסט ${s[S.n]}</h2><p class="sm mut" style="margin:4px 0 14px">תופיע שוב כשתגיע לאותו סט בפעם הבאה.</p><div class="three">${TAGS.map(x => `<button data-a="tag" data-v="${x}" aria-pressed="${t.includes(x)}">${x}</button>`).join('')}</div><textarea id="snt" rows="2" maxlength="150" style="margin-top:12px" aria-label="הערה חופשית" placeholder="כל דבר אחר">${esc(r)}</textarea><button class="btn" style="margin-top:14px" data-a="savesnote">שמור</button>`); };
const wrow = () => (st.db.wnotes || []).find(x => x[0] === today() && +x[1] === +ui.day), saveW = t => { t = t.trim(); if (t !== (wrow()?.[3] || '')) st.do({ op: 'wnote', date: today(), day: +ui.day, ses: plan()[0]?.[1] || '', text: t.slice(0, 1000) }); };
SH.wnote = () => sheet(`<h2>הערה למאמן על האימון</h2><p class="sm mut" style="margin:4px 0 14px">נכנסת לבד לסיכום השבועי.</p><textarea id="wnt" rows="4" maxlength="1000" aria-label="הערה למאמן" placeholder="איך הרגיש, מה כאב, מה לשנות">${esc(wrow()?.[3] || '')}</textarea><button class="btn" style="margin-top:14px" data-a="savewnote">שמור</button>`);
const tired = h => Object.entries(h).filter(x => x[1] > .25 && FRONT.has(x[0]) | BODY.K.some(y => y[0].split('|').includes(x[0]))).sort((a, b) => b[1] - a[1]);
SH.body = () => { const h = C.heat(st.db, today(), true), n = {}; st.db.sets.filter(s => s[S.date] === today()).forEach(s => { const x = C.exInfo(st.db, s[S.ex]); n[x[1]] = (n[x[1]] || 0) + 1; if (x[2]) n[x[2]] = (n[x[2]] || 0) + .5; });
  sheet(`<h2>מה עבד היום</h2>${bodies(h)}<ul>${Object.entries(n).sort((a, b) => b[1] - a[1]).map(([m, v]) => `<li class="li"><span>${esc(m)}</span><span class="num mut">${n1(v)} סטים</span></li>`).join('') || '<li class="mut">עוד לא נרשם סט היום.</li>'}</ul><p class="xs mut" style="margin-top:10px">שריר שעבד בעקיפין נספר כחצי סט.</p><button class="btn q" style="margin-top:18px" data-a="close">סגור</button>`); };
/* ---------- היקפים ---------- */
const MEAS = [['waist', 'מותניים', 'בגובה הטבור, בלי להכניס בטן'], ['chest', 'חזה', 'בגובה הפטמות, אחרי נשיפה'], ['shoulders', 'כתפיים', 'בנקודה הכי רחבה'], ['armR', 'זרוע ימין', 'מכווצת, בשיא'], ['armL', 'זרוע שמאל', 'מכווצת, בשיא'], ['thighR', 'ירך ימין', 'באמצע הירך, בעמידה'], ['thighL', 'ירך שמאל', 'באמצע הירך, בעמידה'], ['calf', 'תאומים', 'בנקודה הכי רחבה']];
const mser = k => (st.db.meas || []).filter(r => r[C.M[k]] > 0).map(r => [r[0], +r[C.M[k]]]);
const mdue = () => { const L = (st.db.meas || []).map(r => r[0]).pop(); return L ? Math.round((C.at(today()) - C.at(L)) / 864e5) : null; };
SH.meas = () => { const t = (st.db.meas || []).find(r => r[0] === today()); sheet(`<h2>היקפים</h2><p class="sm mut" style="margin-top:4px">פעם בשבוע, באותו יום ובאותה שעה, עדיף בבוקר. בסנטימטרים. אפשר למלא רק חלק.</p><div class="mform">${MEAS.map(([k, n, h]) => { const s = mser(k).filter(x => x[0] !== today()).pop(); return `<label for="m-${k}"><b>${n}</b><small>${h}</small></label><input class="f num" id="m-${k}" inputmode="decimal" autocomplete="off" placeholder="${s ? n1(s[1]) : ''}" value="${t && t[C.M[k]] > 0 ? n1(t[C.M[k]]) : ''}">`; }).join('')}</div><p class="xs mut">המספר האפור הוא מה שהיה בפעם הקודמת.</p><button class="btn" style="margin-top:14px" data-a="savemeas">שמור</button>`); };
function measBody() { // הגוף עם קווי המדידה, המספר העדכני והשינוי מהמדידה הראשונה
  const P = { shoulders: [98, 266, 168, 'R'], armR: [88, 114, 232, 'R', 262], thighR: [119, 156, 396, 'R'], calf: [124, 161, 545, 'R'], chest: [124, 240, 196, 'L', 190], armL: [250, 276, 232, 'L', 278], waist: [131, 232, 300, 'L', 356], thighL: [206, 243, 420, 'L', 440] }, pick = ui.mm ||= 'waist';
  const g = MEAS.map(([k, n]) => { const [x1, x2, y, sd, ty = y] = P[k], s = mser(k), v = s[s.length - 1], d = s.length > 1 ? C.r1(v[1] - s[0][1]) : null, on = k === pick, R = sd === 'R', X = R ? -62 : 424, edge = R ? x1 : x2, c = on ? 'var(--w)' : '#5B7386';
    return `<g data-a="mpick" data-v="${k}" style="cursor:pointer" role="button" aria-label="${n}"><rect x="${R ? -66 : 322}" y="${ty - 26}" width="108" height="62" fill="transparent"/><path d="M${x1} ${y}Q${(x1 + x2) / 2} ${y + 9} ${x2} ${y}" fill="none" stroke="${c}" stroke-width="${on ? 5 : 3}" stroke-linecap="round"/><path d="M${edge} ${y}L${R ? 34 : 328} ${ty}" fill="none" stroke="${c}" stroke-width="1.500" opacity=".7"/><text x="${X}" y="${ty - 6}" text-anchor="${R ? 'start' : 'end'}" class="${on ? 'on' : ''}">${n}</text><text x="${X}" y="${ty + 19}" text-anchor="${R ? 'start' : 'end'}" class="v">${v ? n1(v[1]) : '·'}${d ? `<tspan class="d" dx="6">${d > 0 ? '+' : '−'}${Math.abs(d)}</tspan>` : ''}</text></g>`; }).join('');
  const s = mser(pick), nm = MEAS.find(x => x[0] === pick)[1], d = mdue(), R = mser('armR').pop(), L = mser('armL').pop(), gap = R && L && R[0] === L[0] ? C.r1(R[1] - L[1]) : 0;
  return `<section><div class="row" style="align-items:center"><div><h2>היקפים</h2><p class="sm mut">${d === null ? 'עוד לא נמדדו' : d === 0 ? 'נמדדו היום' : 'נמדדו לפני ' + (d === 1 ? 'יום' : d + ' ימים')}</p></div><button class="chip" style="color:var(--t);font-weight:600" data-a="meas">${d === 0 ? 'עדכן' : 'מדוד'}</button></div>
  ${figure('F', {}, { cls: 'meas', box: '-70 44 502 630', more: g })}${s.length > 1 ? `<h3 class="sm" style="margin-top:8px">${nm}, ${ltr(n1(s[0][1]))} בהתחלה ו-${ltr(n1(s[s.length - 1][1]))} עכשיו</h3>${lineChart(s.map(x => [dnum(x[0]), x[1], n1(x[1])]), { axis: 1, dots: s.length < 12, color: 'var(--c)', h: 170, min: 1, ticks: dTicks(s.map(x => x[0])), label: nm })}` : `<p class="sm mut" style="margin-top:8px">${s.length ? nm + ': מדידה אחת. מהמדידה השנייה יופיע כאן גרף, וליד כל מספר השינוי.' : 'אחרי המדידה הראשונה המספרים יופיעו על הגוף. לחיצה על אזור פותחת את הגרף שלו.'}</p>`}${Math.abs(gap) >= .5 ? `<p class="sm mut" style="margin-top:8px">זרוע ${gap > 0 ? 'ימין' : 'שמאל'} גדולה ב-${ltr(Math.abs(gap))} ס״מ.</p>` : ''}</section>`;
}
/* ---------- היום: אוכל, רצף, שרירים ---------- */
function foodBox() {
  const G = st.db.goals || [], has = st.db.sets.some(s => s[S.date] === today()), kind = tmp().food || (has ? 'אימון' : 'מנוחה'), g = n => +(G.find(x => x[0] === n && x[3] === 'יום ' + kind) || [])[1] || 0, kcal = g('קלוריות'); if (!kcal) return '';
  const M = [['חלבון', g('חלבון'), 4, 'var(--w)'], ['פחמימה', g('פחמימה'), 4, 'var(--c)'], ['שומן', g('שומן'), 9, 'var(--sand)']], t = M.reduce((a, m) => a + m[1] * m[2], 0) || 1;
  return `<section><div class="row" style="align-items:center"><h2>לאכול היום</h2><div class="seg s" role="group" aria-label="סוג היום">${['אימון', 'מנוחה'].map(x => `<button data-a="food" data-v="${x}" aria-pressed="${kind === x}">יום ${x}</button>`).join('')}</div></div>
  <p style="margin-top:12px"><b class="num" style="font-size:46px;line-height:1;font-weight:600">${kcal.toLocaleString('he')}</b> <span class="mut">קלוריות</span></p><div class="split" aria-hidden="true">${M.map(m => `<i style="flex:${m[1] * m[2] / t};background:${m[3]}"></i>`).join('')}</div>
  <div class="mac">${M.map(m => `<div><b class="num">${m[1]}<small> גרם</small></b><span><i style="background:${m[3]}"></i>${m[0]}</span></div>`).join('')}</div></section>`;
}
function streakBox() {
  const T = today(), s = C.streak(st.db, T), w0 = C.addDays(C.weekOf(T), -28), L = v => !v ? 0 : v < 2 ? 1 : v < 4 ? 2 : v < 7 ? 3 : 4, n = s.n;
  return `<section><div class="row"><h2>${n ? (n === 1 ? 'רצף של יום אחד' : 'רצף של ' + n + ' ימים') : 'רצף חדש מתחיל היום'}</h2><p class="sm mut">שיא ${s.best}</p></div><p class="sm mut" style="margin-top:4px">${s.today ? 'היום כבר נספר.' : 'ערך אחד היום מספיק.'} ${s.free ? 'נשאר לך יום חופשי השבוע.' : 'היום החופשי של השבוע נוצל.'}</p>
  <div class="cal" role="img" aria-label="חמשת השבועות האחרונים">${['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ש'].map(x => `<span>${x}</span>`).join('')}${Array.from({ length: 35 }, (_, i) => { const d = C.addDays(w0, i); return `<i class="l${L(s.c[d])} ${d === T ? 'now' : ''} ${d > T ? 'fut' : ''}">${C.at(d).getDate()}</i>`; }).join('')}</div></section>`;
}
function heatBox() {
  const h = C.heat(st.db, today()), a = tired(h); return `<section><h2>השרירים שלך עכשיו</h2><p class="sm mut" style="margin-top:4px">${a.length ? 'חמים: ' + a.slice(0, 3).map(x => esc(x[0])).join(', ') + '. הצבע דועך במשך כמה ימים.' : 'הכול נח. אחרי אימון השרירים שעבדו נדלקים, ודועכים במשך כמה ימים.'}</p>${bodies(h)}</section>`;
}
function starLine(P) { const x = C.star(st.db, P, today(), place()); if (!x) return ''; return `<button class="star" data-a="star" data-v="${esc(pk(x.p))}"><span class="xs mut">התרגיל של היום</span><b>${esc(x.p[4])}</b><span class="sm">השיא ${ltr(n1(x.rec[S.kg]) + ' × ' + x.rec[S.reps])}. ${ltr(n1(x.kg) + ' × ' + x.need)} שובר אותו.</span></button>`; }
SH.set = () => sheet(`<h2>הגדרות</h2>${DEMO ? '<p class="mut" style="margin-top:8px">זאת גרסת ניסיון, אז אין בה חיבור לגיליון.</p><button class="btn q" style="margin-top:16px" data-a="reset">אפס את הניסיון</button>' : `<h3><label for="lnk">הקישור האישי</label></h3><input class="f ltr" id="lnk" type="password" autocomplete="off" placeholder="https://script.google.com/..." value="${esc(link())}"><p class="sm mut" style="margin-top:8px">מהגיליון: אייפון, ואז הקישור לכפתור. הוא נשמר רק בטלפון הזה.</p><button class="btn" style="margin-top:14px" data-a="savelink">חבר</button><p class="sm ${st.err ? '' : 'mut'}" style="margin-top:14px" id="cst">${esc(status())}</p><button class="btn q" style="margin-top:10px" data-a="pull">רענן מהגיליון</button>`}<button class="btn q" style="margin-top:10px" data-a="close">סגור</button><p class="xs mut" style="margin-top:18px">ציור השרירים: react-native-body-highlighter 3.2.0, Copyright (c) 2022 ELABBASSI Hicham, רישיון MIT.</p>`);
const status = () => !link() ? 'לא מחובר.' : st.state === 'sync' ? 'מסנכרן...' : st.err ? 'לא הצלחתי להתחבר: ' + st.err + (st.q.length ? '. ' + st.q.length + ' רישומים שמורים בטלפון.' : '') : st.last ? 'מסונכרן. עודכן ב-' + C.hhmm(new Date(st.last)) : 'עוד לא סונכרן.';
SH.finish = () => { const T = today(), s = st.db.sets.filter(x => x[S.date] === T && +x[S.day] === +ui.day), vol = s.reduce((a, x) => a + (x[S.kg] || 0) * (x[S.reps] || 0), 0), names = [...new Set(s.map(x => x[S.ex]))];
  const up = names.map(ex => { const p = plan().find(q => q[3] === ex), h = C.history(st.db, p ? C.names(p) : [ex]), i = h.findIndex(x => x.sets.some(y => y[S.date] === T)), b = C.best(h[i]), o = h.slice(i + 1).find(x => C.best(x)); if (!b || !o) return null; const a = C.best(o); return C.e1(b[S.kg], b[S.reps]) > C.e1(a[S.kg], a[S.reps]) * 1.001 ? [ex, a, b] : null; }).filter(Boolean);
  const all = plan().reduce((a, p) => a + C.parseScheme(p[5]).length, 0), rc = race(), av = s.filter(x => x[S.rest] > 0 && x[S.n] > 1).map(x => +x[S.rest]); setTimeout(() => countUp(), 60);
  sheet(!s.length ? `<h2>עוד לא נרשם סט</h2><p class="mut" style="margin-top:8px">כשתרשום סטים, הסיכום יופיע כאן.</p><button class="btn" style="margin-top:18px" data-a="close">חזור לאימון</button>` : `<h2>${s.length >= all ? 'סיימת את כל האימון' : 'סיכום האימון'}</h2><div class="tiles" style="margin-top:16px"><div class="tile" style="background:var(--s2)"><b class="num" data-up="${s.length}">${s.length}</b><p>סטים מתוך ${all}</p></div><div class="tile" style="background:var(--s2)"><b class="num" data-up="${Math.round(vol)}">${Math.round(vol).toLocaleString('he')}</b><p>ק״ג הרמת בסך הכול</p></div>${rc.n ? `<div class="tile" style="background:var(--s2)"><b class="num"><span class="ltr">${rc.w}/${rc.n}</span></b><p>סטים שעקפו את הפעם הקודמת</p></div>` : ''}${av.length ? `<div class="tile" style="background:var(--s2)"><b class="num">${clk(av.reduce((a, b) => a + b) / av.length)}</b><p>מנוחה ממוצעת</p></div>` : ''}</div>
  ${up.length ? `<h3>${up.length === 1 ? 'תרגיל אחד השתפר' : up.length + ' תרגילים השתפרו'}</h3><ul>${up.map(([e, a, b]) => `<li class="li"><span>${esc(he(e))}</span>${vs(a, b)}</li>`).join('')}</ul>` : ''}${bodies(C.heat(st.db, T, true))}<h3><label for="wnt">הערה למאמן</label></h3><textarea id="wnt" rows="2" maxlength="1000" placeholder="איך הרגיש, מה כאב, מה לשנות">${esc(wrow()?.[3] || '')}</textarea><button class="btn" style="margin-top:20px" data-a="done">סיום</button><button class="btn q" style="margin-top:10px" data-a="close">חזור לאימון</button>`); };
function countUp() { if (matchMedia('(prefers-reduced-motion:reduce)').matches) return; over.querySelectorAll('[data-up]').forEach(e => { const n = +e.dataset.up, t0 = performance.now(); (function f(t) { const k = Math.min(1, (t - t0) / 900), v = Math.round(n * (1 - (1 - k) ** 3)); e.textContent = v.toLocaleString('he'); if (k < 1 && e.isConnected) requestAnimationFrame(f); })(t0); }); }
let tt; function toast(m, undo) { $('.toast')?.remove(); const e = document.createElement('div'); e.className = 'toast'; e.setAttribute('role', 'status'); e.textContent = m; if (undo) { const b = document.createElement('button'); b.textContent = 'בטל'; b.onclick = () => { e.remove(); undo(); draw(); }; e.append(b); } document.body.append(e); clearTimeout(tt); tt = setTimeout(() => e.remove(), undo ? 5000 : 2600); }

/* ---------- ציור ופעולות ---------- */
function draw(anim) {
  const y = scrollY, f = document.activeElement?.id; app.className = (ui.tab === 'work' ? 'full' : '') + (anim ? '' : ' still');
  if (!DEMO && link() && !st.last && !st.db.plan.length) { app.innerHTML = `<div class="load"><h1>אימונים</h1><p class="mut">${st.err ? esc(st.err) : 'קורא את הנתונים מהגיליון, כמה שניות.'}</p>${st.err ? '<button class="btn" data-a="retry">נסה שוב</button>' : '<i></i>'}</div>`; $('#nav').innerHTML = ''; return; }
  app.innerHTML = V[ui.tab](); const n = { today: 'today', check: 'today', work: 'work', prog: 'prog', body: 'prog', night: 'night' }[ui.tab];
  $('#nav').innerHTML = ui.tab === 'work' && plan().length ? '' : `<nav class="tabs" aria-label="ניווט"><div>${[['today', 'home', 'היום'], ['work', 'gym', 'אימון'], ['prog', 'up', 'התקדמות'], ['night', 'moon', 'לילה']].map(([k, i, t]) => `<button class="${k === 'night' ? 'n' : ''}" data-a="tab" data-v="${k}" ${k === n ? 'aria-current="page"' : ''}>${ic(i)}${t}</button>`).join('')}</div></nav>`;
  if (ui.tab === 'work' && plan().length) app.insertAdjacentHTML('afterbegin', `<button class="back" style="margin:8px 18px -6px" data-a="tab" data-v="today">${ic('back')}היום</button>`);
  cta(); scrollTo(0, anim ? 0 : y); if (!anim && f) document.getElementById(f)?.focus({ preventScroll: true }); wake(ui.tab === 'work' && plan().length > 0);
}
const go = t => { ui.tab = t; const f = () => draw(true); document.startViewTransition && !matchMedia('(prefers-reduced-motion:reduce)').matches ? document.startViewTransition(f) : f(); };
const num = x => { const n = parseFloat(String(x).replace(',', '.')); return isFinite(n) ? n : null; };
const A = {
  tab: v => { flush(); $('.toast')?.remove(); if (v === 'work') ui.edit = null; if (v !== 'check') ui.cw = null; ui.w = undefined; close(); go(v); },
  day: v => { ui.day = +v; ui.i = 0; draw(); },
  short: v => { setTmp({ max: +v, day: ui.day }); ui.i = 0; ui.key = ''; draw(); }, place: v => { const o = place(); box.setItem('place', v); if (o !== v || !dv('place')) setDay({ place: v }); ui.key = ''; draw(); },
  swapsh: () => { ui.always = false; SH.swap(); }, always: v => { ui.always = v === '1'; SH.swap($('#swq')?.value); },
  swap: (v, e) => { const p = cur(), w = { ...tmp().swap }, k = pk(p), o = [...st.db.plan.find(x => pk(x) === k)]; flush(); delete w[k]; let x = v;
    if (e.dataset.n) { x = v.trim().slice(0, 100); st.do({ op: 'cfg', key: 'ex', value: { ...(st.db.cfg?.ex || {}), [x]: [x, $('#swm').value, '', 0] } }); }
    if (!x) x = o[9] && !p[10] ? o[9] : ''; // חזרה לתרגיל המקורי
    const keep = !v && !p[10] || ui.always && x; if (keep) { const put = z => st.do({ op: 'plan', day: +o[0], n: o[2], ex: z[3], he: z[4] }), n = [...o]; n[3] = x; n[4] = C.exInfo(st.db, x)[0]; put(n); setTmp({ swap: w }); ui.key = ''; close(); draw(); return toast('התוכנית עודכנה', () => { put(o); ui.key = ''; }); }
    if (x) w[k] = x; setTmp({ swap: w }); ui.key = ''; close(); draw(); },
  go: () => { tone(); const P = plan(), k = P.findIndex(p => mine(p).length < C.parseScheme(p[5]).length); ui.i = k < 0 ? 0 : k; ui.edit = null; go('work'); },
  ex: v => { flush(); ui.i = Math.max(0, Math.min(plan().length - 1, ui.i + +v)); ui.edit = null; ui.key = ''; go('work'); },
  jump: v => { flush(); ui.i = +v; ui.edit = null; ui.key = ''; close(); go('work'); },
  cta: () => { tone(); const k = ctaState(), f = phase(); flush();
    if (k === 'edit') { ui.edit = null; ui.key = ''; return draw(); } if (k === 'finish') return A.finish(); if (k === 'ex') return A.ex(1);
    if (k === 'start') { const r = f.is === 'rest' ? Math.round((Date.now() - f.at) / 1000) : 0; setTmp({ t: { is: 'set', k: pk(cur()), at: Date.now(), rest: r > 0 && r <= 1800 ? r : null } }); ui.key = ''; draw(); return; }
    const d = Math.round((Date.now() - f.at) / 1000), ok = d >= 3 && d <= 900; record(ok ? f.rest : null, ok ? d : null); },
  lognow: () => { tone(); flush(); if (bound()) { const g = ui.sg; ui.edit = null; ui.kg = ui.kgL = g.kg; ui.reps = ui.repsL = g.reps; } record(); },
  resto: v => { st.do({ op: 'cfg', key: 'rest', value: { ...(st.db.cfg?.rest || {}), [cur()[3]]: +v } }); draw(); },
  side: v => { ui.side = v; draw(); },
  edit: v => { flush(); ui.edit = ui.edit === v ? null : v; ui.key = ''; ui.split = !!ui.edit; draw(); },
  del: () => { clearTimeout(sv); sv = 0; const p = cur(), m = mine(p), s = m.find(x => x[S.id] === ui.edit); if (!s) return; const left = m.filter(x => x !== s), ch = left.map((x, i) => { const y = [...x]; y[S.n] = i + 1; return y; }).filter((y, i) => left[i][S.n] !== y[S.n]); st.do({ op: 'del', id: s[S.id] }, ...ch.map(row => ({ op: 'set', row }))); ui.edit = null; ui.key = ''; draw(); toast('הסט נמחק', () => { st.do({ op: 'set', row: s }, ...left.map(row => ({ op: 'set', row }))); ui.key = ''; }); },
  qual: v => { flush(); const s = bound() || mine(cur()).pop(), row = [...s]; row[S.q] = row[S.q] === v ? '' : v; st.do({ op: 'set', row }); draw(); },
  snote: () => { flush(); SH.snote(); }, tag: (v, e) => e.setAttribute('aria-pressed', e.getAttribute('aria-pressed') !== 'true'),
  savesnote: () => { const s = st.db.sets.find(x => x[S.id] === ui.ns); if (!s) return close(); const t = [...over.querySelectorAll('[data-a=tag][aria-pressed=true]')].map(e => e.dataset.v), row = [...s]; row[S.note] = [...t, $('#snt').value.trim()].filter(Boolean).join(', ').slice(0, 200); st.do({ op: 'set', row }); close(); draw(); },
  wnote: () => SH.wnote(), savewnote: () => { saveW($('#wnt').value); close(); draw(); toast('נשמר, וייכנס לצ׳ק-אין'); },
  later: () => { const p = cur(), k = pk(p); flush(); setTmp({ later: [...(tmp().later || []).filter(x => x !== k), k] }); ui.key = ''; ui.edit = null; go('work'); toast(p[4] + ' עבר לסוף', () => { setTmp({ later: (tmp().later || []).filter(x => x !== k) }); ui.key = ''; }); },
  bodysh: () => SH.body(), food: v => { setTmp({ food: v }); draw(); }, meas: () => SH.meas(), mpick: v => { ui.mm = v; draw(); },
  retry: () => { st.err = ''; draw(); st.sync(true); },
  star: v => { const i = plan().findIndex(p => pk(p) === v); tone(); ui.i = Math.max(0, i); ui.edit = null; ui.key = ''; go('work'); }, exlist: () => SH.exlist(), pin: () => SH.pin(), daily: () => SH.daily(), set: () => SH.set(), exd: v => SH.exd(v), finish: () => { flush(); SH.finish(); },
  savepin: () => { st.do({ op: 'pin', ex: cur()[3], text: $('#pint').value.trim().slice(0, 200) }); close(); draw(); },
  savemeas: () => { const v = {}; for (const [k, t] of MEAS) { const x = $('#m-' + k).value.trim(), n = num(x); if (x === '') { v[k] = ''; continue; } if (!(n >= 10 && n <= 250)) return toast('בדוק את המספר של ' + t); v[k] = C.r1(n); } if (!Object.values(v).some(x => x !== '')) return toast('הכנס לפחות היקף אחד'); st.do({ op: 'meas', date: today(), v }); close(); draw(); toast('ההיקפים נשמרו'); },
  savew: () => { const n = num(ui.w); if (!(n >= 35 && n <= 200)) return toast('המשקל לא נראה נכון'); setDay({ weight: C.r1(n) }); draw(); if (over.innerHTML) { const b = over.querySelector('[data-a=savew]'); if (b) b.textContent = 'נשמר'; } toast('השקילה נשמרה: ' + C.r1(n)); },
  rate: (v, e) => { const k = e.dataset.k, o = dv(k), x = isNaN(+v) ? v : +v; setDay({ [k]: String(o) === String(v) ? '' : x }); if (over.innerHTML) { e.parentNode.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b === e && String(o) !== String(v))); draw(); } else { draw(); toast('נשמר', () => setDay({ [k]: o || '' })); } },
  meso: v => { ui.meso = +v; ui.all = false; go('prog'); }, all: () => { ui.all = !ui.all; draw(); },
  sleep: () => { const old = st.db.start || 0; st.do({ op: 'start', t: Date.now() }); go('night'); toast('לילה טוב. נרשם ' + C.hhmm(new Date()), () => st.do({ op: 'start', t: old })); },
  sleep0: () => { st.do({ op: 'start', t: 0 }); draw(); toast('בוטל'); },
  wake: () => { const b = st.db.start, n = Date.now(), T = date(), o = dayRow(T), bk = o ? { bed: o[D.bed], wake: o[D.wake], hours: o[D.hours], notes: o[D.notes] } : { bed: '', wake: '', hours: '', notes: '' }, h = Math.round((n - b) / 36e3) / 100, f = C.hhmm(new Date(b)), t = C.hhmm(new Date(n));
    const v = o && o[D.wake] ? { hours: Math.round(((+o[D.hours] || 0) + h) * 100) / 100, notes: (o[D.notes] ? o[D.notes] + ', ' : '') + 'שינה נוספת ' + f + ' עד ' + t } : { bed: f, wake: t, hours: h };
    st.do({ op: 'day', date: T, v }, { op: 'start', t: 0 }); go('night'); toast('נרשמו ' + dur(h) + ' שעות', () => st.do({ op: 'day', date: T, v: bk }, { op: 'start', t: b })); },
  cw: v => { if (v) { ui.cw = v; draw(); } },
  share: async () => { const t = checkText(); try { if (navigator.share && !DEMO) return await navigator.share({ text: t }); await navigator.clipboard.writeText(t); toast('הסיכום הועתק'); } catch (e) { if (e.name !== 'AbortError') sheet(`<h2>הסיכום</h2><textarea rows="14" readonly style="margin-top:14px">${esc(t)}</textarea><button class="btn q" style="margin-top:14px" data-a="close">סגור</button>`); } },
  done: () => { const w = $('#wnt'); if (w) saveW(w.value); setTmp({ t: null }); ui.day = null; close(); go('today'); },
  savelink: async () => { const v = $('#lnk').value.trim(); if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec\?code=\w+$/.test(v)) return toast('זה לא נראה כמו הקישור מהגיליון'); box.setItem('link', v); $('#cst').textContent = 'מתחבר...'; await st.sync(true); if ($('#cst')) $('#cst').textContent = status(); ui.day = null; draw(); },
  pull: async () => { $('#cst').textContent = 'מסנכרן...'; await st.sync(true); if ($('#cst')) $('#cst').textContent = status(); draw(); },
  reset: () => { try { Object.keys(localStorage).filter(k => k.startsWith('imun.')).forEach(k => localStorage.removeItem(k)); } catch { } location.reload(); },
  close: (v, e, ev) => { if (e.classList.contains('veil') && ev.target !== e) return; const s = $('#f-steps'); if (s) saveSteps(s); close(); draw(); }
};
function saveSteps(e) { const n = num(e.value.replace(/[,\s]/g, '')); if (e.value === '' ? dv('steps') : n !== +dv('steps')) { if (e.value !== '' && !(n >= 0 && n <= 100000)) return toast('מספר הצעדים לא נראה נכון'); setDay({ steps: e.value === '' ? '' : Math.round(n) }); } }
addEventListener('click', ev => { const e = ev.target.closest('[data-a]'); if (e && !e.disabled) A[e.dataset.a]?.(e.dataset.v, e, ev); });
// לחיצה ארוכה על פלוס ומינוס
let hold; const bump = e => { const k = e.dataset.h, d = +e.dataset.v, s = k === 'w' ? .1 : k === 'reps' ? 1 : C.stepOf(st.db, C.names(cur())), K = k === 'w' ? k : keyOf(k); const v = Math.max(k === 'reps' ? 1 : 0, Math.round(((num(ui[K]) || 0) + d * s) * 100) / 100); ui[K] = v; if (k !== 'w') touched(k); document.querySelectorAll('#f-' + k).forEach(i => { i.value = n1(v); if (!matchMedia('(prefers-reduced-motion:reduce)').matches) i.animate([{ transform: `translateY(${d > 0 ? 8 : -8}px)`, opacity: .3 }, { transform: 'none', opacity: 1 }], { duration: 140, easing: 'ease-out' }); }); };
addEventListener('pointerdown', ev => { const e = ev.target.closest('[data-h]'); if (!e) return; bump(e); clearTimeout(hold); let n = 0; const f = () => { bump(e); hold = setTimeout(f, n++ > 8 ? 45 : 110); }; hold = setTimeout(f, 420); });
['pointerup', 'pointercancel', 'pointerleave', 'blur'].forEach(t => addEventListener(t, () => clearTimeout(hold)));
addEventListener('keydown', ev => { if (ev.key === 'Escape' && over.innerHTML) { close(); draw(); } const e = ev.target.closest?.('[data-h]'); if (e && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); bump(e); } if (ev.key === 'Enter' && ev.target.matches?.('input')) ev.target.blur(); });
addEventListener('focusin', ev => { if (ev.target.matches('.step input,.big input')) ev.target.select(); });
addEventListener('input', ev => { const e = ev.target, k = e.dataset.in; if (e.id === 'msg') return box.setItem('msg.' + ui.cw, e.value); if (!k) return;
  if (k === 'wk') { const W = C.weeks(st.db, today()), x = W[+e.value]; $('#wl').textContent = (x[1] ? 'סטים, ' : 'לא נרשם, ') + sh(x[0]) + ' עד ' + sh(C.addDays(x[0], 6)); $('#wv').textContent = x[1]; $('#wb').querySelectorAll('i').forEach((b, i) => b.style.background = i === +e.value ? 'var(--t)' : W[i][1] < 10 ? 'var(--q)' : 'var(--w2)'); }
  else if (k === 'mw') { const M = C.muscleWeeks(st.db, today()), i = +e.value, a = M.g.map(x => [x[0], x[1][i]]).filter(x => x[1]).sort((x, y) => y[1] - x[1]); $('#ml').textContent = sh(M.w[i]) + ' עד ' + sh(C.addDays(M.w[i], 6)); $('#mv').textContent = a.length ? a.slice(0, 5).map(x => x[0] + ' ' + x[1]).join(', ') : 'לא נרשמו סטים'; $('#mm').querySelectorAll('u').forEach(u => u.classList.toggle('on', +u.dataset.c === i)); }
  else if (k === 'w') ui.w = e.value; else if (k === 'swq') SH.swaplist(e.value); else { ui[keyOf(k)] = e.value; touched(k); } });
addEventListener('focusout', ev => { if (ev.target.matches?.('.step input')) setTimeout(() => { const a = document.activeElement; if (sv || !(a && /INPUT|TEXTAREA/.test(a.tagName))) { flush(); if (ui.tab === 'work' && !over.innerHTML && !(a && a.tagName === 'INPUT')) draw(); } }, 60); });
addEventListener('change', ev => { if (ev.target.dataset.ch === 'steps') saveSteps(ev.target); });
let sx, sy; addEventListener('touchstart', e => { sx = e.target.closest('input,textarea,.veil,.chips') ? null : e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
addEventListener('touchend', e => { if (sx == null || ui.tab !== 'work' || over.innerHTML) return; const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; if (Math.abs(dx) > 80 && Math.abs(dy) < 50) { const n = ui.i + (dx > 0 ? 1 : -1); if (n >= 0 && n < plan().length) A.ex(dx > 0 ? 1 : -1); } }, { passive: true });
let lastDay = today(); setInterval(() => { cta(); const c = $('#clk'); if (c) c.textContent = C.hhmm(new Date()); }, 500);
const back = () => { if (document.hidden) return flush(); if (lastDay !== today()) { lastDay = today(); ui.day = null; ui.i = 0; } wake(ui.tab === 'work'); st.sync(true); };
document.addEventListener('visibilitychange', back); addEventListener('online', () => st.sync());
st.on = () => { const c = $('#cst'); if (c) c.textContent = status(); const e = document.activeElement; if (!over.innerHTML && !(e && /INPUT|TEXTAREA/.test(e.tagName)) && st.state !== 'sync') draw(); };
draw(true); st.sync(true);
if (!DEMO && !CODE && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
window.__app = { st, ui, draw };
if (!DEMO && !link()) SH.set();
})();
