/**
 * ClosetRush — Server-authoritative product pricing (single source of truth).
 * Both frontend demoProducts.js and backend /api/payment/checkout reference this.
 * Price = actual selling price in INR. MRP = original/crossed-out price.
 */
export const PRODUCT_CATALOG_PRICING = Object.freeze({
  "prod-anime-001":   { price: 1299, mrp: 1599 },
  "prod-anime-002":   { price: 1399, mrp: 1699 },
  "prod-classic-001": { price:  999, mrp: 1299 },
  "prod-classic-002": { price: 1099, mrp: 1399 },
});
