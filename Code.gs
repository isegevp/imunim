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
