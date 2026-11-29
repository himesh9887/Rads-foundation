# Database setup

Set `DATABASE_URL` in the root local `.env` from the Neon connection-string dashboard. Use the Neon pooled PostgreSQL connection string and retain its `sslmode=require` parameter. First run `npm.cmd run db:check` to inspect the selected database without changing it. Apply the committed migration only after this check with `npm.cmd run db:migrate`; this does not happen automatically. Create the first administrator once with `npm.cmd run seed:admin` after setting `ADMIN_LOGIN_ID`, `ADMIN_INITIAL_PASSWORD`, and `SESSION_SECRET`.

No database migration has been applied by this repository without supplied credentials.
