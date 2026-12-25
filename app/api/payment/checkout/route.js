/**
 * POST /api/payment/checkout
 *
 * Step 1 of the D2C checkout flow.
 *
 * Receives a cart of product IDs/sizes/quantities plus delivery details
 * and an optional coupon code from an authenticated customer.
 *
 * Actions:
 *   1. Authenticates the user via JWT cookie.
 *   2. Validates every line item against the server-authoritative price catalogue.
 *   3. Validates the coupon server-side (if provided).
 *   4. Computes subtotal, discount, and final total entirely on the server.
 *      Client-supplied prices are NEVER used.
 *   5. Persists a Checkout document (status: PENDING) binding user, items, and amounts.
 *   6. Creates a Razorpay order for the computed totalPaise.
 *   7. Updates the Checkout to status: AWAITING with the Razorpay order ID.
 *   8. Returns { checkoutId, razorpayOrderId, amount, currency, keyId, user } to the client.
 *
 * The client must NOT pass a price or total — only product IDs, sizes, and quantities.
 *
 * Existing rental /api/payment/create-order route is NOT modified.
 */

import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { verifyToken } from "@/lib/jwt";
import { validateAndPriceCart } from "@/lib/productPrices";
import { validateCouponServerSide } from "@/lib/couponValidation";
import dbConnect from "@/lib/db";
import User from "@/models/User";
import Checkout from "@/models/Checkout";
import Razorpay from "razorpay";

