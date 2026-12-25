import { PRODUCT_CATALOG_PRICING } from "@/lib/productCatalogPricing";

/**
 * ClosetRush — Demo Product Catalogue
 *
 * DEVELOPMENT DATA ONLY — NOT REAL INVENTORY
 *
 * Replace with real product records from the backend when available.
 * Connect via catalogueAdapter.js without changing any component.
 *
 * Required real assets (replace paths in SHOP_ASSETS below):
 *   /public/product-anime-*.jpg  — Anime print bedroom shots
 *   /public/product-classic-*.jpg — Classic print bedroom shots
 */

export const SHOP_ASSETS = {
  anime1:   "/cat_double.png",
  anime2:   "/hero_bedding.png",
  classic1: "/cat_single.png",
  classic2: "/material_touch.png",
  fabric:   "/material_craft.png",
  banner:   "/hero_bedding.png",
};

/** Sizes available for all bedsheets */
export const BED_SIZES = [
  { id: "single", label: "Single", dims: "60 × 90 in" },
  { id: "double", label: "Double", dims: "78 × 90 in" },
  { id: "queen",  label: "Queen",  dims: "84 × 90 in" },
  { id: "king",   label: "King",   dims: "90 × 90 in" },
];

/** Catalogue adapter shape — replace with API fetch later */
export const DEMO_PRODUCTS = [
  {
    id: "prod-anime-001",
    name: "Anime Print Bedsheet Set",
    collection: "anime",
    collectionLabel: "The Anime Edit",
    ...PRODUCT_CATALOG_PRICING["prod-anime-001"],
    images: [SHOP_ASSETS.anime1, SHOP_ASSETS.anime2, SHOP_ASSETS.fabric],
    description:
      "Bring the worlds you love into your space. Premium cotton with a crisp anime-inspired print, paired with two matching pillow covers.",
    includes: ["1 Fitted Bedsheet", "2 Pillow Covers"],
    care: "Machine wash cold. Tumble dry low. Do not bleach.",
    sizes: ["single", "double", "queen", "king"],
    available: true,
    isNew: true,
    isComingSoon: false,
    tags: ["anime", "printed"],
  },
  {
    id: "prod-anime-002",
    name: "Anime Character Print Set",
    collection: "anime",
    collectionLabel: "The Anime Edit",
    ...PRODUCT_CATALOG_PRICING["prod-anime-002"],
    images: [SHOP_ASSETS.anime2, SHOP_ASSETS.anime1, SHOP_ASSETS.fabric],
    description:
      "Main character energy in every fold. Bold character-inspired prints on premium cotton, with two coordinated pillow covers.",
    includes: ["1 Fitted Bedsheet", "2 Pillow Covers"],
    care: "Machine wash cold. Tumble dry low. Do not bleach.",
    sizes: ["single", "double", "queen", "king"],
    available: false,
    isNew: false,
    isComingSoon: true,
    tags: ["anime", "character", "printed"],
  },
  {
    id: "prod-classic-001",
    name: "Classic Minimal Bedsheet Set",
    collection: "classic",
    collectionLabel: "The Classic Edit",
    ...PRODUCT_CATALOG_PRICING["prod-classic-001"],
    images: [SHOP_ASSETS.classic1, SHOP_ASSETS.classic2, SHOP_ASSETS.fabric],
    description:
      "Clean lines. Calm mornings. Contemporary geometric print on soft cotton, with two matching pillow covers.",
    includes: ["1 Fitted Bedsheet", "2 Pillow Covers"],
    care: "Machine wash cold. Tumble dry low. Do not bleach.",
    sizes: ["single", "double", "queen", "king"],
    available: true,
    isNew: false,
    isComingSoon: false,
    tags: ["classic", "minimal", "geometric"],
  },
  {
    id: "prod-classic-002",
    name: "Botanical Print Bedsheet Set",
    collection: "classic",
    collectionLabel: "The Classic Edit",
    ...PRODUCT_CATALOG_PRICING["prod-classic-002"],
    images: [SHOP_ASSETS.classic2, SHOP_ASSETS.classic1, SHOP_ASSETS.fabric],
    description:
      "Soft botanical patterns that bring calm to any bedroom. 100% cotton with two coordinating pillow covers.",
    includes: ["1 Fitted Bedsheet", "2 Pillow Covers"],
    care: "Machine wash cold. Tumble dry low. Do not bleach.",
    sizes: ["single", "double", "queen", "king"],
    available: true,
    isNew: true,
    isComingSoon: false,
    tags: ["classic", "botanical", "printed"],
  },
];

/** Demo coupon for development testing only */
export const DEMO_COUPONS = {
  DEMO10: { type: "percentage", value: 10, label: "10% off (demo)" },
  DEMO200: { type: "flat", value: 200, label: "₹200 off (demo)" },
};
