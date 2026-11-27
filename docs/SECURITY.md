# Security

Secrets stay in server-only environment variables. Session tokens are random, stored hashed in PostgreSQL, delivered through HttpOnly/SameSite cookies, and revoked on logout. Passwords are bcrypt hashes. Manual UPI donations remain pending until an authorized admin verifies them; no gateway, webhook, or automatic payment verification is included.
