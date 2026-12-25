/**
 * DISABLED — setup-audio
 *
 * This endpoint previously downloaded an MP3 from an external URL and wrote
 * it to the server filesystem. This is unnecessary in production — static
 * assets belong in the repository or a CDN, not downloaded at runtime.
 *
 * The audio file at public/sounds/relaxing-piano.mp3 is already present.
 * No runtime download is needed.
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
