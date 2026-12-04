# Razorpay production setup

The donation form uses Razorpay Standard Checkout. The browser receives only
`RAZORPAY_KEY_ID`; the API secret and webhook secret must remain server-only.

1. Run database migration `0004_payment_receipts.sql` against the production
   Neon database before accepting payments.
2. In the Razorpay Dashboard, create Test Mode API keys first. Add these
   environment variables in the deployment that serves `/api`:

   ```text
   RAZORPAY_KEY_ID=rzp_test_...
   RAZORPAY_KEY_SECRET=...
   RAZORPAY_WEBHOOK_SECRET=<a new, separate random secret>
   ```

3. Add a Razorpay webhook at:

   ```text
   https://YOUR_DOMAIN/api/webhooks/razorpay
   ```

   Subscribe to `payment.captured` and `payment.failed`. Use the same webhook
   secret configured in `RAZORPAY_WEBHOOK_SECRET`.
4. Make a Test Mode payment and confirm that the success screen downloads a
   receipt and a `payment_receipts` row is created. Then replace the Test Mode
   keys with Live Mode keys in the production environment only.

The Vercel API functions and the Cloudflare Worker expose the same endpoints:
`POST /api/payments/create-order`, `POST /api/payments/verify`, and
`POST /api/webhooks/razorpay`. Do not deploy both as public endpoints for the
same domain; configure the webhook URL for the platform serving your site.
