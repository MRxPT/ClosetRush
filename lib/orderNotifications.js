import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import BrandSettings from "@/models/BrandSettings";
import Order from "@/models/Order";
import OrderNotification from "@/models/OrderNotification";
import {
  sendD2COrderConfirmationEmail,
  sendNewOrderEmailToAdmin,
} from "@/lib/mailer";

const CUSTOMER_CONFIRMATION = "CUSTOMER_ORDER_CONFIRMATION";
const ADMIN_NEW_ORDER = "ADMIN_NEW_ORDER";
const MAX_ATTEMPTS = 5;
const RETRY_DELAYS_MINUTES = [1, 5, 30, 120];
const PROCESSING_LEASE_MS = 15 * 60 * 1000;
const BATCH_LIMIT = 25;

function createDeliveryError(code) {
  const error = new Error("Order notification could not be delivered.");
  error.code = code;
  return error;
}

function failureReason(error) {
  const allowedCodes = new Set([
    "SMTP_CONFIG_MISSING",
    "ADMIN_RECIPIENT_MISSING",
    "RECIPIENT_INVALID",
    "ORDER_NOT_ELIGIBLE",
    "ECONNECTION",
    "ECONNREFUSED",
    "ETIMEDOUT",
    "ESOCKET",
    "EAUTH",
  ]);
  return allowedCodes.has(error?.code)
    ? `Delivery failed (${error.code})`
    : "Delivery failed";
}

function isValidEmail(value) {
  return typeof value === "string" &&
    /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(value);
}

function getApplicationBaseUrl() {
  const configuredUrl = process.env.NEXT_PUBLIC_APP_URL ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    "https://closetrush.in";
  let url;
  try {
    url = new URL(configuredUrl);
  } catch {
    throw createDeliveryError("INVALID_APP_URL");
  }
  if (!["http:", "https:"].includes(url.protocol)) {
    throw createDeliveryError("INVALID_APP_URL");
  }
  return url.origin;
}

function getNotificationRecipients(settings) {
  const configured = process.env.ORDER_NOTIFICATION_EMAIL?.trim();
  const recipientList = configured
    ? configured.split(/[;,]/).map((email) => email.trim()).filter(Boolean)
    : [settings?.contactEmail].filter(Boolean);

  if (!recipientList.length) {
    throw createDeliveryError("ADMIN_RECIPIENT_MISSING");
  }
  if (recipientList.some((email) => !isValidEmail(email))) {
    throw createDeliveryError("RECIPIENT_INVALID");
  }
  return recipientList;
}

async function claimNotification(notificationId, now = new Date()) {
  const staleProcessingBefore = new Date(now.getTime() - PROCESSING_LEASE_MS);
  const processingToken = randomUUID();
  return OrderNotification.findOneAndUpdate(
    {
      _id: notificationId,
      attempts: { $lt: MAX_ATTEMPTS },
      $or: [
        { status: "PENDING" },
        { status: "FAILED", nextRetryAt: { $lte: now } },
        { status: "PROCESSING", processingAt: { $lte: staleProcessingBefore } },
      ],
    },
    {
      $set: {
        status: "PROCESSING",
        lastAttemptAt: now,
        processingAt: now,
        processingToken,
        nextRetryAt: null,
        failureReason: null,
      },
      $inc: { attempts: 1 },
    },
    { new: true }
  ).lean();
}

async function deliverNotification(notification) {
  const order = await Order.findById(notification.orderId).lean();
  if (!order || order.orderType !== "BUY" || order.paymentStatus !== "CAPTURED") {
    throw createDeliveryError("ORDER_NOT_ELIGIBLE");
  }

  const baseUrl = getApplicationBaseUrl();
  if (notification.type === CUSTOMER_CONFIRMATION) {
    if (!isValidEmail(order.email)) {
      throw createDeliveryError("RECIPIENT_INVALID");
    }
    return sendD2COrderConfirmationEmail(order.email, order, {
      orderUrl: `${baseUrl}/dashboard`,
      invoiceUrl: `${baseUrl}/api/user/quote/pdf?orderId=${encodeURIComponent(order.bundleOrderId)}`,
    });
  }

  if (notification.type === ADMIN_NEW_ORDER) {
    const settings = await BrandSettings.findOne().select("contactEmail").lean();
    const recipients = getNotificationRecipients(settings);
    return sendNewOrderEmailToAdmin(
      recipients.join(", "),
      order,
      `${baseUrl}/admin`
    );
  }

  throw createDeliveryError("ORDER_NOT_ELIGIBLE");
}

