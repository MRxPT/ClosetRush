/**
 * DISABLED — fix (VAPID key generator)
 *
 * This endpoint previously:
 *   1. Called exec('npm install web-push') — arbitrary shell execution on the server
 *   2. Generated VAPID keys
 *   3. Appended secrets to .env.local — writing sensitive data to the filesystem
 *
 * VAPID keys are already configured in environment variables.
 * Never run package managers or modify environment files from an HTTP handler.
 *
 * This file must remain disabled in all environments.
 */
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(
    { error: "This endpoint has been permanently disabled for security reasons." },
    { status: 410 }
  );
}
