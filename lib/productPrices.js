/**
 * ClosetRush — Server-Side Product Price Catalogue
 *
 * ╔══════════════════════════════════════════════════════╗
 * ║  TEMPORARY — NOT A PRODUCTION INVENTORY SYSTEM      ║
 * ╚══════════════════════════════════════════════════════╝
 *
 * This file validates products and calculates server-side cart totals.
 * Shared values in productCatalogPricing.js are used by both this
 * backend module and the storefront.
 *
 * When a Product MongoDB collection is added, replace this file's
 * getPriceForProduct() with a database lookup and update:
 *   - app/api/payment/checkout/route.js  (create-checkout)
 *   - app/api/payment/verify/route.js    (unchanged interface)
 *
 * All monetary values are stored in RUPEES (integer).
 * Conversion to paise happens only at Razorpay order creation.
 *
 * NEVER import this file client-side. It must remain server-only.
 */

import { PRODUCT_CATALOG_PRICING } from "@/lib/productCatalogPricing";

/** @typedef {{ id: string, name: string, collection: string, price: number, mrp: number, available: boolean, isComingSoon: boolean, sizes: string[] }} ServerProduct */

/** @type {Record<string, ServerProduct>} */
const SERVER_CATALOGUE = {
  "prod-anime-001": {
    id:           "prod-anime-001",
    name:         "Anime Print Bedsheet Set",
    collection:   "anime",
    ...PRODUCT_CATALOG_PRICING["prod-anime-001"],
    available:    true,
    isComingSoon: false,
    sizes:        ["single", "double", "queen", "king"],
  },
  "prod-anime-002": {
    id:           "prod-anime-002",
    name:         "Anime Character Print Set",
    collection:   "anime",
    ...PRODUCT_CATALOG_PRICING["prod-anime-002"],
    available:    false,
    isComingSoon: true,
    sizes:        ["single", "double", "queen", "king"],
  },
  "prod-classic-001": {
    id:           "prod-classic-001",
    name:         "Classic Minimal Bedsheet Set",
    collection:   "classic",
    ...PRODUCT_CATALOG_PRICING["prod-classic-001"],
    available:    true,
    isComingSoon: false,
    sizes:        ["single", "double", "queen", "king"],
  },
  "prod-classic-002": {
    id:           "prod-classic-002",
    name:         "Botanical Print Bedsheet Set",
    collection:   "classic",
    ...PRODUCT_CATALOG_PRICING["prod-classic-002"],
    available:    true,
    isComingSoon: false,
    sizes:        ["single", "double", "queen", "king"],
  },
};

/** Valid size identifiers */
const VALID_SIZES = new Set(["single", "double", "queen", "king"]);

/** Maximum quantity per line item */
const MAX_QTY_PER_ITEM = 10;

/**
 * Validate and price a list of cart line items entirely on the server.
 * Returns either a validated result or a descriptive error.
 *
 * @param {Array<{ productId: string, sizeId: string, qty: number }>} items
 * @returns {{ ok: true, lineItems: ValidatedLineItem[], subtotalPaise: number } |
 *           { ok: false, error: string }}
 *
 * @typedef {{ productId: string, productName: string, collection: string, sizeId: string, qty: number, unitPriceRupees: number, lineTotalRupees: number, unitPricePaise: number, lineTotalPaise: number }} ValidatedLineItem
 */
export function validateAndPriceCart(items) {
  if (!Array.isArray(items) || items.length === 0) {
    return { ok: false, error: "Cart is empty." };
  }

  const lineItems = [];
  let subtotalPaise = 0;

  for (const item of items) {
    const { productId, sizeId, qty } = item;

    // Product existence
    const product = SERVER_CATALOGUE[productId];
    if (!product) {
      return { ok: false, error: `Product not found: ${productId}` };
    }

    // Coming-soon products cannot be purchased
    if (product.isComingSoon) {
      return { ok: false, error: `"${product.name}" is not yet available for purchase.` };
    }

    // Availability
    if (!product.available) {
      return { ok: false, error: `"${product.name}" is currently unavailable.` };
    }

    // Size
    if (!VALID_SIZES.has(sizeId)) {
      return { ok: false, error: `Invalid size "${sizeId}" for product "${product.name}".` };
    }
    if (!product.sizes.includes(sizeId)) {
      return { ok: false, error: `Size "${sizeId}" is not available for "${product.name}".` };
    }

    // Quantity
    const parsedQty = Math.floor(Number(qty));
    if (!Number.isFinite(parsedQty) || parsedQty < 1) {
      return { ok: false, error: `Invalid quantity for "${product.name}".` };
    }
    if (parsedQty > MAX_QTY_PER_ITEM) {
      return { ok: false, error: `Maximum quantity per item is ${MAX_QTY_PER_ITEM}.` };
    }

    // Pricing in integer paise to avoid floating-point errors
    const unitPricePaise  = Math.round(product.price * 100);
    const lineTotalPaise  = unitPricePaise * parsedQty;
    subtotalPaise        += lineTotalPaise;

    lineItems.push({
      productId,
      productName:      product.name,
      collection:       product.collection,
      sizeId,
      qty:              parsedQty,
      unitPriceRupees:  product.price,
      lineTotalRupees:  product.price * parsedQty,
      unitPricePaise,
      lineTotalPaise,
    });
  }

  return { ok: true, lineItems, subtotalPaise };
}
