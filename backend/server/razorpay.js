import crypto from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { donations, donors, paymentReceipts, paymentWebhookEvents } from "./db/schema.js";
import { db } from "./db/client.js";
import { badRequest, json } from "./http.js";

const paymentMethods = new Set(["upi", "card", "netbanking", "wallet", "emi", "paylater", "bank_transfer"]);

function paymentConfig() {
  const { RAZORPAY_KEY_ID: keyId, RAZORPAY_KEY_SECRET: keySecret, RAZORPAY_WEBHOOK_SECRET: webhookSecret } = process.env;
  if (!keyId || !keySecret) {
    const error = new Error("Payments are not configured. Add Razorpay server secrets.");
    error.statusCode = 503;
    error.code = "PAYMENT_CONFIGURATION_REQUIRED";
    throw error;
  }
  return { keyId, keySecret, webhookSecret };
}

function clean(value, max) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }
function fail(message, code = "VALIDATION_ERROR", statusCode = 400) { const error = new Error(message); error.code = code; error.statusCode = statusCode; return error; }
function signature(secret, payload) { return crypto.createHmac("sha256", secret).update(payload).digest("hex"); }
function same(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
}
function receiptToken() { return crypto.randomBytes(32).toString("base64url"); }

async function razorpay(path, init = {}) {
  const { keyId, keySecret } = paymentConfig();
  const response = await fetch(`https://api.razorpay.com/v1/${path}`, {
    ...init,
    headers: { Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`, "Content-Type": "application/json", ...init.headers },
  });
  if (!response.ok) {
    const error = new Error("Payment gateway request failed. Please try again.");
    error.statusCode = 502;
    error.code = "PAYMENT_GATEWAY_ERROR";
    throw error;
  }
  return response.json();
}

async function nextReceiptNumber() {
  const year = new Date().getUTCFullYear();
  const result = await db().execute(sql`INSERT INTO receipt_sequences (receipt_year, current_value, updated_at)
    VALUES (${year}, 1, now())
    ON CONFLICT (receipt_year) DO UPDATE SET current_value = receipt_sequences.current_value + 1, updated_at = now()
    RETURNING current_value`);
  const value = Number(result.rows?.[0]?.current_value ?? result[0]?.current_value);
  return `RADS-${year}-${String(value).padStart(6, "0")}`;
}

async function finalizePayment(payment) {
  if (payment.status !== "captured" || !payment.notes?.donation_id) throw fail("Payment is not a captured RADS donation.", "PAYMENT_NOT_CAPTURED");
  const [present] = await db().select().from(paymentReceipts).where(eq(paymentReceipts.paymentId, payment.id)).limit(1);
  if (present) return present;
  const [donation] = await db().select().from(donations).where(eq(donations.id, payment.notes.donation_id)).limit(1);
  if (!donation || donation.amountPaise !== payment.amount || donation.currency !== payment.currency) throw fail("Payment details do not match the order.", "PAYMENT_MISMATCH");

  const [receipt] = await db().insert(paymentReceipts).values({
    receiptNumber: await nextReceiptNumber(), donationId: donation.id, donorId: donation.donorId,
    paymentId: payment.id, orderId: payment.order_id, amountPaise: payment.amount, currency: payment.currency,
    paymentMethod: paymentMethods.has(payment.method) ? payment.method : "other", paymentStatus: "captured",
    purpose: "Donation", downloadToken: receiptToken(),
  }).returning();
  await db().update(donations).set({ status: "verified", paymentMethod: receipt.paymentMethod, paymentReference: payment.id, receivedAt: new Date(), verifiedAt: new Date(), updatedAt: new Date() }).where(eq(donations.id, donation.id));
  return receipt;
}

export async function createOrder(request, response) {
  const amountPaise = Math.round(Number(request.body?.amount) * 100);
  if (!Number.isInteger(amountPaise) || amountPaise < 100 || amountPaise > 50_000_000) throw badRequest("Enter a valid donation amount.");
  const name = clean(request.body?.donor?.name, 160) || "Anonymous supporter";
  const email = clean(request.body?.donor?.email, 254).toLowerCase() || null;
  const mobile = clean(request.body?.donor?.mobile, 24) || null;
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw badRequest("Enter a valid email address.");
  if (mobile && !/^[6-9]\d{9}$/.test(mobile)) throw badRequest("Enter a valid 10-digit mobile number.");
  const [donor] = await db().insert(donors).values({ fullName: name, email, emailNormalized: email, mobile, mobileNormalized: mobile, consentAt: new Date() }).returning();
  const [donation] = await db().insert(donations).values({ donorId: donor.id, amountPaise, currency: "INR", paymentMethod: "razorpay", donationAt: new Date(), status: "pending" }).returning();
  try {
    const order = await razorpay("orders", { method: "POST", body: JSON.stringify({ amount: amountPaise, currency: "INR", receipt: donation.id, notes: { donation_id: donation.id } }) });
    return json(response, 201, { orderId: order.id, amount: order.amount, currency: order.currency, keyId: paymentConfig().keyId });
  } catch (error) {
    await db().update(donations).set({ status: "failed", adminNotes: "Razorpay order creation failed", updatedAt: new Date() }).where(eq(donations.id, donation.id));
    throw error;
  }
}

export async function verifyPayment(request, response) {
  const { razorpay_payment_id: paymentId, razorpay_order_id: orderId, razorpay_signature: checkoutSignature } = request.body || {};
  if (![paymentId, orderId, checkoutSignature].every((item) => typeof item === "string" && item)) throw badRequest("Payment verification data is incomplete.");
  const { keySecret } = paymentConfig();
  if (!same(signature(keySecret, `${orderId}|${paymentId}`), checkoutSignature)) throw fail("Payment signature is invalid.", "INVALID_PAYMENT_SIGNATURE");
  const payment = await razorpay(`payments/${encodeURIComponent(paymentId)}`);
  if (payment.order_id !== orderId) throw fail("Payment order does not match.", "PAYMENT_MISMATCH");
  const receipt = await finalizePayment(payment);
  return json(response, 200, { receiptId: receipt.id, receiptNumber: receipt.receiptNumber, paymentId: receipt.paymentId, paymentMethod: receipt.paymentMethod, amount: receipt.amountPaise, downloadToken: receipt.downloadToken });
}

export async function razorpayWebhook(request, response, rawBody) {
  const { webhookSecret } = paymentConfig();
  if (!webhookSecret) throw fail("Webhook is not configured.", "PAYMENT_CONFIGURATION_REQUIRED", 503);
  const receivedSignature = request.headers["x-razorpay-signature"];
  if (!same(signature(webhookSecret, rawBody), receivedSignature)) throw fail("Webhook signature is invalid.", "INVALID_WEBHOOK_SIGNATURE");
  const event = JSON.parse(rawBody);
  const eventId = request.headers["x-razorpay-event-id"] || event.event_id;
  if (!eventId) throw badRequest("Webhook event ID is missing.");
  const payment = event.payload?.payment?.entity;
  try { await db().insert(paymentWebhookEvents).values({ provider: "razorpay", eventId, eventType: event.event || "unknown", paymentId: payment?.id || null, processingStatus: "received" }); }
  catch { return json(response, 200, { ok: true, duplicate: true }); }
  if (event.event === "payment.captured" && payment) await finalizePayment(payment);
  if (event.event === "payment.failed" && payment?.notes?.donation_id) await db().update(donations).set({ status: "failed", updatedAt: new Date() }).where(eq(donations.id, payment.notes.donation_id));
  await db().update(paymentWebhookEvents).set({ processingStatus: "processed", processedAt: new Date() }).where(and(eq(paymentWebhookEvents.provider, "razorpay"), eq(paymentWebhookEvents.eventId, eventId)));
  return json(response, 200, { ok: true });
}

function escapePdf(value) { return String(value || "").replace(/[\\()]/g, "\\$&").replace(/[^\x20-\x7E]/g, "?"); }
function receiptPdf(receipt, donor) {
  const lines = ["RURAL AREA DEVELOPMENT SOCIETY", "RADS Foundation - Donation Receipt", "", `Receipt Number: ${receipt.receiptNumber}`, `Payment Status: ${receipt.paymentStatus.toUpperCase()}`, "", `Donor: ${donor?.fullName || "Supporter"}`, `Amount: INR ${(receipt.amountPaise / 100).toFixed(2)}`, `Payment Method: ${receipt.paymentMethod}`, `Payment ID: ${receipt.paymentId}`, `Payment Date: ${new Date(receipt.createdAt).toISOString().slice(0, 10)}`, "", "Thank you for supporting RADS Foundation.", "This is a payment receipt and not a GST tax invoice."];
  const body = ["BT", "/F1 18 Tf", "50 790 Td", `(${escapePdf(lines[0])}) Tj`, "/F1 12 Tf", ...lines.slice(1).flatMap((line) => ["0 -24 Td", `(${escapePdf(line)}) Tj`]), "ET"].join("\n");
  const objects = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>", "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>", `<< /Length ${Buffer.byteLength(body)} >>\nstream\n${body}\nendstream`];
  let output = "%PDF-1.4\n"; const offsets = [0]; objects.forEach((object, index) => { offsets.push(Buffer.byteLength(output)); output += `${index + 1} 0 obj\n${object}\nendobj\n`; }); const start = Buffer.byteLength(output);
  output += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.slice(1).map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`;
  return Buffer.from(output);
}

export async function downloadReceipt(request, response) {
  const [receipt] = await db().select().from(paymentReceipts).where(and(eq(paymentReceipts.id, request.query.id), eq(paymentReceipts.downloadToken, String(request.query.token || "")))).limit(1);
  if (!receipt) { const error = new Error("Receipt not found."); error.statusCode = 404; error.code = "NOT_FOUND"; throw error; }
  const [donor] = receipt.donorId ? await db().select().from(donors).where(eq(donors.id, receipt.donorId)).limit(1) : [null];
  response.status(200).setHeader("Content-Type", "application/pdf").setHeader("Content-Disposition", `attachment; filename="${receipt.receiptNumber}.pdf"`).setHeader("Cache-Control", "private, no-store").end(receiptPdf(receipt, donor));
}
