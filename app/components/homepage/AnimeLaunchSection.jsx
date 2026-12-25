"use client";

import React from "react";
import { ArrowRight, Sparkles } from "lucide-react";
import s from "../../homepage.module.css";

export default function AnimeLaunchSection() {
  const scrollToFooter = (e) => {
    e.preventDefault();
    const el = document.querySelector("footer");
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 80, behavior: "smooth" });
  };

  return (
    <section
      id="anime-edit"
      aria-label="Anime bedsheet collection launch"
      className={s.animeLaunch}
    >
      <div className={`${s.inner}`}>
        <div className={s.animeLaunchGrid}>

          {/* ── Manga-framed image panel ── */}
          <div className={s.animeImgFrame}>
            {/*
              NOTE: Actual anime product photography is not yet available.
              Using existing lifestyle asset as editorial placeholder.
              Required assets:
                /public/anime-hero.webp       1600 × 1800 px
                /public/anime-product-front.webp  1200 × 1500 px
            */}
            <img
              src="/cat_double.png"
              alt="Premium cotton bedsheet set — Anime Edit collection coming soon"
              className={s.animeFrameImg}
              loading="lazy"
              decoding="async"
            />
            <div className={s.animeImgOverlay} aria-hidden="true" />
            <span className={s.animeFrameLabel}>Coming Soon</span>
            <span className={s.animeFrameChapter} aria-hidden="true">001</span>

            {/* Four-point sparkle */}
            <svg
              className={s.animeSparkle}
              width="20" height="20" viewBox="0 0 20 20" fill="none"
              aria-hidden="true"
            >
              <path d="M10 0L11.5 8.5L20 10L11.5 11.5L10 20L8.5 11.5L0 10L8.5 8.5L10 0Z"
                fill="#E85D4A" fillOpacity="0.75" />
            </svg>
          </div>

          {/* ── Launch editorial text ── */}
          <div className={s.animeLaunchText}>
            <div className={s.animeLaunchEyebrow}>
              <span className={s.animeLaunchEyebrowLine} />
              <span className={s.animeLaunchEyebrowText}>The Anime Edit</span>
            </div>

            <h2 className={s.animeLaunchHeading}>
              Not just a<br />bedsheet.<br />It's a whole mood.
            </h2>

            <p className={s.animeLaunchBody}>
              Bring a little of your favourite world into your everyday space.
              Anime-character-printed premium bedsheets — made for people who live
              with intention and sleep with personality.
            </p>

            <div className={s.animeLaunchNotice} role="note">
              <span className={s.animeLaunchNoticeTitle}>
                Launch Details Incoming
              </span>
              <p className={s.animeLaunchNoticeBody}>
                Character design, pricing, fabric specs, sizes, and launch date
                will be announced soon. Join the waitlist to be first in line.
              </p>
            </div>

            <a href="#footer" className={s.animeLaunchCta} onClick={scrollToFooter}>
              Notify Me
              <ArrowRight size={14} strokeWidth={2.5} />
            </a>
          </div>

        </div>
      </div>
    </section>
  );
}
