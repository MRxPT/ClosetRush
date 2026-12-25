"use client";

/**
 * ShoppingProvider — Cart + Overlay state management.
 *
 * Uses React Context + useReducer.
 * Cart is persisted to localStorage (non-sensitive display data only).
 * Server validates all totals before any real payment.
 */

import React, {
  createContext,
  useContext,
  useReducer,
  useEffect,
  useState,
} from "react";
import { DEMO_COUPONS } from "./data/demoProducts";

/* ─── Types ────────────────────────────────────────────────── */
// Overlay states
export const OV = {
  NONE:          "NONE",
  FILTERS:       "FILTERS",
  QUICK_SHOP:    "QUICK_SHOP",
  PRODUCT:       "PRODUCT",
  CART:          "CART",
  CHECKOUT:      "CHECKOUT",
  CONFIRMATION:  "CONFIRMATION",
};

/* ─── Cart Reducer ──────────────────────────────────────────── */
function cartReducer(state, action) {
  switch (action.type) {
    case "ADD_ITEM": {
      const { product, sizeId, qty = 1 } = action.payload;
      const key = `${product.id}__${sizeId}`;
      const existing = state.items.find((i) => i.key === key);
      if (existing) {
        return {
          ...state,
          items: state.items.map((i) =>
            i.key === key
              ? { ...i, qty: Math.min(i.qty + qty, 10) }
              : i
          ),
        };
      }
      return {
        ...state,
        items: [
          ...state.items,
          {
            key,
            product,
            sizeId,
            qty,
          },
        ],
      };
    }

    case "REMOVE_ITEM":
      return {
        ...state,
        items: state.items.filter((i) => i.key !== action.payload.key),
      };

    case "UPDATE_QTY": {
      const { key, qty } = action.payload;
      if (qty < 1)
        return { ...state, items: state.items.filter((i) => i.key !== key) };
      return {
        ...state,
        items: state.items.map((i) =>
          i.key === key ? { ...i, qty: Math.min(qty, 10) } : i
        ),
      };
    }

    case "APPLY_COUPON":
      return { ...state, coupon: action.payload };

    case "REMOVE_COUPON":
      return { ...state, coupon: null };

    case "CLEAR_PURCHASED": {
      const keysToRemove = new Set(action.payload.keys);
      return {
        ...state,
        items: state.items.filter((i) => !keysToRemove.has(i.key)),
        coupon: null,
      };
    }

    case "RESTORE":
      return action.payload;

    default:
      return state;
  }
}

const INITIAL_CART = { items: [], coupon: null };

/* ─── Computed helpers ─────────────────────────────────────── */
function computeTotals(items, coupon) {
  const subtotal = items.reduce((s, i) => s + i.product.price * i.qty, 0);
  let discount = 0;
  if (coupon) {
    if (coupon.type === "percentage") discount = Math.round(subtotal * coupon.value / 100);
    else discount = Math.min(coupon.value, subtotal - 1);
  }
  const total = Math.max(0, subtotal - discount);
  return { subtotal, discount, total, count: items.reduce((s, i) => s + i.qty, 0) };
}

/* ─── Context ───────────────────────────────────────────────── */
export const ShoppingContext = createContext(null);

export function ShoppingProvider({ children }) {
  const [cart, dispatch] = useReducer(cartReducer, INITIAL_CART);
  const [overlay, setOverlayState] = useState(OV.NONE);
  const [overlayData, setOverlayData] = useState(null); // product, buyNowItem
  const [buyNowItem, setBuyNowItem] = useState(null);
  const [couponInput, setCouponInput] = useState("");
  const [couponError, setCouponError] = useState("");
  const [couponSuccess, setCouponSuccess] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const [checkoutStep, setCheckoutStep] = useState(1); // 1=contact, 2=address, 3=review, 4=payment
  const [checkoutData, setCheckoutData] = useState({});

  // Restore from localStorage after hydration
  useEffect(() => {
    try {
      const stored = localStorage.getItem("cr_cart_v1");
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed && Array.isArray(parsed.items)) {
          dispatch({ type: "RESTORE", payload: parsed });
        }
      }
    } catch { /* corrupt stored data — ignore */ }
    setHydrated(true);
  }, []);

  // Persist to localStorage on change
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem("cr_cart_v1", JSON.stringify(cart));
    } catch { /* storage full — ignore */ }
  }, [cart, hydrated]);

  // Lock body scroll when overlay is open
  useEffect(() => {
    if (overlay !== OV.NONE) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => { document.body.style.overflow = ""; };
  }, [overlay]);

  /* ─── Overlay helpers ─────────────────────────────────────── */
  function openOverlay(type, data = null) {
    setOverlayData(data);
    setOverlayState(type);
  }
  function closeOverlay() {
    setOverlayState(OV.NONE);
    setOverlayData(null);
  }
  function openCart() { openOverlay(OV.CART); }
  function openCheckout() {
    setCheckoutStep(1);
    openOverlay(OV.CHECKOUT);
  }
  function openBuyNow(product, sizeId, qty = 1) {
    setBuyNowItem({ product, sizeId, qty });
    setCheckoutStep(1);
    openOverlay(OV.CHECKOUT);
  }
  function openProduct(product) { openOverlay(OV.PRODUCT, product); }
  function openQuickShop(product) { openOverlay(OV.QUICK_SHOP, product); }

  /* ─── Cart helpers ────────────────────────────────────────── */
  function addToCart(product, sizeId, qty = 1) {
    dispatch({ type: "ADD_ITEM", payload: { product, sizeId, qty } });
    openCart();
  }
  function removeFromCart(key) { dispatch({ type: "REMOVE_ITEM", payload: { key } }); }
  function updateQty(key, qty) { dispatch({ type: "UPDATE_QTY", payload: { key, qty } }); }

  function applyCoupon(code) {
    const c = DEMO_COUPONS[code.toUpperCase()];
    if (c) {
      dispatch({ type: "APPLY_COUPON", payload: { ...c, code: code.toUpperCase() } });
      setCouponError("");
      setCouponSuccess(`${c.label} applied!`);
    } else {
      setCouponError("Invalid coupon code.");
      setCouponSuccess("");
    }
  }
  function removeCoupon() {
    dispatch({ type: "REMOVE_COUPON" });
    setCouponInput("");
    setCouponError("");
    setCouponSuccess("");
  }
  function clearPurchased(keys) { dispatch({ type: "CLEAR_PURCHASED", payload: { keys } }); }

  const totals = computeTotals(cart.items, cart.coupon);

  const value = {
    // Cart
    cart, totals, addToCart, removeFromCart, updateQty,
    couponInput, setCouponInput, couponError, couponSuccess,
    applyCoupon, removeCoupon, clearPurchased,
    // Overlay
    overlay, overlayData, openOverlay, closeOverlay,
    openCart, openCheckout, openBuyNow, openProduct, openQuickShop,
    // Buy Now
    buyNowItem, setBuyNowItem,
    // Checkout
    checkoutStep, setCheckoutStep, checkoutData, setCheckoutData,
    // Misc
    hydrated,
  };

  return (
    <ShoppingContext.Provider value={value}>
      {children}
    </ShoppingContext.Provider>
  );
}

export function useShopping() {
  const ctx = useContext(ShoppingContext);
  if (!ctx) throw new Error("useShopping must be used inside <ShoppingProvider>");
  return ctx;
}
