"use client";

/**
 * ShoppingRoot — thin client boundary that wraps the entire app
 * in ShoppingProvider and mounts the global overlay stack.
 *
 * Imported as a "use client" leaf from app/layout.js (Server Component),
 * which keeps layout.js as a pure Server Component and avoids
 * Turbopack font-resolution issues with "use client" imports in
 * Server Component trees.
 */

import React from "react";
import { ShoppingProvider } from "./ShoppingProvider";
import ShopOverlays from "./ShopOverlays";

export default function ShoppingRoot({ children }) {
  return (
    <ShoppingProvider>
      {children}
      <ShopOverlays />
    </ShoppingProvider>
  );
}
