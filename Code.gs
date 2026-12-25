/**
 * רישום שינה ונתונים יומיים מהאייפון לגיליון הזה בלבד.
 * @OnlyCurrentDoc
 */
const DAILY = 'יומן';
const CLICKS = 'לחיצות';
const URL_ = 'https://script.google.com/macros/s/YOUR_DEPLOYMENT/exec';
const COL = { weight: 2, quality: 6, energy: 7, stress: 8, physical: 9, appetite: 10, food: 11, steps: 12, caffeine: 13, place: 14, notes: 16 };
const MIN_SLEEP = 45;       // דקות. לחיצה חוזרת לפני זה מעדכנת את שעת השינה
const MAX_SLEEP = 16 * 60;  // דקות. אחרי זה מניחים ששכחת ללחוץ בבוקר

function onOpen() {
  SpreadsheetApp.getUi().createMenu('אייפון')
    .addItem('הקישור לאפליקציה ולכפתור', 'showLink')
    .addItem('ביטול הלחיצה האחרונה', 'undoFromMenu')
    .addItem('החלפת הקוד הסודי', 'newCode')
    .addItem('הפעלת תזכורות', 'turnOnReminders')
    .addToUi();
}

function doGet(e) { // עם הקוד הסודי נפתחת האפליקציה, בלעדיו אין כאן כלום
  const code = PropertiesService.getScriptProperties().getProperty('code');
  if (!code || !e || !e.parameter || e.parameter.code !== code) return text_('הסקריפט פעיל. כדי לפתוח את האפליקציה צריך את הקישור האישי.');
  return HtmlService.createHtmlOutput(tab_('קוד').getRange(1, 1, 20, 1).getNotes().map(r => r[0]).join('').replace('__CODE__', code))
    .setTitle('אימונים')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover')
    .addMetaTag('apple-mobile-web-app-capable', 'yes')
    .addMetaTag('mobile-web-app-capable', 'yes');
}

function api(code, body) { // קריאה מהאפליקציה כשהיא נפתחת מהסקריפט
  return doPost({ parameter: { code: String(code) }, postData: { contents: String(body) } }).getContent();
}

function doPost(e) {
  const p = Object.assign({}, e && e.parameter);
  const given = p.code;
  try { Object.assign(p, JSON.parse(e.postData.contents)); } catch (err) { /* אין גוף JSON */ }
  if (given) p.code = given;
  const props = PropertiesService.getScriptProperties(), code = props.getProperty('code'), coach = props.getProperty('coach');
  if (coach && coach !== code && p.code === coach) return coach_(p); // המאמן: קריאה בלבד
  if (!code || p.code !== code) return text_('הקוד לא נכון. לא נרשם כלום.');
  if (p.do === 'coach') return json_({ ok: true, key: coachKey_(p.act), dep: URL_.split('/')[5] });
  if (p.do === 'push') return push_(p);
  const app = p.do === 'get' || p.do === 'ops';
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return app ? json_({ ok: false, error: 'הגיליון עסוק' }) : text_('הגיליון עסוק. לחץ שוב.');
  try {
    if (p.do === 'get') return json_({ ok: true, data: all_() });
    if (p.do === 'ops') return json_({ ok: true, done: ops_(p.ops) });
    return text_(handle_(p, new Date()));
  } catch (err) {
    return app ? json_({ ok: false, error: err.message }) : text_('לא נרשם: ' + err.message);
  } finally {
    lock.releaseLock();
  }
}

function coach_(p) { // הקישור של המאמן יכול רק לקרוא. כל בקשה אחרת נדחית
  if (p.do !== 'get') return json_({ ok: false, error: 'הקישור הזה לצפייה בלבד' });
  try { const d = all_(); delete d.start; if (d.cfg) delete d.cfg.today; return json_({ ok: true, data: d }); } catch (err) { return json_({ ok: false, error: err.message }); }
}

function coachKey_(act) { // act: בלי כלום = הקוד הקיים, new = קוד חדש והישן מפסיק לעבוד, off = ביטול
  const props = PropertiesService.getScriptProperties(), old = props.getProperty('coach') || '';
  if (act === 'off') { props.deleteProperty('coach'); return ''; }
  if (act !== 'new') return old;
  const key = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  props.setProperty('coach', key); return key;
}

function handle_(p, now) {
  const action = p.do || 'button';
  let msg;
  if (action === 'undo') msg = undo_();
  else if (action === 'log') msg = log_(p, now);
  else if (action === 'sleep') msg = sleep_(now);
  else if (action === 'wake') msg = wake_(now);
  else if (action === 'button') {
    const start = start_();
    const min = start ? (now - start) / 60000 : 0;
    msg = start && min >= MIN_SLEEP && min <= MAX_SLEEP ? wake_(now) : sleep_(now);
  } else throw new Error('פעולה לא מוכרת');
  click_(now, action, msg);
  return msg;
}

