import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import { donations, donors, notificationLogs, paymentReceipts, paymentWebhookEvents } from "../../server/db/schema.js";
import { requireAdmin } from "../auth/session.js";
import { db } from "../utils/db.js";
import { isDevelopment, isLocalFallbackMode } from "../utils/env.js";
import {
  createLocalOrderRecord,
  finalizeLocalPayment,
  getLocalReceiptByToken,
  getLocalReceiptDetails,
  listLocalReceipts,
  markLocalDonationFailed,
  markLocalRefund,
  recordLocalWebhookEvent,
} from "../utils/localPaymentsStore.js";
import { bodyJson, getPathSegments, getQuery } from "../utils/request.js";
import { json, methodNotAllowed, throwError, withErrors } from "../utils/response.js";

const encoder = new TextEncoder();
const paymentMethods = new Set(["upi", "card", "netbanking", "wallet", "emi", "paylater", "bank_transfer", "other"]);

function config(env) {
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) {
    throwError(
      isDevelopment(env)
        ? "Razorpay is not configured yet. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to backend/.dev.vars."
        : "Payments are not configured. Add Razorpay server secrets.",
      503,
      "PAYMENT_CONFIGURATION_REQUIRED"
    );
  }
  return { keyId: env.RAZORPAY_KEY_ID, keySecret: env.RAZORPAY_KEY_SECRET, webhookSecret: env.RAZORPAY_WEBHOOK_SECRET || "", appUrl: env.APP_URL || "" };
}

function randomToken() { const bytes = new Uint8Array(32); crypto.getRandomValues(bytes); return btoa(String.fromCharCode(...bytes)).replace(/[+/=]/g, ""); }
function basicAuth(key, secret) { return `Basic ${btoa(`${key}:${secret}`)}`; }
async function hmacHex(secret, value) { const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]); return [...new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(value)))].map((v) => v.toString(16).padStart(2, "0")).join(""); }
function safeEqual(a, b) { if (!a || !b || a.length !== b.length) return false; let n = 0; for (let i = 0; i < a.length; i++) n |= a.charCodeAt(i) ^ b.charCodeAt(i); return n === 0; }
function cleanText(value, max) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }
function pdfEscape(value) { return String(value || "").replace(/[\\()]/g, "\\$&").replace(/[^\x20-\x7E]/g, "?"); }

function receiptPdf(receipt, donor) {
  const lines = ["RURAL AREA DEVELOPMENT SOCIETY", "RADS Foundation - Donation Receipt", "", `Receipt Number: ${receipt.receiptNumber}`, `Payment Status: ${receipt.paymentStatus.toUpperCase()}`, "", `Donor: ${donor?.fullName || "Supporter"}`, `Email: ${donor?.email || "Not provided"}`, `Mobile: ${donor?.mobile || "Not provided"}`, "", `Amount: INR ${(receipt.amountPaise / 100).toFixed(2)}`, `Payment Method: ${receipt.paymentMethod}`, `Payment ID: ${receipt.paymentId}`, `Order ID: ${receipt.orderId || "-"}`, `Payment Date: ${new Date(receipt.createdAt).toISOString().replace("T", " ").slice(0, 19)} UTC`, `Purpose: ${receipt.purpose || "Donation"}`, "", "Thank you for supporting RADS Foundation.", "This is a payment receipt and not a GST tax invoice."];
  const body = ["BT", "/F1 18 Tf", "50 790 Td", `(${pdfEscape(lines[0])}) Tj`, "/F1 12 Tf", ...lines.slice(1).flatMap((line) => ["0 -24 Td", `(${pdfEscape(line)}) Tj`]), "ET"].join("\n");
  const objects = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>", "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>", `<< /Length ${body.length} >>\nstream\n${body}\nendstream`];
  let out = "%PDF-1.4\n"; const offsets = [0]; objects.forEach((object, i) => { offsets.push(out.length); out += `${i + 1} 0 obj\n${object}\nendobj\n`; }); const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.slice(1).map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return encoder.encode(out);
}

async function razorpay(env, path, init = {}) {
  const cfg = config(env);
  const response = await fetch(`https://api.razorpay.com/v1/${path}`, {
    ...init,
    headers: { Authorization: basicAuth(cfg.keyId, cfg.keySecret), "Content-Type": "application/json", ...(init.headers || {}) },
  });
  if (!response.ok) throwError("Payment gateway request failed. Please try again.", 502, "PAYMENT_GATEWAY_ERROR");
  return response.json();
}

