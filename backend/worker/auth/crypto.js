/**
 * Shared Web Crypto API helpers for Worker authentication.
 */

export async function sha256hex(value) {
  const encoder = new TextEncoder();
  const data = encoder.encode(value);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function randomBase64url() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=/g, "");
}

/**
 * Hash a password using PBKDF2 (Web Crypto). Returns a storable string.
 * Format: pbkdf2:iterations:salt:hash
 */
export async function passwordHash(password) {
  const salt = randomBase64url();
  const iterations = 100_000;
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: encoder.encode(salt), iterations, hash: "SHA-256" },
    keyMaterial,
    256
  );
  const hash = btoa(String.fromCharCode(...new Uint8Array(bits)));
  return `pbkdf2:${iterations}:${salt}:${hash}`;
}

/**
 * Verify a password against a stored PBKDF2 hash.
 */
export async function passwordMatches(password, storedHash) {
  if (!storedHash || !password) return false;

  if (storedHash.startsWith("$2b$") || storedHash.startsWith("$2a$")) {
    console.warn("Legacy bcrypt hash detected. Run `npm run seed:admin` to update to PBKDF2.");
    return false;
  }

  const parts = storedHash.split(":");
  if (parts.length !== 4 || parts[0] !== "pbkdf2") return false;
  const [, iterStr, salt, storedHashB64] = parts;
  const iterations = Number(iterStr);
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: encoder.encode(salt), iterations, hash: "SHA-256" },
    keyMaterial,
    256
  );
  const computedHash = btoa(String.fromCharCode(...new Uint8Array(bits)));
  if (computedHash.length !== storedHashB64.length) return false;
  let diff = 0;
  for (let i = 0; i < computedHash.length; i++) {
    diff |= computedHash.charCodeAt(i) ^ storedHashB64.charCodeAt(i);
  }
  return diff === 0;
}
