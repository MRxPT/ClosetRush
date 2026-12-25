"use client";

import React from "react";
import { Star } from "lucide-react";
import s from "../../homepage.module.css";

const reviews = [
  {
    name: "Rohit K.",
    role: "Software Engineer",
    quote:
      "I used to spend every Sunday morning changing bedsheets. Now I haven't done sheets laundry in four months. The doorstep swap takes less than a minute.",
  },
  {
    name: "Ananya S.",
    role: "Management Consultant",
    quote:
      "My rental dryer takes forever. ClosetRush delivers crisp, vacuum-sealed hotel sheets every month on autopilot. Genuinely life-changing for someone who travels as much as I do.",
  },
  {
    name: "Kunal M.",
    role: "PG Resident",
    quote:
      "Hostel/PG laundry is a nightmare. Now my bed smells amazing and looks like a boutique hotel. My flatmates have all subscribed since.",
  },
  {
    name: "Priya T.",
    role: "New Parent",
    quote:
      "With a newborn the last thing I want to think about is laundry. Having clean sheets delivered weekly has been an absolute sanity-saver.",
  },
  {
    name: "Nikhil R.",
    role: "Gym Owner",
    quote:
      "Even runs the B2B plan for our recovery studio. The turnaround is flawless and the linen quality is way above what we were sourcing ourselves.",
  },
];

// Duplicate for seamless infinite marquee
const allReviews = [...reviews, ...reviews];

export default function TestimonialsSection() {
  return (
    <section aria-label="Customer testimonials" className={s.testimonials}>
      <div className={s.testimonialsInner}>
        <p className={s.testimonialsEyebrow}>Customer Stories</p>
        <h2 className={s.testimonialsTitle}>
          What our members say
        </h2>
      </div>

      {/* Marquee strip */}
      <div
        style={{ overflow: "hidden", paddingBottom: "0.5rem" }}
        aria-hidden="true"
      >
        <div className={s.marqueeTrack}>
          {allReviews.map((r, i) => (
            <div className={s.testimonialCard} key={`${r.name}-${i}`}>
              <div className={s.testimonialStars}>
                {[...Array(5)].map((_, si) => (
                  <Star key={si} />
                ))}
              </div>
              <p className={s.testimonialQuote}>"{r.quote}"</p>
              <div className={s.testimonialDivider} />
              <div className={s.testimonialAuthor}>
                <strong>{r.name}</strong>
                <span>{r.role}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
