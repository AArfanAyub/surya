import { UNIT_PRICE_MYR } from '../data/products';
import { PICKUP_HINT, PICKUP_LABEL } from './shipping';
import type { Order } from '../types';

const SCALE = 2;
const PAGE_WIDTH = 760;
const INK = '#1C1A17';
const ACCENT = '#B45B3E';
const ACCENT_WASH = '#F7EDE8';
const HAIRLINE = '#E5DFD6';
const MUTED = '#6F6860';
const CLOSING_LINE = 'Thank you for your order.';

/** Exact uppercase follow-up line required on every receipt. */
export const WHATSAPP_LINE =
  'WE WILL CONTACT YOU AT WHATSAPP WHEN ORDER IS CONFIRM AND FOLLOW UP.';

/** Render a date/time in the Malaysia timezone for the receipt. */
export function formatMalaysiaDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kuala_Lumpur',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

/** Load the supplied QR image, preserving its exact pixels in the thumbnail. */
function loadQrImage(): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = `${import.meta.env.BASE_URL}images/payment-qr.png`;
  });
}

/** Draw the SURYA sun mark (circle + horizon line) on a canvas. */
function drawBrandMark(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
  ctx.save();
  ctx.strokeStyle = ACCENT;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(cx, cy - 4, 13, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.beginPath();
  ctx.moveTo(cx - 20, cy + 13);
  ctx.lineTo(cx + 20, cy + 13);
  ctx.stroke();
  ctx.restore();
}

/** Truncate text to fit a fixed width, with an ellipsis when needed. */
function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) {
    return text;
  }
  let candidate = text;
  while (candidate.length > 1 && ctx.measureText(`${candidate}…`).width > maxWidth) {
    candidate = candidate.slice(0, -1);
  }
  return `${candidate}…`;
}

