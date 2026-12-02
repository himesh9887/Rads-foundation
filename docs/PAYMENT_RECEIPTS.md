# Payment receipts deployment checklist

## What is implemented

- Razorpay orders are created only by the Cloudflare Worker.
- Checkout results are verified with the server-side Razorpay signature and the Razorpay Payments API.
- Signed Razorpay webhooks handle captured, failed, and processed-refund events. Webhook event IDs and payment IDs are unique, so retries do not create a second receipt.
- Captured payments receive an atomic yearly receipt number (`RADS-YYYY-000001`), a database receipt record, a PDF stored in private R2, and a token-protected download URL.
- Email is delivered through Resend only when `EMAIL_PROVIDER=resend` is configured. Missing providers are recorded as `not_configured`; no delivery is claimed.
- The admin's **Invoices & receipts** section lists real verified records, supports search/status filters, CSV export, and email resend requests.

## Database

Apply the normal Drizzle migration workflow before deploying the Worker:

```sh
npx drizzle-kit migrate --config=drizzle.config.js
```

This applies `backend/db/migrations/0004_payment_receipts.sql`. It only adds new tables and indexes; it does not change or delete existing donation data.

## Cloudflare and Razorpay

1. Create a private R2 bucket named `rads-receipts` (or change the name in `backend/wrangler.jsonc`).
2. Add Worker secrets: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `DATABASE_URL`, `SESSION_SECRET`, and `APP_URL`.
3. In Razorpay Test Mode, add the webhook URL `https://YOUR-WORKER-DOMAIN/api/webhooks/razorpay` and subscribe to `payment.captured`, `payment.failed`, `refund.processed`, and `refund.failed`. Set its secret to exactly `RAZORPAY_WEBHOOK_SECRET`.
4. Do a test UPI and card payment. Confirm a captured payment creates one receipt, downloads a PDF, appears in the admin screen, and that reposting the same webhook does not create another receipt.

## Email and SMS

For email, configure a verified Resend sender and add `EMAIL_PROVIDER=resend`, `EMAIL_API_KEY`, `EMAIL_FROM_ADDRESS`, and optionally `EMAIL_FROM_NAME` as Worker secrets. SMS is intentionally not sent until an approved provider adapter is configured; the system records its unavailable status instead of faking delivery.

## Compliance

Documents are labelled **Donation Receipt** and explicitly say they are not GST tax invoices. Do not add GSTIN, PAN, or 80G claims until verified organization details and legal approval are available.
