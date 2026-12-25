'use strict';
/* נתונים, סנכרון וחישובים. בלי שום תצוגה, כדי שאפשר יהיה לבדוק לבד. */
const Core = (() => {
  const pad = n => String(n).padStart(2, '0');
  const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const at = s => { const a = s.split('-'); return new Date(+a[0], a[1] - 1, +a[2], 12); };
  const addDays = (s, n) => { const d = at(s); d.setDate(d.getDate() + n); return iso(d); };
  const weekOf = s => addDays(s, -at(s).getDay());
  const hhmm = d => pad(d.getHours()) + ':' + pad(d.getMinutes());
  const r1 = x => Math.round(x * 10) / 10;
  const e1 = (kg, r) => kg * (1 + r / 30);
  // עמודות של סט ושל יום, באותו סדר כמו בגיליון
  const S = { week: 0, date: 1, meso: 2, wk: 3, day: 4, ses: 5, ex: 6, n: 7, kg: 8, reps: 9, note: 10, gym: 11, q: 12, id: 13, rest: 14, kgL: 15, repsL: 16, dur: 17 };
  const M = { waist: 1, chest: 2, shoulders: 3, armR: 4, armL: 5, thighR: 6, thighL: 7, calf: 8 };
  const D = { date: 0, weight: 1, bed: 2, wake: 3, hours: 4, quality: 5, energy: 6, stress: 7, physical: 8, appetite: 9, food: 10, steps: 11, caffeine: 12, place: 13, training: 14, notes: 15 };

  const parseScheme = t => String(t).split('|').flatMap(p => {
    const m = p.match(/(\d+)\s*x\s*(\d+)\s*-\s*(\d+)/); return m ? Array.from({ length: +m[1] }, () => [+m[2], +m[3]]) : [];
  });
  const exInfo = (db, ex) => db.ex[ex] || db.cfg?.ex?.[ex] || [ex, 'אחר', '', 0];
  const names = p => p[7] && !p[9] ? [p[3], p[7]] : [p[3]]; // השם הישן שייך לתרגיל המקורי, לא למחליף
  const setWeek = s => s[S.week] || (s[S.date] ? weekOf(s[S.date]) : '');

  // אימונים קודמים של תרגיל, מהחדש לישן. אימון = אותו שבוע ואותו יום.
  function history(db, list) {
    const by = new Map();
    db.sets.forEach((s, i) => {
      if (!list.includes(s[S.ex])) return;
      const k = [s[S.date] || s[S.week], s[S.meso], s[S.wk], s[S.day]].join('/');
      if (!by.has(k)) by.set(k, { date: s[S.date] || s[S.week], meso: +s[S.meso], wk: +s[S.wk], day: +s[S.day], sets: [] });
      by.get(k).sets.push(s);
    });
    const key = h => h.meso * 1000 + h.wk * 10 + h.day / 10;
    return [...by.values()].map(h => (h.sets.sort((a, b) => a[S.n] - b[S.n]), h)).sort((a, b) => a.date && b.date && a.date !== b.date ? (a.date < b.date ? 1 : -1) : key(b) - key(a));
  }
  const best = h => h.sets.reduce((m, s) => s[S.kg] > 0 && s[S.reps] > 0 && e1(s[S.kg], s[S.reps]) > (m ? e1(m[S.kg], m[S.reps]) : 0) ? s : m, null);

  function stepOf(db, list) { // הקפיצה הקטנה שמופיעה ביומן לתרגיל הזה
    const w = [...new Set(db.sets.filter(s => list.includes(s[S.ex]) && s[S.kg] > 0).map(s => +s[S.kg]))].sort((a, b) => a - b);
    const d = w.slice(1).map((x, i) => Math.round((x - w[i]) * 100) / 100).filter(x => x >= 1 && x <= 10).sort((a, b) => a - b);
    return d.length >= 3 ? Math.min(d[Math.floor(d.length / 4)], Math.max(2.5, w[w.length - 1] * .05)) : 2.5;
  }
  // התקדמות כפולה: מגיעים לקצה העליון של הטווח, ואז מעלים משקל
  function suggest(db, plan, i, today, gym) {
    const list = names(plan), sch = parseScheme(plan[5]), rg = sch[Math.min(i, sch.length - 1)] || [8, 12];
    const past = history(db, list).filter(h => !(h.date === today && h.sets.some(s => s[S.date] === today)));
    const ok0 = x => x.sets.some(s => s[S.kg] > 0 && s[S.reps] > 0), h = (gym && past.find(x => ok0(x) && x.sets[0][S.gym] === gym)) || past.find(ok0), other = !!(h && gym && h.sets[0][S.gym] && h.sets[0][S.gym] !== gym);
    const st = stepOf(db, list);
    const now = db.sets.filter(s => s[S.date] === today && s[S.ex] === plan[3]).sort((a, b) => a[S.n] - b[S.n]);
    if (!h) { const p = now.filter(s => s[S.kg] > 0).pop(); return { kg: p ? p[S.kg] : null, reps: rg[0], rg, prev: null, why: 'עוד אין רישום לתרגיל הזה. קבע משקל שתגיע איתו לטווח.', step: st, up: false }; }
    const ok = h.sets.filter(s => s[S.kg] > 0 && s[S.reps] > 0);
    const p = ok.find(s => s[S.n] === i + 1) || ok[ok.length - 1];
    let kg = +p[S.kg], reps, why, up = false;
    if (p[S.reps] >= rg[1]) { kg = Math.round((kg + st) * 100) / 100; reps = rg[0]; up = true; why = 'בפעם הקודמת הגעת ל-' + p[S.reps] + ' חזרות, קצה הטווח. זה הזמן לעלות ל-' + kg + '.'; }
    else if (p[S.reps] < rg[0] - 1) { kg = Math.max(0, Math.round(Math.floor(e1(kg, p[S.reps]) / (1 + rg[0] / 30) / st) * st * 100) / 100); reps = rg[0]; why = 'בפעם הקודמת יצאו רק ' + p[S.reps] + ' חזרות עם ' + p[S.kg] + '. ירידה ל-' + kg + ' תחזיר אותך לטווח.'; }
    else if (p[S.reps] < rg[0]) { reps = rg[0]; why = 'בפעם הקודמת עשית ' + p[S.reps] + '. המטרה היא להגיע לפחות ל-' + rg[0] + ' באותו משקל.'; }
    else { reps = p[S.reps] + 1; why = 'אותו משקל, חזרה אחת יותר מהפעם הקודמת.'; }
    if (other) { kg = +p[S.kg]; up = false; reps = rg[0]; why = 'המשקל הקודם נרשם במקום אחר (' + h.sets[0][S.gym] + '). מכונה אחרת יכולה להרגיש אחרת, אז התחל בזהירות.'; }
    return { kg, reps, rg, prev: h.sets.find(s => s[S.n] === i + 1) || null, when: h.date, other, why, step: st, up };
  }

  // כמה חזרות צריך במשקל הזה כדי לעבור את הסט המקביל מהפעם הקודמת
  const real = s => !!s && s[S.kg] > 0 && s[S.reps] > 0;
  const beat = (prev, kg) => real(prev) && kg > 0 ? Math.max(1, Math.floor((e1(+prev[S.kg], +prev[S.reps]) / kg - 1) * 30 + 1e-9) + 1) : null;
  const won = (s, prev) => real(s) && real(prev) ? +s[S.reps] >= beat(prev, +s[S.kg]) : null;
  const ahead = (s, prev) => real(s) && real(prev) ? Math.max(-10, Math.min(10, (e1(+s[S.kg], +s[S.reps]) / prev[S.kg] - 1) * 30 - prev[S.reps])) : 0;
  // היעד לסט הבא, אחרי שרואים איך יצא הסט הקודם של היום
  function target(db, p, i, today, gym, m) {
    const g = suggest(db, p, i, today, gym), last = m[i - 1], st = g.step, r2 = x => Math.round(x * 100) / 100, fit = kg => { const b = beat(g.prev, kg); return b === null ? g.rg[0] : Math.min(g.rg[1], Math.max(g.rg[0], b)); };
    if (real(g.prev) && g.kg > 0 && !g.other) g.reps = Math.max(g.reps, fit(g.kg)); // היעד הוא לפחות מה שעוקף, כל עוד זה בטווח
    if (!real(last)) return g;
    const sch = parseScheme(p[5]), lr = sch[Math.min(i - 1, sch.length - 1)] || g.rg, lk = +last[S.kg], lp = +last[S.reps];
    if (lp < lr[0]) { let kg = r2(Math.floor(e1(lk, lp) / (1 + g.rg[0] / 30) / st + 1e-9) * st); if (kg >= lk) kg = r2(lk - st); if (kg > 0) { g.kg = kg; g.reps = g.rg[0]; g.why = 'בסט הקודם יצאו ' + lp + ' חזרות, מתחת לטווח. ירידה ל-' + kg + ' מחזירה אותך אליו.'; g.adapt = -1; return g; } }
    if (lp > lr[1]) { g.kg = r2(lk + st); g.reps = fit(g.kg); g.why = 'בסט הקודם יצאו ' + lp + ' חזרות, מעל הטווח. עולים ל-' + g.kg + '.'; g.adapt = 1; return g; }
    const f = suggest(db, p, i - 1, today, gym);
    if (real(g.prev) && real(f.prev) && +g.prev[S.kg] === +f.prev[S.kg] && String(lr) === String(g.rg) && !g.other) { g.kg = lk; g.reps = fit(lk); return g; } // סטים ישרים: נשארים על המשקל של היום, בלי לגעת בו שוב
    if (!g.kg) g.kg = lk; else if (f.kg && Math.abs(lk - f.kg) > .01) { g.kg = Math.max(0, r2(g.kg + lk - f.kg)); g.reps = fit(g.kg); g.why = 'ממשיכים מהמשקל שבחרת היום.'; }
    return g;
  }
  function star(db, P, today, gym) { // התרגיל של היום שהכי קרוב לשיא שלו
    let top = null;
    P.forEach(p => {
      const H = history(db, names(p)).filter(h => h.date !== today).map(best).filter(Boolean); if (H.length < 3 || db.sets.some(s => s[S.date] === today && s[S.ex] === p[3])) return;
      const rec = H.reduce((a, s) => e1(+s[S.kg], +s[S.reps]) > e1(+a[S.kg], +a[S.reps]) ? s : a), g = suggest(db, p, 0, today, gym); if (!g.kg) return;
      const need = beat(rec, g.kg), gap = need - g.reps; if (need > g.rg[1] + 2 || gap > 4) return;
      if (!top || gap < top.gap || gap === top.gap && H.length > top.k) top = { p, rec, kg: g.kg, need: Math.max(need, g.rg[0]), gap, k: H.length };
    }); return top;
  }
  function heat(db, today, only) { // כמה כל שריר עבד. דועך לחצי בערך אחרי יום וחצי
    const g = {}, from = addDays(today, -6); db.sets.forEach(s => { const d = s[S.date]; if (!d || d < from || d > today || only && d !== today) return; const k = .5 ** (Math.round((at(today) - at(d)) / 864e5) / 1.5), x = exInfo(db, s[S.ex]); g[x[1]] = (g[x[1]] || 0) + k; if (x[2]) g[x[2]] = (g[x[2]] || 0) + k / 2; });
    for (const k in g) g[k] = Math.min(1, g[k] / 6); return g;
  }
  function filled(db) { // כמה דברים נרשמו בכל יום
    const c = {}, n = {}; db.sets.forEach(s => { if (s[S.date]) n[s[S.date]] = (n[s[S.date]] || 0) + 1; }); for (const d in n) c[d] = Math.min(5, 1 + Math.floor(n[d] / 4));
    db.day.forEach(d => { const k = ['weight', 'hours', 'quality', 'energy', 'stress', 'physical', 'appetite', 'food', 'steps', 'caffeine', 'notes'].filter(x => d[D[x]] !== '' && d[D[x]] !== null && d[D[x]] !== undefined).length; if (k) c[d[0]] = (c[d[0]] || 0) + k; });
    (db.meas || []).forEach(m => c[m[0]] = (c[m[0]] || 0) + 2); (db.wnotes || []).forEach(m => c[m[0]] = (c[m[0]] || 0) + 1); return c;
  }
  function streak(db, today) { // יום אחד חופשי בכל שבוע לא שובר רצף
    const c = filled(db), run = d => { let n = 0; const free = {}; for (; ;) { if (c[d]) n++; else { const w = weekOf(d); if (free[w] || !c[addDays(d, -1)]) break; free[w] = 1; } d = addDays(d, -1); } return { n, free }; };
    const r = run(c[today] ? today : addDays(today, -1)), w = weekOf(today); let max = r.n; Object.keys(c).forEach(d => { if (!c[addDays(d, 1)] && d <= today) max = Math.max(max, run(d).n); });
    return { n: r.n, best: max, free: !r.free[w], today: !!c[today], c };
  }
  function diary(db) { // מה היה בכל יום. ביומן הישן יש אימונים שרשומים רק לפי שבוע
    const day = {}, week = {}; db.sets.forEach(s => { if (s[S.date]) (day[s[S.date]] ||= []).push(s); else if (s[S.week]) ((week[s[S.week]] ||= {})[s[S.day]] ||= []).push(s); });
    db.day.forEach(d => { const m = /^(?:אימון )?(\d)$/.exec(String(d[D.training] || '').trim()), w = week[weekOf(d[0])]; if (m && w && w[m[1]] && !day[d[0]]) { day[d[0]] = w[m[1]]; delete w[m[1]]; if (!Object.keys(w).length) delete week[weekOf(d[0])]; } });
    return { day, week };
  }
  function sides(db, ex) { // ימין מול שמאל, בסטים האחרונים שנרשמו בנפרד
    const a = db.sets.filter(s => s[S.ex] === ex && real(s) && s[S.kgL] > 0 && s[S.repsL] > 0).slice(-12); if (!a.length) return null;
    const f = (k, r) => a.reduce((x, s) => x + e1(+s[k], +s[r]), 0) / a.length, R = f(S.kg, S.reps), L = f(S.kgL, S.repsL); return { n: a.length, R, L, pc: (Math.min(R, L) / Math.max(R, L) - 1) * 100, weak: Math.abs(R / L - 1) < .015 ? '' : R < L ? 'ימין' : 'שמאל' };
  }
  const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
  const rests = (db, ex) => mean(db.sets.filter(s => (!ex || s[S.ex] === ex) && s[S.n] > 1 && s[S.rest] > 0).slice(-30).map(s => +s[S.rest]));

  const mesoNow = db => db.sets.reduce((m, s) => Math.max(m, +s[S.meso] || 0), 1);
  function weekNo(db, today) {
    const m = mesoNow(db), w = db.sets.filter(s => +s[S.meso] === m && s[S.date]).map(s => weekOf(s[S.date])).sort()[0];
    return w ? Math.round((at(weekOf(today)) - at(w)) / 6048e5) + 1 : 1;
  }
  function nextDay(db, today) {
    const t = db.sets.filter(s => s[S.date] === today); if (t.length) return +t[t.length - 1][S.day];
    const m = mesoNow(db), days = [...new Set(db.plan.map(p => +p[0]))];
    const l = db.sets.filter(s => +s[S.meso] === m).sort((a, b) => (a[S.date] || '') < (b[S.date] || '') ? -1 : (a[S.date] || '') > (b[S.date] || '') ? 1 : a[S.wk] - b[S.wk] || a[S.day] - b[S.day]).pop();
    if (!l) return days[0]; const i = days.indexOf(+l[S.day]); return days[(i + 1) % days.length];
  }
  function weeks(db, today) { // כל השבועות מהסט הראשון ועד היום
    const c = {}; db.sets.forEach(s => { const w = setWeek(s); if (w) c[w] = (c[w] || 0) + 1; });
    const k = Object.keys(c).sort(); if (!k.length) return [];
    const out = []; for (let w = k[0]; w <= weekOf(today); w = addDays(w, 7)) out.push([w, c[w] || 0]); return out;
  }
  function progress(db, meso) { // שינוי במקסימום המשוער, מהשבוע הראשון לאחרון
    const by = {};
    db.sets.forEach(s => {
      if (meso && +s[S.meso] !== meso || !(s[S.kg] > 0 && s[S.reps] > 0)) return;
      const w = setWeek(s); if (!w) return; const o = by[s[S.ex] + (s[S.gym] ? '|' + s[S.gym] : '')] ||= {}; o[w] = Math.max(o[w] || 0, e1(s[S.kg], s[S.reps]));
    });
    return Object.entries(by).map(([key, o]) => { const [ex, gym] = key.split('|'), k = Object.keys(o).sort(); const pc = (o[k[k.length - 1]] / o[k[0]] - 1) * 100; return { ex, gym: gym || '', n: k.length, a: o[k[0]], b: o[k[k.length - 1]], pc, odd: pc > 40 || pc < -25 }; }).filter(x => x.n >= 3).sort((a, b) => b.pc - a.pc);
  }
  function muscles(db, meso) {
    const g = {}; progress(db, meso).filter(p => !p.odd).forEach(p => (g[exInfo(db, p.ex)[1]] ||= []).push(p.pc));
    return Object.entries(g).map(([m, a]) => [m, a.reduce((x, y) => x + y, 0) / a.length, a.length]).sort((a, b) => b[1] - a[1]);
  }
  function muscleWeeks(db, today) {
    const w = weeks(db, today).map(x => x[0]), g = {};
    db.sets.forEach(s => { const i = w.indexOf(setWeek(s)); if (i < 0) return; const x = exInfo(db, s[S.ex]); (g[x[1]] ||= w.map(() => 0))[i]++; if (x[2]) (g[x[2]] ||= w.map(() => 0))[i] += .5; });
    return { w, g: Object.entries(g).sort((a, b) => b[1].reduce((x, y) => x + y) - a[1].reduce((x, y) => x + y)) };
  }
  function volume(db, w) { // סטים לשריר בשבוע אחד מול התוכנית. עבודה עקיפה היא חצי סט
    const g = {}, add = (ex, n, k) => { const x = exInfo(db, ex); (g[x[1]] ||= [0, 0])[k] += n; if (x[2]) (g[x[2]] ||= [0, 0])[k] += n / 2; };
    db.plan.forEach(p => add(p[3], parseScheme(p[5]).length, 1)); db.sets.forEach(s => { if (setWeek(s) === w) add(s[S.ex], 1, 0); });
    return Object.entries(g).filter(x => x[1][1] >= 2).sort((a, b) => b[1][1] - a[1][1]);
  }
  const minutes = P => Math.round(P.reduce((a, p) => a + 75 + parseScheme(p[5]).length * (45 + (+p[8] || 150)), 0) / 60);
  // אימון מקוצר: מורידים סטים מהשריר שמקבל הכי הרבה, ואף שריר לא נשאר בלי סט
  function shorten(db, P, max, done = () => 0) {
    const Q = P.map(p => ({ p, n: parseScheme(p[5]) })), mus = q => exInfo(db, q.p[3])[1], out = () => Q.filter(q => q.n.length).map(q => { const c = [...q.p]; c[5] = q.n.map(x => '1x' + x[0] + '-' + x[1]).join(' | '); return c; });
    while (minutes(out()) > max) {
      const t = {}; Q.forEach(q => t[mus(q)] = (t[mus(q)] || 0) + q.n.length);
      const c = Q.map((q, i) => [q, i]).filter(([q]) => t[mus(q)] > 1 && q.n.length > done(q.p)).sort((a, b) => t[mus(b[0])] - t[mus(a[0])] || b[0].n.length - a[0].n.length || b[1] - a[1])[0];
      if (!c) break; c[0].n.pop();
    }
    return out();
  }
  function warmup(kg, step) { // סטים עולים לפני התרגיל הראשון של כל שריר
    if (!(kg >= 40)) return []; const f = x => Math.round(kg * x / Math.max(2.5, step)) * Math.max(2.5, step); return [[f(.5), 8], [f(.7), 4], [f(.85), 2]];
  }
  function pace(db, today) { // קצב שינוי במשקל, בק״ג לשבוע, לפי חמשת השבועות האחרונים
    const p = db.day.filter(d => d[D.weight] > 0 && d[0] >= addDays(today, -35)).map(d => [(at(d[0]) - at(today)) / 6048e5, +d[D.weight]]); if (p.length < 4 || p[p.length - 1][0] - p[0][0] < 1.9) return null;
    const n = p.length, x = p.reduce((a, b) => a + b[0], 0) / n, y = p.reduce((a, b) => a + b[1], 0) / n; return p.reduce((a, b) => a + (b[0] - x) * (b[1] - y), 0) / p.reduce((a, b) => a + (b[0] - x) ** 2, 0);
  }
  function swaps(db, ex) { // תרגילים אחרים לאותו שריר, קודם אלה שעשית לאחרונה
    const m = exInfo(db, ex)[1], last = {}; db.sets.forEach(s => { const k = (s[S.date] || s[S.week]); if (k && !(last[s[S.ex]] > k)) last[s[S.ex]] = k; });
    return Object.keys(db.ex).filter(e => e !== ex && db.ex[e][1] === m && last[e]).sort((a, b) => last[a] < last[b] ? 1 : -1).slice(0, 8);
  }
  function weights(db) { // ממוצע לכל שבוע
    const g = {}; db.day.forEach(d => { if (d[D.weight] > 0) (g[weekOf(d[D.date])] ||= []).push(+d[D.weight]); });
    return Object.keys(g).sort().map(w => [w, g[w].reduce((a, b) => a + b) / g[w].length]);
  }
  function corr(pairs) {
    const n = pairs.length; if (n < 3) return null; const m = i => pairs.reduce((a, p) => a + p[i], 0) / n, x = m(0), y = m(1);
    let a = 0, b = 0, c = 0; pairs.forEach(p => { a += (p[0] - x) * (p[1] - y); b += (p[0] - x) ** 2; c += (p[1] - y) ** 2; }); return b && c ? a / Math.sqrt(b * c) : null;
  }
  function check(db, w) { // סיכום שבוע לצ׳ק-אין
    const end = addDays(w, 6), st = db.sets.filter(s => setWeek(s) === w);
    const dd = db.day.filter(d => d[D.date] >= w && d[D.date] <= end), avg = k => { const a = dd.map(d => d[k]).filter(x => x > 0).map(Number); return a.length ? a.reduce((x, y) => x + y) / a.length : null; };
    const better = [];
    [...new Set(st.map(s => s[S.ex]))].forEach(ex => {
      const h = history(db, [ex]), i = h.findIndex(x => x.sets.some(s => setWeek(s) === w)); if (i < 0) return;
      const b = best(h[i]), p = h.slice(i + 1).find(x => best(x) && !x.sets.some(s => setWeek(s) === w)); if (!b || !p) return; const a = best(p);
      const d = e1(b[S.kg], b[S.reps]) / e1(a[S.kg], a[S.reps]) - 1; if (d > 0.001) better.push({ ex, a, b, d });
    });
    const prev = db.day.filter(d => d[D.date] < w && d[D.weight] > 0).slice(-3).map(d => +d[D.weight]);
    return { w, end, sets: st.length, days: new Set(st.map(s => s[S.date] || s[S.day])).size, better: better.sort((a, b) => b.d - a.d), weight: avg(D.weight), prevWeight: prev.length ? prev.reduce((a, b) => a + b) / prev.length : null,
      sleep: avg(D.hours), quality: avg(D.quality), energy: avg(D.energy), stress: avg(D.stress), steps: avg(D.steps), food: dd.filter(d => d[D.food] === 'כן').length, foodN: dd.filter(d => d[D.food]).length, notes: (db.wnotes || []).filter(n => n[0] >= w && n[0] <= end && n[3]), marks: st.filter(s => s[S.note] && s[S.date]), nights: dd.filter(d => d[D.hours] > 0).length };
  }

  /* סיכום שבועי */
  const did = s => +s[S.reps] > 0 || !!s[S.note]; // שורה עם משקל בלבד, בלי חזרות, היא לא סט שנעשה
  function beats(db) { // לכל שבוע: כמה סטים עקפו את הסט המקביל באימון הקודם של אותו תרגיל
    const B = {}; new Set(db.sets.map(s => s[S.ex])).forEach(ex => { const H = history(db, [ex]).filter(h => best(h)); H.forEach((h, i) => { const p = H[i + 1]; if (!p) return; h.sets.forEach(s => { const r = won(s, p.sets.find(x => x[S.n] === s[S.n])); if (r === null) return; const w = setWeek(s), b = B[w] ||= { w: 0, n: 0 }; b.n++; if (r) b.w++; }); }); }); return B;
  }
  function weekly(db, w, B = beats(db)) {
    const end = addDays(w, 6), st = db.sets.filter(s => setWeek(s) === w && did(s)), dd = db.day.filter(d => d[0] >= w && d[0] <= end), col = k => dd.map(d => d[D[k]]).filter(x => x !== '' && x !== null && +x > 0).map(Number), food = dd.map(d => d[D.food]).filter(Boolean), b = B[w];
    return { w, end, days: new Set(st.map(s => s[S.date] || s[S.day])).size || null, sets: st.length || null, ton: Math.round(st.reduce((a, s) => a + (+s[S.kg] || 0) * (+s[S.reps] || 0), 0)) || null, beat: b && b.n ? b.w / b.n * 100 : null, beatW: b?.w, beatN: b?.n,
      rest: mean(st.filter(s => s[S.n] > 1 && s[S.rest] > 0).map(s => +s[S.rest])), weight: mean(col('weight')), hours: mean(col('hours')), quality: mean(col('quality')), energy: mean(col('energy')), stress: mean(col('stress')), steps: mean(col('steps')),
      food: food.length ? food.reduce((a, x) => a + (x === 'כן' ? 1 : x === 'בערך' ? .5 : 0), 0) / food.length * 100 : null, foodN: food.length, nights: col('hours').length, weighs: col('weight').length, fail: st.filter(s => s[S.q] === 'כושל').length };
  }
  const WEEK_KEYS = ['days', 'sets', 'ton', 'beat', 'rest', 'weight', 'hours', 'quality', 'energy', 'stress', 'steps', 'food'];
  function report(db, w, today) { // השבוע מול הקודם, מול הממוצע של ארבעת השבועות הפעילים שלפניו, ושמונה שבועות אחורה
    const B = beats(db), cur = weekly(db, w, B), prev = weekly(db, addDays(w, -7), B), past = []; for (let i = 1; i <= 16 && past.length < 4; i++) { const x = weekly(db, addDays(w, -7 * i), B); if (x.sets) past.push(x); }
    const base = {}; WEEK_KEYS.forEach(k => base[k] = mean(past.map(x => x[k]).filter(x => x !== null && x !== undefined))); const series = Array.from({ length: 8 }, (_, i) => weekly(db, addDays(w, -7 * (7 - i)), B));
    const moves = []; [...new Set(db.sets.filter(s => setWeek(s) === w).map(s => s[S.ex]))].forEach(ex => { const H = history(db, [ex]).filter(h => best(h)), i = H.findIndex(h => h.sets.some(s => setWeek(s) === w)); if (i < 0) return; const p = H.slice(i + 1).find(h => !h.sets.some(s => setWeek(s) === w)); if (!p) return; const a = best(p), b = best(H[i]), d = (e1(+b[S.kg], +b[S.reps]) / e1(+a[S.kg], +a[S.reps]) - 1) * 100; moves.push({ ex, a, b, d, odd: Math.abs(d) > 30, week: p.sets[0][S.week] || weekOf(p.date) }); });
    moves.sort((x, y) => y.d - x.d); const end = addDays(w, 6), inW = d => d >= w && d <= end;
    const r = { w, end, open: !!today && today >= w && today <= end, cur, prev, base, past: past.length, series, up: moves.filter(m => m.d >= 2 && !m.odd), same: moves.filter(m => Math.abs(m.d) < 2), down: moves.filter(m => m.d <= -2 && !m.odd).reverse(), odd: moves.filter(m => m.odd), vol: cur.sets ? volume(db, w).map(([m, [a, b]]) => [m, a, b]) : [],
      msg: ((db.wnotes || []).find(n => n[0] === w && n[1] !== '' && +n[1] === 0) || [])[3] || '', notes: (db.wnotes || []).filter(n => inW(n[0]) && n[3] && +n[1] !== 0), dnotes: db.day.filter(d => inW(d[0]) && d[D.notes]), marks: db.sets.filter(s => setWeek(s) === w && s[S.note]), meas: (db.meas || []).filter(m => inW(m[0])) };
    r.story = story(db, r); return r;
  }
  function story(db, r) { // משפטים קצרים מתוך המספרים. רק מה שנמדד, בלי לנחש סיבות
    const { cur: c, prev: p, base: b } = r, L = [], g = +(db.goals.find(x => x[0] === 'אימונים') || [])[1] || 4, hm = h => { const m = Math.round(h * 60); return Math.floor(m / 60) + ':' + pad(m % 60); }, name = ex => (db.plan.find(x => x[3] === ex) || [])[4] || exInfo(db, ex)[0], set = s => r1(+s[S.kg]) + ' × ' + s[S.reps], iso = x => '\u2066' + x + '\u2069', wo = n => n === 1 ? 'אימון אחד' : n + ' אימונים';
    if (r.open) L.push(['mid', 'השבוע עוד לא נגמר, אז זה מצב ביניים.']);
    if (!c.sets) L.push(['mid', r.open ? 'עוד לא נרשמו אימונים השבוע.' : 'לא נרשמו אימונים בשבוע הזה.']);
    else {
      const d = c.days - (p.days || 0); L.push([c.days >= g ? 'up' : 'mid', (c.days === g ? 'כל ' + g + ' האימונים נעשו' : c.days > g ? wo(c.days) + ', מעל היעד של ' + g : wo(c.days) + ' מתוך ' + g) + (p.sets ? (d === 0 ? ', כמו בשבוע הקודם.' : ', ' + (Math.abs(d) === 1 ? 'אחד' : Math.abs(d)) + (d > 0 ? ' יותר' : ' פחות') + ' מהשבוע הקודם.') : '. בשבוע הקודם לא נרשמו אימונים.')]);
      if (b.sets && !r.open) { const v = Math.round((c.sets / b.sets - 1) * 100); L.push([Math.abs(v) < 8 ? 'mid' : v > 0 ? 'up' : 'down', (c.sets === 1 ? 'סט אחד' : c.sets + ' סטים') + (Math.abs(v) < 8 ? ', בערך כמו הממוצע של השבועות הקודמים.' : ', ' + Math.abs(v) + '% ' + (v > 0 ? 'מעל' : 'מתחת ל') + (v > 0 ? ' ה' : '') + 'ממוצע של השבועות הקודמים.')]); }
      const { up, down: dn } = r; if (up.length) L.push(['up', (up.length === 1 ? 'תרגיל אחד עלה' : up.length + ' תרגילים עלו') + '. הכי הרבה: ' + name(up[0].ex) + ', מ-' + iso(set(up[0].a)) + ' ל-' + iso(set(up[0].b)) + '.']);
      if (dn.length) L.push(['down', (dn.length === 1 ? 'תרגיל אחד ירד' : dn.length + ' תרגילים ירדו') + '. הכי הרבה: ' + name(dn[0].ex) + ', מ-' + iso(set(dn[0].a)) + ' ל-' + iso(set(dn[0].b)) + '.']);
      const low = r.open ? [] : r.vol.filter(x => x[2] - x[1] >= 2).sort((x, y) => (y[2] - y[1]) - (x[2] - x[1])).slice(0, 3); if (low.length) L.push(['down', 'מתחת לתוכנית: ' + low.map(x => x[0] + ' ' + r1(x[1]) + ' מתוך ' + r1(x[2])).join(', ') + '.']);
    }
    if (c.weight) { const q = p.weight || b.weight, d = q ? r1(c.weight - q) : 0; L.push(['mid', 'משקל ממוצע ' + r1(c.weight) + ' ק״ג' + (q ? (Math.abs(d) < .1 ? ', בלי שינוי' : ', ' + Math.abs(d) + ' ק״ג' + (d > 0 ? ' יותר' : ' פחות')) + (p.weight ? ' מהשבוע הקודם.' : ' מהממוצע של השבועות הקודמים.') : '.')]); }
    if (c.hours) { const q = p.hours || b.hours, m = q ? Math.round((c.hours - q) * 60) : 0; L.push([q && m <= -30 ? 'down' : q && m >= 30 ? 'up' : 'mid', 'שינה ממוצעת ' + hm(c.hours) + (q ? (Math.abs(m) < 10 ? ', דומה לשבועות הקודמים.' : ', ' + Math.abs(m) + ' דקות ' + (m > 0 ? 'יותר' : 'פחות') + (p.hours ? ' מהשבוע הקודם.' : ' מהשבועות הקודמים.')) : '.')]); }
    const pain = r.marks.filter(s => /כאב|כואב/.test(s[S.note])); if (pain.length) L.push(['down', 'נרשם כאב ב: ' + [...new Set(pain.map(s => name(s[S.ex])))].join(', ') + '.']);
    return L;
  }

  /* מקור הנתונים: עותק במכשיר, ותור של שינויים שמחכים לגיליון */
  function Store(box, seed, url, send) {
    const load = (k, d) => { try { return JSON.parse(box.getItem(k)) ?? d; } catch { return d; } };
    const put = (k, v) => { try { box.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
    const me = { db: load('db', null) || seed, q: load('q', []), state: 'ok', last: load('last', 0), busy: false };
    const save = () => { put('db', me.db); put('q', me.q); };
    const apply = o => {
      const db = me.db;
      if (o.op === 'set') { const i = db.sets.findIndex(s => s[S.id] === o.row[S.id]); i < 0 ? db.sets.push(o.row) : db.sets[i] = o.row; }
      if (o.op === 'del') db.sets = db.sets.filter(s => s[S.id] !== o.id);
      if (o.op === 'day') { let d = db.day.find(x => x[0] === o.date); if (!d) { d = Array(16).fill(''); d[0] = o.date; db.day.push(d); db.day.sort((a, b) => a[0] < b[0] ? -1 : 1); } for (const k in o.v) d[D[k]] = o.v[k]; }
      if (o.op === 'start') db.start = o.t;
      if (o.op === 'meas') { const a = db.meas ||= [], r = [o.date, ...Object.keys(M).map(k => o.v[k] ?? '')], i = a.findIndex(x => x[0] === o.date); i < 0 ? a.push(r) : a[i] = r; a.sort((x, y) => x[0] < y[0] ? -1 : 1); }
      if (o.op === 'wnote') { const a = db.wnotes ||= [], i = a.findIndex(x => x[0] === o.date && +x[1] === +o.day); i < 0 ? a.push([o.date, o.day, o.ses, o.text]) : a[i][3] = o.text; }
      if (o.op === 'plan') { const p = db.plan.find(x => +x[0] === +o.day && +x[2] === +o.n); if (p) { const was = p[9] || p[3]; p[3] = o.ex; p[4] = o.he; p[9] = was === o.ex ? '' : was; } }
      if (o.op === 'cfg') (db.cfg ||= {})[o.key] = o.value;
      if (o.op === 'pin') (db.pins ||= {})[o.ex] = o.text;
    };
    me.do = (...ops) => { ops.forEach(o => { o.k = Date.now().toString(36) + Math.random().toString(36).slice(2, 8); o.at = Date.now(); apply(o); if (url()) me.q.push(o); }); save(); me.sync(); };
    me.sync = async pull => {
      if (!url() || me.busy || (!me.q.length && !pull)) return; me.busy = true; me.state = 'sync'; me.on?.();
      try {
        while (me.q.length) { const part = me.q.slice(0, 40), r = await send(url(), { do: 'ops', ops: part }); if (!r.ok) throw new Error(r.error || 'שגיאה'); const ids = new Set(part.map(o => o.k)); me.q = me.q.filter(o => !ids.has(o.k)); save(); }
        if (pull) { const r = await send(url(), { do: 'get' }); if (!r.ok) throw new Error(r.error || 'שגיאה'); me.db = r.data; me.q.forEach(apply); save(); }
        me.state = 'ok'; me.last = Date.now(); put('last', me.last); me.err = '';
      } catch (e) { me.state = 'wait'; me.err = String(e.message || e); }
      me.busy = false; me.on?.(); if (me.state === 'ok' && me.q.length) me.sync();
    };
    return me;
  }
  return { S, D, M, iso, at, addDays, weekOf, hhmm, pad, r1, e1, parseScheme, exInfo, names, setWeek, history, best, stepOf, suggest, real, beat, won, ahead, target, star, heat, filled, streak, diary, did, beats, weekly, report, WEEK_KEYS, sides, rests, mesoNow, weekNo, nextDay, weeks, progress, muscles, muscleWeeks, volume, minutes, shorten, warmup, pace, swaps, weights, corr, check, Store };
})();
if (typeof module !== 'undefined') module.exports = Core;
