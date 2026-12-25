import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { verifyToken } from "@/lib/jwt";
import mongoose from "mongoose";
import Razorpay from "razorpay";
import dbConnect from "@/lib/db";
import Checkout from "@/models/Checkout";
import Order from "@/models/Order";
import { finalizePurchaseCheckout } from "@/lib/finalizePurchaseCheckout";
import { paymentMatchesCheckout } from "@/lib/purchasePaymentValidation";
import { processOrderNotificationsForOrder } from "@/lib/orderNotifications";

async function returnExistingOrder(checkout, userId) {
  const order = await Order.findOne({
    checkoutId: checkout._id.toString(),
    userId: userId.toString(),
    orderType: "BUY",
  }).lean();
  if (!order) return null;

  await Checkout.updateOne(
    { _id: checkout._id, userId: userId.toString() },
    { $set: { status: "PAID", processingAt: null }, $unset: { expiresAt: 1 } }
  );
  try {
    await processOrderNotificationsForOrder(order._id.toString());
  } catch (error) {
    console.error(
      "[PAYMENT-RECOVERY] Notification processing deferred:",
      error?.code || error?.name || "UnknownError"
    );
  }
  return {
    success: true,
    recovered: true,
    duplicate: true,
    orderId: order.bundleOrderId,
    invoice: order.invoiceNumber,
    totalRupees: order.totalAmount ?? order.finalPrice,
    lineItems: (order.lineItems || []).map((item) => ({
      productName: item.productName,
      sizeId: item.sizeId,
      qty: item.qty,
      lineTotal: item.lineTotalRupees,
    })),
    deliveryAddress: order.deliveryAddress,
    userName: order.userName,
  };
}