async function processNotification(notificationId) {
  const notification = await claimNotification(notificationId);
  if (!notification) return null;

  try {
    const info = await deliverNotification(notification);
    await OrderNotification.updateOne(
      {
        _id: notification._id,
        status: "PROCESSING",
        processingToken: notification.processingToken,
      },
      {
        $set: {
          status: "SENT",
          sentAt: new Date(),
          messageId: info?.messageId || null,
          processingAt: null,
          processingToken: null,
          nextRetryAt: null,
          failureReason: null,
        },
      }
    );
    return { status: "SENT", type: notification.type };
  } catch (error) {
    const attempt = notification.attempts;
    const nextRetryAt = attempt < MAX_ATTEMPTS
      ? new Date(Date.now() + RETRY_DELAYS_MINUTES[attempt - 1] * 60 * 1000)
      : null;
    await OrderNotification.updateOne(
      {
        _id: notification._id,
        status: "PROCESSING",
        processingToken: notification.processingToken,
      },
      {
        $set: {
          status: "FAILED",
          processingAt: null,
          processingToken: null,
          nextRetryAt,
          failureReason: failureReason(error),
        },
      }
    );
    console.error(
      `[ORDER-NOTIFICATION] ${notification.type} delivery failed (attempt ${attempt}; ${failureReason(error)}).`
    );
    return { status: "FAILED", type: notification.type };
  }
}

export async function enqueueOrderNotifications(order, session) {
  const notifications = [CUSTOMER_CONFIRMATION, ADMIN_NEW_ORDER].map((type) => ({
    updateOne: {
      filter: { orderId: order._id, type },
      update: {
        $setOnInsert: {
          orderId: order._id,
          orderRef: order.bundleOrderId,
          type,
          status: "PENDING",
          attempts: 0,
        },
      },
      upsert: true,
    },
  }));
  await OrderNotification.bulkWrite(notifications, { session, ordered: true });
}

export async function processOrderNotificationsForOrder(orderId) {
  const notifications = await OrderNotification.find({
    orderId: new mongoose.Types.ObjectId(orderId),
  }).select("_id").lean();
  const results = [];
  for (const notification of notifications) {
    const result = await processNotification(notification._id);
    if (result) results.push(result);
  }
  return results;
}

export async function processPendingOrderNotifications() {
  const now = new Date();
  const staleProcessingBefore = new Date(now.getTime() - PROCESSING_LEASE_MS);
  await OrderNotification.updateMany(
    {
      status: "PROCESSING",
      processingAt: { $lte: staleProcessingBefore },
      attempts: { $gte: MAX_ATTEMPTS },
    },
    {
      $set: {
        status: "FAILED",
        processingAt: null,
        processingToken: null,
        nextRetryAt: null,
        failureReason: "Delivery attempt limit reached after abandoned processing",
      }
    }
  );

  const pending = await OrderNotification.find({
    attempts: { $lt: MAX_ATTEMPTS },
    $or: [
      { status: "PENDING" },
      { status: "FAILED", nextRetryAt: { $lte: now } },
      { status: "PROCESSING", processingAt: { $lte: staleProcessingBefore } },
    ],
  })
    .sort({ createdAt: 1 })
    .limit(BATCH_LIMIT)
    .select("_id")
    .lean();

  const results = [];
  for (const notification of pending) {
    const result = await processNotification(notification._id);
    if (result) results.push(result);
  }
  return results;
}