function sleep_(now) {
  const start = start_();
  const props = PropertiesService.getScriptProperties();
  let extra = '';
  if (start && now - start > MAX_SLEEP * 60000) {
    const row = row_(nightOf_(start));
    remember_(row, start);
    if (cell_(row, 3).getValue() === '') cell_(row, 3).setValue(clock_(start));
    extra = ' בפעם הקודמת לא נרשמה קימה, אז נשמרה רק שעת השינה.';
  } else remember_(0, start);
  props.setProperty('start', String(now.getTime()));
  return 'לילה טוב. נרשם ' + fmt_(now, 'HH:mm') + '.' + extra;
}

function wake_(now) {
  const start = start_();
  if (start && now - start < 20 * 60000) { PropertiesService.getScriptProperties().deleteProperty('start'); return 'עברו פחות מ-20 דקות, אז לא נרשמה שינה.'; }
  const row = row_(fmt_(now, 'yyyy-MM-dd'));
  remember_(row, start);
  const ok = start && now - start <= MAX_SLEEP * 60000;
  const hours = ok ? Math.round((now - start) / 36000) / 100 : 0;
  PropertiesService.getScriptProperties().deleteProperty('start');
  const first = cell_(row, 4).getValue() === '';
  if (first) {
    cell_(row, 4).setValue(clock_(now));
    if (ok) { cell_(row, 3).setValue(clock_(start)); cell_(row, 5).setValue(hours); }
  } else if (ok) {
    cell_(row, 5).setValue(Math.round(((Number(cell_(row, 5).getValue()) || 0) + hours) * 100) / 100);
    const note = cell_(row, 16).getValue();
    cell_(row, 16).setValue((note ? note + ', ' : '') + 'שינה נוספת ' + fmt_(start, 'HH:mm') + ' עד ' + fmt_(now, 'HH:mm'));
  }
  if (!ok) return 'בוקר טוב. נרשמה קימה ב-' + fmt_(now, 'HH:mm') + ', בלי שעת שינה.';
  const min = Math.round((now - start) / 60000);
  return (first ? 'בוקר טוב. ישנת ' : 'נוספו ') + Math.floor(min / 60) + ':' + String(min % 60).padStart(2, '0') + ' שעות.';
}

function log_(p, now) {
  const keys = Object.keys(COL).filter(k => p[k] !== undefined && p[k] !== '');
  if (!keys.length) throw new Error('לא הגיעו נתונים');
  const values = keys.map(k => {
    if (k === 'food' || k === 'place' || k === 'notes') return String(p[k]).replace(/^[=+@-]/, "'$&").slice(0, 300);
    const n = Number(String(p[k]).replace(',', '.'));
    const range = k === 'weight' ? [35, 200] : k === 'steps' ? [0, 100000] : k === 'caffeine' ? [0, 20] : [1, 5];
    if (!(n >= range[0] && n <= range[1])) throw new Error('ערך לא הגיוני: ' + p[k]);
    return n;
  });
  const row = row_(fmt_(p.when === 'yesterday' ? new Date(now - 864e5) : now, 'yyyy-MM-dd')); // צעדים נשלחים בבוקר, על אתמול
  remember_(row, start_());
  keys.forEach((k, i) => cell_(row, COL[k]).setValue(values[i]));
  return 'נרשם.';
}

function remember_(row, start) {
  const values = row ? sheet_().getRange(row, 1, 1, 17).getValues()[0].slice(1) : [];
  const safe = values.map((v, i) => (i === 1 || i === 2) && v !== '' ? { t: cell_(row, i + 2).getDisplayValue() } : v);
  PropertiesService.getScriptProperties().setProperty('last', JSON.stringify({ row: row, values: safe, start: start ? start.getTime() : 0 }));
}

function undo_() {
  const props = PropertiesService.getScriptProperties();
  const last = JSON.parse(props.getProperty('last') || 'null');
  if (!last) return 'אין מה לבטל.';
  if (last.row) last.values.forEach((v, i) => {
    if (v && v.t) { const a = v.t.split(':'); v = (Number(a[0]) * 60 + Number(a[1])) / 1440; }
    cell_(last.row, i + 2).setValue(v);
  });
  if (last.start) props.setProperty('start', String(last.start)); else props.deleteProperty('start');
  props.deleteProperty('last');
  return 'הלחיצה האחרונה בוטלה.';
}

function row_(iso) {
  const sh = sheet_(), n = sh.getLastRow();
  const dates = n > 1 ? sh.getRange(2, 1, n - 1, 1).getValues() : [];
  for (let i = dates.length - 1; i >= 0; i--) {
    if (dates[i][0] instanceof Date && fmt_(dates[i][0], 'yyyy-MM-dd') === iso) return i + 2;
  }
  const a = iso.split('-').map(Number);
  const row = n + 1;
  if (row > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 200);
  sh.getRange(row, 1).setValue(Date.UTC(a[0], a[1] - 1, a[2]) / 86400000 + 25569).setNumberFormat('dd/mm/yyyy');
  sh.getRange(row, 17).setValue('אייפון');
  return row;
}

