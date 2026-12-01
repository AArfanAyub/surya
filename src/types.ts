/** Shared domain types for the SURYA storefront. */

/** Keys for the seven hand-drawn monoline product marks. */
export type MotifKey =
  | 'rosette'
  | 'wood-arcs'
  | 'circle-dot'
  | 'crescent-square'
  | 'antlers'
  | 'leaf'
  | 'capsule-leaf';

/** How an order is fulfilled: courier delivery or seller collection. */
export type Fulfillment = 'delivery' | 'pickup';

/** The two delivery regions used to compute postage. */
export type ShippingRegion = 'west' | 'east';

/** Region written to the sheet: `pickup` marks an order with no delivery. */
export type StoredShippingRegion = ShippingRegion | 'pickup';

/** A catalogue product. The unit price is defined once in `data/products.ts`. */
export interface Product {
  slug: string;
  name: string;
  scentFamily: string;
  description: string;
  motif: MotifKey;
}

/** One line of the persisted cart. */
export interface CartLine {
  slug: string;
  quantity: number;
}

/** A cart line joined with its product and computed line price. */
export interface CartLineView extends CartLine {
  product: Product;
  unitPrice: number;
  lineTotal: number;
}

/** Customer contact and delivery details collected at checkout. */
export interface Customer {
  name: string;
  phone: string;
  email: string;
  fulfillment: Fulfillment;
  address: string;
  shippingRegion: ShippingRegion;
}

/** A resolved cart line with prices, used in orders and receipts. */
export interface OrderLine {
  slug: string;
  name: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

/**
 * A completed order. `totalMYR` is the GRAND TOTAL (items + postage, where
 * pickup has zero postage); the item-only amount is `itemsSubtotal`.
 * `status` is seller-internal and is never customer-facing.
 */
export interface Order {
  timestamp: string;
  reference: string;
  name: string;
  phone: string;
  email: string;
  fulfillment: Fulfillment;
  address: string;
  shippingRegion: StoredShippingRegion;
  shippingLabel: string;
  shippingCost: number;
  itemsSubtotal: number;
  lines: OrderLine[];
  items: string;
  totalUnits: number;
  totalMYR: number;
  paymentMethod: string;
  status: string;
}

/** Payload that `google-apps-script/Code.gs` maps onto thirteen sheet columns. */
export interface SheetOrderPayload {
  timestamp: string;
  reference: string;
  name: string;
  phone: string;
  email: string;
  fulfillment: Fulfillment;
  address: string;
  shippingRegion: StoredShippingRegion;
  shippingLabel: string;
  shippingCost: number;
  itemsSubtotal: number;
  lines?: Array<{ slug: string; name: string; quantity: number }>;
  items: string;
  totalUnits: number;
  totalMYR: number;
  paymentMethod: string;
  status: string;
}
