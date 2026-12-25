"use client";
import React from "react";
import { BED_SIZES } from "./data/demoProducts";
import s from "./shop.module.css";

export default function SizeSelector({ product, selectedSize, onSelect, showError }) {
  const available = BED_SIZES.filter((sz) => product.sizes.includes(sz.id));

  return (
    <div>
      <span className={s.sizeLabel}>Size</span>
      <div className={s.sizeGrid}>
        {available.map((sz) => (
          <button
            key={sz.id}
            className={[
              s.sizeBtn,
              selectedSize === sz.id ? s.sizeBtnActive : "",
              showError && !selectedSize ? s.sizeBtnError : "",
            ].join(" ")}
            onClick={() => onSelect(sz.id)}
            type="button"
            aria-pressed={selectedSize === sz.id}
          >
            {sz.label}
          </button>
        ))}
      </div>
      {showError && !selectedSize && (
        <p className={s.detailError} style={{ marginTop: "0.4rem" }}>Please select a size</p>
      )}
    </div>
  );
}
