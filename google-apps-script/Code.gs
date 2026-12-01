/**
 * SURYA order log — Google Apps Script Web App bound to the order spreadsheet.
 *
 * Setup: open the sheet → Extensions → Apps Script → paste this file →
 * Deploy → New deployment → Web app → Execute as "Me" → Who has access
 * "Anyone" → paste the /exec URL into VITE_SHEETS_WEBAPP_URL.
 *
 * No credentials live in the storefront. The sheet stays owned by the seller.
 * Every client-supplied value is validated; prices, timestamp and status are
 * server-owned. See SECURITY.md for the threat model and deployment steps.
 */

var SHEET_NAME = 'Orders';
var AUDIT_SHEET_NAME = 'Audit'; // durable dedup ledger
var UNIT_PRICE_MYR = 14; // mirrors src/data/products.ts
var PAYMENT_METHOD = "Touch 'n Go eWallet (DuitNow QR)";
var FIXED_STATUS = 'Pending verification';

var MAX_BODY_BYTES = 8192;
var MAX_LINES = 7; // seven catalogue products
var MIN_QTY = 1;
var MAX_QTY_PER_LINE = 99; // matches frontend QuantityStepper
var NAME_MAX = 80;
var PHONE_MAX = 16;
var EMAIL_MAX = 120;
var ADDRESS_MIN = 10;
var ADDRESS_MAX = 300;

// Server-owned postage table. Client-supplied costs and labels are ignored.
var SHIPPING = {
  west: { label: 'West Malaysia (Semenanjung)', cost: 7 },
  east: { label: 'East Malaysia (Sabah & Sarawak)', cost: 10 }
};
var LEGACY_SHIPPING_LABEL = 'Legacy (no postage)';
var PICKUP_LABEL = 'Self-pickup';

var REF_RE = /^SURYA-(\d{8})-([A-Z0-9]{5})$/;
var PHONE_RE = /^(?:\+60|0)1\d[\s-]?\d{3}[\s-]?\d{4}$/;
var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
var CTRL_RE = /[\u0000-\u001F\u007F-\u009F]/; // includes \t \r \n

// slug -> canonical display name. Only these may be ordered.
var CATALOG = {
  'kasturi-raudah': 'Kasturi Raudah',
  'kasturi-gaharu': 'Kasturi Gaharu',
  'kasturi-putih': 'Kasturi Putih',
  'kasturi-hitam': 'Kasturi Hitam',
  'kasturi-kijang': 'Kasturi Kijang',
  'aroma-terapi-bidara': 'Aroma Terapi Bidara',
  'aroma-stick-bidara': 'Aroma Stick Bidara (Inhaler)'
};

var RATE_WINDOW_MS = 60 * 60 * 1000; // 1 hour, fixed window
var RATE_MAX_ACCEPTED = 30; // accepted orders per window, GLOBAL

var HEADERS = [
  'Timestamp',
  'Reference',
  'Name',
  'Phone',
  'Email',
  'Address',
  'Shipping Region',
  'Shipping Cost (MYR)',
  'Items',
  'Total Units',
  'Total (MYR)',
  'Payment Method',
  'Status'
];

var AUDIT_HEADERS = ['Timestamp', 'Reference', 'Units', 'Total (MYR)'];

/** Canonical display name -> slug lookup, built once without prototype keys. */
var NAME_TO_SLUG = (function () {
  var map = Object.create(null);
  Object.keys(CATALOG).forEach(function (slug) {
    map[CATALOG[slug]] = slug;
  });
  return map;
})();

/**
 * Handle a browser POST from the static storefront.
 * @param {GoogleAppsScript.Events.DoPost} e POST event containing JSON.
 * @return {GoogleAppsScript.Content.TextOutput} JSON acknowledgement.
 */
