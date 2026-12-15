// Standalone Google Apps Script. Server-only inputs are kept in Script Properties.
var HEADERS = ['Received (UTC)', 'Receipt', 'Article', 'Comparison', 'Challenge', 'Source', 'May publish redacted excerpt'];
var TAB = 'Native reader challenges';

function json_(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}

function inbox_(props) {
  var id = props.getProperty('INBOX_SHEET_ID');
  if (!id) throw new Error('Missing INBOX_SHEET_ID');
  var sheet = SpreadsheetApp.openById(id).getSheetByName(TAB);
  if (!sheet || sheet.getLastRow() < 1 ||
      JSON.stringify(sheet.getRange(1, 1, 1, HEADERS.length).getValues()[0]) !== JSON.stringify(HEADERS))
    throw new Error('Missing or invalid inbox tab');
  return sheet;
}

function secretMatches_(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length || b.length < 32) return false;
  var mismatch = 0;
  for (var i = 0; i < b.length; i++) mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return mismatch === 0;
}

// Run manually on the restricted spreadsheet before deploying the receiver.
function initializeNativeInbox() {
  var props = PropertiesService.getScriptProperties();
  var file = SpreadsheetApp.openById(props.getProperty('INBOX_SHEET_ID'));
  if (!file.getSheetByName(TAB)) {
    var sheet = file.insertSheet(TAB);
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
    sheet.setFrozenRows(1);
  }
  inbox_(props);
}

// In Sheets a leading apostrophe forces reader-supplied text to be stored as text.
function literal_(s) { return "'" + s; }

function doPost(e) {
  var fail = {ok:false};
  try {
    var raw = e && e.postData && e.postData.contents;
    if (!raw || raw.length > 9000) return json_(fail);
    var b = JSON.parse(raw);
    var props = PropertiesService.getScriptProperties();
    if (!b || !secretMatches_(b.secret, props.getProperty('INGRESS_SECRET')) ||
        b.article !== 'venezuela' || b.point !== 'rescue' ||
        !/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(b.id || '') ||
        typeof b.message !== 'string' || !b.message.trim() || b.message.length > 1500 ||
        typeof b.source !== 'string' || b.source.length > 500 || (b.source && !/^https:\/\//.test(b.source)) ||
        typeof b.publicationConsent !== 'boolean') return json_(fail);

    var lock = LockService.getScriptLock();
    if (!lock.tryLock(2500)) return json_(fail);
    try {
      var sheet = inbox_(props);
      var count = sheet.getLastRow() - 1;
      var duplicate = count ? sheet.getRange(2, 2, count, 1).createTextFinder(b.id).matchEntireCell(true).findNext() : null;
      if (!duplicate) {
        sheet.appendRow([new Date(), b.id, b.article, b.point, literal_(b.message.trim()), literal_(b.source), b.publicationConsent]);
        SpreadsheetApp.flush();
      }
      return json_({ok:true,id:b.id});
    } finally { lock.releaseLock(); }
  } catch (_) { return json_(fail); } // Don't expose or log raw reader content.
}

function expireNativeChallenges() {
  var sheet = inbox_(PropertiesService.getScriptProperties());
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) throw new Error('Retry native inbox retention');
  try {
    var last = sheet.getLastRow();
    if (last < 2) return;
    var cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
    var dates = sheet.getRange(2, 1, last-1, 1).getValues();
    for (var i = dates.length-1; i >= 0; i--) {
      if (dates[i][0] instanceof Date && dates[i][0].getTime() <= cutoff) sheet.deleteRow(i+2);
    }
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
}