export async function POST(request) {
  try {
    const token = (await cookies()).get("token")?.value;
    if (!token) {
      return NextResponse.json({ error: "Please log in to continue." }, { status: 401 });
    }

    let decoded;
    try {
      decoded = verifyToken(token);
    } catch {
      return NextResponse.json({ error: "Session expired. Please log in again." }, { status: 401 });
    }

    let checkoutId;
    if (request.headers.get("content-length") !== "0") {
      try {
        const body = await request.json();
        checkoutId = body.checkoutId;
        if (checkoutId && (typeof checkoutId !== "string" || !mongoose.isValidObjectId(checkoutId))) {
          return NextResponse.json({ error: "Invalid checkout identifier." }, { status: 400 });
        }
      } catch {
        return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
      }
    }

    await dbConnect();
   const filter = {
  userId: decoded.userId.toString(),
  status: {
    $in: checkoutId
      ? ["AWAITING", "PROCESSING", "RECONCILIATION_REQUIRED", "PAID"]
      : ["AWAITING", "PROCESSING", "RECONCILIATION_REQUIRED"],
  },
};
    if (checkoutId) filter._id = checkoutId;

    const checkout = await Checkout.findOne(filter).sort({ createdAt: -1 });
    if (!checkout) {
      return NextResponse.json({ success: true, recovered: false, pending: false });
    }

    const existing = await returnExistingOrder(checkout, decoded.userId);
    if (existing) return NextResponse.json(existing);
    if (checkout.status === "PAID") {
      return NextResponse.json({
        error: "Checkout is marked paid but its order is missing. Manual reconciliation is required.",
        code: "PAYMENT_RECONCILIATION_REQUIRED",
      }, { status: 409 });
    }
    if (!checkout.razorpayOrderId) {
      return NextResponse.json({
        error: "The payment order is not available yet. Retry recovery shortly.",
        code: "PAYMENT_RECONCILIATION_REQUIRED",
      }, { status: 409 });
    }

    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) {
      return NextResponse.json({ error: "Payment gateway configuration is missing." }, { status: 500 });
    }

    const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
    let gatewayOrder;
    let paymentResult;
    try {
      [gatewayOrder, paymentResult] = await Promise.all([
        razorpay.orders.fetch(checkout.razorpayOrderId),
        razorpay.orders.fetchPayments(checkout.razorpayOrderId),
      ]);
    } catch (error) {
      console.error("[PAYMENT-RECOVERY] Razorpay fetch failed:", error?.error?.description || error.message);
      return NextResponse.json({
        error: "Payment status is temporarily unavailable. Do not start another checkout; retry recovery.",
        code: "PAYMENT_RECONCILIATION_REQUIRED",
        pending: true,
      }, { status: 502 });
    }

    const payments = Array.isArray(paymentResult?.items) ? paymentResult.items : [];
    const capturedPayments = payments.filter((payment) => payment.status === "captured");
    if (capturedPayments.length > 1) {
      return NextResponse.json({
        error: "Multiple captured payments were found for this checkout. Manual reconciliation is required.",
        code: "PAYMENT_RECONCILIATION_REQUIRED",
      }, { status: 409 });
    }
    const capturedPayment = capturedPayments[0];
    if (capturedPayment) {
      if (!paymentMatchesCheckout(checkout, gatewayOrder, capturedPayment)) {
        return NextResponse.json({
          error: "Captured payment does not match its stored checkout. Manual reconciliation is required.",
          code: "PAYMENT_RECONCILIATION_REQUIRED",
        }, { status: 409 });
      }

      const result = await finalizePurchaseCheckout({
        checkoutId: checkout._id.toString(),
        paymentId: capturedPayment.id,
        paymentMethod: capturedPayment.method,
      });
      if (result.inProgress) {
        return NextResponse.json({
          error: "Payment finalization is in progress. Retry recovery shortly.",
          code: "PAYMENT_RECONCILIATION_REQUIRED",
          pending: true,
        }, { status: 409 });
      }
      return NextResponse.json({ ...result, recovered: true });
    }

    if (payments.length > 0 && payments.every((payment) => payment.status === "failed")) {
      await Checkout.updateOne(
        {
          _id: checkout._id,
          userId: decoded.userId.toString(),
          status: { $in: ["AWAITING", "RECONCILIATION_REQUIRED"] },
        },
        { $set: { status: "FAILED", processingAt: null } }
      );
      return NextResponse.json({ success: true, recovered: false, retryAllowed: true });
    }

    // ── Unpaid but open Razorpay order ────────────────────────────────────
    // gateway.status === "created" means the order exists and is still payable.
    // Return the persisted checkout details so the client can confirm before
    // resuming the existing Razorpay order — no new checkout needed.
    if (gatewayOrder.status === "created") {
      // Verify persisted amounts still match the gateway order (guards against
      // any manual tampering between creation and resume).
      if (
        gatewayOrder.amount !== checkout.totalPaise ||
        gatewayOrder.currency !== checkout.currency ||
        checkout.currency !== "INR"
      ) {
        return NextResponse.json({
          error: "Checkout amounts do not match the payment gateway record. Manual reconciliation is required.",
          code: "PAYMENT_RECONCILIATION_REQUIRED",
        }, { status: 409 });
      }

      return NextResponse.json({
        success:   true,
        recovered: false,
        resumable: true,
        // Persisted checkout details — client must show these for confirmation
        checkoutId:      checkout._id.toString(),
        razorpayOrderId: checkout.razorpayOrderId,
        amount:          checkout.totalPaise,
        currency:        checkout.currency,
        keyId:           keyId,
        totalRupees:     checkout.totalRupees,
        lineItems: checkout.lineItems.map((item) => ({
          productName:    item.productName,
          sizeId:         item.sizeId,
          qty:            item.qty,
          lineTotal:      item.lineTotalRupees,
        })),
        deliveryAddress: checkout.deliveryAddress,
        deliveryName:    checkout.deliveryName,
        // User object for Razorpay prefill — fetched from DB, not client
        user: {
          name:   checkout.deliveryName,
          email:  checkout.deliveryEmail,
          mobile: checkout.deliveryPhone,
        },
      });
    }

    // ── Expired / closed Razorpay order (never paid) ──────────────────────
    // The order window passed. It is safe to mark FAILED and allow a fresh checkout.
    if (gatewayOrder.status === "expired" || gatewayOrder.status === "closed") {
      await Checkout.updateOne(
        {
          _id: checkout._id,
          userId: decoded.userId.toString(),
          status: { $in: ["AWAITING", "RECONCILIATION_REQUIRED"] },
        },
        { $set: { status: "FAILED", processingAt: null } }
      );
      return NextResponse.json({ success: true, recovered: false, retryAllowed: true });
    }

    return NextResponse.json({
      success: true,
      recovered: false,
      pending: true,
      message: "No captured payment is visible yet. Another payment is blocked until this checkout is reconciled.",
    }, { status: 202 });
  } catch (error) {
    console.error("[PAYMENT-RECOVERY] Recovery error:", error);
    return NextResponse.json({
      error: "Payment recovery could not be completed. Retry recovery before starting another payment.",
      code: "PAYMENT_RECONCILIATION_REQUIRED",
    }, { status: 500 });
  }
}
