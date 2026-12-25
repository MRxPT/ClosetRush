export function checkoutAmountsMatch(checkout) {
  if (!Array.isArray(checkout.lineItems) || checkout.lineItems.length === 0) return false;

  const subtotalPaise = checkout.lineItems.reduce((sum, item) => {
    if (
      !Number.isFinite(item.unitPriceRupees) ||
      item.unitPriceRupees < 0 ||
      !Number.isFinite(item.lineTotalRupees) ||
      !Number.isSafeInteger(item.qty) ||
      item.qty < 1
    ) return Number.NaN;
    const lineTotalPaise = Math.round(item.unitPriceRupees * 100) * item.qty;
    if (Math.round(item.lineTotalRupees * 100) !== lineTotalPaise) return Number.NaN;
    return sum + lineTotalPaise;
  }, 0);
  const storedSubtotalPaise = Math.round(checkout.subtotalRupees * 100);
  const discountPaise = Math.round(checkout.discountRupees * 100);
  const shippingPaise = Math.round((checkout.shippingRupees || 0) * 100);
  const totalPaise = Math.round(checkout.totalRupees * 100);

  return (
    Number.isFinite(checkout.subtotalRupees) &&
    Number.isFinite(checkout.discountRupees) &&
    Number.isFinite(checkout.shippingRupees || 0) &&
    Number.isFinite(checkout.totalRupees) &&
    checkout.discountRupees >= 0 &&
    checkout.discountRupees <= checkout.subtotalRupees &&
    (checkout.shippingRupees || 0) >= 0 &&
    Number.isSafeInteger(subtotalPaise) &&
    Number.isSafeInteger(checkout.totalPaise) &&
    subtotalPaise === storedSubtotalPaise &&
    checkout.totalPaise === totalPaise &&
    checkout.totalPaise === Math.max(100, subtotalPaise - discountPaise + shippingPaise)
  );
}

export function paymentMatchesCheckout(checkout, gatewayOrder, payment) {
  return (
    checkoutAmountsMatch(checkout) &&
    gatewayOrder?.id === checkout.razorpayOrderId &&
    gatewayOrder.amount === checkout.totalPaise &&
    gatewayOrder.currency === checkout.currency &&
    payment?.order_id === checkout.razorpayOrderId &&
    payment.amount === checkout.totalPaise &&
    payment.currency === checkout.currency &&
    checkout.currency === "INR"
  );
}
