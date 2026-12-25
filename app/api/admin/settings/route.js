/**
 * Admin Settings API
 *
 * GET  — Admin only. Returns full BrandSettings document.
 * POST — Admin only. Updates BrandSettings.
 *
 * Public storefront components (shop, product page) must use
 * /api/public/settings instead, which returns only approved public fields.
 */
import { NextResponse } from "next/server";
import dbConnect from "@/lib/db";
import BrandSettings from "@/models/BrandSettings";
import { verifyAdmin } from "@/lib/adminAuth";

const DEFAULT_SETTINGS = {
  brandName: "ClosetRush",
  installBannerText: "Add to home screen for a better experience",
  installBannerActive: true,
  primaryColor: "#0F172A",
  accentColor: "#245c77",
  contactEmail: "support@closetrush.com",
  singleBedDeposit: 500,
  doubleBedDeposit: 800,
};

export async function GET() {
  // Admin-only: return full settings including deposit amounts and payment styles
  const admin = await verifyAdmin();
  if (!admin) {
    return NextResponse.json(
      { error: "Unauthorized. Admin access required." },
      { status: 401 }
    );
  }

  try {
    await dbConnect();
    let settings = await BrandSettings.findOne();
    if (!settings) {
      settings = await BrandSettings.create(DEFAULT_SETTINGS);
    }
    return NextResponse.json({ settings });
  } catch (error) {
    console.error("Fetch Settings Error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request) {
  // Admin-only: update settings
  const admin = await verifyAdmin();
  if (!admin) {
    return NextResponse.json(
      { error: "Unauthorized. Admin access required." },
      { status: 401 }
    );
  }

  try {
    await dbConnect();
    const {
      brandName,
      heroImage,
      installBannerText,
      installBannerActive,
      primaryColor,
      accentColor,
      contactEmail,
      availableColors,
      singleBedDeposit,
      doubleBedDeposit,
      paymentStyles,
    } = await request.json();

    let settings = await BrandSettings.findOne();
    if (settings) {
      if (brandName          !== undefined) settings.brandName          = brandName;
      if (heroImage          !== undefined) settings.heroImage          = heroImage;
      if (installBannerText  !== undefined) settings.installBannerText  = installBannerText;
      if (installBannerActive !== undefined) settings.installBannerActive = installBannerActive;
      if (primaryColor       !== undefined) settings.primaryColor       = primaryColor;
      if (accentColor        !== undefined) settings.accentColor        = accentColor;
      if (contactEmail       !== undefined) settings.contactEmail       = contactEmail;
      if (availableColors    !== undefined) settings.availableColors    = availableColors;
      if (singleBedDeposit   !== undefined) settings.singleBedDeposit  = Number(singleBedDeposit);
      if (doubleBedDeposit   !== undefined) settings.doubleBedDeposit  = Number(doubleBedDeposit);
      if (paymentStyles      !== undefined) settings.paymentStyles      = paymentStyles;
      await settings.save();
    } else {
      settings = await BrandSettings.create({
        brandName,
        installBannerText,
        installBannerActive,
        primaryColor,
        accentColor,
        contactEmail,
        availableColors,
        singleBedDeposit: Number(singleBedDeposit || 500),
        doubleBedDeposit: Number(doubleBedDeposit || 800),
        paymentStyles,
      });
    }

    return NextResponse.json({ success: true, settings });
  } catch (error) {
    console.error("Save Settings Error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
