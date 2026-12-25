"use client";

import React from "react";
import { ASSETS } from "./homepageAssets";
import s from "../../homepage.module.css";

/*
  Featured product section — temporary catalogue preview.
  Real product data is not yet connected.
  Replace ASSETS.featured entries in homepageAssets.js
  when real ClosetRush product photography is available.
*/
export default function FeaturedSection() {
  const products = ASSETS.featured;

  return (
    <section aria-label="Featured bedding" className={s.featuredSec}>
      <div className={s.inner}>
        <div className={s.featuredHead}>
          <span className={s.eyebrow} style={{ color: "var(--forest)" }}>Featured Bedding</span>
          <h2 className={s.sectionTitle}>Meet your new favourites.</h2>
          <p className={s.featuredHeadSub}>Made for the place you'd rather be.</p>
        </div>

        <div className={s.productGrid}>
          {products.map((product, i) => (
            <div
              key={i}
              className={`${s.productCard} ${product.label === "Anime Edit" ? s.animeCard : ""}`}
            >
              <div className={s.productImgWrap}>
                <img
                  src={product.img}
                  alt={`${product.title} — temporary preview image`}
                  className={s.productImg}
                  loading="lazy"
                  decoding="async"
                />
                {/* Honest preview label — not a real in-stock listing */}
                <span className={s.productComingBadge}>Collection Preview</span>
              </div>
              <div className={s.productBody}>
                <span className={s.productCollection}>{product.label}</span>
                <span className={s.productName}>{product.title}</span>
                {/* Price intentionally omitted — not yet available */}
                <span className={s.productMeta}>Available soon</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
