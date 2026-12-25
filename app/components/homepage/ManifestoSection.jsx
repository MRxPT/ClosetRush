"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import s from "../../homepage.module.css";

export default function ManifestoSection() {
  return (
    <section aria-label="Brand manifesto" className={s.manifestoSec}>
      {/* Ghost kanji — 安息 (rest / repose) */}
      <span className={s.manifestoKanji} aria-hidden="true">安息</span>

      <div className={s.manifestoInner}>
        <span className={s.manifestoSparkle} aria-hidden="true">✦</span>

        <h2 className={s.manifestoMainText}>
          <span style={{ display: "block" }}>IT'S NOT</span>
          <span style={{ display: "block" }}>MY PROBLEM</span>
          <span className={s.manifestoRedLine}>ANYMORE.</span>
        </h2>

        <p className={s.manifestoSub}>
          "Somewhere between the chaos of the day and the comfort of your own
          space, the world gets a little quieter."
        </p>

        <div className={s.manifestoRuleRow}>
          <span className={s.manifestoRuleLine} aria-hidden="true" />
          <span className={s.manifestoRuleText}>Your space. Your comfort. Your rules.</span>
          <span className={s.manifestoRuleLine} aria-hidden="true" />
        </div>

        <Link href="/shop" className={s.manifestoCta}>
          Find your comfort
          <ArrowRight size={13} strokeWidth={2.5} />
        </Link>

        <span className={s.manifestoSparkle} aria-hidden="true">✦</span>
      </div>
    </section>
  );
}
