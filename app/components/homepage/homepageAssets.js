/**
 * ClosetRush Homepage — Centralized Asset Configuration V4
 *
 * All homepage image paths in one place. Update here when real photography arrives.
 *
 * CURRENT STATUS — using existing /public assets:
 * Photography gaps documented below each section.
 *
 * REQUIRED FUTURE ASSETS:
 *   /public/hero-anime.jpg         1200×1500  Anime Edit printed bedsheet + pillow editorial
 *   /public/hero-center.jpg        1920×1080  Dominant cinematic flagship lifestyle shot
 *   /public/hero-classic.jpg       1200×1500  Classic print textile macro / detail
 *   /public/anime-campaign-1.jpg   1200×1600  Dark editorial Anime bedroom lifestyle
 *   /public/anime-campaign-2.jpg   1200×1200  Anime print close-up / pillow detail
 *   /public/classic-lifestyle.jpg  1200×1600  Warm Scandinavian bedroom with Classic sheets
 *   /public/fabric-macro-1.jpg     1200×1600  Extreme macro cotton weave
 *   /public/fabric-macro-2.jpg     1200×1200  Print detail / stitching
 *   /public/fabric-macro-3.jpg     1200×1200  Pillow piping / corner fold detail
 */

export const ASSETS = {
  /* ── Hero editorial collage (three images, different roles) ── */
  heroLeft:   "/cat_single.png",          // SQUARE overlay — Classic Edit product
  heroCenter: "/hero_bedding.png",        // DOMINANT tall — cinematic lifestyle
  heroRight:  "/material_touch.png",      // NARROW STRIP — fabric detail / texture

  /* ── Anime Edit section ── */
  animeMain:   "/banner_3.png",           // primary gallery (4:5) — dark editorial
  animeSecond: "/banner_4.png",           // secondary staggered (1:1) — campaign

  /* ── Classic Edit section ── */
  classicLifestyle: "/cat_single.png",    // lifestyle photography (3:4)

  /* ── Details / Fabric section ── */
  fabricTall:  "/material_touch.png",     // tall fabric macro (2:3)
  fabricSq1:   "/material_craft.png",     // square detail (1:1)
  fabricSq2:   "/material_hygiene.png",   // square detail (1:1)
};

// Legacy alias — some older components imported as ASSETS
export { ASSETS as default };
