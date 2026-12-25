/**
 * Google OAuth — Callback
 *
 * Security fixes applied:
 *   1. Validates the CSRF `state` parameter returned by Google against the
 *      `oauth_state` cookie set by /api/auth/google. Rejects mismatches.
 *   2. Checks `user.status === "ACTIVE"` before issuing a JWT. Inactive
 *      accounts cannot log in via Google OAuth.
 *   3. Clears the `oauth_state` cookie after use (single-use).
 */
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { signToken } from "@/lib/jwt";
import dbConnect from "@/lib/db";
import User from "@/models/User";
import PartnerLink from "@/models/PartnerLink";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const code  = searchParams.get("code");
    const error = searchParams.get("error");
    const returnedState = searchParams.get("state");

    if (error) {
      return NextResponse.redirect(new URL("/login?error=oauth_denied", request.url));
    }

    if (!code) {
      return NextResponse.redirect(new URL("/login?error=no_code", request.url));
    }

    // ── CSRF state validation ──────────────────────────────────────────
    const cookieStore = await cookies();
    const expectedState = cookieStore.get("oauth_state")?.value;

    if (!expectedState || !returnedState || returnedState !== expectedState) {
      // State mismatch — possible CSRF attempt
      console.error("[OAUTH] State mismatch — possible CSRF. Expected:", expectedState ? "present" : "missing", "Got:", returnedState ? "present" : "missing");
      return NextResponse.redirect(new URL("/login?error=invalid_state", request.url));
    }
    // ──────────────────────────────────────────────────────────────────

    const client_id     = process.env.GOOGLE_CLIENT_ID;
    const client_secret = process.env.GOOGLE_CLIENT_SECRET;
    const redirect_uri  = process.env.GOOGLE_CALLBACK_URL;

    // Exchange authorization code for tokens
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id,
        client_secret,
        redirect_uri,
        grant_type: "authorization_code",
      }).toString(),
    });

    const tokenData = await tokenResponse.json();

    if (tokenData.error) {
      console.error("[OAUTH] Token exchange failed:", tokenData.error_description || tokenData.error);
      return NextResponse.redirect(new URL("/login?error=token_exchange_failed", request.url));
    }

    const { access_token } = tokenData;

    // Fetch Google profile
    const userinfoResponse = await fetch(
      `https://www.googleapis.com/oauth2/v1/userinfo?alt=json&access_token=${access_token}`
    );
    const profile = await userinfoResponse.json();

    if (!profile.email) {
      return NextResponse.redirect(new URL("/login?error=email_not_provided", request.url));
    }

    await dbConnect();

    let isNewUser = false;

    // 1. Find user by googleId
    let user = await User.findOne({ googleId: profile.id });

    if (!user) {
      // 2. Find by email (link existing account)
      user = await User.findOne({ email: profile.email.toLowerCase() });

      if (user) {
        user.googleId = profile.id;
        if (!user.name && profile.name) user.name = profile.name;
        await user.save();
      } else {
        // 3. Create new user
        isNewUser = true;

        const refCode = (cookieStore.get("closerush_ref_code")?.value || "").trim().toUpperCase();
        let partnerLinkId = null;
        let validRefCode  = null;

        if (refCode) {
          const partner = await PartnerLink.findOne({ code: refCode, status: "ACTIVE" });
          if (partner) {
            partnerLinkId = partner._id;
            validRefCode  = partner.code;
          }
        }

        user = await User.create({
          name:          profile.name || "",
          email:         profile.email.toLowerCase(),
          googleId:      profile.id,
          accountType:   "Individual User",
          address:       "",
          referredByCode: validRefCode  || undefined,
          partnerLinkId:  partnerLinkId || undefined,
        });

        if (partnerLinkId) {
          try {
            await PartnerLink.findByIdAndUpdate(partnerLinkId, {
              $push: {
                signups: {
                  userId:    user._id,
                  name:      user.name,
                  email:     user.email,
                  signedUpAt: new Date(),
                },
              },
            });
          } catch (pErr) {
            console.error("[PARTNER GOOGLE SIGNUP ERROR]:", pErr);
          }
        }
      }
    }

    // ── Account status check ──────────────────────────────────────────
    if (user.status === "INACTIVE") {
      return NextResponse.redirect(
        new URL("/login?error=account_disabled", request.url)
      );
    }
    // ─────────────────────────────────────────────────────────────────

    // Issue JWT
    const token = signToken(
      { userId: user._id, email: user.email },
      { expiresIn: process.env.JWT_EXPIRES_IN || "7d" }
    );

    const redirectUrl = new URL(
      isNewUser || !user.mobile ? "/onboarding" : "/shop",
      request.url
    );
    const response = NextResponse.redirect(redirectUrl);

    // Set auth cookie
    response.cookies.set("token", token, {
      httpOnly: true,
      secure:   process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge:   7 * 24 * 60 * 60,
      path:     "/",
    });

    // Clear the now-consumed CSRF state cookie (single-use)
    response.cookies.set("oauth_state", "", {
      httpOnly: true,
      secure:   process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge:   0,
      path:     "/",
    });

    return response;
  } catch (err) {
    console.error("[OAUTH] Callback error:", err.message);
    return NextResponse.redirect(new URL("/login?error=callback_internal_error", request.url));
  }
}
