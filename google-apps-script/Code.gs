/**
 * SURYA order log — Google Apps Script Web App bound to the order spreadsheet.
 *
 * Setup: open the sheet → Extensions → Apps Script → paste this file →
 * Deploy → New deployment → Web app → Execute as "Me" → Who has access
 * "Anyone" → paste the /exec URL into VITE_SHEETS_WEBAPP_URL.
 *
 * No credentials live in the storefront. The sheet stays owned by the seller.
 */

var SHEET_NAME = 'Orders';

var HEADERS = [
  'Timestamp',
  'Reference',
  'Name',
  'Phone',
  'Email',
  'Items',
  'Total Units',
  'Total (MYR)',
  'Payment Method',
  'Status'
];

/**
 * Handle a browser POST from the static storefront.
 * @param {GoogleAppsScript.Events.DoPost} e POST event containing JSON.
 * @return {GoogleAppsScript.Content.TextOutput} JSON acknowledgement.
 */
function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonOutput({ ok: false, error: 'Missing request body.' });
    }

    var order;
    try {
      order = JSON.parse(e.postData.contents);
    } catch (parseError) {
      return jsonOutput({ ok: false, error: 'Invalid JSON body.' });
    }

    if (!order || typeof order.reference !== 'string' || order.reference === '') {
      return jsonOutput({ ok: false, error: 'Missing order reference.' });
    }

    var sheet = getOrCreateSheet();
    ensureHeaders(sheet);

    sheet.appendRow([
      String(order.timestamp || new Date().toISOString()),
      String(order.reference),
      String(order.name || ''),
      String(order.phone || ''),
      String(order.email || ''),
      String(order.items || ''),
      Number(order.totalUnits) || 0,
      Number(order.totalMYR) || 0,
      String(order.paymentMethod || 'Touch \'n Go eWallet (DuitNow QR)'),
      'Pending verification'
    ]);

    return jsonOutput({ ok: true, reference: String(order.reference) });
  } catch (error) {
    return jsonOutput({ ok: false, error: String(error && error.message ? error.message : error) });
  } finally {
    lock.releaseLock();
  }
}

/**
 * Lightweight health check for the deployed Web App.
 * @return {GoogleAppsScript.Content.TextOutput} JSON status.
 */
function doGet() {
  return jsonOutput({ ok: true, service: 'SURYA order log', columns: HEADERS.length });
}

/** Return the dedicated Orders sheet, creating it when absent. */
function getOrCreateSheet() {
  var spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = spreadsheet.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = spreadsheet.insertSheet(SHEET_NAME);
  }
  return sheet;
}

/** Write the exact ten headers into row 1 without destroying existing rows. */
function ensureHeaders(sheet) {
  var lastRow = sheet.getLastRow();
  if (lastRow === 0) {
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
    return;
  }
  var existing = sheet.getRange(1, 1, 1, HEADERS.length).getValues()[0];
  var matches = HEADERS.every(function (header, index) {
    return String(existing[index]) === header;
  });
  if (!matches) {
    sheet.insertRowBefore(1);
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
  }
}

/** Create a JSON ContentService response (simple CORS-friendly text/plain body). */
function jsonOutput(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(
    ContentService.MimeType.JSON
  );
}