function nightOf_(d) { // שינה מהצהריים ואילך שייכת לבוקר שאחרי
  return fmt_(Number(fmt_(d, 'H')) >= 15 ? new Date(d.getTime() + 12 * 3600000) : d, 'yyyy-MM-dd');
}

function click_(now, action, msg) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(CLICKS);
  if (!sh) {
    sh = ss.insertSheet(CLICKS, ss.getSheets().length);
    sh.setRightToLeft(true).appendRow(['מתי', 'פעולה', 'מה נרשם']);
    sh.setFrozenRows(1);
  }
  sh.appendRow([fmt_(now, 'yyyy-MM-dd HH:mm:ss'), action, msg]);
}

function showLink() {
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('code')) props.setProperty('code', Utilities.getUuid().replace(/-/g, ''));
  const body = '<p>הקישור האישי שלך: פותח את האפליקציה, ומשמש גם את כפתור השינה. לא לשתף אותו, מי שמחזיק בו רואה את הנתונים ויכול לרשום.</p><textarea readonly dir="ltr" rows="5" style="width:100%" onclick="this.select()">' + URL_ + '?code=' + props.getProperty('code') + '</textarea>';
  SpreadsheetApp.getUi().showModalDialog(HtmlService.createHtmlOutput('<div dir="rtl" style="font-family:sans-serif">' + body + '</div>').setWidth(420).setHeight(200), 'הקישור לכפתור');
}

function newCode() {
  PropertiesService.getScriptProperties().setProperty('code', Utilities.getUuid().replace(/-/g, ''));
  showLink();
}

function undoFromMenu() { SpreadsheetApp.getUi().alert(undo_()); }
function start_() { const s = PropertiesService.getScriptProperties().getProperty('start'); return s ? new Date(Number(s)) : null; }
function sheet_() { return SpreadsheetApp.getActiveSpreadsheet().getSheetByName(DAILY); }
function cell_(row, col) { return sheet_().getRange(row, col); }
function clock_(d) { return (Number(fmt_(d, 'H')) * 60 + Number(fmt_(d, 'm'))) / 1440; }
function fmt_(d, f) { return Utilities.formatDate(d, 'Asia/Jerusalem', f); }
function text_(s) { return ContentService.createTextOutput(s); }

/* ---------- האפליקציה ---------- */
const SETS = 'סטים', PLAN = 'תוכנית', EXER = 'תרגילים', MEAS = 'היקפים', NOTES = 'הערות', GOALS = 'יעדים';
const MEASCOL = ['waist', 'chest', 'shoulders', 'armR', 'armL', 'thighR', 'thighL', 'calf'];
const HEAD = { 'היקפים': ['תאריך', 'מותניים', 'חזה', 'כתפיים', 'זרוע ימין', 'זרוע שמאל', 'ירך ימין', 'ירך שמאל', 'תאומים'], 'הערות': ['תאריך', 'יום', 'אימון', 'הערה למאמן'] };
const DAYCOL = { weight: 2, bed: 3, wake: 4, hours: 5, quality: 6, energy: 7, stress: 8, physical: 9, appetite: 10, food: 11, steps: 12, caffeine: 13, place: 14, notes: 16 };
const LIMIT = { weight: [35, 200], hours: [0, 24], steps: [0, 100000], caffeine: [0, 20] };

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function tab_(name) { return SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name); }
function make_(name) {
  let sh = tab_(name); if (sh) return sh;
  const ss = SpreadsheetApp.getActiveSpreadsheet(); sh = ss.insertSheet(name, ss.getSheets().length);
  sh.setRightToLeft(true).appendRow(HEAD[name]); sh.setFrozenRows(1); return sh;
}
function rows_(name, cols) { const sh = tab_(name), n = sh ? sh.getLastRow() : 0; return n > 1 ? sh.getRange(2, 1, n - 1, cols).getValues() : []; }
function nil_(v) { return v === '' ? null : v; }
function iso_(v) { return v instanceof Date ? fmt_(v, 'yyyy-MM-dd') : ''; }
function serial_(iso) {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(iso || ''); if (!m) throw new Error('תאריך לא תקין');
  return Date.UTC(+m[1], m[2] - 1, +m[3]) / 86400000 + 25569;
}
function clean_(v, n) { return String(v === null || v === undefined ? '' : v).slice(0, n || 200).replace(/^[=+@-]/, "'$&"); }
function number_(v, lo, hi) { if (v === '' || v === null || v === undefined) return ''; const n = Number(v); if (!(n >= lo && n <= hi)) throw new Error('ערך לא הגיוני: ' + v); return n; }

