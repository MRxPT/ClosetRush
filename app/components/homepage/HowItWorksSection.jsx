"use client";

import React from "react";
import s from "../../homepage.module.css";

const steps = [
  {
    num: "01",
    img: "/step_1.png",
    title: "Choose your plan",
    body: "Pick a bed size, cycle frequency, and sheet count. Everything configurable in under two minutes from the shop.",
  },
  {
    num: "02",
    img: "/step_2.png",
    title: "We deliver fresh sheets",
    body: "Your first set arrives vacuum-sealed and hygienically packed. Hotel-grade thread count, delivered to your door.",
  },
  {
    num: "03",
    img: "/step_3.png",
    title: "We collect and repeat",
    body: "On swap day we collect the used set and leave a fresh one. Contactless, clockwork, and completely hassle-free.",
  },
];

export default function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      aria-label="How ClosetRush works"
      className={s.howItWorks}
    >
      <div className={s.sectionHeader}>
        <div>
          <p className={s.sectionEyebrow}>The Process</p>
          <h2 className={s.sectionTitle}>
            Three steps to <em>never washing</em> sheets again
          </h2>
        </div>
        <p className={s.sectionIntro}>
          A subscription designed to disappear into your routine — effortless,
          clean, and completely on autopilot.
        </p>
      </div>

      <div className={s.howGrid}>
        {steps.map((st) => (
          <div className={s.howCard} key={st.num}>
            <span className={s.howCardNum} aria-hidden="true">
              {st.num}
            </span>
            <img
              src={st.img}
              alt={st.title}
              className={s.howCardImg}
              loading="lazy"
              decoding="async"
            />
            <h3 className={s.howCardTitle}>{st.title}</h3>
            <p className={s.howCardBody}>{st.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
