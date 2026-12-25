"use client";

import React, { useState, useMemo } from "react";
import Navbar  from "../components/Navbar";
import Footer  from "../components/Footer";
import ProductCard from "../components/shop/ProductCard";
import { useShopping } from "../components/shop/ShoppingProvider";
import { DEMO_PRODUCTS, SHOP_ASSETS } from "../components/shop/data/demoProducts";
import s from "../components/shop/shop.module.css";

/*
  TEMPORARY CATALOGUE NOTE:
  Products are sourced from app/components/shop/data/demoProducts.js.
  When real ClosetRush product data is available, update demoProducts.js
  or replace DEMO_PRODUCTS with an API-fetched catalogue — no component
  changes required.
*/

const COLLECTIONS = [
  { id: "all",     label: "All Bedding"       },
  { id: "anime",   label: "The Anime Edit"    },
  { id: "classic", label: "The Classic Edit"  },
];

const SORT_OPTIONS = [
  { value: "featured",   label: "Featured"           },
  { value: "newest",     label: "Newest"             },
  { value: "price_asc",  label: "Price: Low to High" },
  { value: "price_desc", label: "Price: High to Low" },
];

export default function ShopPage() {
  const { totals } = useShopping();

  const [activeCollection, setActiveCollection] = useState("all");
  const [sort, setSort] = useState("featured");
  const [onlyAvailable, setOnlyAvailable] = useState(false);

  /* ── Filtered + sorted catalogue ── */
  const products = useMemo(() => {
    let list = DEMO_PRODUCTS.filter((p) =>
      activeCollection === "all" ? true : p.collection === activeCollection
    );
    if (onlyAvailable) list = list.filter((p) => p.available);

    list = [...list].sort((a, b) => {
      if (sort === "price_asc")  return a.price - b.price;
      if (sort === "price_desc") return b.price - a.price;
      if (sort === "newest")     return b.isNew - a.isNew;
      return 0; // featured: original order
    });

    return list;
  }, [activeCollection, sort, onlyAvailable]);

  return (
    <div className={s.shop}>
      <Navbar />

      {/* ── Banner ── */}
      <header className={s.banner} style={{ marginTop: "72px" }}>
        <img
          src={SHOP_ASSETS.banner}
          alt="ClosetRush bedding collection — premium printed bedsheets"
          className={s.bannerImg}
          loading="eager"
          decoding="async"
        />
        <div className={s.bannerContent}>
          <p className={s.bannerEyebrow}>The ClosetRush Collection</p>
          <h1 className={s.bannerH1}>Sleep like it matters.</h1>
          <p className={s.bannerSub}>Premium bedding, made for the generation that refuses to settle.</p>
        </div>
      </header>

      {/* ── Collection tabs ── */}
      <nav className={s.collectionNav} aria-label="Browse by collection">
        <div className={s.collectionNavInner}>
          {COLLECTIONS.map((col) => (
            <button
              key={col.id}
              className={[s.collectionTab, activeCollection === col.id ? s.active : ""].join(" ")}
              onClick={() => setActiveCollection(col.id)}
              type="button"
              aria-pressed={activeCollection === col.id}
            >
              {col.label}
            </button>
          ))}
        </div>
      </nav>

      {/* ── Toolbar ── */}
      <div className={s.toolbar} role="toolbar" aria-label="Catalogue options">
        <div className={s.toolbarLeft}>
          <span className={s.toolbarCount}>
            {products.length} {products.length === 1 ? "product" : "products"}
          </span>
          <button
            className={[s.toolbarBtn, onlyAvailable ? s.toolbarBtnActive : ""].join(" ")}
            onClick={() => setOnlyAvailable((v) => !v)}
            type="button"
            aria-pressed={onlyAvailable}
          >
            {onlyAvailable ? "✓ Available Only" : "Filter: Available"}
          </button>
        </div>

        <label htmlFor="shop-sort" className="sr-only">Sort products</label>
        <select
          id="shop-sort"
          className={s.sortSelect}
          value={sort}
          onChange={(e) => setSort(e.target.value)}
        >
          {SORT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </div>

      {/* ── Product Grid ── */}
      <main id="shop-catalogue">
        {products.length === 0 ? (
          <div style={{ textAlign: "center", padding: "5rem 2rem", color: "var(--s-muted)" }}>
            <p style={{ fontSize: "1rem", fontWeight: 700, marginBottom: "0.5rem" }}>
              No products found.
            </p>
            <p style={{ fontSize: "0.875rem" }}>
              Try a different collection or remove the availability filter.
            </p>
          </div>
        ) : (
          <div className={s.grid}>
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
