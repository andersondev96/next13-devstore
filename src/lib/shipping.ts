const FREE_SHIPPING_THRESHOLD_CENTS = 30_000;
const STANDARD_SHIPPING_CENTS = 2_990;

export function amountUntilFreeShipping(subtotal: number) {
  const subtotalCents = Math.round(subtotal * 100);
  const centsUntilFreeShipping = Math.max(
    FREE_SHIPPING_THRESHOLD_CENTS + 1 - subtotalCents,
    0,
  );
  return centsUntilFreeShipping / 100;
}

export function calculateShipping(subtotal: number) {
  const subtotalCents = Math.round(subtotal * 100);
  return subtotalCents > FREE_SHIPPING_THRESHOLD_CENTS
    ? 0
    : STANDARD_SHIPPING_CENTS / 100;
}
