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

/** Customer contact details collected at checkout. */
export interface Customer {
  name: string;
  phone: string;
  email: string;
}

/** A resolved cart line with prices, used in orders and receipts. */
export interface OrderLine {
  slug: string;
  name: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

/** A completed order. `status` is seller-internal and is never customer-facing. */
export interface Order {
  timestamp: string;
  reference: string;
  name: string;
  phone: string;
  email: string;
  lines: OrderLine[];
  items: string;
  totalUnits: number;
  totalMYR: number;
  paymentMethod: string;
  status: string;
}

/** Exact ten-field payload appended by `google-apps-script/Code.gs`. */
export interface SheetOrderPayload {
  timestamp: string;
  reference: string;
  name: string;
  phone: string;
  email: string;
  lines?: Array<{ slug: string; name: string; quantity: number }>;
  items: string;
  totalUnits: number;
  totalMYR: number;
  paymentMethod: string;
  status: string;
}
