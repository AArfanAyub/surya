/** Generate `SURYA-YYYYMMDD-XXXXX` references using crypto-random characters. */

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const SUFFIX_LENGTH = 5;
const MALAYSIA_OFFSET_MS = 8 * 60 * 60 * 1000;

/** Format the Malaysia local date (UTC+8) as YYYYMMDD. */
function malaysiaDateStamp(date: Date): string {
  // Malaysia has no daylight saving, so a fixed +08:00 offset is exact.
  const local = new Date(date.getTime() + MALAYSIA_OFFSET_MS);
  const year = local.getUTCFullYear().toString().padStart(4, '0');
  const month = (local.getUTCMonth() + 1).toString().padStart(2, '0');
  const day = local.getUTCDate().toString().padStart(2, '0');
  return `${year}${month}${day}`;
}

/** Create a unique, uppercase alphanumeric order reference. */
export function generateReference(now: Date = new Date()): string {
  const random = new Uint32Array(SUFFIX_LENGTH);
  globalThis.crypto.getRandomValues(random);
  const suffix = Array.from(random, (value) => ALPHABET[value % ALPHABET.length]).join('');
  return `SURYA-${malaysiaDateStamp(now)}-${suffix}`;
}
