"use client";

import React from "react";
import s from "../../homepage.module.css";

const SEGS = [
  "It's not my problem anymore",
  "Your bed. Your rules.",
  "Bedding without the boring",
  "Not made to blend in",
];

function Group() {
  return (
    <span className={s.stripGroup} aria-hidden="true">
      {SEGS.map((seg, i) => (
        <span key={i} className={s.stripSeg}>
          <span className={s.stripDot} />
          {seg}
        </span>
      ))}
    </span>
  );
}

export default function BrandStrip() {
  return (
    <div className={s.strip} aria-label="Brand statement">
      <div className={s.stripTrack} aria-hidden="true">
        {/* Four identical groups: 2 visible + 2 for seamless loop */}
        <Group /><Group /><Group /><Group />
      </div>
      <span className="sr-only">
        It's not my problem anymore. Your bed. Your rules. Bedding without the boring.
      </span>
    </div>
  );
}
