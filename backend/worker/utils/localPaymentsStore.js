/**
 * Local R2-backed payments, donors, donations, and receipts store for local
 * development when Neon DATABASE_URL is not configured.
 * Never activated in production.
 */

import { throwError } from "./response.js";

const PAYMENTS_DB_KEY = "_db/payments.json";
const ALLOWED_METHODS = new Set(["upi", "card", "netbanking", "wallet", "emi", "paylater", "bank_transfer", "other"]);

function emptyState() {
  return {
    donors: [],
    donations: [],
    receipts: [],
    webhookEvents: [],
    receiptSeq: {},
  };
}

async function readState(env) {
  const obj = await env.LOCAL_MEDIA.get(PAYMENTS_DB_KEY);
  if (!obj) return emptyState();
  try {
    const data = await obj.json();
    return {
      donors: Array.isArray(data?.donors) ? data.donors : [],
      donations: Array.isArray(data?.donations) ? data.donations : [],
      receipts: Array.isArray(data?.receipts) ? data.receipts : [],
      webhookEvents: Array.isArray(data?.webhookEvents) ? data.webhookEvents : [],
      receiptSeq: data?.receiptSeq && typeof data.receiptSeq === "object" ? data.receiptSeq : {},
    };
  } catch {
    return emptyState();
  }
}

async function writeState(env, state) {
  await env.LOCAL_MEDIA.put(PAYMENTS_DB_KEY, JSON.stringify(state), {
    httpMetadata: { contentType: "application/json" },
  });
}

function randomToken() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes)).replace(/[+/=]/g, "");
}

export async function createLocalOrderRecord(env, { amountPaise, name, email, mobile }) {
  const state = await readState(env);
  const now = new Date().toISOString();

  const donor = {
    id: crypto.randomUUID(),
    fullName: name,
    email,
    emailNormalized: email,
    mobile,
    mobileNormalized: mobile,
    address: null,
    city: null,
    state: null,
    pinCode: null,
    consentAt: now,
    createdAt: now,
    updatedAt: now,
  };

  const donation = {
    id: crypto.randomUUID(),
    donorId: donor.id,
    campaignId: null,
    amountPaise,
    currency: "INR",
    paymentMethod: "razorpay",
    paymentReference: null,
    upiTransactionReference: null,
    paymentConfigId: null,
    paymentConfigSnapshot: null,
    donationAt: now,
    receivedAt: null,
    status: "pending",
    adminNotes: null,
    evidenceMediaId: null,
    verifiedAt: null,
    verifiedBy: null,
    createdAt: now,
    updatedAt: now,
  };

  await writeState(env, {
    ...state,
    donors: [donor, ...state.donors],
    donations: [donation, ...state.donations],
  });

  return { donor, donation };
}

export async function finalizeLocalPayment(env, payment, buildReceiptPdf) {
  if (payment.status !== "captured" || !payment.notes?.donation_id) {
    throwError("Payment is not a captured RADS donation.", 400, "PAYMENT_NOT_CAPTURED");
  }

  const state = await readState(env);
  const existing = state.receipts.find((r) => r.paymentId === payment.id);
  if (existing) return existing;

  const donationIndex = state.donations.findIndex((d) => d.id === payment.notes.donation_id);
  const donation = donationIndex >= 0 ? state.donations[donationIndex] : null;
  if (!donation || donation.amountPaise !== payment.amount || donation.currency !== payment.currency) {
    throwError("Payment details do not match the order.", 400, "PAYMENT_MISMATCH");
  }

  const year = String(new Date().getUTCFullYear());
  const nextSeq = (Number(state.receiptSeq[year]) || 0) + 1;
  const receiptNumber = `RADS-${year}-${String(nextSeq).padStart(6, "0")}`;
  const method = ALLOWED_METHODS.has(payment.method) ? payment.method : "other";
  const now = new Date().toISOString();

  const receipt = {
    id: crypto.randomUUID(),
    receiptNumber,
    donationId: donation.id,
    paymentId: payment.id,
    orderId: payment.order_id,
    donorId: donation.donorId,
    amountPaise: payment.amount,
    currency: payment.currency,
    paymentMethod: method,
    paymentStatus: "captured",
    refundedPaise: 0,
    purpose: "Donation",
    downloadToken: randomToken(),
    pdfKey: null,
    createdAt: now,
    updatedAt: now,
  };

  const donor = donation.donorId ? state.donors.find((d) => d.id === donation.donorId) || null : null;
  const receiptBucket = env.RECEIPTS || env.LOCAL_MEDIA;
  if (receiptBucket) {
    const key = `receipts/${receipt.receiptNumber}.pdf`;
    await receiptBucket.put(key, buildReceiptPdf(receipt, donor), {
      httpMetadata: {
        contentType: "application/pdf",
        contentDisposition: `attachment; filename="${receipt.receiptNumber}.pdf"`,
      },
    });
    receipt.pdfKey = key;
  }

  const nextDonations = [...state.donations];
  nextDonations[donationIndex] = {
    ...donation,
    status: "verified",
    paymentMethod: method,
    paymentReference: payment.id,
    receivedAt: now,
    verifiedAt: now,
    updatedAt: now,
  };

  await writeState(env, {
    ...state,
    donations: nextDonations,
    receipts: [receipt, ...state.receipts],
    receiptSeq: { ...state.receiptSeq, [year]: nextSeq },
  });

  return receipt;
}