function all_() {
  const sh = sheet_(), n = sh.getLastRow(), ex = {}, pins = {};
  const times = n > 1 ? sh.getRange(2, 3, n - 1, 2).getDisplayValues() : [];
  rows_(EXER, 7).forEach(r => { if (!r[0]) return; ex[r[0]] = [r[1] || r[0], r[2] || 'אחר', r[3], r[4] === 'כן' ? 1 : 0]; if (r[6]) pins[r[0]] = String(r[6]); });
  return {
    sets: rows_(SETS, 19).filter(r => r[6]).map(r => [iso_(r[0]), iso_(r[1]), r[2], r[3], r[4], r[5], r[6], r[7], nil_(r[8]), nil_(r[9]), r[10], r[11], r[12], r[14], nil_(r[15]), nil_(r[16]), nil_(r[17]), nil_(r[18])]),
    day: rows_(DAILY, 17).map((r, i) => [iso_(r[0]), r[1], times[i][0], times[i][1]].concat(r.slice(4, 16))).filter(r => r[0]).sort((a, b) => a[0] < b[0] ? -1 : 1),
    meas: rows_(MEAS, 9).map(r => [iso_(r[0])].concat(r.slice(1))).filter(r => r[0]).sort((a, b) => a[0] < b[0] ? -1 : 1),
    wnotes: rows_(NOTES, 4).map(r => [iso_(r[0]), r[1], r[2], r[3]]).filter(r => r[0]),
    goals: rows_(GOALS, 4).filter(r => r[0] && r[1] !== ''),
    ex: ex, pins: pins,
    plan: rows_(PLAN, 10).filter(r => r[0] && r[3]),
    cfg: JSON.parse(PropertiesService.getScriptProperties().getProperty('cfg') || '{}'),
    start: Number(PropertiesService.getScriptProperties().getProperty('start')) || 0
  };
}

function ops_(ops) {
  if (!Array.isArray(ops) || ops.length > 60) throw new Error('בקשה לא תקינה');
  const sh = tab_(SETS), props = PropertiesService.getScriptProperties();
  let ids = null;
  const find = id => { if (!ids) { const n = sh.getLastRow(); ids = n > 1 ? sh.getRange(2, 15, n - 1, 1).getValues().map(r => String(r[0])) : []; } return ids.indexOf(String(id)); };
  ops.forEach(o => {
    if (o.op === 'set') {
      const r = o.row; if (!Array.isArray(r) || !/^a\w{6,30}$/.test(r[13])) throw new Error('סט לא תקין');
      const v = [serial_(r[0]), serial_(r[1]), number_(r[2], 1, 50), number_(r[3], 1, 60), number_(r[4], 1, 7), clean_(r[5], 40), clean_(r[6], 120), number_(r[7], 1, 30), number_(r[8], 0, 600), number_(r[9], 0, 100), clean_(r[10]), clean_(r[11], 60), clean_(r[12], 20), 'אפליקציה', r[13], number_(r[14], 0, 7200), number_(r[15], 0, 600), number_(r[16], 0, 100), number_(r[17], 0, 3600)];
      let i = find(r[13]);
      if (i < 0) { i = sh.getLastRow() - 1; if (i + 2 > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 500); ids[i] = r[13]; }
      sh.getRange(i + 2, 1, 1, 19).setValues([v]);
    } else if (o.op === 'del') {
      const i = /^a\w{6,30}$/.test(o.id) ? find(o.id) : -1;
      if (i >= 0) { sh.deleteRow(i + 2); ids.splice(i, 1); }
    } else if (o.op === 'day') {
      serial_(o.date); const v = o.v || {}, keys = Object.keys(v).filter(k => DAYCOL[k]);
      const vals = keys.map(k => {
        if (v[k] === '' || v[k] === null) return '';
        if (k === 'bed' || k === 'wake') { const m = /^(\d\d):(\d\d)$/.exec(v[k]); if (!m) throw new Error('שעה לא תקינה'); return (+m[1] * 60 + +m[2]) / 1440; }
        if (k === 'food' || k === 'place' || k === 'notes') return clean_(v[k], 300);
        const l = LIMIT[k] || [1, 5]; return number_(v[k], l[0], l[1]);
      });
      const row = row_(o.date); keys.forEach((k, i) => cell_(row, DAYCOL[k]).setValue(vals[i])); props.deleteProperty('last');
    } else if (o.op === 'start') {
      const t = number_(o.t, 0, 4e12); if (t) props.setProperty('start', String(t)); else props.deleteProperty('start'); props.deleteProperty('last');
    } else if (o.op === 'meas') {
      const day = serial_(o.date), m = make_(MEAS), v = MEASCOL.map(k => number_((o.v || {})[k], 10, 250)), d = rows_(MEAS, 1).map(r => iso_(r[0]));
      let i = d.indexOf(o.date); if (i < 0) i = d.length;
      m.getRange(i + 2, 1, 1, 9).setValues([[day].concat(v)]); m.getRange(i + 2, 1).setNumberFormat('dd/mm/yyyy');
    } else if (o.op === 'wnote') {
      const day = serial_(o.date), m = make_(NOTES), d = rows_(NOTES, 2).map(r => iso_(r[0]) + '/' + r[1]);
      let i = d.indexOf(o.date + '/' + o.day); if (i < 0) i = d.length;
      m.getRange(i + 2, 1, 1, 4).setValues([[day, number_(o.day, 0, 7), clean_(o.ses, 40), clean_(o.text, 1000)]]); m.getRange(i + 2, 1).setNumberFormat('dd/mm/yyyy');
    } else if (o.op === 'cfg') {
      const c = JSON.parse(props.getProperty('cfg') || '{}'); c[clean_(o.key, 40)] = o.value; const t = JSON.stringify(c); if (t.length > 8000) throw new Error('יותר מדי הגדרות'); props.setProperty('cfg', t);
    } else if (o.op === 'plan') { // החלפה קבועה. התרגיל המקורי נשמר בעמודה האחרונה
      const m = tab_(PLAN), P = rows_(PLAN, 10), i = P.findIndex(r => r[0] == o.day && r[2] == o.n); if (i < 0) throw new Error('התרגיל לא נמצא בתוכנית');
      const was = P[i][9] || P[i][3];
      m.getRange(i + 2, 4, 1, 2).setValues([[clean_(o.ex, 120), clean_(o.he, 120)]]); m.getRange(i + 2, 10).setValue(was === o.ex ? '' : clean_(was, 120));
    } else if (o.op === 'pin') {
      const x = tab_(EXER), names = rows_(EXER, 1).map(r => r[0]); let i = names.indexOf(o.ex);
      if (i < 0) { i = names.length; x.getRange(i + 2, 1).setValue(clean_(o.ex, 120)); }
      x.getRange(i + 2, 7).setValue(clean_(o.text));
    } else throw new Error('פעולה לא מוכרת');
  });
  return ops.map(o => o.k);
}

