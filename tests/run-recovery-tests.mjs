// Pure-logic regression tests for the checkout deadlock fix.
// No imports, no network, no DB. Run with: node tests/run-recovery-tests.mjs

let passed = 0, failed = 0;

function expect(val) {
  return {
    toBe:          (exp) => { if (val !== exp) throw new Error(`Expected ${JSON.stringify(exp)}, got ${JSON.stringify(val)}`); },
    toBeUndefined: ()    => { if (val !== undefined) throw new Error(`Expected undefined, got ${JSON.stringify(val)}`); },
    toBeTruthy:    ()    => { if (!val) throw new Error(`Expected truthy, got ${JSON.stringify(val)}`); },
    toHaveLength:  (n)   => { if (!val || val.length !== n) throw new Error(`Expected length ${n}, got ${val?.length}`); },
  };
}

function test(name, fn) {
  try { fn(); console.log(`  ✓  ${name}`); passed++; }
  catch(e) { console.log(`  ✗  ${name}\n       ${e.message}`); failed++; }
}

// ── Simulated recover route decision tree ─────────────────────────────────────
// Mirrors the exact logic in the fixed app/api/payment/recover/route.js
let checkoutUpdates = [];

function simulateRecover({ checkout, gatewayOrder, payments, existingOrderId = null }) {
  // returnExistingOrder path
  if (existingOrderId) {
    return { status: 200, body: { success: true, recovered: true, duplicate: true, orderId: existingOrderId } };
  }

  if (!checkout.razorpayOrderId) {
    return { status: 409, body: { code: "PAYMENT_RECONCILIATION_REQUIRED" } };
  }

  const captured = payments.filter(p => p.status === "captured");
  const allFailed = payments.length > 0 && payments.every(p => p.status === "failed");

  if (captured.length > 1) {
    return { status: 409, body: { code: "PAYMENT_RECONCILIATION_REQUIRED" } };
  }

  if (captured.length === 1) {
    return { status: 200, body: { success: true, recovered: true } };
  }

  if (allFailed) {
    checkoutUpdates.push({ $set: { status: "FAILED" } });
    return { status: 200, body: { success: true, recovered: false, retryAllowed: true } };
  }

  // NEW: open gateway order (unpaid, still resumable)
  if (gatewayOrder.status === "created") {
    if (gatewayOrder.amount !== checkout.totalPaise || gatewayOrder.currency !== checkout.currency) {
      return { status: 409, body: { code: "PAYMENT_RECONCILIATION_REQUIRED" } };
    }
    return {
      status: 200,
      body: {
        success: true, recovered: false, resumable: true,
        checkoutId:      checkout._id,
        razorpayOrderId: checkout.razorpayOrderId,
        amount:          checkout.totalPaise,
        currency:        checkout.currency,
        keyId:           "rzp_test_key",
        totalRupees:     checkout.totalRupees,
        lineItems:       checkout.lineItems.map(i => ({
          productName: i.productName, sizeId: i.sizeId,
          qty: i.qty, lineTotal: i.lineTotalRupees,
        })),
        deliveryAddress: checkout.deliveryAddress,
        deliveryName:    checkout.deliveryName,
        user: {
          name:   checkout.deliveryName,
          email:  checkout.deliveryEmail,
          mobile: checkout.deliveryPhone,
        },
      },
    };
  }

  // NEW: expired/closed → safely mark FAILED
  if (gatewayOrder.status === "expired" || gatewayOrder.status === "closed") {
    checkoutUpdates.push({ $set: { status: "FAILED" } });
    return { status: 200, body: { success: true, recovered: false, retryAllowed: true } };
  }

  // Fallback: genuinely ambiguous (e.g. "attempted" with live payment)
  return { status: 202, body: { success: true, recovered: false, pending: true } };
}

function makeCheckout(ov = {}) {
  return {
    _id: "chk001", userId: "u1", razorpayOrderId: "order_rzp_001",
    status: "AWAITING", totalPaise: 129900, totalRupees: 1299, currency: "INR",
    deliveryName: "Test User", deliveryPhone: "9876543210",
    deliveryEmail: "test@example.com", deliveryAddress: "1 Test Lane, Delhi",
    lineItems: [{ productName: "Classic Set", sizeId: "queen", qty: 1, lineTotalRupees: 1299, unitPriceRupees: 1299 }],
    ...ov,
  };
}

function gw(status, amount = 129900) {
  return { id: "order_rzp_001", amount, currency: "INR", status };
}

// ── Tests ─────────────────────────────────────────────────────────────────────
console.log("\nPayment Recovery — Regression Tests\n");

