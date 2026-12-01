import { describe, expect, it } from 'vitest';
import { buildSheetPayload } from '../src/lib/sheet';
import { isShippingRegion, SHIPPING } from '../src/lib/shipping';
import type { Order, ShippingRegion } from '../src/types';

/** Build a minimal completed order for the given region. */
function sampleOrder(shippingRegion: ShippingRegion): Order {
  const shipping = SHIPPING[shippingRegion];
  return {
    timestamp: '2026-12-01T10:00:00.000Z',
    reference: 'SURYA-20261201-A1B2C',
    name: 'Ahmad Test',
    phone: '012-345 6789',
    email: 'ahmad@example.com',
    address: '12 Jalan Mawar, 50000 Kuala Lumpur',
    shippingRegion,
    shippingLabel: shipping.label,
    shippingCost: shipping.cost,
    itemsSubtotal: 28,
    lines: [{
      slug: 'kasturi-raudah',
      name: 'Kasturi Raudah',
      quantity: 2,
      unitPrice: 14,
      lineTotal: 28,
    }],
    items: 'Kasturi Raudah x2',
    totalUnits: 2,
    totalMYR: 28 + shipping.cost,
    paymentMethod: "Touch 'n Go eWallet (DuitNow QR)",
    status: 'Pending verification',
  };
}

describe('postage', () => {
  it('defines the two server-mirrored regions exactly once', () => {
    expect(SHIPPING.west).toEqual({ label: 'West Malaysia (Semenanjung)', cost: 7 });
    expect(SHIPPING.east).toEqual({ label: 'East Malaysia (Sabah & Sarawak)', cost: 10 });
    expect(isShippingRegion('west')).toBe(true);
    expect(isShippingRegion('east')).toBe(true);
    expect(isShippingRegion('sabah')).toBe(false);
    expect(isShippingRegion(undefined)).toBe(false);
  });

  it('computes the grand total as items subtotal plus postage', () => {
    expect(sampleOrder('west').totalMYR).toBe(35);
    expect(sampleOrder('east').totalMYR).toBe(38);
  });

  it('copies address, postage detail and grand total into the sheet payload', () => {
    const payload = buildSheetPayload(sampleOrder('east'));
    expect(payload.address).toBe('12 Jalan Mawar, 50000 Kuala Lumpur');
    expect(payload.shippingRegion).toBe('east');
    expect(payload.shippingLabel).toBe('East Malaysia (Sabah & Sarawak)');
    expect(payload.shippingCost).toBe(10);
    expect(payload.itemsSubtotal).toBe(28);
    expect(payload.totalMYR).toBe(38);
    expect(payload.lines).toEqual([{ slug: 'kasturi-raudah', name: 'Kasturi Raudah', quantity: 2 }]);
  });
});
