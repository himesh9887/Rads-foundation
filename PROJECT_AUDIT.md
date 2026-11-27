# RADS Foundation — Project Audit

**Audit date:** 26 November 2026  
**Scope:** Local repository at `rads-foundation`, its tracked configuration, installed production packages, and HTTP checks of the supplied Vercel deployment. No application feature code was changed during this audit.

## Executive summary

The project is a well-organised **static React/Vite public website**, not yet a donation management platform. It has a polished public-site foundation, reusable presentation components, client-side routing, static content, a donation UI, and a UPI QR/intention-link flow.

It has **no backend, database, authentication, admin panel, payment gateway, payment verification, webhook, or persisted form data**. The present donation experience deliberately opens a UPI app or shows a static QR; it does not and cannot establish that money was received. Therefore it must not be used as the system of record for donations.

The safest upgrade path is incremental: preserve the existing Vite/React public UI, add server-side Vercel Functions under `/api`, connect a managed Postgres database, and replace only the service layer/donation flow with Razorpay-backed APIs. This avoids rebuilding the public website.

## 1. Existing architecture

| Area | Verified implementation | Status |
| --- | --- | --- |
| Frontend | React 18.3, React Router 6, Vite 6, Tailwind CSS v4, Framer Motion and Lucide icons | Present |
| App shape | Client-side single-page application (SPA), code-split route pages | Present |
| Layout | Shared navbar, footer, mobile drawer, announcement bar, donation modal, floating donate/back-to-top controls | Present |
| Content | JavaScript data files for programs, events, gallery, team, testimonials and impact numbers | Static/local only |
| Backend/API | No `api/`, server, Express/Next API, serverless function, or network-request implementation found | Absent |
| Database/ORM | No database client, schema, migration, ORM, or database environment variables found | Absent |
| Authentication | No login, sessions, tokens, password hashing, role checks, or protected routes found | Absent |
| Payments | UPI QR plus browser UPI deep link only; no Razorpay SDK/order/signature/webhook code | Not production-verifiable |
| Deployment | Vite static output (`dist`) deployed to Vercel; no `vercel.json` in repository | Partially configured |

### Installed dependencies and scripts

`package.json` defines these scripts:

```text
npm run dev       # Vite local development server
npm run build     # production build to dist/
npm run preview   # preview the production build
npm run lint      # ESLint
```

Production dependencies: `react`, `react-dom`, `react-router-dom`, `framer-motion`, `lucide-react`.

Development dependencies: Vite, React Vite plugin, Tailwind Vite plugin/Tailwind CSS, ESLint and React ESLint plugins/types.

No payment, database, authentication, validation, email, CMS, CSV-export, or server runtime dependency is installed.

## 2. Folder and file structure

```text
.
├── public/
│   └── favicon.svg
├── src/
│   ├── assets/                 # two UPI/QR image assets
│   ├── components/
│   │   ├── about/ common/ contact/ donation/ events/
│   │   ├── gallery/ home/ layout/ programs/ ui/
│   ├── context/                # DonationModalContext
│   ├── data/                   # static events, gallery, programs, team, etc.
│   ├── hooks/                  # useCountUp, useDonationFlow
│   ├── pages/                  # route page components
│   ├── services/               # client-side donation/contact seams only
│   ├── utils/                  # constants, media, payment helpers
│   ├── App.jsx                 # application routes
│   ├── main.jsx                # React/BrowserRouter entry point
│   └── index.css
├── index.html
├── vite.config.js
├── eslint.config.js
├── package.json / package-lock.json
└── .gitignore
```

The repository has one visible Git commit (`081ede1`, “first commit”) and a clean working tree when audited. Its configured GitHub remote is `himesh9887/Rads-foundation`.

## 3. Public pages and current functionality

### Routes implemented in `src/App.jsx`

