# RADS backend integration map

This map describes the planned server-side integration. It does not represent
deployed infrastructure or real records.

| Existing feature | Required API | PostgreSQL tables | Frontend integration |
| --- | --- | --- | --- |
| Admin login/profile | `/api/auth/*` | `admin_users`, `admin_sessions`, `activity_logs` | Replace demo navigation with cookie-backed session checks. |
| Dashboard | `/api/admin/dashboard` | `donations`, `donors`, `campaigns`, `enquiries` | Replace `dashboardMetrics` and chart mock data. |
| Donations | `/api/admin/donations`, `/api/admin/donations/:id` | `donations`, `donors`, `donation_notes`, `payment_configurations` | Server paging/filtering; verified totals only. |
| Donors | `/api/admin/donors`, `/api/admin/donors/:id` | `donors`, `donations` | Protected donor list, detail, CSV export. |
| Campaigns | `/api/admin/campaigns` | `campaigns`, `donations` | Persist management UI; calculate collected amount from verified donations. |
| Gallery/media | `/api/admin/media/*`, `/api/public/gallery` | `media_assets`, `gallery_items`, `gallery_categories` | Authenticated Cloudinary signing/upload; public page receives published records only. |
| Content | `/api/admin/content`, `/api/public/content` | `website_content`, `content_sections` | Keep current static data as fallback until approved content is migrated. |
| Events/programs | `/api/admin/events`, `/api/admin/programs`, public equivalents | `events`, `programs` | Preserve current slug route behavior. |
| Contact form/enquiries | `/api/contact`, `/api/admin/enquiries` | `enquiries`, `enquiry_notes` | Replace local-only `contactService` with validated public submission. |
| Reports | `/api/admin/reports` | aggregate `donations`, `donors`, `campaigns` | Perform aggregation server-side; export authorised CSV. |
| UPI configuration | `/api/admin/payment-configurations`, `/api/public/payment-config` | `payment_configurations`, `payment_configuration_history` | Serve active public UPI details; no automatic payment verification. |
| Activity logs | internal service + `/api/admin/activity-logs` | `activity_logs` | Record security-sensitive admin changes from the server. |

## Proposed Vercel-compatible structure

```text
api/
  auth/login.js
  auth/logout.js
  auth/session.js
  admin/[resource].js
  public/[resource].js
  contact.js
server/
  db/
  auth/
  validation/
  services/
drizzle/
  migrations/
scripts/
  seed-admin.js
```

Secrets remain server-only. No database credentials, session secret, password,
or Cloudinary API secret belongs in `src/` or a `VITE_*` variable.
