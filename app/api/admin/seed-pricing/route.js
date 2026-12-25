/**
 * DISABLED — seed-pricing
 *
 * This endpoint had no authentication and wiped then replaced all Plan and
 * DurationDiscount records via a plain GET request.
 *
 * Pricing can be managed through the authenticated Admin → Plans tab.
 * For local development bootstrapping use scripts/dev-seed.mjs.
 *
 * This file must remain disabled in all environments.
 */
import { NextResponse } from "next/server";

export async function GET()  {
  return NextResponse.json(
    { error: "This endpoint has been permanently disabled for security reasons." },
    { status: 410 }
  );
}

export async function POST() {
  return NextResponse.json(
    { error: "This endpoint has been permanently disabled for security reasons." },
    { status: 410 }
  );
}