| Route | Purpose |
| --- | --- |
| `/` | Home |
| `/about` | About, mission/vision/story |
| `/programs`, `/programs/:slug` | Program listing and details |
| `/education`, `/healthcare`, `/women-empowerment`, `/food-relief`, `/rural-development` | Dedicated program pages |
| `/gallery` | Client-side filterable gallery/lightbox |
| `/events`, `/events/:slug` | Event listing/details |
| `/team` | Team page |
| `/donate` | Donation amount/form/UPI UI |
| `/transparency` | Transparency content |
| `/contact` | Contact information, map and client-only contact form |
| `/privacy-policy`, `/terms` | Legal placeholder pages |
| `*` | Not-found page |

The requested future **Refund and Cancellation Policy** route/page does not exist.

### Design and content implementation

- The UI is responsive through Tailwind breakpoints and includes desktop/mobile navigation.
- Pages use shared layout/UI components and lazy-loaded route modules, so the public UI is reusable and should be retained.
- SEO component updates title, meta description, Open Graph basics and canonical URL in the browser. It currently hardcodes `https://radsfoundation.org`, not the supplied Vercel domain.
- Programs, event entries, gallery items, team members, impact figures and testimonials are static JavaScript content, not database records.
- `src/utils/media.js` confirms that program/gallery/event visuals are branded generated illustrations, not uploaded organisation photographs. The gallery management feature will need persistent media storage and real image handling.
- Contact details, social URLs, map location and impact content are centralised in `src/utils/constants.js`. Several are clearly placeholder/generic values and need factual verification before production use.

## 4. Backend and database status

### Backend: absent

No API routes, backend source directory, serverless functions, fetch/Axios calls, server configuration, or server-side environment-variable access were found. The only “services” are deliberately client-side placeholders:

- `donationService.startDonation()` calls the UPI deep-link helper.
- `donationService.verifyDonation()` always throws “not implemented”.
- `contactService.sendMessage()` resolves locally and makes **no network request**.

### Database: absent

No database connection, schema, migrations, ORM/query builder, or persistence layer exists. Donor and contact form values live only in React state and are discarded. There are consequently no donation records, donor records, payment status records, audit logs, or admin users to manage.

## 5. Payment and donation status

### What exists

- Preset and custom donation amounts with client-side amount validation (minimum ₹1; maximum ₹500,000).
- Optional donor name/mobile/email fields with client-side format checks.
- A static QR image and a `upi://pay` deep link generated from a public UPI ID/name stored in frontend constants.
- UI wording correctly avoids claiming that opening a UPI app equals a successful payment.
- A useful `donationService` seam and `useDonationFlow` hook that can be replaced internally without redesigning the UI.

### What does not exist

- Razorpay Checkout.
- Server-side order creation.
- Server-side Razorpay payment signature verification.
- Razorpay webhook endpoint/signature verification.
- Idempotency/duplicate-event controls.
- Payment success/pending/failed persistence or reconciliation.
- Donation receipt/confirmation page.
- Any secure link between a donor form and a completed payment.

### Important conclusion

The current UPI intent can only indicate that a mobile payment app was opened. A donor may cancel, alter the amount, pay another recipient, or pay successfully without this website learning the result. It is not safe to count an intent as a donation, send a receipt from it, or expose it in an admin dashboard as paid.

## 6. Environment variables and deployment

### Environment configuration

- No `.env`, `.env.local`, other project environment file, or `.env.example` exists in the repository.
- No `import.meta.env` or `process.env` usage was found in application source.
- `.gitignore` correctly ignores `.env`, `.env.local`, and `.env.*.local`; it does not ignore every possible `.env.*` file and should be tightened when server secrets are introduced.
- No secret values were displayed during this audit.

### Vercel deployment

- There is no committed `vercel.json`, `.vercel/` project metadata, API function directory, redirects/rewrites config, or deployment workflow configuration.
- Vite is configured to build to `dist/`, which is the correct static output folder for Vercel’s Vite preset.
- HTTP check of `https://rads-foundation-ckva.vercel.app/` returned **200 OK** and Vercel serves it over HTTPS with HSTS.
- Direct HTTP check of `https://rads-foundation-ckva.vercel.app/donate` returned **404 Not Found**. This is a production bug: opening, refreshing, or sharing a client-side route directly fails because Vercel is not rewriting unknown paths to `index.html`.
- The regular text web reader could not open the supplied Vercel URL, but the direct HTTP checks above completed successfully.

