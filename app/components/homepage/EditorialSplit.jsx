"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Recycle, Calendar, Sparkles } from "lucide-react";
import s from "../../homepage.module.css";

const features = [
  {
    icon: <Calendar size={14} strokeWidth={1.5} />,
    title: "Weekly or monthly cycles",
    desc: "Pick a rhythm that suits you. Flexible plans, zero long-term lock-in.",
  },
  {
    icon: <Recycle size={14} strokeWidth={1.5} />,
    title: "We collect the used set",
    desc: "Leave them at your door. Our team picks up and whisks them away.",
  },
  {
    icon: <Sparkles size={14} strokeWidth={1.5} />,
    title: "Fresh set every time",
    desc: "Hotel-grade, vacuum-sealed sheets arrive the same day we collect.",
  },
];

export default function EditorialSplit() {
  return (
    <section aria-label="The ClosetRush standard" className={s.editorial}>
      {/* Left — full-bleed lifestyle photo */}
      <div className={s.editorialImgPane}>
        <img
          src="/hero_bedding.png"
          alt="Neatly folded crisp white bedsheets stacked on a wooden bench beside a Scandinavian-style bedroom"
          loading="lazy"
          decoding="async"
        />
        {/* Soft dark overlay */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "linear-gradient(to top, rgba(13,21,24,0.35) 0%, transparent 55%)",
            zIndex: 1,
            pointerEvents: "none",
          }}
        />
      </div>

      {/* Right — editorial dark panel */}
      <div className={s.editorialTextPane}>
        <p className={s.editorialEyebrow}>The ClosetRush Standard</p>
        <h2 className={s.editorialHeading}>
          A new kind<br />
          of <em>clean.</em>
        </h2>
        <p className={s.editorialBody}>
          We've reinvented how Indian households experience bedding. 
          No more weekend laundry marathons. No more damp sheets. 
          Just fresh, perfectly laundered linen — arriving whenever you need it.
        </p>

        <div className={s.editorialFeatures}>
          {features.map((f) => (
            <div className={s.editorialFeatureRow} key={f.title}>
              <div className={s.editorialFeatureIcon}>{f.icon}</div>
              <div className={s.editorialFeatureText}>
                <h4>{f.title}</h4>
                <p>{f.desc}</p>
              </div>
            </div>
          ))}
        </div>

        <Link href="/shop" className={s.editorialCta}>
          Explore plans
          <ArrowRight size={13} strokeWidth={2.5} />
        </Link>
      </div>
    </section>
  );
}
