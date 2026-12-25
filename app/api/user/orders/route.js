import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { verifyToken } from "@/lib/jwt";
import dbConnect from "@/lib/db";
import User from "@/models/User";
import Order from "@/models/Order";

const PAGE_SIZE = 8;

export async function GET(request) {
  try {
    const token = (await cookies()).get("token")?.value;
    if (!token) {
      return NextResponse.json({ error: "Unauthorized. Please log in." }, { status: 401 });
    }

    let decoded;
    try {
      decoded = verifyToken(token);
    } catch {
      return NextResponse.json({ error: "Invalid session token." }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const requestedPage = Number(searchParams.get("page") || 1);
    const type = (searchParams.get("type") || "BUY").toUpperCase();
    if (!Number.isInteger(requestedPage) || requestedPage < 1 || !["BUY", "RENT"].includes(type)) {
      return NextResponse.json({ error: "Invalid order page or type." }, { status: 400 });
    }

    await dbConnect();
    const user = await User.findById(decoded.userId).select("_id email").lean();
    if (!user) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    const userId = user._id.toString();
    const ownership = {
      $or: [
        { userId },
        { userId: { $in: [null, ""] }, email: user.email },
      ],
    };
    const orderType = type === "BUY" ? "BUY" : { $ne: "BUY" };

    const [orders, statusGroups] = await Promise.all([
      Order.find({ $and: [ownership, { orderType }] })
        .select(
          "bundleOrderId invoiceNumber invoice userName phone email bundleName finalPrice totalAmount calculatedRent discount gst depositCharged status orderType startDate createdAt duration deliveryAddress lineItems subtotalRupees shippingRupees currency paymentStatus dispatchStatus dispatchedAt wmsBundleId"
        )
        .sort({ createdAt: -1, _id: -1 })
        .skip((requestedPage - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
        .lean(),
      Order.aggregate([
        { $match: ownership },
        {
          $group: {
            _id: {
              type: { $ifNull: ["$orderType", "RENT"] },
              status: { $ifNull: ["$status", "PENDING"] },
              dispatchStatus: { $ifNull: ["$dispatchStatus", ""] },
            },
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    const stats = { purchaseOrders: 0, inProgress: 0, delivered: 0, legacyRentalCount: 0 };
    for (const group of statusGroups) {
      if (group._id.type === "BUY") {
        stats.purchaseOrders += group.count;
        if (group._id.status === "DELIVERED" || group._id.dispatchStatus === "DELIVERED") {
          stats.delivered += group.count;
        } else if (!["CANCELLED", "EXPIRED", "RETURNED", "REFUNDED"].includes(group._id.status)) {
          stats.inProgress += group.count;
        }
      } else {
        stats.legacyRentalCount += group.count;
      }
    }

    return NextResponse.json({
      success: true,
      orders,
      page: requestedPage,
      pageSize: PAGE_SIZE,
      total: type === "BUY" ? stats.purchaseOrders : stats.legacyRentalCount,
      totalPages: Math.ceil(
        (type === "BUY" ? stats.purchaseOrders : stats.legacyRentalCount) / PAGE_SIZE
      ),
      stats,
    });
  } catch (error) {
    console.error("Get Customer Orders API Error:", error);
    return NextResponse.json({ error: "Unable to load your orders right now." }, { status: 500 });
  }
}