function parseCreateOrderBody(body) {
  const amountPaise = Math.round(Number(body.amount) * 100);
  if (!Number.isInteger(amountPaise) || amountPaise < 100 || amountPaise > 50_000_000) throwError("Enter a valid donation amount.");
  const name = cleanText(body.donor?.name, 160) || "Anonymous supporter";
  const email = cleanText(body.donor?.email, 254).toLowerCase() || null;
  const mobile = cleanText(body.donor?.mobile, 24) || null;
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throwError("Enter a valid email address.");
  if (mobile && !/^[6-9]\d{9}$/.test(mobile)) throwError("Enter a valid mobile number.");
  return { amountPaise, name, email, mobile };
}

async function nextReceiptNumber(env) { const year = new Date().getUTCFullYear(); const result = await db(env).execute(sql`INSERT INTO receipt_sequences (receipt_year, current_value, updated_at) VALUES (${year}, 1, now()) ON CONFLICT (receipt_year) DO UPDATE SET current_value = receipt_sequences.current_value + 1, updated_at = now() RETURNING current_value`); const value = Number(result.rows?.[0]?.current_value ?? result[0]?.current_value); return `RADS-${year}-${String(value).padStart(6, "0")}`; }

async function sendNotifications(env, receipt, donor) {
  if (donor?.email) {
    if (env.EMAIL_PROVIDER === "resend" && env.EMAIL_API_KEY && env.EMAIL_FROM_ADDRESS) {
      try { const attachment = receipt.pdfKey && env.RECEIPTS ? await env.RECEIPTS.get(receipt.pdfKey) : null; const bytes = attachment ? new Uint8Array(await attachment.arrayBuffer()) : null; const result = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${env.EMAIL_API_KEY}`, "Content-Type": "application/json" }, body: JSON.stringify({ from: env.EMAIL_FROM_NAME ? `${env.EMAIL_FROM_NAME} <${env.EMAIL_FROM_ADDRESS}>` : env.EMAIL_FROM_ADDRESS, to: [donor.email], subject: `Your RADS Foundation Payment Receipt - ${receipt.receiptNumber}`, html: `<p>Dear ${donor.fullName},</p><p>Your payment of INR ${(receipt.amountPaise / 100).toFixed(2)} was received.</p><p>Receipt number: <strong>${receipt.receiptNumber}</strong></p>`, attachments: bytes ? [{ filename: `${receipt.receiptNumber}.pdf`, content: btoa(String.fromCharCode(...bytes)) }] : undefined }) }); const payload = await result.json().catch(() => ({})); await db(env).insert(notificationLogs).values({ receiptId: receipt.id, channel: "email", recipient: donor.email, deliveryStatus: result.ok ? "accepted" : "failed", providerMessageId: payload.id || null, errorMessage: result.ok ? null : "Email provider rejected the message", sentAt: result.ok ? new Date() : null }); } catch { await db(env).insert(notificationLogs).values({ receiptId: receipt.id, channel: "email", recipient: donor.email, deliveryStatus: "failed", errorMessage: "Email provider unavailable" }); }
    } else await db(env).insert(notificationLogs).values({ receiptId: receipt.id, channel: "email", recipient: donor.email, deliveryStatus: "not_configured" });
  }
  if (donor?.mobile) await db(env).insert(notificationLogs).values({ receiptId: receipt.id, channel: "sms", recipient: donor.mobile, deliveryStatus: env.SMS_PROVIDER ? "queued" : "not_configured" });
}

async function finalizePayment(env, payment) {
  if (payment.status !== "captured" || !payment.notes?.donation_id) throwError("Payment is not a captured RADS donation.", 400, "PAYMENT_NOT_CAPTURED");
  const [existing] = await db(env).select().from(paymentReceipts).where(eq(paymentReceipts.paymentId, payment.id)).limit(1); if (existing) return existing;
  const [donation] = await db(env).select().from(donations).where(eq(donations.id, payment.notes.donation_id)).limit(1); if (!donation || donation.amountPaise !== payment.amount || donation.currency !== payment.currency) throwError("Payment details do not match the order.", 400, "PAYMENT_MISMATCH");
  const receiptNumber = await nextReceiptNumber(env); const method = paymentMethods.has(payment.method) ? payment.method : "other";
  const [receipt] = await db(env).insert(paymentReceipts).values({ receiptNumber, donationId: donation.id, paymentId: payment.id, orderId: payment.order_id, donorId: donation.donorId, amountPaise: payment.amount, currency: payment.currency, paymentMethod: method, paymentStatus: "captured", purpose: "Donation", downloadToken: randomToken() }).returning();
  await db(env).update(donations).set({ status: "verified", paymentMethod: method, paymentReference: payment.id, receivedAt: new Date(), verifiedAt: new Date(), updatedAt: new Date() }).where(eq(donations.id, donation.id));
  const [donor] = donation.donorId ? await db(env).select().from(donors).where(eq(donors.id, donation.donorId)).limit(1) : [null];
  if (env.RECEIPTS) { const key = `receipts/${receipt.receiptNumber}.pdf`; await env.RECEIPTS.put(key, receiptPdf(receipt, donor), { httpMetadata: { contentType: "application/pdf", contentDisposition: `attachment; filename="${receipt.receiptNumber}.pdf"` } }); await db(env).update(paymentReceipts).set({ pdfKey: key, updatedAt: new Date() }).where(eq(paymentReceipts.id, receipt.id)); receipt.pdfKey = key; }
  await sendNotifications(env, receipt, donor); return receipt;
}

function buildReceiptsCsv(rows) {
  const q = (v) => `"${String(v ?? "").replaceAll('"', '""')}"`;
  return [
    ["Receipt number", "Donor", "Email", "Mobile", "Amount (INR)", "Method", "Status", "Payment ID", "Date"],
    ...rows.map(({ receipt, donor }) => [
      receipt.receiptNumber,
      donor?.fullName,
      donor?.email,
      donor?.mobile,
      (receipt.amountPaise / 100).toFixed(2),
      receipt.paymentMethod,
      receipt.paymentStatus,
      receipt.paymentId,
      receipt.createdAt?.toISOString?.() || receipt.createdAt,
    ]),
  ]
    .map((row) => row.map(q).join(","))
    .join("\n");
}

export const handlePayments = withErrors(async (request, env, pathname) => {
  const segments = getPathSegments(pathname, "/api/payments/");
  const action = segments[0];

  if (action === "create-order" && request.method === "POST") {
    const cfg = config(env);
    const body = await bodyJson(request);
    const { amountPaise, name, email, mobile } = parseCreateOrderBody(body);

    if (isLocalFallbackMode(env)) {
      const { donation } = await createLocalOrderRecord(env, { amountPaise, name, email, mobile });
      const order = await razorpay(env, "orders", {
        method: "POST",
        body: JSON.stringify({ amount: amountPaise, currency: "INR", receipt: donation.id, notes: { donation_id: donation.id } }),
      });
      return json(201, { orderId: order.id, amount: order.amount, currency: order.currency, keyId: cfg.keyId, donationId: donation.id });
    }

    const [donor] = await db(env).insert(donors).values({ fullName: name, email, emailNormalized: email, mobile, mobileNormalized: mobile, consentAt: new Date() }).returning();
    const [donation] = await db(env).insert(donations).values({ donorId: donor.id, amountPaise, currency: "INR", paymentMethod: "razorpay", donationAt: new Date(), status: "pending" }).returning();
    const order = await razorpay(env, "orders", { method: "POST", body: JSON.stringify({ amount: amountPaise, currency: "INR", receipt: donation.id, notes: { donation_id: donation.id } }) });
    return json(201, { orderId: order.id, amount: order.amount, currency: order.currency, keyId: cfg.keyId, donationId: donation.id });
  }

  if (action === "verify" && request.method === "POST") {
    const body = await bodyJson(request);
    const { razorpay_payment_id: paymentId, razorpay_order_id: orderId, razorpay_signature: signature } = body;
    if (![paymentId, orderId, signature].every((v) => typeof v === "string" && v)) {
      throwError("Payment verification data is incomplete.");
    }
    const cfg = config(env);
    const expected = await hmacHex(cfg.keySecret, `${orderId}|${paymentId}`);
    if (!safeEqual(expected, signature)) throwError("Payment signature is invalid.", 400, "INVALID_PAYMENT_SIGNATURE");
    const payment = await razorpay(env, `payments/${encodeURIComponent(paymentId)}`);
    if (payment.order_id !== orderId) throwError("Payment order does not match.", 400, "PAYMENT_MISMATCH");

    const receipt = isLocalFallbackMode(env)
      ? await finalizeLocalPayment(env, payment, receiptPdf)
      : await finalizePayment(env, payment);

    const donorRow = (!isLocalFallbackMode(env) && receipt.donorId)
      ? (await db(env).select().from(donors).where(eq(donors.id, receipt.donorId)).limit(1))[0]
      : null;

    return json(200, {
      receiptId: receipt.id,
      receiptNumber: receipt.receiptNumber,
      paymentId: receipt.paymentId,
      orderId: receipt.orderId || orderId,
      paymentMethod: receipt.paymentMethod,
      paymentStatus: receipt.paymentStatus || "captured",
      purpose: receipt.purpose || "Donation",
      amount: receipt.amountPaise,
      donorName: donorRow?.fullName || null,
      donorEmail: donorRow?.email || null,
      donorMobile: donorRow?.mobile || null,
      createdAt: receipt.createdAt,
      downloadToken: receipt.downloadToken,
    });
  }

  return methodNotAllowed(["POST"]);
});

export const handleRazorpayWebhook = withErrors(async (request, env) => {
  if (request.method !== "POST") return methodNotAllowed(["POST"]);
  const cfg = config(env);
  if (!cfg.webhookSecret) throwError("Webhook is not configured.", 503, "PAYMENT_CONFIGURATION_REQUIRED");
  const raw = await request.text();
  const signature = request.headers.get("X-Razorpay-Signature") || "";
  if (!safeEqual(await hmacHex(cfg.webhookSecret, raw), signature)) throwError("Webhook signature is invalid.", 400, "INVALID_WEBHOOK_SIGNATURE");
  const event = JSON.parse(raw);
  const eventId = request.headers.get("X-Razorpay-Event-Id") || event.event_id;
  if (!eventId) throwError("Webhook event ID is missing.");
  const payment = event.payload?.payment?.entity;

  if (isLocalFallbackMode(env)) {
    const { duplicate } = await recordLocalWebhookEvent(env, { eventId, eventType: event.event, paymentId: payment?.id });
    if (duplicate) return json(200, { ok: true, duplicate: true });
    if (event.event === "payment.captured" && payment) await finalizeLocalPayment(env, payment, receiptPdf);
    if (event.event === "payment.failed" && payment?.notes?.donation_id) await markLocalDonationFailed(env, payment.notes.donation_id);
    if (event.event?.startsWith("refund.") && payment?.id) {
      const refund = event.payload?.refund?.entity;
      if (refund?.status === "processed") await markLocalRefund(env, payment.id, refund.amount);
    }
    return json(200, { ok: true });
  }

  try { await db(env).insert(paymentWebhookEvents).values({ provider: "razorpay", eventId, eventType: event.event || "unknown", paymentId: payment?.id || null, processingStatus: "received" }); } catch { return json(200, { ok: true, duplicate: true }); }
  if (event.event === "payment.captured" && payment) await finalizePayment(env, payment);
  if (event.event === "payment.failed" && payment?.notes?.donation_id) await db(env).update(donations).set({ status: "failed", updatedAt: new Date() }).where(eq(donations.id, payment.notes.donation_id));
  if (event.event?.startsWith("refund.") && payment?.id) { const refund = event.payload?.refund?.entity; if (refund?.status === "processed") await db(env).update(paymentReceipts).set({ refundedPaise: sql`${paymentReceipts.refundedPaise} + ${refund.amount}`, paymentStatus: "refunded", updatedAt: new Date() }).where(eq(paymentReceipts.paymentId, payment.id)); }
  await db(env).update(paymentWebhookEvents).set({ processingStatus: "processed", processedAt: new Date() }).where(and(eq(paymentWebhookEvents.provider, "razorpay"), eq(paymentWebhookEvents.eventId, eventId)));
  return json(200, { ok: true });
});

export const handleReceipts = withErrors(async (request, env, pathname) => {
  const segments = getPathSegments(pathname, "/api/receipts/");
  const [id, action] = segments;
  if (!id || request.method !== "GET") return methodNotAllowed(["GET"]);
  const token = new URL(request.url).searchParams.get("token");

  const receipt = isLocalFallbackMode(env)
    ? await getLocalReceiptByToken(env, id, token)
    : (await db(env).select().from(paymentReceipts).where(and(eq(paymentReceipts.id, id), eq(paymentReceipts.downloadToken, token || ""))).limit(1))[0];

  if (!receipt) throwError("Receipt not found.", 404, "NOT_FOUND");
  if (action === "download") {
    const bucket = env.RECEIPTS || (isLocalFallbackMode(env) ? env.LOCAL_MEDIA : null);
    if (receipt.pdfKey && bucket) {
      const object = await bucket.get(receipt.pdfKey).catch(() => null);
      if (object) {
        return new Response(object.body, {
          headers: {
            "Content-Type": "application/pdf",
            "Content-Disposition": `attachment; filename="${receipt.receiptNumber}.pdf"`,
            "Cache-Control": "private, no-store",
          },
        });
      }
    }
    // Always fall back to regenerating the PDF on the fly from the database
    // so receipt links never break after a container restart on Render.
    const donorRow = (!isLocalFallbackMode(env) && receipt.donorId)
      ? (await db(env).select().from(donors).where(eq(donors.id, receipt.donorId)).limit(1))[0]
      : null;
    const pdfBytes = receiptPdf(receipt, donorRow);
    return new Response(pdfBytes, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${receipt.receiptNumber}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  }
  return json(200, {
    id: receipt.id,
    receiptNumber: receipt.receiptNumber,
    paymentId: receipt.paymentId,
    paymentMethod: receipt.paymentMethod,
    amount: receipt.amountPaise,
    createdAt: receipt.createdAt,
    downloadUrl: `/api/receipts/${receipt.id}/download?token=${encodeURIComponent(token)}`,
  });
});

export const handleAdminReceipts = withErrors(async (request, env, pathname) => {
  const { admin } = await requireAdmin(request, env, { csrf: request.method !== "GET" });
  const segments = getPathSegments(pathname, "/api/admin/receipts");
  const [id, action] = segments;
  const url = new URL(request.url);

  if (isLocalFallbackMode(env)) {
    if (request.method === "GET" && id === "export") {
      const rows = await listLocalReceipts(env);
      return new Response(buildReceiptsCsv(rows), {
        headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="rads-receipts.csv"', "Cache-Control": "no-store" },
      });
    }
    if (request.method === "POST" && id && action === "resend-email") {
      const details = await getLocalReceiptDetails(env, id);
      if (!details) throwError("Receipt not found.", 404, "NOT_FOUND");
      return json(202, { ok: true });
    }
    if (request.method !== "GET") return methodNotAllowed(["GET", "POST"]);
    if (id) {
      const details = await getLocalReceiptDetails(env, id);
      if (!details) throwError("Receipt not found.", 404, "NOT_FOUND");
      return json(200, details);
    }
    const query = getQuery(url);
    const rows = await listLocalReceipts(env, { search: cleanText(query.search, 160), method: query.method || "", status: query.status || "" });
    return json(200, { items: rows.map(({ receipt, donor }) => ({ ...receipt, donor, adminId: admin.id })) });
  }

  if (request.method === "GET" && id === "export") {
    const rows = await db(env).select({ receipt: paymentReceipts, donor: donors }).from(paymentReceipts).leftJoin(donors, eq(paymentReceipts.donorId, donors.id)).orderBy(desc(paymentReceipts.createdAt));
    return new Response(buildReceiptsCsv(rows), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": "attachment; filename=\"rads-receipts.csv\"", "Cache-Control": "no-store" } });
  }
  if (request.method === "POST" && id && action === "resend-email") {
    const [receipt] = await db(env).select().from(paymentReceipts).where(eq(paymentReceipts.id, id)).limit(1); if (!receipt) throwError("Receipt not found.", 404, "NOT_FOUND"); const [donor] = receipt.donorId ? await db(env).select().from(donors).where(eq(donors.id, receipt.donorId)).limit(1) : [null]; await sendNotifications(env, receipt, donor); return json(202, { ok: true });
  }
  if (request.method !== "GET") return methodNotAllowed(["GET", "POST"]);
  if (id) { const [row] = await db(env).select({ receipt: paymentReceipts, donor: donors }).from(paymentReceipts).leftJoin(donors, eq(paymentReceipts.donorId, donors.id)).where(eq(paymentReceipts.id, id)).limit(1); if (!row) throwError("Receipt not found.", 404, "NOT_FOUND"); const notifications = await db(env).select().from(notificationLogs).where(eq(notificationLogs.receiptId, id)).orderBy(desc(notificationLogs.createdAt)); return json(200, { ...row.receipt, donor: row.donor, notifications }); }
  const query = getQuery(url); const search = cleanText(query.search, 160); const clauses = []; if (search) clauses.push(or(ilike(paymentReceipts.receiptNumber, `%${search.replace(/[%_]/g, "")}%`), ilike(paymentReceipts.paymentId, `%${search.replace(/[%_]/g, "")}%`), ilike(donors.fullName, `%${search.replace(/[%_]/g, "")}%`), ilike(donors.email, `%${search.replace(/[%_]/g, "")}%`), ilike(donors.mobile, `%${search.replace(/[%_]/g, "")}%`))); if (query.method) clauses.push(eq(paymentReceipts.paymentMethod, query.method)); if (query.status) clauses.push(eq(paymentReceipts.paymentStatus, query.status)); const where = clauses.length ? and(...clauses) : undefined; const rows = await db(env).select({ receipt: paymentReceipts, donor: donors }).from(paymentReceipts).leftJoin(donors, eq(paymentReceipts.donorId, donors.id)).where(where).orderBy(desc(paymentReceipts.createdAt)).limit(100); return json(200, { items: rows.map(({ receipt, donor }) => ({ ...receipt, donor, adminId: admin.id })) });
});
