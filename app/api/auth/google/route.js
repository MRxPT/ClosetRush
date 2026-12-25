/**
 * Google OAuth — Initiate
 *
 * Security fix: generates a random CSRF `state` token, stores it in a
 * short-lived HTTP-only cookie, and passes it to Google's auth URL.
 * The callback validates the returned `state` before processing the code.
 */
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import crypto from "crypto";

export async function GET() {
  const client_id = process.env.GOOGLE_CLIENT_ID;
  const redirect_uri = process.env.GOOGLE_CALLBACK_URL;

  if (!client_id || !redirect_uri) {
    return NextResponse.json(
      { error: "Google OAuth Client ID or Callback URL is missing in server configuration." },
      { status: 500 }
    );
  }

  // Generate a random CSRF state token
  const state = crypto.randomBytes(16).toString("hex");

  const rootUrl = "https://accounts.google.com/o/oauth2/v2/auth";
  const options = {
    redirect_uri,
    client_id,
    access_type: "offline",
    response_type: "code",
    prompt: "consent",
    state,
    scope: [
      "https://www.googleapis.com/auth/userinfo.profile",
      "https://www.googleapis.com/auth/userinfo.email",
    ].join(" "),
  };

  const qs = new URLSearchParams(options);
  const targetUrl = `${rootUrl}?${qs.toString()}`;

  const response = NextResponse.redirect(targetUrl);

  // Store state in a short-lived HTTP-only cookie for callback validation
  response.cookies.set("oauth_state", state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 10 * 60, // 10 minutes — enough for the OAuth round-trip
    path: "/",
  });

  return response;
}
