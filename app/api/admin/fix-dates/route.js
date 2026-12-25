/**
 * DISABLED — fix-dates
 *
 * This was a one-time migration endpoint that iterated over all users and
 * orders and recalculated end dates. It had no authentication.
 *
 * The migration has already been applied to production data.
 * Re-running this would recalculate end dates based on today's date,
 * potentially corrupting historical records.
 *
 * This file must remain disabled in all environments.
 */
import { NextResponse } from "next/server";

export async function GET()  {
  return NextResponse.json(
    { error: "This endpoint has been permanently disabled. The one-time migration it performed has already been applied." },
    { status: 410 }
  );
}

export async function POST() {
  return NextResponse.json(
    { error: "This endpoint has been permanently disabled. The one-time migration it performed has already been applied." },
    { status: 410 }
  );
}
