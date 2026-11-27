# Project structure

`frontend/` contains the React/Vite application. `backend/` contains API implementations, server modules, schema, migrations, seeds, and backend tests. The root `api/` directory contains Vercel Function forwarding entries only; Vercel requires function entries at the deployed project root for a plain Vite deployment.

Use root scripts for normal development: `npm.cmd run dev`, `npm.cmd run test`, `npm.cmd run build`, and `npm.cmd run db:migrate`.
