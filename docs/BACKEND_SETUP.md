# Backend setup

The target backend is a Cloudflare Worker, with `backend/worker/index.js` as entry point and `backend/wrangler.jsonc` serving `frontend/dist` as static assets. It is not an Express or Vercel local server.

Open two PowerShell windows:

```powershell
npm.cmd run dev:frontend
npm.cmd run dev:backend
```

Vite proxies `/api` to Worker port 3000. Copy `backend/.dev.vars.example` to `backend/.dev.vars` and set only server-side values there. Do not commit it. The Worker currently reaches local-server startup but emits a Windows Miniflare Inspector `spawn UNKNOWN` diagnostic; this remains unresolved and is documented in the audit.

Use `DATABASE_URL`, `SESSION_SECRET` (32+ characters), `APP_URL`, and Cloudinary variables in Worker secrets. Root `.env` additionally supplies `ADMIN_LOGIN_ID` and `ADMIN_INITIAL_PASSWORD` for the one-time seed.