function doPost(e) {
  // Cheap checks first: no sheet or lock access until the payload is sound.
  if (!e || !e.postData || typeof e.postData.contents !== 'string' ||
      e.postData.contents.length === 0 || e.postData.contents.length > MAX_BODY_BYTES) {
    return rejectOrder();
  }

  var order;
  try {
    order = JSON.parse(e.postData.contents);
  } catch (parseError) {
    return rejectOrder();
  }
  if (!isPlainObject(order)) {
    return rejectOrder();
  }

  var reference = validateReference(order.reference);
  if (reference === null) {
    return rejectOrder();
  }

  var name = validateText(order.name, NAME_MAX, true);
  if (name === null) {
    return rejectOrder();
  }

  var phone = validateText(order.phone, PHONE_MAX, false);
  if (phone === null || !PHONE_RE.test(phone)) {
    return rejectOrder();
  }

  var email = validateText(order.email, EMAIL_MAX, false);
  if (email === null || !EMAIL_RE.test(email)) {
    return rejectOrder();
  }

  // Fulfillment and postage are server-owned. A missing `fulfillment` defaults
  // to 'delivery' so payloads queued by the previous build stay valid; any
  // other explicit value is rejected. Pickup ignores client address/region
  // entirely and always has zero postage.
  var hasFulfillment = Object.prototype.hasOwnProperty.call(order, 'fulfillment');
  var fulfillment = hasFulfillment ? order.fulfillment : 'delivery';
  if (fulfillment !== 'delivery' && fulfillment !== 'pickup') {
    return rejectOrder();
  }

  var hasShippingRegion = Object.prototype.hasOwnProperty.call(order, 'shippingRegion');
  var isLegacyOrder = !hasFulfillment && !hasShippingRegion;
  var shippingLabel = LEGACY_SHIPPING_LABEL;
  var shippingCost = 0;
  var address = '';
  if (fulfillment === 'pickup') {
    address = '';
    shippingLabel = PICKUP_LABEL;
    shippingCost = 0;
  } else if (isLegacyOrder) {
    // Oldest queued payloads have neither field: keep their zero postage.
    address = '';
    shippingLabel = LEGACY_SHIPPING_LABEL;
  } else {
    var requestedRegion = order.shippingRegion;
    if (requestedRegion !== 'west' && requestedRegion !== 'east') {
      return rejectOrder();
    }
    address = validateAddress(order.address);
    if (address === null) {
      return rejectOrder();
    }
    shippingLabel = SHIPPING[requestedRegion].label;
    shippingCost = SHIPPING[requestedRegion].cost;
  }

  // Only legacy queued payloads (no `lines`) may omit paymentMethod; the
  // server supplies the constant in that case.
  if (Object.prototype.hasOwnProperty.call(order, 'paymentMethod')) {
    if (order.paymentMethod !== PAYMENT_METHOD) {
      return rejectOrder();
    }
  } else if (Object.prototype.hasOwnProperty.call(order, 'lines')) {
    return rejectOrder();
  }

  var lines = resolveLines(order);
  if (lines === null) {
    return rejectOrder();
  }

  var units = 0;
  for (var i = 0; i < lines.length; i += 1) {
    units += lines[i].quantity;
  }
  var itemsSubtotal = UNIT_PRICE_MYR * units;
  var totalMYR = itemsSubtotal + shippingCost; // grand total; client totals ignored
  var itemsCanonical = lines
    .map(function (line) {
      return line.name + ' x' + line.quantity;
    })
    .join('; ');

  var lock = LockService.getScriptLock();
  var acquired = false;
  try {
    lock.waitLock(15000);
    acquired = true;
    var ordersSheet = getOrCreateSheet();
    ensureHeaders(ordersSheet, HEADERS);
    var auditSheet = getOrCreateAuditSheet();
    ensureHeaders(auditSheet, AUDIT_HEADERS);

    // Durable dedup ledger: an exact replay is acknowledged without a write.
    if (isDuplicateReference(auditSheet, reference)) {
      return jsonOutput({ ok: true, reference: reference });
    }

    var cache = CacheService.getScriptCache();
    var key = 'surya.accepted.' + Math.floor(Date.now() / RATE_WINDOW_MS);
    var count = Number(cache.get(key)) || 0;
    if (count >= RATE_MAX_ACCEPTED) {
      return rejectOrder();
    }

    var serverNowIso = new Date().toISOString();
    ordersSheet.appendRow([
      serverNowIso,
      reference,
      safeCell(name),
      safeCell(phone),
      safeCell(email),
      safeCell(address),
      safeCell(shippingLabel),
      shippingCost,
      safeCell(itemsCanonical),
      units,
      totalMYR,
      safeCell(PAYMENT_METHOD),
      FIXED_STATUS
    ]);
    auditSheet.appendRow([serverNowIso, reference, units, totalMYR]);
    cache.put(key, count + 1, 3600);

    return jsonOutput({ ok: true, reference: reference });
  } catch (error) {
    // Never echo error.message, sheet IDs or stack traces to a public caller.
    return rejectOrder();
  } finally {
    if (acquired) {
      lock.releaseLock();
    }
  }
}

