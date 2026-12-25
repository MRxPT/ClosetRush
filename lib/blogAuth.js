/**
 * Blog Admin Authorization
 *
 * Security changes from original:
 *   - Removed: getBlogAdminPassword() hardcoded fallback "closetrush@admin2026"
 *   - Removed: x-admin-password header authentication path (plaintext password in HTTP header)
 *   - Removed: 30-day blog_admin_token cookie issued on plain-password match
 *   - Retained: Standard admin JWT session check via verifyAdmin()
 *   - Retained: blog_admin_token cookie verification (tokens already issued remain valid
 *               until they expire; new ones are only issued via the standard admin session)
 *
 * To manage the blog, log in as an admin user at /login.
 * The /api/admin/blogs/auth POST endpoint is preserved for logout only.
 */

import { cookies } from "next/headers";
import { verifyToken } from "@/lib/jwt";
import { verifyAdmin } from "@/lib/adminAuth";

export const BLOG_ADMIN_COOKIE = "blog_admin_token";

/**
 * Verifies if the current request is authorized for blog admin operations.
 *
 * Authorization methods (in priority order):
 *   1. Standard admin JWT session (role === "admin" in database)
 *   2. blog_admin_token cookie (issued by a previous authenticated session)
 *
 * The x-admin-password header path has been removed.
 */
export async function verifyBlogAdmin() {
  try {
    // 1. Primary: check standard site admin user session
    const standardAdmin = await verifyAdmin();
    if (standardAdmin) {
      return { authorized: true, role: "admin", user: standardAdmin, method: "admin_user" };
    }

    // 2. Fallback: check existing blog_admin_token cookie
    //    (supports admins who have an active blog session token from before this change)
    const cookieStore = await cookies();
    const blogToken = cookieStore.get(BLOG_ADMIN_COOKIE)?.value;
    if (blogToken) {
      try {
        const decoded = verifyToken(blogToken);
        if (decoded && (decoded.role === "blog_admin" || decoded.role === "admin")) {
          return { authorized: true, role: "blog_admin", method: "cookie_token" };
        }
      } catch {
        // Token invalid or expired — fall through to unauthorized
      }
    }

    return null;
  } catch (error) {
    console.error("verifyBlogAdmin error:", error);
    return null;
  }
}
