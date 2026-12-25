"use client";

import React, { useState } from "react";
import { Plus } from "lucide-react";
import s from "../../homepage.module.css";

const faqs = [
  {
    q: "Is it hygienic to use shared bedsheets?",
    a: "Absolutely. Every set goes through our six-stage clinical sanitisation process — washed at 60 °C to dissolve cosmetics and body oils, UV-C sterilised to neutralise 99.9% of bacteria, then sealed in sterile packaging before dispatch. The result is cleaner than any home wash.",
  },
  {
    q: "Can dirty bedsheets cause acne or pimples?",
    a: "Dermatologists agree that sleeping on unwashed pillowcases and sheets can worsen skin conditions. Sweat, dead skin cells, and bacteria trapped in fabric may contribute to blocked pores and trigger facial or body acne. Weekly swaps are a highly recommended hygiene habit for acne-prone skin.",
  },
  {
    q: "Can dirty bedsheets trigger allergies or asthma?",
    a: "Yes. Dirty bedding is a prime breeding ground for dust mites — a leading trigger of morning sneezing, itchy skin, and nighttime asthma flare-ups. Our high-temperature commercial wash destroys allergens that survive normal home laundering.",
  },
  {
    q: "What bed sizes are supported?",
    a: "We support Single (6×3 ft), Double (6×5 ft), Queen (6×6 ft), and King sizes. You can select your specific configuration during the plan setup on our shop page.",
  },
  {
    q: "Can I pause or cancel my plan?",
    a: "Yes — zero lock-in contracts. You can pause, adjust your swap cycle, upgrade or downgrade, or cancel directly from your account dashboard with a single click.",
  },
  {
    q: "What if sheets are stained or torn?",
    a: "Normal wear and tear — fabric thinning, minor lint, standard sleep-sweat stains — is completely covered. For accidental damage or major tears, our support team resolves it quickly through your dashboard.",
  },
  {
    q: "How is the exchange actually contactless?",
    a: "On swap day, simply leave the used set in our collection bag at your door. Our delivery partner picks it up and leaves a fresh sealed pack — no interaction, no waiting around.",
  },
];

export default function FaqSection() {
  const [open, setOpen] = useState(null);

  return (
    <section id="faq" aria-label="Frequently asked questions" className={s.faq}>
      <div className={s.faqInner}>
        {/* Sticky heading column */}
        <div className={s.faqStickyHead}>
          <p className={s.sectionEyebrow}>Questions &amp; Answers</p>
          <h2 className={s.sectionTitle}>
            Got a<br />
            <em>question?</em>
          </h2>
          <p
            style={{
              fontSize: "0.875rem",
              lineHeight: 1.7,
              color: "#0D1518",
              opacity: 0.55,
              maxWidth: "30ch",
            }}
          >
            Everything you need to know before your first swap.
          </p>
        </div>

        {/* Accordion list */}
        <div className={s.faqList} role="list">
          {faqs.map((faq, i) => {
            const isOpen = open === i;
            return (
              <div
                key={i}
                className={`${s.faqItem} ${isOpen ? s.open : ""}`}
                role="listitem"
              >
                <button
                  className={s.faqTrigger}
                  onClick={() => setOpen(isOpen ? null : i)}
                  aria-expanded={isOpen}
                  aria-controls={`faq-answer-${i}`}
                >
                  <span className={s.faqQuestion}>{faq.q}</span>
                  <Plus className={s.faqIcon} aria-hidden="true" />
                </button>
                <div
                  className={s.faqAnswer}
                  id={`faq-answer-${i}`}
                  role="region"
                >
                  <p className={s.faqAnswerInner}>{faq.a}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
