/**
 * Public appointment & official letter endpoints:
 * - POST /api/appointments              (submit booking or official letter)
 * - GET  /api/appointments/track/:ref   (check status & admin reply by reference number)
 */

import { sql } from "drizzle-orm";
import { appointments, appointmentSequences } from "../../server/db/schema.js";
import { db } from "../utils/db.js";
import { isLocalFallbackMode } from "../utils/env.js";
import { bodyJson, getPathSegments } from "../utils/request.js";
import { json, methodNotAllowed, throwError, withErrors } from "../utils/response.js";
import { appointmentSchema, parse } from "../utils/validation.js";

const LOCAL_KEY = "_db/appointments.json";

async function readLocalList(env) {
  const obj = await env.LOCAL_MEDIA.get(LOCAL_KEY);
  if (!obj) return [];
  try {
    const parsed = await obj.json();
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeLocalList(env, list) {
  await env.LOCAL_MEDIA.put(LOCAL_KEY, JSON.stringify(list), {
    httpMetadata: { contentType: "application/json" },
  });
}

async function nextReferenceNumber(env, requestType) {
  const year = new Date().getFullYear();
  const tag = requestType === "letter" ? "LTR" : "APT";
  const [row] = await db(env)
    .insert(appointmentSequences)
    .values({ seqYear: year, currentValue: 1, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: appointmentSequences.seqYear,
      set: {
        currentValue: sql`${appointmentSequences.currentValue} + 1`,
        updatedAt: new Date(),
      },
    })
    .returning();
  return `RADS-${tag}-${year}-${String(row.currentValue).padStart(4, "0")}`;
}

export const handleAppointments = withErrors(async (request, env, pathname) => {
  const segments = getPathSegments(pathname, "/api/appointments");

  // GET /api/appointments/track/:referenceNumber
  if (segments[0] === "track" && segments[1]) {
    if (request.method !== "GET") return methodNotAllowed(["GET"]);
    const ref = decodeURIComponent(segments[1]).trim();
    if (!ref) throwError("Reference number is required.", 400);

    if (isLocalFallbackMode(env)) {
      const list = await readLocalList(env);
      const found = list.find((item) => String(item.referenceNumber || "").toLowerCase() === ref.toLowerCase());
      if (!found) throwError("Appointment or letter not found.", 404, "NOT_FOUND");
      return json(200, {
        referenceNumber: found.referenceNumber,
        requestType: found.requestType,
        purpose: found.purpose,
        fullName: found.fullName,
        preferredDate: found.preferredDate,
        preferredTime: found.preferredTime,
        subject: found.subject,
        status: found.status,
        adminNotes: found.adminNotes,
        createdAt: found.createdAt,
        updatedAt: found.updatedAt,
      });
    }

    const [found] = await db(env)
      .select({
        referenceNumber: appointments.referenceNumber,
        requestType: appointments.requestType,
        purpose: appointments.purpose,
        fullName: appointments.fullName,
        preferredDate: appointments.preferredDate,
        preferredTime: appointments.preferredTime,
        subject: appointments.subject,
        status: appointments.status,
        adminNotes: appointments.adminNotes,
        createdAt: appointments.createdAt,
        updatedAt: appointments.updatedAt,
      })
      .from(appointments)
      .where(sql`lower(${appointments.referenceNumber}) = lower(${ref})`)
      .limit(1);
    if (!found) throwError("Appointment or letter not found with this reference number.", 404, "NOT_FOUND");
    return json(200, found);
  }

  // POST /api/appointments
  if (segments.length === 0) {
    if (request.method !== "POST") return methodNotAllowed(["POST"]);
    const body = await bodyJson(request);
    const data = parse(appointmentSchema, body);

    if (isLocalFallbackMode(env)) {
      const list = await readLocalList(env);
      const year = new Date().getFullYear();
      const tag = data.requestType === "letter" ? "LTR" : "APT";
      const referenceNumber = `RADS-${tag}-${year}-${String(list.length + 1).padStart(4, "0")}`;
      const now = new Date().toISOString();
      const record = {
        id: crypto.randomUUID(),
        referenceNumber,
        requestType: data.requestType,
        purpose: data.purpose,
        fullName: data.fullName,
        phone: data.phone,
        email: data.email || null,
        address: data.address || null,
        preferredDate: data.preferredDate || null,
        preferredTime: data.preferredTime || null,
        subject: data.subject,
        message: data.message,
        status: "pending",
        adminNotes: null,
        createdAt: now,
        updatedAt: now,
      };
      list.unshift(record);
      await writeLocalList(env, list);
      return json(201, record);
    }

    const referenceNumber = await nextReferenceNumber(env, data.requestType);
    const [record] = await db(env)
      .insert(appointments)
      .values({
        referenceNumber,
        requestType: data.requestType,
        purpose: data.purpose,
        fullName: data.fullName,
        phone: data.phone,
        email: data.email || null,
        address: data.address || null,
        preferredDate: data.preferredDate || null,
        preferredTime: data.preferredTime || null,
        subject: data.subject,
        message: data.message,
        status: "pending",
      })
      .returning();

    return json(201, record);
  }

  return json(404, { error: "NOT_FOUND", message: "Appointment endpoint not found." });
});
