# Backend setup and deployment

## Required services

- Create a Neon PostgreSQL database and copy its pooled connection string to `DATABASE_URL`.
- Create a Cloudinary product environment; copy its cloud name, API key and API secret.
- Generate a random `SESSION_SECRET` of at least 32 characters. It is not a browser value.
- Choose a one-time `ADMIN_LOGIN_ID` and strong `ADMIN_INITIAL_PASSWORD` (12+ characters).

## Local setup

1. Copy `.env.example` to `.env` and replace placeholders. Never commit `.env`.
2. Run `npm.cmd run db:migrate` to apply the committed Drizzle migrations.
3. Run `npm.cmd run seed:admin` exactly once. It is idempotent and never prints a password.
4. Run `npm.cmd run dev`.

The Vite development server does not emulate Vercel Functions by itself. Use `vercel dev` after linking a Vercel project when you need to exercise `/api/*` locally.

## Vercel deployment

In Vercel Project Settings → Environment Variables, add every variable from `.env.example` with production values. Do not add `VITE_` prefixes. Set `APP_URL` to the exact public HTTPS origin. Deploy normally; Vercel detects `api/` Node Functions and Vite builds `dist/`.

Run migrations from a controlled CI/deployment terminal with the production `DATABASE_URL` before releasing API code. Do not run unreviewed destructive SQL against production.

## Media uploads

An authenticated admin requests a short-lived Cloudinary signature from `/api/media/signature`; the browser uploads directly to Cloudinary and then stores returned metadata through the protected admin media endpoint. The Cloudinary secret never reaches the browser.

## Payments

This build has no Razorpay, bank integration, webhook, or automatic verification. UPI configuration only controls what payment details are displayed. Manual payments remain pending until an authorised admin records a received date and verifies them.
