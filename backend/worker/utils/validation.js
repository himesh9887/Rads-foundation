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

const safePhotoUrl = z
  .string()
  .trim()
  .max(400_000)
  .refine(
    (val) =>
      val === "" ||
      val.startsWith("https://") ||
      val.startsWith("http://") ||
      val.startsWith("/api/") ||
      val.startsWith("/media/") ||
      val.startsWith("data:image/jpeg;base64,") ||
      val.startsWith("data:image/png;base64,") ||
      val.startsWith("data:image/webp;base64,"),
    "Photo must be a valid image upload or URL."
  );

export const idCardSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required.").max(160),
  phone: z
    .string()
    .trim()
    .min(7, "Please enter a valid contact number.")
    .max(30, "Contact number is too long.")
    .regex(/^[0-9+\-\s()]{7,30}$/, "Contact number contains invalid characters."),
  address: z.string().trim().min(5, "Address is required.").max(1000),
  memberType: z.enum(["Volunteer", "Member", "Coordinator", "User", "Intern", "Trustee", "Donor", "Other"]).optional().default("Volunteer"),
  designation: z.string().trim().min(1).max(120).optional().default("Member"),
  experienceYears: z.string().trim().max(40).optional().nullable(),
  workDetails: z.string().trim().max(1000).optional().nullable(),
  joiningDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable().or(z.literal("")),
  bloodGroup: z.string().trim().max(16).optional().nullable(),
  mediaId: z.string().uuid().optional().nullable(),
  photoUrl: safePhotoUrl.optional().nullable(),
  issueDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  validUntil: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  status: z.enum(["draft", "published", "archived"]).optional().default("draft"),
});

export const idCardUpdateSchema = z.object({
  fullName: z.string().trim().min(2).max(160).optional(),
  phone: z.string().trim().min(7).max(30).regex(/^[0-9+\-\s()]{7,30}$/).optional(),
  address: z.string().trim().min(5).max(1000).optional(),
  memberType: z.enum(["Volunteer", "Member", "Coordinator", "User", "Intern", "Trustee", "Donor", "Other"]).optional(),
  designation: z.string().trim().min(1).max(120).optional(),
  experienceYears: z.string().trim().max(40).optional().nullable(),
  workDetails: z.string().trim().max(1000).optional().nullable(),
  joiningDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable().or(z.literal("")),
  bloodGroup: z.string().trim().max(16).optional().nullable(),
  mediaId: z.string().uuid().optional().nullable(),
  photoUrl: safePhotoUrl.optional().nullable(),
  issueDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  validUntil: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  status: z.enum(["draft", "published", "archived"]).optional(),
});

export const appointmentSchema = z.object({
  requestType: z.enum(["appointment", "letter"]).optional().default("appointment"),
  purpose: z.string().trim().min(2).max(120).optional().default("General Meeting"),
  fullName: z.string().trim().min(2, "Full name is required.").max(160),
  phone: z
    .string()
    .trim()
    .min(7, "Please enter a valid mobile number.")
    .max(30)
    .regex(/^[0-9+\-\s()]{7,30}$/, "Mobile number contains invalid characters."),
  email: z.string().trim().email("Please enter a valid email address.").max(254).optional().or(z.literal("")).nullable(),
  address: z.string().trim().max(1000).optional().nullable(),
  preferredDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")).nullable(),
  preferredTime: z.string().trim().max(40).optional().nullable(),
  subject: z.string().trim().min(3, "Subject is required.").max(200),
  message: z.string().trim().min(10, "Please write at least 10 characters in your message / letter.").max(5000),
});

export const appointmentUpdateSchema = z.object({
  status: z.enum(["pending", "confirmed", "completed", "cancelled"]).optional(),
  adminNotes: z.string().trim().max(2000).optional().nullable(),
  preferredDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")).nullable(),
  preferredTime: z.string().trim().max(40).optional().nullable(),
});

export const expenseSchema = z.object({
  title: z.string().trim().min(2, "Expense title is required.").max(200),
  category: z.string().trim().min(2).max(100).optional().default("General"),
  amountPaise: z.number().int().positive("Amount must be greater than zero.").max(500_000_000),
  expenseDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date (YYYY-MM-DD)."),
  paidTo: z.string().trim().max(160).optional().nullable(),
  paymentMode: z.enum(["cash", "upi", "bank_transfer", "cheque", "other"]).optional().default("cash"),
  billNumber: z.string().trim().max(80).optional().nullable(),
  description: z.string().trim().max(2000).optional().nullable(),
  receiptUrl: safePhotoUrl.optional().nullable(),
  status: z.enum(["draft", "published", "archived"]).optional().default("published"),
});

export const expenseUpdateSchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  category: z.string().trim().min(2).max(100).optional(),
  amountPaise: z.number().int().positive().max(500_000_000).optional(),
  expenseDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  paidTo: z.string().trim().max(160).optional().nullable(),
  paymentMode: z.enum(["cash", "upi", "bank_transfer", "cheque", "other"]).optional(),
  billNumber: z.string().trim().max(80).optional().nullable(),
  description: z.string().trim().max(2000).optional().nullable(),
  receiptUrl: safePhotoUrl.optional().nullable(),
  status: z.enum(["draft", "published", "archived"]).optional(),
});

export function parse(schema, body) {
  const result = schema.safeParse(body);
  if (!result.success) {
    throwError(result.error.issues[0].message, 400, "VALIDATION_ERROR");
  }
  return result.data;
}