/**
 * Lightweight health check for the deployed Web App.
 * @return {GoogleAppsScript.Content.TextOutput} JSON status.
 */
function doGet() {
  return jsonOutput({ ok: true, service: 'SURYA order log', columns: HEADERS.length });
}

/** Generic rejection body used by every failure path. */
function rejectOrder() {
  return jsonOutput({ ok: false, error: 'Order could not be accepted.' });
}

/** True only for values parsed from a JSON object literal (not arrays/null). */
function isPlainObject(value) {
  return Object.prototype.toString.call(value) === '[object Object]';
}

/**
 * Validate a SURYA reference including a calendar-valid YYYYMMDD stamp.
 * @param {*} value Client-supplied reference.
 * @return {?string} The reference, or null when invalid.
 */
function validateReference(value) {
  if (typeof value !== 'string') {
    return null;
  }
  var match = REF_RE.exec(value);
  if (!match) {
    return null;
  }
  var stamp = match[1];
  var year = parseInt(stamp.slice(0, 4), 10);
  var month = parseInt(stamp.slice(4, 6), 10);
  var day = parseInt(stamp.slice(6, 8), 10);
  var date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 ||
      date.getUTCDate() !== day) {
    return null;
  }
  return value;
}

/**
 * Trim and validate a text field; reject embedded control characters.
 * @param {*} value Client-supplied text.
 * @param {number} maxLength Maximum trimmed length.
 * @param {boolean} enforceMin Whether a minimum length of two is required.
 * @return {?string} Trimmed value, or null when invalid.
 */
function validateText(value, maxLength, enforceMin) {
  if (typeof value !== 'string') {
    return null;
  }
  var text = value.trim();
  if (text.length > maxLength || (enforceMin && text.length < 2)) {
    return null;
  }
  if (CTRL_RE.test(text)) {
    return null;
  }
  return text;
}

/**
 * Validate a delivery address: string, trimmed 10..300 chars, no control chars.
 * @param {*} value Client-supplied address.
 * @return {?string} Trimmed address, or null when invalid.
 */
function validateAddress(value) {
  if (typeof value !== 'string' || CTRL_RE.test(value)) {
    return null;
  }
  var text = value.trim();
  if (text.length < ADDRESS_MIN || text.length > ADDRESS_MAX) {
    return null;
  }
  return text;
}

/**
 * Resolve order lines from `lines` (preferred) or legacy `items`.
 * Client names, prices and totals are never used for canonical items.
 * @param {!Object} order Parsed request body.
 * @return {?Array<{name: string, quantity: number}>} Lines, or null when invalid.
 */
function resolveLines(order) {
  var hasLines = Object.prototype.hasOwnProperty.call(order, 'lines');
  return hasLines ? resolvePreferredLines(order.lines) : resolveLegacyItems(order.items);
}