export async function POST(request) {
  try {
    // ── 1. Authenticate ───────────────────────────────────────
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;
    if (!token) {
      return NextResponse.json({ error: "Please log in to continue." }, { status: 401 });
    }

    let decoded;
    try {
      decoded = verifyToken(token);
    } catch {
      return NextResponse.json({ error: "Session expired. Please log in again." }, { status: 401 });
    }

    // ── 2. Parse and validate request body ───────────────────
    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }

    const {
      items,          // [{ productId, sizeId, qty }]
      couponCode,     // optional string
      deliveryName,
      deliveryPhone,
      deliveryEmail,
      deliveryAddress,
      isBuyNow = false,
    } = body;

    if (!deliveryName?.trim() || !deliveryPhone?.trim() || !deliveryEmail?.trim() || !deliveryAddress?.trim()) {
      return NextResponse.json({ error: "Complete delivery details are required." }, { status: 400 });
    }

    if (!/^[6-9]\d{9}$/.test(deliveryPhone.trim())) {
      return NextResponse.json({ error: "Enter a valid 10-digit Indian mobile number." }, { status: 400 });
    }

    // ── 3. Server-side product validation and pricing ─────────
    // Client-supplied prices are ignored. All totals computed here.
    const cartResult = validateAndPriceCart(items);
    if (!cartResult.ok) {
      return NextResponse.json({ error: cartResult.error }, { status: 400 });
    }
    const { lineItems, subtotalPaise } = cartResult;

    // ── 4. Coupon validation ─────────────────────────────────
    await dbConnect();
    const user = await User.findById(decoded.userId);
    if (!user) {
      return NextResponse.json({ error: "User account not found." }, { status: 404 });
    }

    const unresolvedCheckout = await Checkout.findOne({
      userId: user._id.toString(),
      status: { $in: ["AWAITING", "PROCESSING", "RECONCILIATION_REQUIRED"] },
    }).sort({ createdAt: -1 }).select("_id status razorpayOrderId").lean();
    if (unresolvedCheckout) {
      // Surface the checkoutId so the client can call /api/payment/recover,
      // which will determine whether the existing order is resumable or expired.
      return NextResponse.json({
        error: "A previous payment needs to be recovered before starting another checkout.",
        checkoutId: unresolvedCheckout._id.toString(),
        status:     unresolvedCheckout.status,
        code:       "PAYMENT_RECOVERY_REQUIRED",
      }, { status: 409 });
    }

    const subtotalRupees = subtotalPaise / 100;
    let discountRupees = 0;

    if (couponCode?.trim()) {
      const couponRes = await validateCouponServerSide(
        couponCode.trim(),
        subtotalRupees,
        user.accountType
      );
      if (!couponRes.valid) {
        return NextResponse.json({ error: couponRes.error || "Invalid coupon code." }, { status: 400 });
      }
      discountRupees = couponRes.discount;
    }

    // ── 5. Compute final total ────────────────────────────────
    // No shipping charges for now — documented as ₹0 (free shipping).
    const shippingRupees  = 0;
    const totalRupees     = Math.max(1, subtotalRupees - discountRupees + shippingRupees);
    const totalPaise      = Math.round(totalRupees * 100);

    if (totalPaise < 100) {
      // Razorpay minimum is ₹1
      return NextResponse.json({ error: "Order total is too low. Minimum order is ₹1." }, { status: 400 });
    }

    // ── 6. Persist Checkout record (status: PENDING) ──────────
    // This binds the user and server-computed amounts BEFORE creating the
    // Razorpay order. Verification will read from this record, not from the browser.
    const checkout = await Checkout.create({
      userId:          user._id.toString(),
      lineItems:       lineItems.map(({ productId, productName, collection, sizeId, qty, unitPriceRupees, lineTotalRupees }) =>
                         ({ productId, productName, collection, sizeId, qty, unitPriceRupees, lineTotalRupees })),
      couponCode:      couponCode?.trim().toUpperCase() || null,
      discountRupees,
      subtotalRupees,
      totalRupees,
      shippingRupees,
      totalPaise,
      currency:        "INR",
      deliveryName:    deliveryName.trim(),
      deliveryPhone:   deliveryPhone.trim(),
      deliveryEmail:   deliveryEmail.trim().toLowerCase(),
      deliveryAddress: deliveryAddress.trim(),
      isBuyNow:        Boolean(isBuyNow),
      status:          "PENDING",
      expiresAt:       new Date(Date.now() + 30 * 60 * 1000),
    });

    // ── 7. Create Razorpay order ───────────────────────────────
    const key_id     = process.env.RAZORPAY_KEY_ID;
    const key_secret = process.env.RAZORPAY_KEY_SECRET;

    if (!key_id || !key_secret) {
      // Mark checkout as failed so it isn't left dangling
      await Checkout.findByIdAndUpdate(checkout._id, { status: "FAILED" });
      return NextResponse.json(
        { error: "Payment gateway is not configured. Please contact support." },
        { status: 500 }
      );
    }

    const razorpay = new Razorpay({ key_id, key_secret });

    let rzpOrder;
    try {
      rzpOrder = await razorpay.orders.create({
        amount:   totalPaise,
        currency: "INR",
        receipt:  `chk_${checkout._id.toString().slice(-8)}_${Date.now().toString().slice(-6)}`,
        notes: {
          checkoutId: checkout._id.toString(),
          userId:     user._id.toString(),
        },
      });
    } catch (rzpErr) {
      await Checkout.findByIdAndUpdate(checkout._id, { status: "FAILED" });
      console.error("[CHECKOUT] Razorpay order creation failed:", rzpErr?.error?.description || rzpErr.message);
      return NextResponse.json(
        { error: "Payment gateway order creation failed. Please try again." },
        { status: 502 }
      );
    }

    if (
      typeof rzpOrder.id !== "string" ||
      rzpOrder.amount !== totalPaise ||
      rzpOrder.currency !== "INR"
    ) {
      await Checkout.findByIdAndUpdate(checkout._id, {
        $set: {
          status: "RECONCILIATION_REQUIRED",
          razorpayOrderId: rzpOrder.id || null,
        },
        $unset: { expiresAt: 1 },
      });
      return NextResponse.json({
        error: "The payment gateway order does not match the server-calculated total. Contact support before retrying.",
        code: "PAYMENT_RECONCILIATION_REQUIRED",
      }, { status: 502 });
    }

    // ── 8. Bind Razorpay order to Checkout record ─────────────
    await Checkout.findByIdAndUpdate(checkout._id, {
      $set: { razorpayOrderId: rzpOrder.id, status: "AWAITING" },
      $unset: { expiresAt: 1 },
    });

    // ── 9. Return to client ───────────────────────────────────
    return NextResponse.json({
      success:        true,
      checkoutId:     checkout._id.toString(),
      razorpayOrderId: rzpOrder.id,
      amount:         rzpOrder.amount,     // paise
      currency:       rzpOrder.currency,
      keyId:          key_id,
      user: {
        name:   user.name,
        email:  user.email,
        mobile: user.mobile || deliveryPhone.trim(),
      },
    });

  } catch (error) {
    console.error("[CHECKOUT] Create-checkout error:", error);
    return NextResponse.json(
      { error: "An error occurred while preparing your order. Please try again." },
      { status: 500 }
    );
  }
}
