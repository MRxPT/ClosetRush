/**
 * DISABLED — copy-image
 *
 * This was a one-time developer utility that copied a file from a hardcoded
 * absolute path on the developer's local machine to public/hero_bedding.png.
 * It had no authentication and would fail on any machine other than the
 * original developer's workstation.
 *
 * The file it was copying (hero_bedding.png) is already present in public/.
 * No runtime filesystem copy is needed.
 *
 * This file must remain disabled in all environments.
 */
import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json(
    { error: "This endpoint has been permanently disabled." },
    { status: 410 }
  );
}