/* ---------- תזכורות: נשלחות רק כשמשהו חסר ---------- */
const REMIND = { am: '08:30', gym: '18:00', pm: '21:30' };
const WINDOW = 75; // דקות. תזכורת שפספסה את השעה שלה לא נשלחת באיחור

function turnOnReminders() { // מריצים פעם אחת. גוגל מבקשת כאן אישור לבדוק כל רבע שעה ולשלוח התראות
  if (!ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'remind')) ScriptApp.newTrigger('remind').timeBased().everyMinutes(15).create();
  pushKey_();
  UrlFetchApp.getRequest('https://web.push.apple.com/');
  const msg = 'התזכורות מוכנות. עכשיו מפעילים אותן באפליקציה: הגדרות, תזכורות.';
  SpreadsheetApp.getActiveSpreadsheet().toast(msg, 'תזכורות', 15); console.log(msg);
}

function remind() { remind_(new Date()); }
function remind_(now) {
  const props = PropertiesService.getScriptProperties(); if (!props.getProperty('push')) return '';
  const times = Object.assign({}, REMIND, JSON.parse(props.getProperty('cfg') || '{}').remind), m = Number(fmt_(now, 'H')) * 60 + Number(fmt_(now, 'm')), T = fmt_(now, 'yyyy-MM-dd');
  const sent = JSON.parse(props.getProperty('sent') || '{}'), was = sent.d === T ? sent.k : [];
  const due = ['am', 'gym', 'pm'].filter(k => { const t = /^(\d\d):(\d\d)$/.exec(times[k] || ''), a = t ? +t[1] * 60 + +t[2] : -1; return t && m >= a && m < a + WINDOW && was.indexOf(k) < 0; });
  if (!due.length) return '';
  props.setProperty('sent', JSON.stringify({ d: T, k: was.concat(due) }));
  const n = due.map(k => missing_(k, T)).filter(Boolean).pop();
  return n ? sendPush_(n) : '';
}

