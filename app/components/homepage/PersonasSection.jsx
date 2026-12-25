"use client";

import React from "react";
import { Coffee, Clock, Smile, Bed, Heart } from "lucide-react";
import s from "../../homepage.module.css";

const personas = [
  {
    icon: <Coffee size={16} strokeWidth={1.5} />,
    title: "Students",
    desc: "Ditch poor hostel laundry setups. Sleep like royalty without lifting a finger.",
  },
  {
    icon: <Clock size={16} strokeWidth={1.5} />,
    title: "Professionals",
    desc: "Reclaim your weekends. Never lose an hour to washing, drying, or ironing sheets again.",
  },
  {
    icon: <Smile size={16} strokeWidth={1.5} />,
    title: "PG Residents",
    desc: "Say goodbye to damp laundry, dirty shared lines, and that lingering smell.",
  },
  {
    icon: <Bed size={16} strokeWidth={1.5} />,
    title: "Flatmates",
    desc: "One plan, one pickup, shared freshness. Perfect for co-living spaces.",
  },
  {
    icon: <Heart size={16} strokeWidth={1.5} />,
    title: "Busy Families",
    desc: "Keep everyone's bedding fresh on autopilot. One less chore to manage.",
  },
];

export default function PersonasSection() {
  return (
    <section aria-label="Who ClosetRush is for" className={s.personas}>
      <div
        className={s.sectionHeader}
        style={{ maxWidth: "1320px", margin: "0 auto 4rem" }}
      >
        <div>
          <p className={s.sectionEyebrow}>Designed for You</p>
          <h2 className={s.sectionTitle}>
            Who is <em>ClosetRush</em> for?
          </h2>
        </div>
        <p className={s.sectionIntro}>
          If you've ever dreaded changing sheets, you're our kind of person.
        </p>
      </div>

      <div className={s.personasGrid}>
        {personas.map((p) => (
          <div className={s.personaCard} key={p.title}>
            <div className={s.personaIcon}>{p.icon}</div>
            <h3 className={s.personaTitle}>{p.title}</h3>
            <p className={s.personaDesc}>{p.desc}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
