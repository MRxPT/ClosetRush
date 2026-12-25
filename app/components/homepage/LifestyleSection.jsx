"use client";

import React from "react";
import s from "../../homepage.module.css";

/*
  Verified assets: step_1 → step_4 confirmed in /public.
  Using 4 different images to avoid repetition.
*/
const themes = [
  { img: "/step_1.png", label: "The Anime Corner",    sub: "Where worlds collide"    },
  { img: "/step_2.png", label: "The Student Space",   sub: "Minimal. Personal."      },
  { img: "/step_3.png", label: "The Cozy Escape",     sub: "Shut the world out"      },
  { img: "/step_4.png", label: "The Minimalist Room", sub: "Less is everything"      },
];

export default function LifestyleSection() {
  return (
    <section aria-label="Lifestyle themes" className={s.lifestyleSec}>
      <div className={s.inner}>
        <div className={s.lifestyleHead}>
          <span className={`${s.sectionEyebrow}`}>Lifestyle</span>
          <h2 className={s.sectionTitle}>
            Your room.<br /><em>Your universe.</em>
          </h2>
        </div>

        <div className={s.lifestyleGrid}>
          {themes.map((t) => (
            <div className={s.lifestyleCard} key={t.label}>
              <div className={s.lifestyleCardImgWrap}>
                <img
                  src={t.img}
                  alt={t.label}
                  className={s.lifestyleCardImg}
                  loading="lazy"
                  decoding="async"
                />
                <div className={s.lifestyleCardLabel}>
                  {t.label}
                  <span className={s.lifestyleCardSub}>{t.sub}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
