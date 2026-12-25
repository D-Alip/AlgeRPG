/**
 * AlgeRPG saves. Belongs to the Google Sheet it is attached to, and may only touch that one sheet.
 *
 * The game sends small messages here, one of four kinds:
 *   start   a new player: makes a save code
 *   load    everything saved under a code
 *   save    changed or deleted journeys
 *   forget  delete everything saved under a code
 *
 * A code is the only key. There is no list of codes, and no way to ask for one.
 */
var LIMIT = { slots: 6, rows: 40, body: 60000, data: 6000, players: 5000, newPerHour: 120, savesPerMinute: 40 };
var LETTERS = '23456789ACDEFGHJKMNPQRTVWXY'; // none that look alike, also when written down
var PLAYERS = { name: 'Players', head: ['Save code', 'Who (your own note)', 'Started', 'Last saved', 'Journeys'], wide: [140, 200, 170, 170, 80], dates: [3, 4] };
var JOURNEYS = { name: 'Journeys', head: ['Save code', 'Hero', 'Class', 'Level', 'Steps done (of 12)', 'Pace', 'Right answers', 'Wrong answers', 'Right, in %', 'Minutes played', 'Falls', 'Gold', 'Last played',
  'Deleted', 'Place', 'Id', 'Version', 'Browser', 'Data (used by the game)'], wide: [140, 130, 90, 60, 135, 80, 105, 110, 90, 110, 55, 60, 170, 75], dates: [13] };
var C = { code: 0, last: 12, gone: 13, place: 14, id: 15, rev: 16, by: 17, data: 18 };

/** Run this once, as the owner of the sheet: it asks for permission and prepares the two tabs. Running it again changes nothing. */
function setup() {
  var book = SpreadsheetApp.getActiveSpreadsheet();
  if (Session.getScriptTimeZone() !== 'Etc/UTC') book.setSpreadsheetTimeZone(Session.getScriptTimeZone()); // the maker's own, set in the script on Google
  [PLAYERS, JOURNEYS].forEach(function (kind) { dress_(tab_(kind), kind); });
  var first = book.getSheets()[0];
  if (/^(Sheet|Blad|Tabelle|Feuille|Hoja)\s?1$/.test(first.getName()) && first.getLastRow() === 0 && book.getSheets().length > 2) book.deleteSheet(first);
  console.log('Ready. The game can save here now.');
}

function doGet() { return reply_({ ok: true, about: 'AlgeRPG saves' }); }

function doPost(e) {
  var ask;
  try {
    var body = e && e.postData && e.postData.contents || '';
    if (body.length > LIMIT.body) return reply_({ ok: false, why: 'big' });
    ask = JSON.parse(body);
  } catch (err) { return reply_({ ok: false, why: 'unreadable' }); }
  var kind = ask && ask['do'], work = kind === 'start' ? start_ : kind === 'load' ? load_ : kind === 'save' ? save_ : kind === 'forget' ? forget_ : null;
  if (!work) return reply_({ ok: false, why: 'unknown' });
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return reply_({ ok: false, why: 'busy' });
  try {
    var answer = work(ask);
    SpreadsheetApp.flush();
    return reply_(answer);
  } catch (err) {
    console.error(err && err.stack || err);
    return reply_({ ok: false, why: 'error' });
  } finally { lock.releaseLock(); }
}
function reply_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/* ---------- the four kinds ---------- */
function start_() {
  if (count_('new', 3600) > LIMIT.newPerHour) return { ok: false, why: 'slow' };
  var sheet = tab_(PLAYERS), codes = column_(sheet);
  if (codes.length >= LIMIT.players) return { ok: false, why: 'full' };
  var code; do { code = makeCode_(); } while (codes.indexOf(code) >= 0);
  var now = new Date();
  sheet.appendRow([text_(code), '', now, now, 0]);
  return { ok: true, code: code };
}

function load_(ask) {
  var code = tidyCode_(ask.code), row = code && playerRow_(code);
  if (!row) return { ok: false, why: 'code' };
  return { ok: true, code: code, journeys: rowsOf_(code).map(tell_) };
}

