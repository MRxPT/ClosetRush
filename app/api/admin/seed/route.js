/**
 * DISABLED — seed
 *
 * This endpoint previously wiped and re-seeded the entire database.
 * It accepted a plaintext seed secret in the request header, which was also
 * embedded in the admin frontend JS bundle — exposing it to any user.
 *
 * Seed functionality has been moved to a local-only script:
 *   scripts/dev-seed.mjs  (run manually with: node scripts/dev-seed.mjs)
 *
 * This file must remain disabled in all environments.
 */
import { NextResponse } from "next/server";

const DISABLED_RESPONSE = NextResponse.json(
  { error: "This endpoint has been permanently disabled for security reasons." },
  { status: 410 }
);

export async function GET()  { return DISABLED_RESPONSE; }
export async function POST() { return DISABLED_RESPONSE; }