## 7. Audit checks run

| Check | Result |
| --- | --- |
| `npm.cmd run lint` | 0 errors; 1 React Fast Refresh warning in `DonationModalContext.jsx` because it exports both a component and a hook |
| `npm.cmd run build` | Passed after running outside the restrictive filesystem sandbox; Vite generated production assets successfully |
| `npm.cmd audit --omit=dev --audit-level=low` | 2 moderate production dependency vulnerabilities reported through `react-router` / `react-router-dom` (CVE/GHSA advisories shown by npm) |
| Root Vercel HTTP request | 200 OK |
| Direct Vercel `/donate` request | 404 Not Found |

The dependency audit recommends a breaking upgrade to `react-router-dom@7.18.7`. Do **not** run `npm audit fix --force` blindly; route behavior must be tested during an intentional React Router migration.

## 8. Missing features versus the target platform

### Public site

- Refund and Cancellation Policy page/link.
- Production-ready legal copy and actual “last updated” dates.
- Verified organisation/contact/social details and real programme/gallery media.
- Real contact message delivery/storage and staff notification.
- Donation confirmation/receipt page.

### Admin area

All requested admin capability is missing: admin login/logout, admin provisioning/password management, protected routes/APIs, dashboard/statistics, donation/donor lists, status filters/search/date range, CSV export, gallery management, and website content management.

### Donation system

All server-backed payment requirements are missing: Razorpay, order creation, server verification, webhook verification, idempotent duplicate prevention, payment lifecycle storage, verified status tracking and formal confirmation.

## 9. Risks, bugs and security findings

Priority reflects likely impact once the site is used by real donors.

| Priority | Finding | Evidence / impact | Recommended action |
| --- | --- | --- | --- |
| Critical | No verifiable payment backend | UPI app opening is the only payment action; no records or verification exist | Do not treat UI actions as donations; implement Razorpay server APIs + webhook before donation accounting |
| High | Deep-link SPA routing fails in production | Vercel `/donate` returns 404 | Add a Vercel SPA rewrite before the next public release |
| High | No admin authentication/authorisation | No admin or API layer exists | Create server-enforced authentication, roles and protected admin APIs; never rely on frontend route hiding |
| High | No data persistence/auditability | Forms and donation attempts are lost | Add managed database tables, audit fields and controlled retention |
| High | Legal pages are placeholders; refund policy absent | Source labels Privacy/Terms as placeholder content | Obtain legal/organisation-approved copy before collecting donor data or taking online payments |
| Medium | Contact form suggests success without transmission | Service returns a local promise; data is not sent or even persisted | Replace with validated server endpoint and clear delivery/error handling |
| Medium | Static/or potentially inaccurate public data | Events are hardcoded and some current-date statuses are stale (for example 18 Oct 2026 remains `upcoming` on audit date 26 Nov 2026) | Make content manageable or review it before launch |
| Medium | Placeholder organisation metadata | Generic phone/email/social links/map values are hardcoded | Confirm legal name, address, contacts, tax/registration details and official social links |
| Medium | Canonical domain mismatch | SEO uses `https://radsfoundation.org`, while provided live URL is Vercel | Set an approved primary domain and configure canonical/base URL through documented environment configuration |
| Medium | Dependency advisories | `npm audit` reports 2 moderate React Router vulnerabilities | Plan/test an intentional Router upgrade; avoid force upgrades |
| Low | Text encoding artefacts | Multiple source strings render as mojibake such as `â€”`, `â‚¹`, `Â©` | Normalise files to UTF-8 and verify browser rendering |
| Low | Minimal response-security configuration | Vercel root response has HSTS but no project-defined CSP, frame, referrer or MIME hardening headers visible in the audited response | Add appropriate Vercel headers after assessing third-party needs (Razorpay, Maps, fonts) |
| Low | No automated tests/CI | No test scripts, test files or CI configuration found | Add API/payment unit tests and a small end-to-end smoke suite during implementation |

