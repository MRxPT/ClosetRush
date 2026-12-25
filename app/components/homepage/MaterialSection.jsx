"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import s from "../../homepage.module.css";

export default function MaterialSection() {
  return (
    <section aria-label="Material and craft" className={s.materialSection}>
      {/* Row 1: image left, text right */}
      <div className={s.materialRow}>
        <div className={`${s.materialImg} ${s.arch}`}>
          <img
            src="/material_touch.png"
            alt="Close-up of soft organic cotton weave — natural cream texture"
            loading="lazy"
            decoding="async"
          />
          <span className={s.materialImgCaption}>100% Cotton</span>
        </div>

        <div className={s.materialText}>
          <p className={s.materialEyebrow}>The Fabric</p>
          <h2 className={s.materialHeading}>
            Woven for<br />
            <em>long nights.</em>
          </h2>
          <p className={s.materialBody}>
            Our sheets use tightly-woven pure cotton — breathable in summer, 
            warm in winter, and supremely soft from the very first use. 
            No synthetic blends. No shortcuts.
          </p>
          <ul className={s.materialList}>
            {[
              "Pure cotton percale weave",
              "Breathable all-season weight",
              "Pre-washed for immediate softness",
              "Free from harsh dyes and chemicals",
            ].map((item) => (
              <li className={s.materialListItem} key={item}>
                <span className={s.materialListDot} aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
          <Link href="/shop" className={s.materialLink}>
            Browse collections
            <ArrowRight size={12} strokeWidth={2.5} />
          </Link>
        </div>
      </div>

      {/* Row 2: text left, image right */}
      <div className={`${s.materialRow} reversed`}>
        <div className={s.materialText} style={{ order: 0 }}>
          <p className={s.materialEyebrow}>The Craft</p>
          <h2 className={s.materialHeading}>
            Laundered to<br />
            <em>hotel standard.</em>
          </h2>
          <p className={s.materialBody}>
            Every set passes our six-stage commercial wash process — 
            60 °C hot wash, ozone treatment, UV-C sterilisation, 
            and sealed packaging before it ever reaches your door.
          </p>
          <ul className={s.materialList}>
            {[
              "60 °C thermal wash cycle",
              "UV-C sterilisation chamber",
              "Vacuum-sealed delivery packs",
              "Quality-checked before dispatch",
            ].map((item) => (
              <li className={s.materialListItem} key={item}>
                <span className={s.materialListDot} aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
          <Link href="/about" className={s.materialLink}>
            Our process
            <ArrowRight size={12} strokeWidth={2.5} />
          </Link>
        </div>

        <div className={`${s.materialImg} ${s.arch}`} style={{ order: 1 }}>
          <img
            src="/material_craft.png"
            alt="Pristine white bedsheets on a low platform bed — Scandinavian bedroom interior"
            loading="lazy"
            decoding="async"
          />
          <span className={s.materialImgCaption}>Clinically Clean</span>
        </div>
      </div>
    </section>
  );
}
