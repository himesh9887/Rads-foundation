/**
 * Zod-based validation for the Cloudflare Worker.
 * Mirrors the backend/server/validation.js but adapted for Worker use.
 */

import { z } from "zod";
import { throwError } from "./response.js";

export const loginSchema = z.object({
  loginId: z.string().trim().min(3).max(120),
  password: z.string().min(1).max(256),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z
    .string()
    .min(12)
    .max(256)
    .regex(/[A-Z]/, "Password must include an uppercase letter.")
    .regex(/[a-z]/, "Password must include a lowercase letter.")
    .regex(/[0-9]/, "Password must include a number."),
});

export const contactSchema = z.object({
  name: z.string().trim().min(2).max(160),
  email: z.string().trim().email().max(254),
  mobile: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/)
    .optional()
    .or(z.literal("")),
  subject: z.string().trim().min(2).max(200),
  message: z.string().trim().min(10).max(5000),
  consent: z.boolean().optional().default(false),
});

export const donationSchema = z.object({
  donorId: z.string().uuid().optional().nullable(),
  campaignId: z.string().uuid().optional().nullable(),
  amountPaise: z.number().int().positive().max(50_000_000),
  paymentMethod: z.enum(["upi_manual", "cash", "bank_transfer", "cheque", "other"]),
  paymentReference: z.string().trim().max(160).optional().nullable(),
  upiTransactionReference: z.string().trim().max(160).optional().nullable(),
  donationAt: z.string().datetime(),
  receivedAt: z.string().datetime().optional().nullable(),
  adminNotes: z.string().trim().max(5000).optional().nullable(),
});

export const upiSchema = z.object({
  upiId: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9._-]{2,256}@[a-z0-9.-]{2,64}$/),
  displayName: z.string().trim().min(2).max(160),
  instructions: z.string().trim().max(2000).optional().nullable(),
  effectiveAt: z.string().datetime(),
});

export function parse(schema, body) {
  const result = schema.safeParse(body);
  if (!result.success) {
    throwError(result.error.issues[0].message, 400, "VALIDATION_ERROR");
  }
  return result.data;
}
