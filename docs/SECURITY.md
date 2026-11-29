# Security

The Worker uses PBKDF2 password hashes, random server-side session tokens stored as SHA-256 hashes, HttpOnly `SameSite=Strict` cookies, CSRF/origin verification for mutations, validation, and in-memory login/contact throttling. Production cookies are marked `Secure`.

The seed exits without changing an existing administrator. In-memory limits are not durable across Worker restarts. Generic CRUD needs fuller resource-specific validation and live security tests before production. No payment gateways, webhooks, or automatic verification are included.
