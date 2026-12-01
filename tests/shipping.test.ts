import { describe, expect, it } from 'vitest';
import { buildSheetPayload } from '../src/lib/sheet';
import { isShippingRegion, PICKUP_LABEL, SHIPPING } from '../src/lib/shipping';
import type { Fulfillment, Order, ShippingRegion } from '../src/types';

/** Build a minimal completed order for the given region and fulfillment mode. */
function sampleOrder(shippingRegion: ShippingRegion, fulfillment: Fulfillment = 'delivery'): Order {
  const isPickup = fulfillment === 'pickup';
  const shipping = SHIPPING[shippingRegion];
  return {
    timestamp: '2026-12-01T10:00:00.000Z',
    reference: 'SURYA-20261201-A1B2C',
    name: 'Ahmad Test',
    phone: '012-345 6789',
    email: 'ahmad@example.com',
    fulfillment,
    address: isPickup ? '' : '12 Jalan Mawar, 50000 Kuala Lumpur',
    shippingRegion: isPickup ? 'pickup' : shippingRegion,
    shippingLabel: isPickup ? PICKUP_LABEL : shipping.label,
    shippingCost: isPickup ? 0 : shipping.cost,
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
    totalMYR: isPickup ? 28 : 28 + shipping.cost,
    paymentMethod: "Touch 'n Go eWallet (DuitNow QR)",
    status: 'Pending verification',
  };
}

describe('postage', () => {
  it('defines the two server-mirrored regions and the pickup label exactly once', () => {
    expect(SHIPPING.west).toEqual({ label: 'West Malaysia (Semenanjung)', cost: 7 });
    expect(SHIPPING.east).toEqual({ label: 'East Malaysia (Sabah & Sarawak)', cost: 10 });
    expect(PICKUP_LABEL).toBe('Self-pickup');
    expect(isShippingRegion('west')).toBe(true);
    expect(isShippingRegion('east')).toBe(true);
    expect(isShippingRegion('sabah')).toBe(false);
    expect(isShippingRegion(undefined)).toBe(false);
  });

  it('computes delivery totals as items subtotal plus postage', () => {
    expect(sampleOrder('west').totalMYR).toBe(35);
    expect(sampleOrder('east').totalMYR).toBe(38);
  });

  it('computes pickup total as items subtotal with zero postage', () => {
    const order = sampleOrder('west', 'pickup');
    expect(order.shippingCost).toBe(0);
    expect(order.shippingLabel).toBe('Self-pickup');
    expect(order.shippingRegion).toBe('pickup');
    expect(order.address).toBe('');
    expect(order.totalMYR).toBe(28);
  });

  it('copies delivery address, postage detail and grand total into the sheet payload', () => {
    const order = sampleOrder('east');
    const payload = buildSheetPayload(order);
    expect(payload.fulfillment).toBe('delivery');
    expect(payload.address).toBe('12 Jalan Mawar, 50000 Kuala Lumpur');
    expect(payload.shippingRegion).toBe('east');
    expect(payload.shippingLabel).toBe('East Malaysia (Sabah & Sarawak)');
    expect(payload.shippingCost).toBe(10);
    expect(payload.itemsSubtotal).toBe(28);
    expect(payload.totalMYR).toBe(38);
    expect(payload.lines).toEqual([{ slug: 'kasturi-raudah', name: 'Kasturi Raudah', quantity: 2 }]);
  });

  it('copies pickup fulfillment and self-pickup marker into the sheet payload', () => {
    const payload = buildSheetPayload(sampleOrder('west', 'pickup'));
    expect(payload.fulfillment).toBe('pickup');
    expect(payload.address).toBe('');
    expect(payload.shippingRegion).toBe('pickup');
    expect(payload.shippingLabel).toBe('Self-pickup');
    expect(payload.shippingCost).toBe(0);
    expect(payload.itemsSubtotal).toBe(28);
    expect(payload.totalMYR).toBe(28);
  });
});