## 10. What is reusable

Retain and build around these pieces:

- Public Vite/React application and all existing visual design/layout components.
- `Layout`, navigation, page components, responsive styling, reusable cards/modals/buttons and SEO component (with configuration correction).
- Public program, gallery and events page patterns; their data sources can progressively move to the database/CMS.
- `DonationAmountSelector`, `DonationForm`, `useDonationFlow`, and `donationService` abstraction. Replace their internal payment operation, make donor fields required as appropriate, and keep verified status entirely server-controlled.
- Central constants/data organisation as a temporary content source.

Do not reuse the UPI deep-link result as payment confirmation, the simulated contact service as a production contact mechanism, or frontend-only data for anything security-sensitive.

## 11. Recommended target architecture

### Recommended: keep React/Vite; add Vercel Functions + Postgres

This is the lowest-risk evolution because it retains the current public frontend and Vercel deployment.

```text
React/Vite public app + admin UI
          |
          | HTTPS /api requests (same Vercel deployment)
          v
Vercel Node.js Functions
  - authentication/session endpoints
  - Razorpay order creation
  - payment signature verification
  - raw-body Razorpay webhook endpoint
  - admin/content/donation APIs
          |
          v
Managed PostgreSQL (recommended: Neon or Supabase Postgres)
  - admins, sessions
  - donors, donations, payment events
  - gallery/content records, audit fields

Razorpay Checkout <--> browser
Razorpay webhooks -----> Vercel webhook endpoint
Media uploads ----------> managed object storage (Cloudinary/S3/Supabase Storage)
```

### Suggested implementation choices

- **Database:** managed PostgreSQL (Neon is a simple Vercel-friendly choice; Supabase Postgres is also viable if its storage/admin tools are preferred).
- **Database access/migrations:** Drizzle ORM with Postgres, or a small parameterised SQL layer if keeping dependencies minimal. Choose one and commit migrations to Git.
- **Validation:** Zod schemas shared where helpful between client and server; every API validates again on the server.
- **Admin auth:** a single initially provisioned admin (no public registration), password hashed with `bcryptjs` or `argon2`, and short-lived signed HttpOnly/Secure/SameSite session cookies. Add rate limiting and secure password reset/change flow.
- **Payments:** Razorpay server SDK or documented REST API. Secret key and webhook secret only in Vercel server environment variables. The browser receives only the Razorpay Key ID and an order payload created by the server.
- **Media:** store images outside the database/application bundle; save URLs and metadata in the database.
- **CSV:** generate server-side from authorised, filtered donation queries; escape spreadsheet-formula cells.

### Payment flow that must be enforced

1. Browser validates convenience fields, then calls a server endpoint to create a pending donation and Razorpay order.
2. Server validates/sanitises request, calculates/limits amount in paise, creates a unique local donation, and creates the Razorpay order.
3. Browser opens Razorpay Checkout using only the public Key ID/order data.
4. Browser submits Razorpay payment/order/signature to a server verification endpoint. Server verifies cryptographically and updates the matching local record in a transaction.
5. Razorpay webhook independently verifies the **raw request body** using the webhook secret. It records the provider event ID exactly once and updates payment status idempotently.
6. Admin dashboard and receipt/confirmation pages use only server-recorded verified status. Webhook/reconciliation remains the source of truth if browser verification is interrupted.

## 12. Proposed data model (initial)

- `admin_users`: id, email, password_hash, role, active, created_at, updated_at, last_login_at.
- `admin_sessions`: session identifier/hash, admin id, expiry, created/revoked timestamps.
- `donors`: id, name, email, mobile, consent fields, timestamps. Avoid duplicate identity assumptions; normalise carefully.
- `donations`: id/receipt reference, donor id, amount_paise, currency, status (`created`, `pending`, `paid`, `failed`, `refunded`), Razorpay order/payment IDs, verified timestamp, created/updated timestamps.
- `payment_events`: provider event ID (unique), event type, payload hash/raw payload retention policy, processed status, received timestamp. This is the idempotency guard for webhooks.
- `gallery_items` and `site_content`: title/body/media URL/status/sort order/author/audit timestamps for basic CMS needs.

