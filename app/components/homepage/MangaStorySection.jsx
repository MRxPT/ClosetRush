
"use client";

import React from "react";
import s from "../../homepage.module.css";

const panels = [
  {
    num: "Panel 01",
    img: "/banner_1.png",
    title: "The world can wait.",
    body: "You've handled enough for one day. The notifications, the deadlines, the noise — all of it can wait until tomorrow.",
    isClimax: false,
  },
  {
    num: "Panel 02",
    img: "/banner_2.png",
    title: "Make your space yours.",
    body: "Your bedroom is your corner of the universe. Intentional. Personal. A reflection of who you actually are.",
    isClimax: false,
  },
  {
    num: "Panel 03",
    img: "/banner_3.png",
    title: "It's not my problem anymore.",
    body: "Close the door. Breathe. This is your world now — and it's exactly the way you want it.",
    isClimax: true,
  },
];

export default function MangaStorySection() {
  return (
    <section aria-label="Brand story" className={s.mangaSec}>
      <div className={s.inner}>
        <div className={s.mangaHead}>
          <span className={s.sectionEyebrow}>The Story</span>
          <h2 className={s.sectionTitle}>
            Outside: chaos.<br /><em>Inside: peace.</em>
          </h2>
        </div>

        <div className={s.mangaGrid}>
          {panels.map((panel) => (
            <div
              key={panel.num}
              className={`${s.mangaPanel}${panel.isClimax ? " " + s.climax : ""}`}
            >
              <div className={s.mangaPanelImgWrap}>
                <img
                  src={panel.img}
                  alt={panel.title}
                  className={s.mangaPanelImg}
                  loading="lazy"
                  decoding="async"
                />
                {/* SVG speed lines on hover */}
                <svg
                  className={s.mangaSpeedLines}
                  viewBox="0 0 400 300"
                  xmlns="http://www.w3.org/2000/svg"
                  aria-hidden="true"
                >
                  {Array.from({ length: 10 }).map((_, i) => {
                    const y = (i / 10) * 300;
                    return (
                      <line key={i}
                        x1="200" y1="150"
                        x2={i % 2 === 0 ? "0" : "400"}
                        y2={y}
                        stroke="#E85D4A"
                        strokeWidth="0.5"
                        opacity={0.03 + (i % 3) * 0.015}
                      />
                    );
                  })}
                </svg>
              </div>

              <div className={s.mangaPanelContent}>
                <span className={s.mangaPanelNum}>{panel.num}</span>
                <h3 className={s.mangaPanelTitle}>{panel.title}</h3>
                <p className={s.mangaPanelBody}>{panel.body}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