function save_(ask) {
  var code = tidyCode_(ask.code), player = code && playerRow_(code);
  if (!player) return { ok: false, why: 'code' };
  if (count_('save' + code, 60) > LIMIT.savesPerMinute) return { ok: false, why: 'slow' };
  var changes = ask.changes, by = String(ask.by || '');
  if (!Array.isArray(changes) || !changes.length || changes.length > 12 || !/^[a-z0-9]{6,20}$/.test(by)) return { ok: false, why: 'unreadable' };
  var sheet = tab_(JOURNEYS), rows = rowsOf_(code), done = [], clash = [], now = new Date();
  for (var i = 0; i < changes.length; i++) {
    var c = changes[i], gone = c && c.data === null;
    if (!c || !/^[a-z0-9]{6,20}$/.test(String(c.id)) || !(gone || fits_(c.data))) return { ok: false, why: 'unreadable', done: done, clash: clash };
    var old = rows.filter(function (r) { return r.values[C.id] === c.id; })[0], base = Number(c.base) || 0;
    // Someone else saved this journey since this browser last looked: nothing is overwritten, the player decides
    if (old && Number(old.values[C.rev]) !== base && old.values[C.by] !== by) { clash.push(tell_(old)); continue; }
    // Its own message, but an older one that arrived late: the newer one stays
    if (old && !gone && Number(old.values[C.rev]) !== base && Number((tell_(old).data || {}).savedAt) > Number(c.data.savedAt)) { done.push({ id: c.id, rev: Number(old.values[C.rev]) }); continue; }
    if (!old && gone) { done.push({ id: c.id, rev: base }); continue; }
    if (!gone && (!old || old.values[C.gone])) { // one more journey under this code: is there room?
      var live = rows.filter(function (r) { return !r.values[C.gone]; }).length;
      if (live >= LIMIT.slots) { done.push({ id: c.id, full: true }); continue; }
    }
    var rev = (old ? Number(old.values[C.rev]) : 0) + 1, line = line_(code, c, rev, by, now, old);
    if (!old) {
      // the oldest deleted one makes room, so the sheet can't fill up with them
      var dead = rows.length >= LIMIT.rows ? rows.filter(function (r) { return r.values[C.gone]; })[0] : null;
      if (dead) { old = dead; } else { sheet.appendRow(line); rows.push({ at: sheet.getLastRow(), values: plain_(line) }); }
    }
    if (old) { sheet.getRange(old.at, 1, 1, line.length).setValues([line]); old.values = plain_(line); }
    done.push({ id: c.id, rev: rev });
  }
  var count = rows.filter(function (r) { return !r.values[C.gone]; }).length;
  tab_(PLAYERS).getRange(player, 4, 1, 2).setValues([[now, count]]);
  return { ok: true, done: done, clash: clash };
}

function forget_(ask) {
  var code = tidyCode_(ask.code), player = code && playerRow_(code);
  if (!player) return { ok: false, why: 'code' };
  var sheet = tab_(JOURNEYS);
  rowsOf_(code).map(function (r) { return r.at; }).sort(function (a, b) { return b - a; }).forEach(function (at) { sheet.deleteRow(at); });
  tab_(PLAYERS).deleteRow(player);
  return { ok: true };
}