Use database unique constraints for Razorpay order ID, Razorpay payment ID and webhook event ID. Application checks alone are not enough to prevent duplicates.

## 13. Required services/accounts

1. **Razorpay business account** with KYC completed, API Key ID/Secret, webhook configuration, and an approved settlement bank account.
2. **Vercel project access** for deployment and server environment variables.
3. **Managed PostgreSQL** account/project (Neon or Supabase) and a production database.
4. **Image storage** provider (Cloudinary, S3-compatible storage, or Supabase Storage) if gallery uploads are required.
5. **Custom domain/DNS access** for the real public domain and email sender setup if donation/contact emails will be sent.
6. **Legal/organisational approval** for privacy, terms, refund/cancellation policy, donation receipts, retention policy and public organisation details.

## 14. Implementation roadmap

### Stage 0 — Stabilise existing public release

- Add SPA rewrite for Vercel and test direct page links/refreshes.
- Correct confirmed contact/social/domain metadata, encoding issues and stale event data.
- Add the approved Refund and Cancellation Policy page.
- Replace legal placeholder text only after it is approved.
- Decide whether to retain the current UPI QR temporarily; label it clearly as a manual/offline donation method until Razorpay goes live.

### Stage 1 — Foundation/backend

- Add `.env.example` with names only, safe `.gitignore` rules, database migrations and Vercel Function structure.
- Provision database and create admin through a one-time controlled seed/command (never a public registration route).
- Implement server validation, authentication, session protection, API error conventions, rate limits and audit logging.

### Stage 2 — Secure donations

- Integrate Razorpay order creation and Checkout while preserving the current donation page’s visual design.
- Implement server signature verification, raw webhook verification, event idempotency and duplicate constraints.
- Build verified donation confirmation/receipt flow and staff notification/reconciliation view.
- Test success, failure, cancel, retry, duplicate webhook and tampered signature paths.

### Stage 3 — Admin operations

- Add protected `/admin` routes: dashboard, donations, donors, date/search/status filters, CSV export and password management.
- Implement gallery uploads/management and basic editable website content.
- Add pagination, audit history and least-privilege safeguards.

### Stage 4 — Quality and launch

- Add unit/integration tests for APIs and payment verification; add end-to-end donation/admin smoke tests.
- Configure production headers, monitoring/error tracking, backups, database retention and operational documentation.
- Perform a Razorpay test-mode end-to-end review before live keys are enabled.

## 15. Decisions requiring approval before implementation

1. Approve the architecture: **keep Vite/React + Vercel Functions + managed Postgres**, rather than migrating the whole public site to another framework.
2. Choose the database/storage provider: **Neon + Cloudinary** is a simple default; **Supabase** is a valid all-in-one alternative.
3. Confirm the exact legal organisation identity, public contact details, official domain, and whether the current UPI QR/VPA is authorised for public donations.
4. Provide/confirm Razorpay business account readiness and the specific events to subscribe to for webhooks.
5. Decide the donor communications policy: confirmation email/SMS, receipt wording, consent, data retention and who may access donor data.
6. Approve whether content/gallery should be database-admin-managed immediately or whether static content should remain during the first secure donation release.
7. Approve a deliberate React Router upgrade plan; do not use `npm audit fix --force` without compatibility testing.

## Beginner setup commands (for later stages only)

No new package should be installed until the architecture choices above are approved. The current project can be run locally with:

```powershell
npm.cmd install
npm.cmd run dev
npm.cmd run lint
npm.cmd run build
```

On this Windows machine, use `npm.cmd` rather than `npm` because the PowerShell execution policy blocks `npm.ps1`.
