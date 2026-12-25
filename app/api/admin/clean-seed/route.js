/**
 * DISABLED — clean-seed
 *
 * This endpoint previously wiped users/orders/bundles and re-seeded them.
 * It had NO authentication and responded to a plain GET request, making it
 * reachable by any bot or accidental browser navigation.
 *
 * The seed data has been preserved as a local-only script:
 *   scripts/dev-seed.mjs  (run manually with: node scripts/dev-seed.mjs)
 *
 * This file must remain disabled in all environments.
 */
import { NextResponse } from "next/server";

export async function GET() {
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