/** Wrap text into at most `maxLines` lines that fit the given width. */
function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/).filter((word) => word.length > 0);
  if (words.length === 0) {
    return ['—'];
  }
  const lines: string[] = [];
  let current = '';
  words.forEach((word) => {
    const candidate = current === '' ? word : `${current} ${word}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
      return;
    }
    if (current !== '') {
      lines.push(current);
    }
    current = word;
  });
  if (current !== '') {
    lines.push(current);
  }
  if (lines.length > maxLines) {
    const overflow = lines.slice(maxLines - 1).join(' ');
    return [...lines.slice(0, maxLines - 1), fitText(ctx, overflow, maxWidth)];
  }
  return lines;
}

/** Build the receipt canvas in memory. */
export async function renderReceiptCanvas(order: Order): Promise<HTMLCanvasElement> {
  const tableTop = 470;
  const rowHeight = 34;
  const pageHeight = Math.max(1240, Math.ceil(tableTop + order.lines.length * rowHeight + 560));
  const canvas = document.createElement('canvas');
  canvas.width = PAGE_WIDTH * SCALE;
  canvas.height = pageHeight * SCALE;
  const ctx = canvas.getContext('2d');
  if (ctx === null) {
    throw new Error('Canvas 2D context is not available in this browser.');
  }
  ctx.scale(SCALE, SCALE);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, PAGE_WIDTH, pageHeight);

  const isPickup = order.fulfillment === 'pickup';
  const shippingLabel = order.shippingLabel ?? 'Legacy (no postage)';
  const fulfillmentLabel = isPickup ? PICKUP_LABEL : shippingLabel;
  const shippingCost = order.shippingCost ?? 0;
  const itemsSubtotal = order.itemsSubtotal ?? UNIT_PRICE_MYR * order.totalUnits;

  let y = 76;
  drawBrandMark(ctx, 64, y);
  ctx.fillStyle = INK;
  ctx.font = '600 30px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('SURYA', 96, y + 9);
  y += 46;

  ctx.strokeStyle = HAIRLINE;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(56, y);
  ctx.lineTo(PAGE_WIDTH - 56, y);
  ctx.stroke();
  y += 50;

  ctx.font = '11px -apple-system, "Segoe UI", sans-serif';
  ctx.fillStyle = MUTED;
  ctx.fillText('ORDER REFERENCE', 56, y);
  ctx.font = '600 20px -apple-system, "Segoe UI", sans-serif';
  ctx.fillStyle = INK;
  ctx.fillText(order.reference, 56, y + 28);
  ctx.font = '12px -apple-system, "Segoe UI", sans-serif';
  ctx.fillStyle = MUTED;
  ctx.textAlign = 'right';
  ctx.fillText(formatMalaysiaDateTime(order.timestamp), PAGE_WIDTH - 56, y + 20);
  ctx.textAlign = 'left';
  y += 66;

  ctx.font = '11px -apple-system, "Segoe UI", sans-serif';
  ctx.fillStyle = MUTED;
  ctx.fillText('CUSTOMER', 56, y);
  ctx.font = '14px -apple-system, "Segoe UI", sans-serif';
  ctx.fillStyle = INK;
  ctx.fillText(order.name, 56, y + 24);
  ctx.fillText(order.phone, 56, y + 45);
  ctx.fillText(fitText(ctx, order.email, 330), 56, y + 66);
  ctx.textAlign = 'right';
  ctx.fillStyle = MUTED;
  ctx.font = '11px -apple-system, "Segoe UI", sans-serif';
  ctx.fillText('PAYMENT METHOD', PAGE_WIDTH - 56, y);
  ctx.fillStyle = INK;
  ctx.font = '13px -apple-system, "Segoe UI", sans-serif';
  ctx.fillText('Touch \'n Go eWallet', PAGE_WIDTH - 56, y + 24);
  ctx.fillText('(DuitNow QR)', PAGE_WIDTH - 56, y + 44);
  ctx.fillStyle = MUTED;
  ctx.font = '11px -apple-system, "Segoe UI", sans-serif';
  ctx.fillText('FULFILLMENT', PAGE_WIDTH - 56, y + 70);
  ctx.fillStyle = INK;
  ctx.font = '13px -apple-system, "Segoe UI", sans-serif';
  ctx.fillText(fulfillmentLabel, PAGE_WIDTH - 56, y + 92);
  ctx.textAlign = 'left';

  ctx.fillStyle = MUTED;
  ctx.font = '11px -apple-system, "Segoe UI", sans-serif';
  ctx.fillText(isPickup ? 'COLLECTION' : 'DELIVERY ADDRESS', 56, y + 94);
  ctx.fillStyle = INK;
  ctx.font = '13px -apple-system, "Segoe UI", sans-serif';
  if (isPickup) {
    ctx.fillText(PICKUP_HINT, 56, y + 114);
  } else {
    const addressLines = wrapText(ctx, order.address, 560, 3);
    addressLines.forEach((line, index) => {
      ctx.fillText(line, 56, y + 114 + index * 18);
    });
  }

  y = tableTop - 42;
  ctx.strokeStyle = HAIRLINE;
  ctx.beginPath();
  ctx.moveTo(56, y);
  ctx.lineTo(PAGE_WIDTH - 56, y);
  ctx.stroke();
  y += 28;

  ctx.font = '10px -apple-system, "Segoe UI", sans-serif';
  ctx.fillStyle = MUTED;
  ctx.fillText('ITEM', 56, y);
  ctx.textAlign = 'right';
  ctx.fillText('QTY', 470, y);
  ctx.fillText('UNIT', 570, y);
  ctx.fillText('AMOUNT', PAGE_WIDTH - 56, y);
  ctx.textAlign = 'left';
  y += 16;

  ctx.strokeStyle = HAIRLINE;
  ctx.beginPath();
  ctx.moveTo(56, y);
  ctx.lineTo(PAGE_WIDTH - 56, y);
  ctx.stroke();

  for (const line of order.lines) {
    y += rowHeight - 8;
    ctx.font = '13px -apple-system, "Segoe UI", sans-serif';
    ctx.fillStyle = INK;
    ctx.fillText(fitText(ctx, line.name, 380), 56, y);
    ctx.font = '12px -apple-system, "Segoe UI", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(String(line.quantity), 470, y);
    ctx.fillText(`RM${line.unitPrice.toFixed(2)}`, 570, y);
    ctx.fillText(`RM${line.lineTotal.toFixed(2)}`, PAGE_WIDTH - 56, y);
    ctx.textAlign = 'left';
    ctx.strokeStyle = HAIRLINE;
    ctx.beginPath();
    ctx.moveTo(56, y + 12);
    ctx.lineTo(PAGE_WIDTH - 56, y + 12);
    ctx.stroke();
  }

  y += 54;
  ctx.textAlign = 'right';
  ctx.font = '11px -apple-system, "Segoe UI", sans-serif';
  ctx.fillStyle = MUTED;
  ctx.fillText(`${order.totalUnits} unit${order.totalUnits === 1 ? '' : 's'} × RM${UNIT_PRICE_MYR.toFixed(2)}`, PAGE_WIDTH - 56, y);
  y += 28;
  ctx.textAlign = 'left';
  ctx.fillText('Items subtotal', 56, y);
  ctx.textAlign = 'right';
  ctx.fillText(`RM${itemsSubtotal.toFixed(2)}`, PAGE_WIDTH - 56, y);
  y += 26;
  ctx.textAlign = 'left';
  ctx.fillText(`Postage — ${shippingLabel}`, 56, y);
  ctx.textAlign = 'right';
  ctx.fillText(`RM${shippingCost.toFixed(2)}`, PAGE_WIDTH - 56, y);
  y += 40;
  ctx.font = '600 22px Georgia, serif';
  ctx.fillStyle = INK;
  ctx.fillText(`TOTAL (MYR)   RM${order.totalMYR.toFixed(2)}`, PAGE_WIDTH - 56, y);
  ctx.textAlign = 'left';
  y += 46;

  const qr = await loadQrImage();
  const qrSize = 132;
  if (qr !== null) {
    ctx.drawImage(qr, 56, y, qrSize, qrSize);
  } else {
    ctx.strokeStyle = HAIRLINE;
    ctx.strokeRect(56, y, qrSize, qrSize);
    ctx.fillStyle = MUTED;
    ctx.font = '11px -apple-system, "Segoe UI", sans-serif';
    ctx.fillText('QR image not available', 56, y + qrSize + 16);
  }
  ctx.fillStyle = INK;
  ctx.font = '600 14px -apple-system, "Segoe UI", sans-serif';
  ctx.fillText('Pay with Touch \'n Go eWallet', 56 + qrSize + 24, y + 24);
  ctx.font = '12px -apple-system, "Segoe UI", sans-serif';
  ctx.fillStyle = MUTED;
  ctx.fillText('Scan this DuitNow QR', 56 + qrSize + 24, y + 46);
  ctx.fillText('DuitNow QR can be scanned in Touch \'n Go', 56 + qrSize + 24, y + 74);
  ctx.fillText('eWallet and most Malaysian banking apps.', 56 + qrSize + 24, y + 92);
  y += qrSize + 38;

  ctx.strokeStyle = HAIRLINE;
  ctx.beginPath();
  ctx.moveTo(56, y);
  ctx.lineTo(PAGE_WIDTH - 56, y);
  ctx.stroke();
  y += 22;

  const bandHeight = 36;
  ctx.fillStyle = ACCENT_WASH;
  ctx.fillRect(56, y, PAGE_WIDTH - 112, bandHeight);
  ctx.fillStyle = ACCENT;
  ctx.font = '600 12px -apple-system, "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(WHATSAPP_LINE, PAGE_WIDTH / 2, y + 23);
  ctx.textAlign = 'left';
  y += bandHeight + 30;

  ctx.textAlign = 'center';
  ctx.font = 'italic 19px Georgia, serif';
  ctx.fillStyle = ACCENT;
  ctx.fillText(CLOSING_LINE, PAGE_WIDTH / 2, y);
  ctx.textAlign = 'left';

  return canvas;
}

/** Render and download the receipt as a PNG file. */
export async function downloadReceipt(order: Order): Promise<void> {
  const canvas = await renderReceiptCanvas(order);
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((result) => resolve(result), 'image/png');
  });
  if (blob === null) {
    throw new Error('The receipt could not be exported as a PNG.');
  }
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `SURYA-receipt-${order.reference}.png`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  globalThis.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