function missing_(k, T) { // מה חסר עכשיו. מחזיר null כשהכול רשום
  if (k === 'gym') return gym_(T);
  const r = rows_(DAILY, 17).filter(x => iso_(x[0]) === T).pop() || [], no = c => !(r[c - 1] || 0);
  if (k === 'am') {
    if (start_() && no(5)) return { title: 'קמת?', body: 'לחיצה אחת והשינה נרשמת.', to: 'ask', n: 1 };
    const a = [no(5) && 'שינה', no(2) && 'משקל'].filter(Boolean);
    return a.length ? { title: a.length > 1 ? 'שתי שאלות לבוקר' : a[0] === 'שינה' ? 'כמה ישנת?' : 'כמה שקלת הבוקר?', body: a.length > 1 ? 'שינה ומשקל, לחיצה לכל אחד.' : 'לחיצה אחת וזה רשום.', to: 'ask', n: a.length } : null;
  }
  const a = [no(11) && 'אוכל', no(7) && 'אנרגיה', no(8) && 'סטרס'].filter(Boolean);
  return a.length ? { title: 'לסגור את היום', body: 'חסר: ' + a.join(', ') + '. לחיצה לכל אחד.', to: 'ask', n: a.length } : null;
}

function gym_(T) {
  const P = rows_(PLAN, 2).filter(r => r[0]), days = P.map(r => Number(r[0])).filter((d, i, a) => a.indexOf(d) === i); if (!days.length) return null;
  const S = rows_(SETS, 6).map(r => [iso_(r[1]) || iso_(r[0]), Number(r[4]), !!iso_(r[1])]).filter(r => r[0]).sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0), last = S[S.length - 1];
  const gap = last ? Math.round(serial_(T) - serial_(last[0])) : 0; if (last && gap === 0) return null;
  const week = S.filter(r => r[2] && serial_(T) - serial_(r[0]) < 7).map(r => r[0]).filter((d, i, a) => a.indexOf(d) === i).length;
  if (gap >= 2) return gap <= 3 || gap === 5 || gap % 7 === 0 ? { title: 'התאמנת?', body: gap > 13 ? 'מזמן לא נרשם אימון. אפשר לרשום הכול בבת אחת.' : 'לא נרשם אימון ' + (gap === 2 ? 'מאז שלשום' : 'כבר ' + gap + ' ימים') + '. אפשר לרשום הכול בבת אחת, גם מאתמול.', to: 'bulk', n: 1 } : null;
  if (week >= days.length) return null;
  const next = days[(days.indexOf(last ? last[1] : 0) + 1) % days.length], row = P.filter(r => Number(r[0]) === next), name = row[0][1];
  return { title: 'האימון הבא: ' + name, body: row.length + ' תרגילים, והמשקלים כבר מוכנים.', to: 'go', n: 1 };
}

function push_(p) {
  const props = PropertiesService.getScriptProperties();
  try {
    if (p.act === 'key') return json_({ ok: true, key: pushKey_() });
    if (p.act === 'off') { props.deleteProperty('push'); return json_({ ok: true }); }
    if (p.act === 'on') {
      const s = p.sub || {}, page = String(p.page || '');
      if (!/^https:\/\/([\w-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com)\/[\w\-./:=%]{1,900}$/.test(s.endpoint) || unb64_(s.p256dh).length !== 65 || unb64_(s.auth).length !== 16 || !/^https:\/\/[\w.-]+\/[\w./-]*$/.test(page)) throw new Error('כתובת ההתראות לא תקינה');
      if (!ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'remind')) throw new Error('צריך להפעיל פעם אחת בגיליון: תפריט אייפון, הפעלת תזכורות');
      props.setProperty('push', JSON.stringify({ e: s.endpoint, p: s.p256dh, a: s.auth, u: page }));
    } else if (p.act !== 'test') throw new Error('פעולה לא מוכרת');
    const r = sendPush_({ title: 'התזכורות עובדות', body: 'ככה זה ייראה, ורק כשמשהו חסר.', to: 'ask', n: 0 });
    return json_(r === 'ok' ? { ok: true } : { ok: false, error: r || 'אין טלפון מחובר' });
  } catch (err) { return json_({ ok: false, error: err.message }); }
}

function sendPush_(n) { // מוצפן כך שרק הטלפון יכול לקרוא (RFC 8291), וחתום במפתח של הגיליון (RFC 8292)
  const props = PropertiesService.getScriptProperties(), s = JSON.parse(props.getProperty('push') || 'null'); if (!s) return '';
  const text = JSON.stringify({ web_push: 8030, notification: { title: n.title, body: n.body, lang: 'he', dir: 'rtl', navigate: s.u + '#' + n.to, tag: 'imun', silent: false }, app_badge: String(n.n) });
  const d = BigInt('0x' + props.getProperty('vapid')), enc = x => b64_(Utilities.newBlob(x).getBytes());
  const head = enc(JSON.stringify({ typ: 'JWT', alg: 'ES256' })) + '.' + enc(JSON.stringify({ aud: s.e.split('/').slice(0, 3).join('/'), exp: Math.floor(Date.now() / 1000) + 6 * 3600, sub: s.u }));
  const jwt = head + '.' + b64_(sign_(hex_(sha_(Utilities.newBlob(head).getBytes())), d, BigInt('0x' + hex_(rand_()) + hex_(rand_()))));
  const r = UrlFetchApp.fetch(s.e, { method: 'post', contentType: 'application/octet-stream', payload: seal_(Utilities.newBlob(text).getBytes(), unb64_(s.p), unb64_(s.a)).map(x => x > 127 ? x - 256 : x), headers: { Authorization: 'vapid t=' + jwt + ', k=' + b64_(pub_(d)), 'Content-Encoding': 'aes128gcm', TTL: '10800', Urgency: 'high', Topic: 'imun' }, muteHttpExceptions: true });
  const c = r.getResponseCode(); if (c === 404 || c === 410) { props.deleteProperty('push'); return 'הטלפון ביטל את ההרשאה. צריך להפעיל שוב.'; }
  return c >= 200 && c < 300 ? 'ok' : 'שירות ההתראות החזיר ' + c + ' ' + r.getContentText().slice(0, 80);
}