/** Validate the preferred `lines` array strictly against the server allow-list. */
function resolvePreferredLines(value) {
  if (!Array.isArray(value) || value.length < 1 || value.length > MAX_LINES) {
    return null;
  }
  var seen = Object.create(null);
  var result = [];
  for (var i = 0; i < value.length; i += 1) {
    var line = value[i];
    if (!isPlainObject(line)) {
      return null;
    }
    var slug = line.slug;
    if (typeof slug !== 'string' || !Object.prototype.hasOwnProperty.call(CATALOG, slug) ||
        seen[slug]) {
      return null;
    }
    if (!isValidQuantity(line.quantity)) {
      return null;
    }
    seen[slug] = true;
    result.push({ name: CATALOG[slug], quantity: line.quantity });
  }
  return result;
}

/** Strictly parse the legacy `<canonical name> x<N>; ...` items string. */
function resolveLegacyItems(value) {
  if (typeof value !== 'string' || value.length === 0 || value.length > MAX_BODY_BYTES) {
    return null;
  }
  var parts = value.split('; ');
  if (parts.length < 1 || parts.length > MAX_LINES) {
    return null;
  }
  var seen = Object.create(null);
  var result = [];
  for (var i = 0; i < parts.length; i += 1) {
    var match = /^(.+) x(\d{1,2})$/.exec(parts[i]);
    if (!match) {
      return null;
    }
    var name = match[1];
    if (!Object.prototype.hasOwnProperty.call(NAME_TO_SLUG, name) || seen[name]) {
      return null;
    }
    var quantity = parseInt(match[2], 10);
    if (!isValidQuantity(quantity)) {
      return null;
    }
    seen[name] = true;
    result.push({ name: name, quantity: quantity });
  }
  return result;
}

/** True for integer quantities in the inclusive frontend range. */
function isValidQuantity(value) {
  return typeof value === 'number' && isFinite(value) &&
    value === Math.floor(value) && value >= MIN_QTY && value <= MAX_QTY_PER_LINE;
}

/**
 * Neutralise spreadsheet formula injection and strip control characters.
 * @param {*} value Cell value.
 * @return {string} Safe text for appendRow().
 */
function safeCell(value) {
  var text = String(value === null || value === undefined ? '' : value);
  text = text.replace(CTRL_RE, ' ');
  if (/^[=+\-@]/.test(text)) {
    text = "'" + text;
  }
  return text;
}

/** Return the Orders sheet, creating it when absent. */
function getOrCreateSheet() {
  var spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = spreadsheet.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = spreadsheet.insertSheet(SHEET_NAME);
  }
  return sheet;
}

/** Return the Audit sheet, creating it when absent. */
function getOrCreateAuditSheet() {
  var spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = spreadsheet.getSheetByName(AUDIT_SHEET_NAME);
  if (!sheet) {
    sheet = spreadsheet.insertSheet(AUDIT_SHEET_NAME);
  }
  return sheet;
}

/** Write the given headers into row 1 without destroying existing rows. */
function ensureHeaders(sheet, headers) {
  var lastRow = sheet.getLastRow();
  if (lastRow === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    return;
  }
  var existing = sheet.getRange(1, 1, 1, headers.length).getValues()[0];
  var matches = headers.every(function (header, index) {
    return String(existing[index]) === header;
  });
  if (!matches) {
    sheet.insertRowBefore(1);
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  }
}

/** Collect every reference already recorded in Audit column B (row 2 down). */
function isDuplicateReference(auditSheet, reference) {
  var lastRow = auditSheet.getLastRow();
  if (lastRow < 2) {
    return false;
  }
  var values = auditSheet.getRange(2, 2, lastRow - 1, 1).getValues();
  for (var i = 0; i < values.length; i += 1) {
    if (String(values[i][0]) === reference) {
      return true;
    }
  }
  return false;
}

/** Create a JSON ContentService response (simple CORS-friendly text/plain body). */
function jsonOutput(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(
    ContentService.MimeType.JSON
  );
}
