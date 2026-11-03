import InvoiceCounter from "@/models/InvoiceCounter";

export async function nextInvoiceNumber(issuedAt = new Date()) {
  const date = new Date(issuedAt);
  const yyyy = date.getUTCFullYear();
  const key = `order-invoice:${yyyy}`;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const counter = await InvoiceCounter.findOneAndUpdate(
        { key },
        { $inc: { sequence: 1 }, $setOnInsert: { key } },
        { new: true, upsert: true, setDefaultsOnInsert: true }
      );
      return `CR-${yyyy}-${String(counter.sequence).padStart(6, "0")}`;
    } catch (error) {
      if (error?.code !== 11000 || attempt === 1) throw error;
    }
  }
}

export function buildInvoiceSnapshot(order, invoiceNumber, issuedAt = new Date()) {
  const subtotal = Number(order.calculatedRent ?? order.finalPrice ?? 0);
  const discount = Number(order.discount ?? 0);
  const taxableAmount = Math.max(0, subtotal - discount);
  const gst = Number(order.gst ?? 0);
  const deposit = Number(order.depositCharged ?? 0);
  const total = Number(order.totalAmount ?? order.finalPrice ?? taxableAmount + deposit);

  return {
    number: invoiceNumber,
    issuedAt,
    currency: "INR",
    description: `${order.bundleName || "ClosetRush order"}${order.duration ? ` — ${order.duration}` : ""}`,
    subtotal,
    discount,
    taxableAmount,
    gst,
    deposit,
    total,
  };
}

export async function createInvoicedOrder(OrderModel, orderData) {
  const issuedAt = new Date();
  const invoiceNumber = await nextInvoiceNumber(issuedAt);
  return OrderModel.create({
    ...orderData,
    invoiceNumber,
    invoice: buildInvoiceSnapshot(orderData, invoiceNumber, issuedAt),
  });
}