export async function markLocalDonationFailed(env, donationId) {
  const state = await readState(env);
  const idx = state.donations.findIndex((d) => d.id === donationId);
  if (idx === -1) return;
  const next = [...state.donations];
  next[idx] = { ...next[idx], status: "failed", updatedAt: new Date().toISOString() };
  await writeState(env, { ...state, donations: next });
}

export async function markLocalRefund(env, paymentId, refundAmount) {
  const state = await readState(env);
  const idx = state.receipts.findIndex((r) => r.paymentId === paymentId);
  if (idx === -1) return;
  const next = [...state.receipts];
  const current = next[idx];
  next[idx] = {
    ...current,
    refundedPaise: (Number(current.refundedPaise) || 0) + Number(refundAmount || 0),
    paymentStatus: "refunded",
    updatedAt: new Date().toISOString(),
  };
  await writeState(env, { ...state, receipts: next });
}

export async function recordLocalWebhookEvent(env, { eventId, eventType, paymentId }) {
  const state = await readState(env);
  if (state.webhookEvents.some((e) => e.provider === "razorpay" && e.eventId === eventId)) {
    return { duplicate: true };
  }
  const now = new Date().toISOString();
  const row = {
    id: crypto.randomUUID(),
    provider: "razorpay",
    eventId,
    eventType: eventType || "unknown",
    paymentId: paymentId || null,
    processingStatus: "processed",
    processedAt: now,
    createdAt: now,
  };
  await writeState(env, { ...state, webhookEvents: [row, ...state.webhookEvents] });
  return { duplicate: false };
}

export async function getLocalReceiptByToken(env, id, token) {
  const state = await readState(env);
  return state.receipts.find((r) => r.id === id && r.downloadToken === (token || "")) || null;
}

export async function listLocalReceipts(env, { search = "", method = "", status = "" } = {}) {
  const state = await readState(env);
  const donorById = new Map(state.donors.map((d) => [d.id, d]));
  const needle = String(search || "").trim().toLowerCase();

  let rows = state.receipts.map((receipt) => ({
    receipt,
    donor: receipt.donorId ? donorById.get(receipt.donorId) || null : null,
  }));

  if (needle) {
    rows = rows.filter(({ receipt, donor }) =>
      [receipt.receiptNumber, receipt.paymentId, donor?.fullName, donor?.email, donor?.mobile]
        .some((v) => String(v || "").toLowerCase().includes(needle))
    );
  }
  if (method) {
    rows = rows.filter(({ receipt }) => receipt.paymentMethod === method);
  }
  if (status) {
    rows = rows.filter(({ receipt }) => receipt.paymentStatus === status);
  }

  rows.sort((a, b) => new Date(b.receipt.createdAt).getTime() - new Date(a.receipt.createdAt).getTime());
  return rows.slice(0, 100);
}

export async function getLocalReceiptDetails(env, id) {
  const state = await readState(env);
  const receipt = state.receipts.find((r) => r.id === id);
  if (!receipt) return null;
  const donor = receipt.donorId ? state.donors.find((d) => d.id === receipt.donorId) || null : null;
  return { ...receipt, donor, notifications: [] };
}

export async function listLocalDonors(env, { page = 1, pageSize = 20, search = "" } = {}) {
  const state = await readState(env);
  const needle = String(search || "").trim().toLowerCase();
  let list = state.donors;
  if (needle) {
    list = list.filter((d) =>
      [d.fullName, d.email, d.mobile].some((v) => String(v || "").toLowerCase().includes(needle))
    );
  }
  list = [...list].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const total = list.length;
  const start = (page - 1) * pageSize;
  return { items: list.slice(start, start + pageSize), total, page, pageSize };
}

export async function listLocalDonations(env, { page = 1, pageSize = 20 } = {}) {
  const state = await readState(env);
  const list = [...state.donations].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const total = list.length;
  const start = (page - 1) * pageSize;
  return { items: list.slice(start, start + pageSize), total, page, pageSize };
}

export async function getLocalPaymentsDashboardStats(env) {
  const state = await readState(env);
  const verifiedDonationPaise = state.donations
    .filter((d) => d.status === "verified")
    .reduce((sum, d) => sum + (Number(d.amountPaise) || 0), 0);
  const pendingDonationPaise = state.donations
    .filter((d) => d.status === "pending")
    .reduce((sum, d) => sum + (Number(d.amountPaise) || 0), 0);
  const recentDonations = [...state.donations]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 5);
  return {
    verifiedDonationPaise,
    pendingDonationPaise,
    totalDonors: state.donors.length,
    recentDonations,
  };
}
