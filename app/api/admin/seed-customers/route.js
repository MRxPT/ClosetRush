/**
 * DISABLED — seed-customers
 *
 * This endpoint had no authentication and created or overwrote real customer
 * records with hardcoded fixture data, including real email addresses.
 *
 * Customer fixtures are available in scripts/dev-seed.mjs for local development.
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
