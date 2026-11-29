# Cloudflare setup

Build the frontend first, then run the Worker from `backend/`.

```powershell
npm.cmd run build
npm.cmd run dev:backend
```

For local Worker secrets, copy `backend/.dev.vars.example` to `backend/.dev.vars` and set `DATABASE_URL`, `SESSION_SECRET`, `APP_URL`, and Cloudinary variables. Do not commit that file.

For production, authenticate with Wrangler, then add each server secret with `wrangler secret put NAME --env production` from `backend/`. Run `npm.cmd --prefix backend run deploy` only after validating a preview. Do not remove the existing Vercel deployment or change DNS until Cloudflare is verified and approved.

The current Windows runtime still needs investigation for Miniflare's Inspector `spawn UNKNOWN` diagnostic. It is not suppressed by this project.
