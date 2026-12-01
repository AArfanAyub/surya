import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BrandMark } from './components/BrandMark';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutForm } from './components/CheckoutForm';
import { Footer } from './components/Footer';
import { ProductCard } from './components/ProductCard';
import { ProductMark } from './components/ProductMark';
import { QuantityStepper } from './components/QuantityStepper';
import { ReceiptView } from './components/ReceiptView';
import { getProductBySlug, PRODUCTS, UNIT_PRICE_MYR } from './data/products';
import { useCart } from './hooks/useCart';
import { formatMYR, lineTotal } from './lib/pricing';
import { downloadReceipt } from './lib/receipt';
import { PICKUP_LABEL, SHIPPING } from './lib/shipping';
import { generateReference } from './lib/reference';
import { isSheetConfigured, submitOrder, flushPendingOrders } from './lib/sheet';
import type { CartLineView, Customer, Order, OrderLine, StoredShippingRegion } from './types';

type View = 'home' | 'detail' | 'checkout' | 'success';

const PAYMENT_METHOD = "Touch 'n Go eWallet (DuitNow QR)";

/** Single-page SURYA storefront: catalogue, detail, cart, checkout and receipt. */
export function App(): JSX.Element {
  const cart = useCart();
  const [view, setView] = useState<View>('home');
  const [detailSlug, setDetailSlug] = useState<string>('');
  const [detailQuantity, setDetailQuantity] = useState(1);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [customer, setCustomer] = useState<Customer>({
    name: '',
    phone: '',
    email: '',
    fulfillment: 'delivery',
    address: '',
    shippingRegion: 'west',
  });
  const [submitting, setSubmitting] = useState(false);
  const [completedOrder, setCompletedOrder] = useState<Order | null>(null);
  const submittingRef = useRef(false);

  // Retry any orders that were queued while the endpoint was unavailable.
  useEffect(() => {
    void flushPendingOrders();
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [view, detailSlug]);

  const closeCart = useCallback((): void => {
    setDrawerOpen(false);
  }, []);

  const cartLines = useMemo<CartLineView[]>(
    () =>
      cart.lines.flatMap((line) => {
        const product = getProductBySlug(line.slug);
        if (product === undefined) {
          return [];
        }
        return [{
          ...line,
          product,
          unitPrice: UNIT_PRICE_MYR,
          lineTotal: lineTotal(line.quantity),
        }];
      }),
    [cart.lines],
  );

  const openDetail = (slug: string): void => {
    setDetailSlug(slug);
    setDetailQuantity(1);
    setView('detail');
  };

  const goHome = (): void => {
    setView('home');
  };

  const scrollToCatalogue = (): void => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.getElementById('catalogue')?.scrollIntoView({
      behavior: reducedMotion ? 'auto' : 'smooth',
      block: 'start',
    });
  };

  const addToCart = (slug: string, quantity: number): void => {
    cart.addItem(slug, quantity);
  };

  const handleConfirm = async (): Promise<void> => {
    if (submittingRef.current || cartLines.length === 0) {
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const now = new Date();
      const reference = generateReference(now);
      const lines: OrderLine[] = cartLines.map((line) => ({
        slug: line.slug,
        name: line.product.name,
        quantity: line.quantity,
        unitPrice: line.unitPrice,
        lineTotal: line.lineTotal,
      }));
      const isPickup = customer.fulfillment === 'pickup';
      const fulfillment = customer.fulfillment === 'pickup' ? 'pickup' : 'delivery';
      // Pickup orders carry no address and a sentinel region so the sheet is unambiguous.
      const shippingRegion: StoredShippingRegion = isPickup
        ? 'pickup'
        : (customer.shippingRegion === 'east' ? 'east' : 'west');
      const shipping = SHIPPING[customer.shippingRegion] ?? SHIPPING.west;
      const itemsSubtotal = cart.subtotal;
      const shippingCost = isPickup ? 0 : shipping.cost;
      const shippingLabel = isPickup ? PICKUP_LABEL : shipping.label;
      const order: Order = {
        timestamp: now.toISOString(),
        reference,
        name: customer.name.trim(),
        phone: customer.phone.trim(),
        email: customer.email.trim(),
        fulfillment,
        address: isPickup ? '' : customer.address.trim(),
        shippingRegion,
        shippingLabel,
        shippingCost,
        itemsSubtotal,
        lines,
        items: lines.map((line) => `${line.name} x${line.quantity}`).join('; '),
        totalUnits: cart.units,
        totalMYR: itemsSubtotal + shippingCost,
        paymentMethod: PAYMENT_METHOD,
        status: 'Pending verification',
      };

      // If the sheet is unreachable, submitOrder queues it locally and resolves.
      await submitOrder(order);
      setCompletedOrder(order);
      cart.clearCart();
      setView('success');
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const detailProduct = getProductBySlug(detailSlug);

  return (
    <div className="flex min-h-screen flex-col bg-ivory font-sans text-ink">
      <header className="sticky top-0 z-30 border-b border-hairline bg-ivory/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-shell items-center justify-between px-5 sm:px-8">
          <button
            type="button"
            onClick={goHome}
            className="min-h-11 rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            aria-label="SURYA home"
          >
            <BrandMark compact />
          </button>
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="inline-flex min-h-11 items-center gap-2 rounded-sm border border-hairline px-4 text-xs uppercase tracking-[0.14em] text-ink transition-colors hover:border-accent hover:text-accent active:text-accent"
            aria-label={`Open cart, ${cart.units} unit${cart.units === 1 ? '' : 's'}`}
          >
            Cart
            <span className="grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-[10px] text-white tabular-nums">
              {cart.units}
            </span>
          </button>
        </div>
      </header>

      <main className="flex-1">
        {view === 'home' && (
          <>
            <section className="mx-auto max-w-shell px-5 pb-16 pt-20 text-center sm:px-8 sm:pb-24 sm:pt-28">
              <BrandMark />
              <h1 className="mt-10 font-display text-4xl leading-tight text-ink sm:text-6xl">
                Scents of stillness.
              </h1>
              <p className="mx-auto mt-5 max-w-md text-sm leading-relaxed text-muted sm:text-base">
                Seven Malaysian heritage fragrances and aroma oils. Made for quiet moments,
                worn and enjoyed every day.
              </p>
              <p className="mt-8 inline-flex border-l-2 border-accent pl-3 text-xs uppercase tracking-[0.2em] text-ink">
                Every product {formatMYR(UNIT_PRICE_MYR)}
              </p>
              <div>
                <button
                  type="button"
                  onClick={scrollToCatalogue}
                  className="mt-10 min-h-11 rounded-sm bg-ink px-6 py-3 text-xs uppercase tracking-[0.16em] text-white transition-colors hover:bg-accent active:bg-accent"
                >
                  Explore the collection
                </button>
              </div>
            </section>
            <section id="catalogue" className="mx-auto max-w-shell px-5 pb-8 sm:px-8" aria-labelledby="catalogue-title">
              <h2 id="catalogue-title" className="sr-only">The collection</h2>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {PRODUCTS.map((product) => (
                  <ProductCard
                    key={product.slug}
                    product={product}
                    onAdd={addToCart}
                    onOpen={openDetail}
                  />
                ))}
              </div>
            </section>
          </>
        )}

        {view === 'detail' && detailProduct !== undefined && (
          <section className="mx-auto max-w-4xl px-5 py-14 sm:px-8 sm:py-20">
            <button
              type="button"
              onClick={goHome}
              className="inline-flex min-h-11 items-center text-xs uppercase tracking-[0.14em] text-muted transition-colors hover:text-accent"
            >
              ← Back to scents
            </button>
            <div className="mt-10 grid gap-12 md:grid-cols-2">
              <div className="flex min-h-64 items-center justify-center rounded-sm border border-hairline bg-white text-accent">
                <ProductMark motif={detailProduct.motif} className="h-32 w-32" />
              </div>
              <div>
                <p className="inline-flex border-l-2 border-accent pl-3 text-xs uppercase tracking-[0.18em] text-ink">
                  {detailProduct.scentFamily}
                </p>
                <h1 className="mt-4 font-display text-4xl text-ink sm:text-5xl">
                  {detailProduct.name}
                </h1>
                <p className="mt-6 text-sm leading-7 text-muted">{detailProduct.description}</p>
                <p className="mt-8 font-display text-2xl tabular-nums text-ink">
                  {formatMYR(UNIT_PRICE_MYR)}
                </p>
                <div className="mt-6 flex flex-wrap items-center gap-4">
                  <QuantityStepper
                    value={detailQuantity}
                    onChange={setDetailQuantity}
                    itemName={detailProduct.name}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      addToCart(detailProduct.slug, detailQuantity);
                      setDrawerOpen(true);
                    }}
                    className="min-h-11 rounded-sm bg-accent px-6 py-3 text-xs uppercase tracking-[0.14em] text-white transition-opacity hover:opacity-90 active:bg-ink"
                  >
                    Add to cart
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}

        {view === 'detail' && detailProduct === undefined && (
          <section className="mx-auto max-w-xl px-5 py-24 text-center sm:px-8">
            <h1 className="font-display text-3xl text-ink">This scent is not in the collection.</h1>
            <button
              type="button"
              onClick={goHome}
              className="mt-8 rounded-sm bg-ink px-5 py-3 text-xs uppercase tracking-[0.14em] text-white"
            >
              Back to scents
            </button>
          </section>
        )}

        {view === 'checkout' && (
          <section className="mx-auto max-w-shell px-5 py-12 sm:px-8 sm:py-16">
            <CheckoutForm
              lines={cartLines}
              customer={customer}
              onCustomerChange={setCustomer}
              onQuantityChange={cart.setQuantity}
              onRemove={cart.removeItem}
              subtotal={cart.subtotal}
              units={cart.units}
              submitting={submitting}
              onConfirm={() => void handleConfirm()}
              onBack={goHome}
            />
          </section>
        )}

        {view === 'success' && completedOrder !== null && (
          <ReceiptView
            order={completedOrder}
            onDownload={() => downloadReceipt(completedOrder)}
            onContinue={goHome}
          />
        )}
      </main>

      <Footer showSetupNotice={view !== 'success' && !isSheetConfigured()} />

      <CartDrawer
        open={drawerOpen}
        onClose={closeCart}
        lines={cartLines}
        onQuantityChange={cart.setQuantity}
        onRemove={cart.removeItem}
        onCheckout={() => {
          closeCart();
          setView('checkout');
        }}
        subtotal={cart.subtotal}
        units={cart.units}
      />
    </div>
  );
}
