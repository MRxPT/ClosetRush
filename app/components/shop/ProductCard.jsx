"use client";
import React from "react";
import { useShopping } from "./ShoppingProvider";
import s from "./shop.module.css";

export default function ProductCard({ product }) {
  const { openProduct, openQuickShop } = useShopping();
  const isAnime = product.collection === "anime";

  return (
    <article className={s.card}>
      {/* Images */}
      <div
        className={s.cardImgWrap}
        onClick={() => openProduct(product)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === "Enter" && openProduct(product)}
        aria-label={`View details for ${product.name}`}
      >
        <img src={product.images[0]} alt={product.name} className={s.cardImg} loading="lazy" decoding="async" />
        {product.images[1] && (
          <img src={product.images[1]} alt={`${product.name} alternate view`} className={s.cardImgAlt} loading="lazy" decoding="async" />
        )}

        {/* Badges */}
        {product.isComingSoon && <span className={`${s.cardBadge} ${s.cardBadgeSoon}`}>Coming Soon</span>}
        {product.isNew && !product.isComingSoon && <span className={`${s.cardBadge} ${s.cardBadgeNew}`}>New</span>}
        {isAnime && !product.isNew && !product.isComingSoon && (
          <span className={`${s.cardBadge} ${s.cardBadgeAnime}`}>Anime Edit</span>
        )}

        {/* Quick Shop */}
        <button
          className={s.cardQuickShop}
          onClick={(e) => { e.stopPropagation(); openQuickShop(product); }}
          aria-label={`Quick shop ${product.name}`}
        >
          Quick Shop
        </button>
      </div>

      {/* Text */}
      <div
        className={s.cardBody}
        onClick={() => openProduct(product)}
        style={{ cursor: "pointer" }}
      >
        <span className={isAnime ? s.cardAnimeCollection : s.cardCollection}>
          {product.collectionLabel}
        </span>
        <span className={s.cardName}>{product.name}</span>
        <div className={s.cardPriceRow}>
          {product.isComingSoon ? (
            <span className={s.cardComingSoon}>Available soon</span>
          ) : (
            <>
              <span className={s.cardPrice}>₹{product.price.toLocaleString("en-IN")}</span>
              {product.mrp > product.price && (
                <span className={s.cardMrp}>₹{product.mrp.toLocaleString("en-IN")}</span>
              )}
            </>
          )}
        </div>
      </div>
    </article>
  );
}
