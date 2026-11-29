# Testing

Run from the repository root:

```powershell
npm.cmd run lint
npm.cmd run test
npm.cmd run build
npm.cmd run db:check
```

`db:check` is read-only. Only run `npm.cmd run db:migrate` after it reports the intended Neon database and table inventory. Then run `npm.cmd run seed:admin` only if the output reports no administrator.

The current automated suite verifies input validation plus Worker password/cookie primitives. It does not prove a live Neon database, Cloudinary upload, or real browser session until the external services are reachable.
