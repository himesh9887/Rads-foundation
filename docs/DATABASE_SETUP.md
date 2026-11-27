# Database setup

Set `DATABASE_URL` in a local `.env` from the Neon connection-string dashboard. Apply the committed migration with `npm.cmd run db:migrate`; this does not happen automatically. Create the first administrator once with `npm.cmd run seed:admin` after setting `ADMIN_LOGIN_ID`, `ADMIN_INITIAL_PASSWORD`, and `SESSION_SECRET`.

No database migration has been applied by this repository without supplied credentials.
