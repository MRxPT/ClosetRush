"use client";

import React from "react";
import { Truck, ShieldCheck, Leaf } from "lucide-react";
import s from "../../homepage.module.css";

const promises = [
  {
    icon: <Truck size={18} strokeWidth={1.5} />,
    num: "01",
    title: "Doorstep Delivery",
    desc: "Every exchange is contactless and scheduled around your calendar. No queues, no laundromat runs — we come to you.",
  },
  {
    icon: <ShieldCheck size={18} strokeWidth={1.5} />,
    num: "02",
    title: "Clinical Hygiene",
    desc: "Sheets washed at 60 °C, UV-C sterilised, and sealed before dispatch. Cleaner than any home wash — guaranteed.",
  },
  {
    icon: <Leaf size={18} strokeWidth={1.5} />,
    num: "03",
    title: "Better for the Planet",
    desc: "Shared washing cycles use a fraction of the water and energy of individual home laundering. Quality sleep, lighter footprint.",
  },
];

export default function PromiseSection() {
  return (
    <section aria-label="Brand promise" className={s.promise}>
      <div className={s.promiseGrid}>
        {promises.map((p) => (
          <div className={s.promiseCard} key={p.num}>
            <div className={s.promiseIcon}>{p.icon}</div>
            <p className={s.promiseNum}>{p.num}</p>
            <h3 className={s.promiseTitle}>{p.title}</h3>
            <p className={s.promiseDesc}>{p.desc}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
