"use client";

/**
 * ShopOverlays — renders all shopping overlays at the layout level.
 *
 * Mounted once in app/layout.js, above all page content.
 * Only one overlay is active at a time, governed by ShoppingContext.
 * No duplicate backdrops. No z-index stacking issues.
 */

import React from "react";
import QuickShopOverlay    from "./QuickShopOverlay";
import ProductDetailOverlay from "./ProductDetailOverlay";
import CartDrawer           from "./CartDrawer";
import CheckoutDrawer       from "./CheckoutDrawer";
import OrderConfirmation    from "./OrderConfirmation";

export default function ShopOverlays() {
  return (
    <>
      <QuickShopOverlay />
      <ProductDetailOverlay />
      <CartDrawer />
      <CheckoutDrawer />
      <OrderConfirmation />
    </>
  );
}
