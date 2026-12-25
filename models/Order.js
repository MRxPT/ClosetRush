import mongoose from "mongoose";

const OrderSchema = new mongoose.Schema(
  {
    bundleOrderId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    invoiceNumber: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
      immutable: true,
    },
    invoice: {
      number: { type: String, trim: true },
      issuedAt: { type: Date },
      currency: { type: String, default: "INR" },
      description: { type: String, trim: true },
      subtotal: { type: Number },
      discount: { type: Number, default: 0 },
      taxableAmount: { type: Number },
      gst: { type: Number, default: 0 },
      deposit: { type: Number, default: 0 },
      total: { type: Number },
    },
    userId: {
      type: String,
      trim: true,
    },
    userName: {
      type: String,
      trim: true,
    },
    phone: {
      type: String,
      trim: true,
    },
    email: {
      type: String,
      trim: true,
    },
    bundleName: {
      type: String,
      required: true,
      trim: true,
    },
    duration: {
      type: String,
      default: "—",
    },
    finalPrice: {
      type: Number,
      required: true,
    },
    planId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Plan',
    },
    durationMonths: {
      type: Number,
    },
    calculatedRent: {
      type: Number,
    },
    depositCharged: {
      type: Number,
    },
    gst: {
      type: Number,
      default: 0,
    },
    depositStatus: {
      type: String,
      default: "PENDING",
    },
    subscriptionStatus: {
      type: String,
      default: "PENDING",
    },
    totalAmount: {
      type: Number,
    },
    wmsBundleId: {
      type: String,
      trim: true,
    },
    dispatchedAt: {
      type: Date,
    },
    dispatchStatus: {
      type: String,
      default: "DISPATCHED",
    },
    couponCode: {
      type: String,
      default: null,
      trim: true,
    },
    discount: {
      type: Number,
      default: 0,
    },
    status: {
      type: String,
      enum: ["ACTIVE", "CANCELLED", "PENDING", "DELIVERED", "EXPIRED"],
      default: "ACTIVE",
    },
    swapCycle: {
      type: String,
      default: "Monthly Swap",
    },
    paymentStyle: {
      type: String,
      default: "Monthly",
    },
    orderCategory: {
      type: String,
      enum: ["B2C", "B2B"],
      default: "B2C",
    },
    frequency: {
      type: String,
      enum: ["ALL_AT_ONCE", "WEEKLY_SWAP", "MONTHLY_SWAP"],
      default: "ALL_AT_ONCE",
    },
    agreementSignedAt: {
      type: Date,
    },
    agreementSignedBy: {
      type: String,
      trim: true,
    },
    orderType: {
      type: String,
      enum: ["RENT", "BUY"],
      default: "RENT",
    },
    itemTier: {
      type: String,
      enum: ["BASIC", "PREMIUM"],
      default: "BASIC",
    },
    startDate: {
      type: Date,
      default: Date.now,
    },
    endDate: {
      type: Date,
    },
    deliveryAddress: {
      type: String,
      trim: true,
    },
    razorpayPaymentId: {
      type: String,
      trim: true,
    },
    razorpayOrderId: {
      type: String,
      trim: true,
    },
    // ── D2C fields (additive — existing rental orders default to [] / null) ──
    /** Reference to the Checkout record that generated this Order */
    checkoutId: {
      type: String,
      default: null,
      trim: true,
    },
    /** Individual product line items for direct-sale orders */
    lineItems: {
      type: [
        {
          productId:       { type: String, trim: true },
          productName:     { type: String, trim: true },
          collection:      { type: String, trim: true },
          sizeId:          { type: String, trim: true },
          qty:             { type: Number, min: 1 },
          unitPriceRupees: { type: Number },
          lineTotalRupees: { type: Number },
          _id:             false,
        },
      ],
      default: [],
    },
    /** Subtotal before discounts (D2C) */
    subtotalRupees: { type: Number, default: null },
    /** Shipping charge in rupees (0 = free) */
    shippingRupees: { type: Number, default: 0 },
    /** Currency — always INR */
    currency: { type: String, default: "INR", enum: ["INR"] },
    /** Payment capture status from Razorpay */
    paymentStatus: {
      type: String,
      enum: ["PENDING", "CAPTURED", "AUTHORIZED", "FAILED"],
      default: "PENDING",
    },
    paymentMethod: {
      type: String,
      trim: true,
    },
    lastSwapDate: {
      type: Date,
    },
    swapCount: {
      type: Number,
      default: 0,
    },
    referredByCode: {
      type: String,
      trim: true,
      uppercase: true,
    },
    partnerLinkId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "PartnerLink",
    },
  },
  { timestamps: true }
);

export default mongoose.models.Order || mongoose.model("Order", OrderSchema);
