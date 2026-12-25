"use client";

import React from "react";
import { Check } from "lucide-react";
import { useShopping, OV } from "./ShoppingProvider";
import { BED_SIZES } from "./data/demoProducts";
import s from "./shop.module.css";

function getSizeLabel(id) {
  return BED_SIZES.find((z) => z.id === id)?.label || id;
}

export default function OrderConfirmation() {
  const { overlay, overlayData, closeOverlay } = useShopping();

  if (overlay !== OV.CONFIRMATION || !overlayData) return null;

  const { orderId, invoice, items = [], total, name, address } = overlayData;

  // Distinguish a real verified order from any residual demo state.
  // A real orderId starts with "B" (e.g. BSINPUR-...) and has no "DEMO" substring.
  const isVerified = orderId && !String(orderId).includes("DEMO");

  return (
    <>
      <div className={s.backdrop} onClick={closeOverlay} aria-hidden="true" />
      <div
        className={s.cartDrawer}
        role="dialog"
        aria-modal="true"
        aria-label="Order confirmation"
        aria-live="polite"
      >
        <div className={s.drawerHead}>
          <span className={s.drawerTitle}>
            {isVerified ? "Order Confirmed" : "Checkout Complete"}
          </span>
          <button className={s.drawerClose} onClick={closeOverlay} aria-label="Close">
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24"
              fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div className={s.drawerBody}>
          <div className={s.confirmation}>

            {/* Success icon */}
            <div className={s.confirmIcon} style={isVerified ? {} : { background: "var(--s-muted)" }}>
              <Check size={22} strokeWidth={2.5} />
            </div>

            {/* Heading */}
            <h2 className={s.confirmTitle}>
              {isVerified
                ? "Your comfort zone is on its way."
                : "Payment processed."}
            </h2>
            <p className={s.confirmSub}>"The world can wait."</p>

            {/* Real order ID */}
            {orderId && (
              <p className={s.confirmOrderId}>
                Order ID: <strong>{orderId}</strong>
              </p>
            )}

            {/* Invoice number — only shown when available from server */}
            {invoice && (
              <p className={s.confirmOrderId} style={{ opacity: 0.65 }}>
                Invoice: <strong>{invoice}</strong>
              </p>
            )}

            {/* Line items */}
            <div style={{ width: "100%", textAlign: "left" }}>
              {items.map((item) => (
                <div className={s.reviewItem} key={item.key}>
                  <img
                    src={item.product.images[0]}
                    alt={item.product.name}
                    className={s.reviewItemImg}
                    loading="lazy"
                  />
                  <div className={s.reviewItemBody}>
                    <p className={s.reviewItemName}>{item.product.name}</p>
                    <p className={s.reviewItemMeta}>
                      {getSizeLabel(item.sizeId)} · Qty {item.qty}
                    </p>
                  </div>
                  <span className={s.reviewItemPrice}>
                    ₹{(item.product.price * item.qty).toLocaleString("en-IN")}
                  </span>
                </div>
              ))}
            </div>

            {/* Total */}
            {total > 0 && (
              <div className={s.summaryRowBold} style={{ width: "100%" }}>
                <span>Total Paid</span>
                <span>₹{Number(total).toLocaleString("en-IN")}</span>
              </div>
            )}

            {/* Delivery details */}
            {address && (
              <div style={{ width: "100%", textAlign: "left" }}>
                <p className={s.formLabel} style={{ marginBottom: "0.25rem" }}>Shipping to</p>
                <p style={{ fontSize: "0.875rem", color: "var(--s-muted)", lineHeight: 1.6 }}>
                  {name && <strong>{name}<br /></strong>}
                  {address}
                </p>
              </div>
            )}

            {/* Confirmation email note */}
            {isVerified && (
              <p className={s.confirmNote}>
                A confirmation email has been sent to your registered address.
              </p>
            )}

            <button className={s.btnCheckout} onClick={closeOverlay} type="button">
              Continue Shopping
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