function pushKey_() { // המפתח הפרטי נוצר כאן ולא יוצא מכאן. החוצה הולך רק הציבורי
  const props = PropertiesService.getScriptProperties(); let h = props.getProperty('vapid');
  if (!h) { h = (BigInt('0x' + hex_(rand_())) % (EC.N - EC.ONE) + EC.ONE).toString(16).padStart(64, '0'); props.setProperty('vapid', h); }
  return b64_(pub_(BigInt('0x' + h)));
}

/* קריפטוגרפיה בלי ספריות: עקומה P-256, ו-AES-128-GCM */
const u8_ = a => a.map(x => x & 255), s8_ = a => a.map(x => x > 127 ? x - 256 : x), hex_ = a => u8_(a).map(x => x.toString(16).padStart(2, '0')).join(''), un_ = h => h.match(/../g).map(x => parseInt(x, 16));
const b64_ = a => Utilities.base64EncodeWebSafe(s8_(u8_(a))).replace(/=+$/, ''), unb64_ = t => { t = String(t || ''); if (!/^[\w-]{1,200}$/.test(t)) return []; return u8_(Utilities.base64DecodeWebSafe(t + '==='.slice((t.length + 3) % 4))); };
const sha_ = a => u8_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s8_(u8_(a)))), hmac_ = (key, v) => u8_(Utilities.computeHmacSha256Signature(s8_(v), s8_(key)));
const rand_ = () => sha_(Utilities.newBlob([1, 2, 3, 4].map(() => Utilities.getUuid()).join('')).getBytes()); // ארבעה מזהים אקראיים, 488 סיביות
const EC = (() => { const n = h => BigInt('0x' + h); return { P: n('ffffffff00000001000000000000000000000000ffffffffffffffffffffffff'), N: n('ffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551'), B: n('5ac635d8aa3a93e7b3ebbd55769886bc651d06b0cc53b0f63bce3c3e27d2604b'), G: [n('6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296'), n('4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5'), BigInt(1)], O: BigInt(0), ONE: BigInt(1), TWO: BigInt(2), THREE: BigInt(3), FOUR: BigInt(4), EIGHT: BigInt(8) }; })();
function mod_(a, m) { const r = a % m; return r < EC.O ? r + m : r; }
function inv_(a, m) { let x = mod_(a, m), y = m, u = EC.ONE, v = EC.O; while (x > EC.ONE) { const q = y / x; [y, x] = [x, y % x]; [v, u] = [u, v - q * u]; } return mod_(u, m); }
function dbl_(p) { const P = EC.P, X = p[0], Y = p[1], Z = p[2]; if (Z === EC.O) return p; const z = Z * Z % P, y = Y * Y % P, s = EC.FOUR * X * y % P, m = EC.THREE * (X - z) * (X + z) % P, x = mod_(m * m - EC.TWO * s, P); return [x, mod_(m * (s - x) - EC.EIGHT * y * y, P), mod_(EC.TWO * Y * Z, P)]; }
function add_(a, b) {
  const P = EC.P; if (a[2] === EC.O) return b; if (b[2] === EC.O) return a;
  const z1 = a[2] * a[2] % P, z2 = b[2] * b[2] % P, u1 = a[0] * z2 % P, u2 = b[0] * z1 % P, s1 = a[1] * z2 % P * b[2] % P, s2 = b[1] * z1 % P * a[2] % P; if (u1 === u2) return s1 === s2 ? dbl_(a) : [EC.O, EC.ONE, EC.O];
  const h = mod_(u2 - u1, P), r = mod_(s2 - s1, P), h2 = h * h % P, h3 = h2 * h % P, v = u1 * h2 % P, x = mod_(r * r - h3 - EC.TWO * v, P); return [x, mod_(r * (v - x) - s1 * h3, P), h * a[2] % P * b[2] % P];
}
function mul_(k, p) { let r = [EC.O, EC.ONE, EC.O]; k.toString(2).split('').forEach(c => { r = dbl_(r); if (c === '1') r = add_(r, p); }); const z = inv_(r[2], EC.P), z2 = z * z % EC.P; return [r[0] * z2 % EC.P, r[1] * z2 % EC.P * z % EC.P]; }
const h32_ = n => n.toString(16).padStart(64, '0');
function pub_(d) { const q = mul_(d, EC.G); return un_('04' + h32_(q[0]) + h32_(q[1])); }
function sign_(hash, d, rnd) { const k = rnd % (EC.N - EC.ONE) + EC.ONE, r = mul_(k, EC.G)[0] % EC.N, s = inv_(k, EC.N) * (BigInt('0x' + hash) + r * d) % EC.N; return un_(h32_(r) + h32_(s)); }
function shared_(d, pub) { const h = hex_(pub), x = BigInt('0x' + h.slice(2, 66)), y = BigInt('0x' + h.slice(66)); if (h.slice(0, 2) !== '04' || x >= EC.P || y >= EC.P || mod_(y * y - x * x * x + EC.THREE * x - EC.B, EC.P) !== EC.O) throw new Error('מפתח לא תקין'); return un_(h32_(mul_(d, [x, y, EC.ONE])[0])); }
function seal_(text, ua, auth, eph, salt) {
  const str = t => t.split('').map(c => c.charCodeAt(0)), d = eph || BigInt('0x' + hex_(rand_())) % (EC.N - EC.ONE) + EC.ONE, me = pub_(d); salt = salt || rand_().slice(0, 16);
  const ikm = hmac_(hmac_(auth, shared_(d, ua)), str('WebPush: info\0').concat(ua, me, [1])), prk = hmac_(salt, ikm), key = hmac_(prk, str('Content-Encoding: aes128gcm\0').concat([1])).slice(0, 16), iv = hmac_(prk, str('Content-Encoding: nonce\0').concat([1])).slice(0, 12);
  return salt.concat([0, 0, 16, 0, 65], me, gcm_(key, iv, u8_(text).concat([2])));
}
const SBOX = (() => { const s = []; let p = 1, q = 1; do { p = p ^ (p << 1 & 255) ^ (p & 128 ? 27 : 0); q ^= q << 1; q ^= q << 2; q ^= q << 4; q &= 255; if (q & 128) q ^= 9; const x = q ^ (q << 1 | q >> 7) ^ (q << 2 | q >> 6) ^ (q << 3 | q >> 5) ^ (q << 4 | q >> 4); s[p] = (x ^ 99) & 255; } while (p !== 1); s[0] = 99; return s; })();
function aes_(key) {
  const w = key.slice(); for (let i = 16, c = 1; i < 176; i += 4) { let t = w.slice(i - 4, i); if (i % 16 === 0) { t = [SBOX[t[1]] ^ c, SBOX[t[2]], SBOX[t[3]], SBOX[t[0]]]; c = c << 1 ^ (c & 128 ? 283 : 0); } t.forEach((x, j) => w[i + j] = w[i + j - 16] ^ x); }
  const x2 = a => (a << 1 ^ (a & 128 ? 283 : 0)) & 255;
  return b => { let s = b.map((x, i) => x ^ w[i]); for (let r = 1; r < 11; r++) { const t = s.map((_, i) => SBOX[s[(i + 4 * (i % 4)) % 16]]); s = r === 10 ? t : t.map((x, i) => { const c = i - i % 4, a = t[c + (i + 1) % 4]; return x2(x) ^ x2(a) ^ a ^ t[c + (i + 2) % 4] ^ t[c + (i + 3) % 4]; }); s = s.map((x, i) => x ^ w[r * 16 + i]); } return s; };
}
function gcm_(key, iv, data) {
  const E = aes_(key), big = a => BigInt('0x' + hex_(a)), H = big(E(Array(16).fill(0))), R = BigInt('0xe1000000000000000000000000000000'), gm = x => { let z = EC.O, v = H; h128_(x).split('').forEach(c => { if (c === '1') z ^= v; v = v & EC.ONE ? v >> EC.ONE ^ R : v >> EC.ONE; }); return z; }, ctr = n => iv.concat([n >> 24 & 255, n >> 16 & 255, n >> 8 & 255, n & 255]);
  const out = []; for (let i = 0; i < data.length; i += 16) { const k = E(ctr(2 + i / 16)); data.slice(i, i + 16).forEach((x, j) => out.push(x ^ k[j])); }
  let y = EC.O; for (let i = 0; i < out.length; i += 16) { const b = out.slice(i, i + 16); while (b.length < 16) b.push(0); y = gm(y ^ big(b)); }
  y = gm(y ^ BigInt(out.length * 8)); const t = big(E(ctr(1))) ^ y; return out.concat(un_(t.toString(16).padStart(32, '0')));
}
function h128_(x) { return x.toString(2).padStart(128, '0'); }