checkoutUpdates = [];
test("1. AWAITING + gateway 'created' → resumable:true with full details", () => {
  const r = simulateRecover({ checkout: makeCheckout(), gatewayOrder: gw("created"), payments: [] });
  expect(r.status).toBe(200);
  expect(r.body.resumable).toBe(true);
  expect(r.body.recovered).toBe(false);
  expect(r.body.checkoutId).toBe("chk001");
  expect(r.body.amount).toBe(129900);
  expect(r.body.totalRupees).toBe(1299);
  expect(r.body.lineItems).toHaveLength(1);
  expect(r.body.lineItems[0].productName).toBe("Classic Set");
  expect(r.body.user.email).toBe("test@example.com");
  expect(checkoutUpdates.some(u => u.$set?.status === "FAILED")).toBe(false);
});

checkoutUpdates = [];
test("2. AWAITING + gateway 'expired' → marks FAILED + retryAllowed:true", () => {
  const r = simulateRecover({ checkout: makeCheckout(), gatewayOrder: gw("expired"), payments: [] });
  expect(r.status).toBe(200);
  expect(r.body.retryAllowed).toBe(true);
  expect(r.body.resumable).toBeUndefined();
  expect(checkoutUpdates.some(u => u.$set?.status === "FAILED")).toBe(true);
});

checkoutUpdates = [];
test("3. AWAITING + gateway 'closed' → marks FAILED + retryAllowed:true", () => {
  const r = simulateRecover({ checkout: makeCheckout(), gatewayOrder: gw("closed"), payments: [] });
  expect(r.status).toBe(200);
  expect(r.body.retryAllowed).toBe(true);
  expect(checkoutUpdates.some(u => u.$set?.status === "FAILED")).toBe(true);
});

checkoutUpdates = [];
test("4. Captured payment → recovered:true (existing path unchanged)", () => {
  const payments = [{ status: "captured", id: "pay_001", amount: 129900, currency: "INR" }];
  const r = simulateRecover({ checkout: makeCheckout(), gatewayOrder: gw("paid"), payments });
  expect(r.body.recovered).toBe(true);
  expect(r.body.resumable).toBeUndefined();
});

checkoutUpdates = [];
test("5. All payments failed → marks FAILED + retryAllowed:true", () => {
  const payments = [{ status: "failed" }, { status: "failed" }];
  const r = simulateRecover({ checkout: makeCheckout(), gatewayOrder: gw("created"), payments });
  expect(r.body.retryAllowed).toBe(true);
  expect(r.body.resumable).toBeUndefined();
  expect(checkoutUpdates.some(u => u.$set?.status === "FAILED")).toBe(true);
});

checkoutUpdates = [];
test("6. Amount mismatch (gateway vs checkout) → 409 RECONCILIATION_REQUIRED", () => {
  const r = simulateRecover({ checkout: makeCheckout({ totalPaise: 129900 }), gatewayOrder: gw("created", 150000), payments: [] });
  expect(r.status).toBe(409);
  expect(r.body.code).toBe("PAYMENT_RECONCILIATION_REQUIRED");
  expect(r.body.resumable).toBeUndefined();
  expect(checkoutUpdates.some(u => u.$set?.status === "FAILED")).toBe(false);
});

checkoutUpdates = [];
test("7. PAID checkout + existing order → duplicate:true (not resumable)", () => {
  const r = simulateRecover({ checkout: makeCheckout({ status: "PAID" }), gatewayOrder: gw("paid"), payments: [], existingOrderId: "BSINPUR-001" });
  expect(r.body.recovered).toBe(true);
  expect(r.body.duplicate).toBe(true);
  expect(r.body.resumable).toBeUndefined();
});

checkoutUpdates = [];
test("8. resumable body has all fields needed for Razorpay prefill", () => {
  const r = simulateRecover({ checkout: makeCheckout(), gatewayOrder: gw("created"), payments: [] });
  expect(r.body.keyId).toBeTruthy();
  expect(r.body.user.name).toBeTruthy();
  expect(r.body.user.email).toBeTruthy();
  expect(r.body.user.mobile).toBeTruthy();
  expect(r.body.razorpayOrderId).toBeTruthy();
  expect(r.body.currency).toBe("INR");
});

checkoutUpdates = [];
test("9. Missing razorpayOrderId → 409 (existing guard unchanged)", () => {
  const r = simulateRecover({ checkout: makeCheckout({ razorpayOrderId: null }), gatewayOrder: gw("created"), payments: [] });
  expect(r.status).toBe(409);
});

checkoutUpdates = [];
test("10. Ambiguous payment state (attempted) → pending:true, no FAILED", () => {
  const r = simulateRecover({ checkout: makeCheckout(), gatewayOrder: gw("attempted"), payments: [] });
  expect(r.body.pending).toBe(true);
  expect(r.body.resumable).toBeUndefined();
  expect(checkoutUpdates.some(u => u.$set?.status === "FAILED")).toBe(false);
});

// ── Summary ───────────────────────────────────────────────────────────────────
console.log(`\n${ passed + failed } tests: ${ passed } passed, ${ failed } failed\n`);
if (failed > 0) process.exit(1);
