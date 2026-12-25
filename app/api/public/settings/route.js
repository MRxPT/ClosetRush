/**
 * Public Settings API — read-only, no authentication required.
 *
 * Returns ONLY the fields that the public storefront (shop, product pages)
 * legitimately needs. Never exposes deposit amounts, payment style multipliers,
 * commission rates, or other sensitive operational configuration.
 *
 * Consumers: app/shop/page.js, app/product/[id]/page.js
 */
import { NextResponse } from "next/server";
import dbConnect from "@/lib/db";
import BrandSettings from "@/models/BrandSettings";

// Fields safe for public exposure
const PUBLIC_FIELDS = {
  brandName: 1,
  heroImage: 1,
  installBannerText: 1,
  installBannerActive: 1,
  primaryColor: 1,
  accentColor: 1,
  contactEmail: 1,
  availableColors: 1,
  _id: 0,
};

export async function GET() {
  try {
    await dbConnect();
    const settings = await BrandSettings.findOne({}, PUBLIC_FIELDS).lean();

    if (!settings) {
      // Return safe defaults if settings have never been configured
      return NextResponse.json({
        settings: {
          brandName: "ClosetRush",
          installBannerText: "Add to home screen for a better experience",
          installBannerActive: true,
          primaryColor: "#0F172A",
          accentColor: "#245c77",
          contactEmail: "support@closetrush.com",
          availableColors: [],
        },
      });
    }

    return NextResponse.json(
      { settings },
      {
        headers: {
          // Allow CDN / browser to cache public settings for 5 minutes
          "Cache-Control": "public, max-age=300, stale-while-revalidate=60",
        },
      }
    );
  } catch (error) {
    console.error("Public Settings Error:", error);
    return NextResponse.json({ error: "Failed to load settings." }, { status: 500 });
  }
}
