import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { signToken } from "@/lib/jwt";
import dbConnect from "@/lib/db";
import User from "@/models/User";
import Otp from "@/models/Otp";
import { rateLimit, getClientIp, RATE_LIMITS } from "@/lib/rateLimiter";

export async function POST(request) {
  // Rate limit: 10 OTP verify attempts per 5 minutes per IP
  const ip = getClientIp(request);
  const rl = rateLimit(ip, "otp_verify", RATE_LIMITS.otp_verify);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many verification attempts. Please wait before trying again." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSecs) } }
    );
  }

  try {
    await dbConnect();
    const { email, mobile, emailOrMobile, code } = await request.json();

    let target = emailOrMobile || email || mobile;
    if (!target || !code) {
      return NextResponse.json(
        { error: "Credentials and verification code are required." },
        { status: 400 }
      );
    }
    target = target.trim().toLowerCase();

    // Atomic single-use: findOneAndDelete atomically removes the OTP record
    // so concurrent requests cannot both succeed with the same code.
    const otpRecord = await Otp.findOneAndDelete({
      emailOrMobile: target,
      code: code.trim(),
      purpose: "login",
    });

    if (!otpRecord) {
      return NextResponse.json(
        { error: "Invalid or expired verification code." },
        { status: 400 }
      );
    }

    // Find the corresponding user
    let query = {};
    if (target.includes("@")) {
      query = { email: target };
    } else {
      query = { mobile: target };
    }

    const user = await User.findOne(query);
    if (!user) {
      return NextResponse.json(
        { error: "User account no longer exists." },
        { status: 404 }
      );
    }

    // Block inactive accounts
    if (user.status === "INACTIVE") {
      return NextResponse.json(
        { error: "This account has been disabled. Please contact support." },
        { status: 403 }
      );
    }
    // OTP already deleted by findOneAndDelete above — no second delete needed

    // Generate JWT token
    const token = signToken(
      { userId: user._id, email: user.email },
      { expiresIn: process.env.JWT_EXPIRES_IN || "7d" }
    );

    // Set HTTP-Only Cookie
    const cookieStore = await cookies();
    cookieStore.set("token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60, // 7 days in seconds
      path: "/",
    });

    return NextResponse.json(
      {
        message: "Logged in successfully",
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          mobile: user.mobile,
          address: user.address,
          accountType: user.accountType,
          role: user.role || "user",
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("OTP Verify Login Error:", error);
    return NextResponse.json(
      { error: "Internal Server Error occurred during OTP verification." },
      { status: 500 }
    );
  }
}
