"use client";

/**
 * NavBagButton — Shopping bag icon + count for the Navbar.
 *
 * This component is intentionally self-contained: it reads from ShoppingContext
 * and opens the cart drawer. It is designed to be dropped into Navbar.jsx
 * with minimal changes to existing Navbar logic.
 *
 * Usage inside Navbar.jsx (desktop CTA area):
 *   import NavBagButton from "./shop/NavBagButton";
 *   ...
 *   <NavBagButton />
 *
 * The ShoppingProvider must be an ancestor in the tree (added to app/layout.js
 * or app/shop/layout.js, or directly in app/layout.js as the global provider).
 */
import React from "react";
import { ShoppingBag } from "lucide-react";
import { useShopping } from "./ShoppingProvider";
import s from "./shop.module.css";

export default function NavBagButton({ size = 18, className = "", style }) {
  const { totals, openCart } = useShopping();
  const count = totals.count;

  return (
    <button
      className={`${s.navBag} ${className}`}
      style={style}
      onClick={openCart}
      type="button"
      aria-label={count > 0 ? `Shopping bag, ${count} item${count > 1 ? "s" : ""}` : "Shopping bag"}
    >
      <ShoppingBag size={size} strokeWidth={1.75} />
      {count > 0 && (
        <span className={s.navBagCount} aria-hidden="true">
          {count > 9 ? "9+" : count}
        </span>
      )}
    </button>
  );
}
