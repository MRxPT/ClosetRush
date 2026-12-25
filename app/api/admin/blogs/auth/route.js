/**
 * Blog Admin Auth Route
 *
 * Security changes from original:
 *   - POST (password-based blog login) has been removed.
 *     Blog management requires a standard admin account. Log in at /login.
 *   - GET (session check) is retained — returns whether the current user
 *     is authorized for blog management via verifyBlogAdmin().
 *   - DELETE (logout) is retained — clears the blog_admin_token cookie.
 */
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { verifyBlogAdmin, BLOG_ADMIN_COOKIE } from "@/lib/blogAuth";

/** POST — Disabled: password-based blog login removed. */
export async function POST() {
  return NextResponse.json(
    {
      success: false,
      error:
        "Password-based blog admin login has been removed. Please log in with your admin account at /login.",
    },
    { status: 410 }
  );
}

/** GET — Session check: is the current user authorized to manage the blog? */
export async function GET() {
  try {
    const auth = await verifyBlogAdmin();
    if (!auth) {
      return NextResponse.json({ authenticated: false }, { status: 200 });
    }
    return NextResponse.json({
      authenticated: true,
      role: auth.role,
      method: auth.method,
    });
  } catch (error) {
    console.error("Blog Admin Auth Check Error:", error);
    return NextResponse.json({ authenticated: false }, { status: 200 });
  }
}

/** DELETE — Logout: clear the blog_admin_token cookie. */
export async function DELETE() {
  try {
    const cookieStore = await cookies();
    cookieStore.delete(BLOG_ADMIN_COOKIE);
    return NextResponse.json({
      success: true,
      message: "Logged out from Blog Admin successfully.",
    });
  } catch (error) {
    console.error("Blog Admin Logout Error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to log out." },
      { status: 500 }
    );
  }
}
