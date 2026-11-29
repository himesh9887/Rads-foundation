# RADS Foundation completion audit

Audited 28 November 2026. This is evidence-based: a route or component is not marked complete merely because a file exists.

| Feature | Status | Evidence and next action |
| --- | --- | --- |
| Cloudflare Worker runtime | PARTIALLY IMPLEMENTED | `backend/worker/index.js` and `backend/wrangler.jsonc` route API traffic and static assets. Bundling reached local-server startup after an invalid Drizzle import was removed, but Windows Miniflare still reports `spawn UNKNOWN` for its Inspector proxy. Verify with `npm.cmd run dev:backend` locally. |
| Neon / Drizzle | BLOCKED BY NETWORK | Worker uses `@neondatabase/serverless` HTTP transport in `worker/utils/db.js`; schema and incremental migrations are in `backend/server/db/schema.js` and `backend/db/migrations/`. Read-only `npm.cmd run db:check` returned `fetch failed`; no migration was applied. |
| Admin seed | IMPLEMENTED BUT NOT TESTED | `backend/db/seeds/seed-admin.js` checks for an existing account and exits without changing it. It has not run because Neon cannot be reached. |
| Authentication | IMPLEMENTED BUT NOT TESTED | Login, logout, session and password-change routes are in `backend/worker/routes/auth.js`; hashed server sessions, CSRF and rate limiting are in `backend/worker/auth/session.js`. Unit tests cover PBKDF2 and cookie flags; live Neon tests are blocked. |
| Dashboard | IMPLEMENTED BUT NOT TESTED | `frontend/src/admin/AdminDashboard.jsx` calls protected dashboard API. Live aggregation has not been exercised. |
| Donors, events, programs | PARTIALLY IMPLEMENTED | CRUD UI and generic protected Worker routes exist. Request validation, details, exports, archival, and live tests are incomplete. |
| Donations / manual verification | PARTIALLY IMPLEMENTED | Schema, manual record validation and status update logic exist. No payment gateway/webhook code was added. History, reports and live verification tests remain incomplete. |
| Gallery / Cloudinary | BLOCKED BY CREDENTIALS | Admin signature flow and direct browser upload UI exist in `AdminGallery.jsx` and Worker media routes. It needs valid Cloudinary credentials and end-to-end validation/persistence tests. |
| CMS, enquiries, reports, settings | PARTIALLY IMPLEMENTED | Generic APIs exist; several admin screens still reference `frontend/src/admin/mock/adminMockData.js` or lack full API workflows. |
| Public website data | FRONTEND ONLY | Existing pages retain local data/fallback content. Published content APIs exist, but public pages have not been migrated to consume them safely. |
| Contact form | IMPLEMENTED BUT NOT TESTED | `frontend/src/services/contactService.js` calls `/api/contact`; Worker validates and persists enquiry data. Database test is blocked. |
| Security | PARTIALLY IMPLEMENTED | HttpOnly strict cookies, server-side sessions, CSRF on mutations, validation, CORS/security headers and login/contact rate limits exist. In-memory rate limiting is not durable; generic admin CRUD requires resource-specific validation and authorization review. |

## Checked commands

- `npm.cmd run lint`: passed with 4 warnings, 0 errors.
- `npm.cmd run test`: passed, 5 tests.
- `npm.cmd run build`: passed.
- `npm.cmd run db:check`: failed safely with `fetch failed`; no database change occurred.
- `npm.cmd --prefix backend run dev`: compiled and reached local-server startup, but emitted Windows `spawn UNKNOWN` from Miniflare's Inspector proxy.

## Security finding

`.env.example` briefly contained a real Neon-looking connection string in the working tree and its Git history. It has been replaced with a placeholder. Rotate that Neon password immediately and do not reuse it. `.env` and `backend/.dev.vars` are ignored and were inspected only for key names, not values.
