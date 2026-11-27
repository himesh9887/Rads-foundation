import test from "node:test";
import assert from "node:assert/strict";
import { contactSchema, donationSchema, upiSchema } from "../server/validation.js";
test("contact input rejects malformed email", () => assert.equal(contactSchema.safeParse({ name: "RADS User", email: "nope", subject: "Help", message: "This is a valid enough message." }).success, false));
test("manual donation uses integer paise", () => assert.equal(donationSchema.safeParse({ amountPaise: 10000, paymentMethod: "upi_manual", donationAt: new Date().toISOString() }).success, true));
test("UPI configuration validates VPA shape", () => assert.equal(upiSchema.safeParse({ upiId: "foundation@bank", displayName: "RADS", effectiveAt: new Date().toISOString() }).success, true));
