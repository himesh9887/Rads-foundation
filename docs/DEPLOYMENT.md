# Vercel deployment

Deploy from the repository root. The root build command runs the Vite application in `frontend/`; Vercel serves `frontend/dist`. Root `api/` forwarding entries load the backend implementation in `backend/`, allowing Vercel Function discovery while keeping the source organized separately.

Configure every variable from `.env.example` in Vercel. Test `/`, a nested public route, `/admin/login`, a protected admin route, and `/api/auth/me` in a preview deployment before production.
