"use client";
import React from "react";
import s from "./shop.module.css";

export default function QtyControl({ qty, onChange, min = 1, max = 10 }) {
  return (
    <div className={s.qtyRow} role="group" aria-label="Quantity">
      <button
        className={s.qtyBtn}
        onClick={() => onChange(Math.max(min, qty - 1))}
        disabled={qty <= min}
        type="button"
        aria-label="Decrease quantity"
      >−</button>
      <span className={s.qtyNum} aria-live="polite">{qty}</span>
      <button
        className={s.qtyBtn}
        onClick={() => onChange(Math.min(max, qty + 1))}
        disabled={qty >= max}
        type="button"
        aria-label="Increase quantity"
      >+</button>
    </div>
  );
}
