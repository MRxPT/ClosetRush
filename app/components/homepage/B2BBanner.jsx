"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import s from "../../homepage.module.css";

export default function B2BBanner() {
  return (
    <section aria-label="Business bedding plans" className={s.b2bBanner}>
      <div className={s.b2bInner}>
        {/* Decorative rings */}
        <div className={s.b2bDecor} aria-hidden="true" />
        <div className={s.b2bDecor2} aria-hidden="true" />

        {/* Copy */}
        <div>
          <span className={s.b2bTag}>B2B</span>
          <h2 className={s.b2bHeading}>
            Linen swaps for<br />
            hotels, hostels &amp; PGs
          </h2>
          <p className={s.b2bBody}>
            Manage linen at scale — without the laundry infrastructure.
            Custom billing, bulk scheduling, and a dedicated account manager.
          </p>
          <div className={s.b2bPoints}>
            {[
              "Free delivery & returns",
              "Flexible bulk scheduling",
              "Custom invoicing",
              "Dedicated account manager",
            ].map((pt) => (
              <span className={s.b2bPoint} key={pt}>
                <span className={s.b2bPointDot} aria-hidden="true" />
                {pt}
              </span>
            ))}
          </div>
        </div>

        {/* CTA */}
        <Link href="/shop?type=B2B" className={s.b2bCta}>
          Request a quote
          <ArrowRight size={13} strokeWidth={2.5} />
        </Link>
      </div>
    </section>
  );
}