/* ---------- the sheet ---------- */
function tab_(kind) {
  var book = SpreadsheetApp.getActiveSpreadsheet(), sheet = book.getSheetByName(kind.name);
  if (sheet) return sheet;
  sheet = book.insertSheet(kind.name);
  sheet.getRange(1, 1, 1, kind.head.length).setValues([kind.head]).setFontWeight('bold');
  sheet.setFrozenRows(1);
  if (kind === JOURNEYS) sheet.hideColumns(C.place + 1, kind.head.length - C.place); // only the game needs these
  dress_(sheet, kind);
  return sheet;
}
// Columns wide enough to read, and dates people can read
function dress_(sheet, kind) {
  kind.wide.forEach(function (w, i) { sheet.setColumnWidth(i + 1, w); });
  kind.dates.forEach(function (c) { sheet.getRange(2, c, sheet.getMaxRows() - 1, 1).setNumberFormat('mmm d, yyyy  h:mm am/pm'); });
}
function column_(sheet) {
  var n = sheet.getLastRow() - 1;
  return n > 0 ? sheet.getRange(2, 1, n, 1).getValues().map(function (r) { return String(r[0]); }) : [];
}
// The row of a player, or 0
function playerRow_(code) { var i = column_(tab_(PLAYERS)).indexOf(code); return i < 0 ? 0 : i + 2; }
function rowsOf_(code) {
  var sheet = tab_(JOURNEYS), out = [], n = JOURNEYS.head.length;
  column_(sheet).forEach(function (c, i) { if (c === code) out.push({ at: i + 2, values: sheet.getRange(i + 2, 1, 1, n).getValues()[0] }); });
  return out;
}
function tell_(r) {
  var v = r.values, gone = !!v[C.gone], data = null;
  if (!gone) { try { data = JSON.parse(v[C.data]); } catch (err) { data = null; } }
  return { id: String(v[C.id]), n: Number(v[C.place]) || 0, rev: Number(v[C.rev]) || 0, by: String(v[C.by]), gone: gone, data: data };
}
function line_(code, c, rev, by, now, old) {
  var n = Math.max(1, Math.min(LIMIT.slots, Math.floor(Number(c.n)) || 1));
  if (c.data === null) { // deleted: only that it is gone stays, so other browsers hear about it
    var v = old.values;
    return [text_(code), text_('(deleted)'), '', '', '', '', '', '', '', '', '', '', v[C.last], now, n, text_(c.id), rev, text_(by), ''];
  }
  var h = c.data, t = h.tally || {}, right = whole_(t.right), wrong = whole_(t.wrong), when = Number(h.savedAt);
  return [text_(code), text_(word_(h.name, 14)), text_(word_(h.cls, 12)), whole_(h.level), whole_(h.step), text_(word_(h.pace, 12)), right, wrong, right + wrong ? Math.round(100 * right / (right + wrong)) : '',
    Math.round(whole_(t.seconds) / 60), whole_(t.falls), whole_(h.gold), when > 1.6e12 && when < now.getTime() + 864e5 ? new Date(when) : now, '', n, text_(c.id), rev, text_(by), text_(JSON.stringify(h))];
}
// Always as text: a name like =1+1 must never become a formula
function text_(s) { return "'" + s; }
function plain_(line) { return line.map(function (v) { return typeof v === 'string' && v.charAt(0) === "'" ? v.slice(1) : v; }); }
function word_(s, most) { return Array.from(String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f<>]/g, '')).slice(0, most).join(''); }
function whole_(n) { n = Math.floor(Number(n)); return n > 0 && n < 1e9 ? n : 0; }

/* ---------- what may be stored ---------- */
// A journey is small: numbers, yes or no, and short words. Nothing else gets in.
function fits_(h) {
  if (!h || typeof h !== 'object' || Array.isArray(h)) return false;
  if (!/^[a-z]{3,12}$/.test(String(h.cls)) || !(h.level >= 1) || !(h.step >= 0 && h.step <= 12)) return false;
  return JSON.stringify(h).length <= LIMIT.data && small_(h, 0);
}
function small_(v, deep) {
  if (v === null || typeof v === 'boolean') return true;
  if (typeof v === 'number') return isFinite(v);
  if (typeof v === 'string') return v.length <= 40;
  if (deep > 3 || typeof v !== 'object') return false;
  if (Array.isArray(v)) return v.length <= 40 && v.every(function (x) { return small_(x, deep + 1); });
  var keys = Object.keys(v);
  return keys.length <= 60 && keys.every(function (k) { return /^\w{1,24}$/.test(k) && small_(v[k], deep + 1); });
}

/* ---------- save codes ---------- */
function makeCode_() {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Utilities.getUuid()), s = '';
  for (var i = 0; s.length < 12 && i < bytes.length; i++) { var b = bytes[i] & 255; if (b < 243) s += LETTERS.charAt(b % 27); }
  return s.length === 12 ? s.replace(/(.{4})(.{4})(.{4})/, '$1-$2-$3') : makeCode_();
}
function tidyCode_(code) {
  var s = String(code || '').toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/S/g, '5').replace(/Z/g, '2').replace(/B/g, '8').replace(/U/g, 'V');
  return s.length === 12 ? s.replace(/(.{4})(.{4})(.{4})/, '$1-$2-$3') : '';
}
// How often something happened lately
function count_(key, seconds) {
  var cache = CacheService.getScriptCache(), n = (Number(cache.get(key)) || 0) + 1;
  cache.put(key, String(n), seconds);
  return n;
}
