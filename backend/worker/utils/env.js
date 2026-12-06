/**
 * Environment variable helpers for the Cloudflare Worker.
 * env is passed from the Worker fetch handler (from wrangler.jsonc bindings / secrets).
 */

export function getEnv(env) {
  const missing = ["DATABASE_URL", "SESSION_SECRET", "APP_URL"].filter((k) => !env[k]);
  if (missing.length) {
    const error = new Error(`Server configuration is incomplete: ${missing.join(", ")}. Add these as Wrangler secrets.`);
    error.code = "CONFIGURATION_REQUIRED";
    error.statusCode = 503;
    throw error;
  }
  if (env.SESSION_SECRET.length < 32) {
    const error = new Error("SESSION_SECRET must be at least 32 characters.");
    error.code = "CONFIGURATION_REQUIRED";
    error.statusCode = 503;
    throw error;
  }
  return {
    databaseUrl: env.DATABASE_URL,
    // Legacy local-only resolver bridge. It is ignored unless the separate
    // LOCAL_NEON_PROXY_ENABLED flag is explicitly set to true.
    neonHttpProxyUrl: env.NEON_HTTP_PROXY_URL || "",
    localNeonProxyEnabled: env.ENVIRONMENT === "development" && env.LOCAL_NEON_PROXY_ENABLED === "true",
    sessionSecret: env.SESSION_SECRET,
    appUrl: env.APP_URL,
    razorpayKeyId: env.RAZORPAY_KEY_ID || "",
    isProduction: env.ENVIRONMENT === "production",
    // This must be both explicitly enabled and running in Wrangler's local
    // development environment. Production ignores this flag entirely.
    localAdminBypass: env.ENVIRONMENT === "development" && env.LOCAL_ADMIN_BYPASS === "true",
    cloudinary: {
      cloudName: env.CLOUDINARY_CLOUD_NAME || "",
      apiKey: env.CLOUDINARY_API_KEY || "",
      apiSecret: env.CLOUDINARY_API_SECRET || "",
    },
    maxImageBytes: Number(env.MAX_IMAGE_SIZE_MB || 10) * 1024 * 1024,
    maxVideoBytes: Number(env.MAX_VIDEO_SIZE_MB || 100) * 1024 * 1024,
  };
}

export function getCloudinaryEnv(env) {
  const config = getEnv(env);
  if (!config.cloudinary.cloudName || !config.cloudinary.apiKey || !config.cloudinary.apiSecret) {
    const error = new Error("Cloudinary is not configured. Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET as Wrangler secrets.");
    error.code = "MEDIA_CONFIGURATION_REQUIRED";
    error.statusCode = 503;
    throw error;
  }
  return config;
}

export function isDevelopment(env) {
  return env?.ENVIRONMENT === "development";
}

export function getAllowedOrigins(env) {
  const configured = String(env?.APP_URL || "")
    .split(",")
    .map((item) => item.trim().replace(/\/$/, ""))
    .filter(Boolean);

  if (env?.ENVIRONMENT === "production" && configured.some((url) => url.startsWith("https://"))) {
    for (const origin of [
      "https://radsfoundation.com",
      "https://www.radsfoundation.com",
      "https://rads-foundation.onrender.com",
    ]) {
      if (!configured.includes(origin)) configured.push(origin);
    }
  }

  return configured;
}

export function hasDatabase(env) {
  return Boolean(env?.DATABASE_URL);
}

export function hasCloudinary(env) {
  return Boolean(env?.CLOUDINARY_CLOUD_NAME && env?.CLOUDINARY_API_KEY && env?.CLOUDINARY_API_SECRET);
}

export function isLocalFallbackMode(env) {
  return isDevelopment(env) && !hasDatabase(env) && Boolean(env?.LOCAL_MEDIA);
}

export function getUploadLimits(env) {
  return {
    maxImageBytes: Number(env?.MAX_IMAGE_SIZE_MB || 10) * 1024 * 1024,
    maxVideoBytes: Number(env?.MAX_VIDEO_SIZE_MB || 100) * 1024 * 1024,
  };
}

