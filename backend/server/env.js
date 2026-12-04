const required = ["MONGODB_URI", "SESSION_SECRET", "APP_URL"];

export function getEnv() {
  const missing = required.filter((key) => !process.env[key]);
  if (missing.length) {
    const error = new Error(`Server configuration is incomplete: ${missing.join(", ")}. See .env.example.`);
    error.code = "CONFIGURATION_REQUIRED";
    error.statusCode = 503;
    throw error;
  }
  if (process.env.SESSION_SECRET.length < 32) {
    const error = new Error("SESSION_SECRET must be at least 32 characters.");
    error.code = "CONFIGURATION_REQUIRED";
    error.statusCode = 503;
    throw error;
  }
  return {
    mongoUri: process.env.MONGODB_URI,
    mongoDbName: process.env.MONGODB_DB || "rads_foundation",
    sessionSecret: process.env.SESSION_SECRET,
    appUrl: process.env.APP_URL,
    cloudinary: { cloudName: process.env.CLOUDINARY_CLOUD_NAME, apiKey: process.env.CLOUDINARY_API_KEY, apiSecret: process.env.CLOUDINARY_API_SECRET },
    maxImageBytes: Number(process.env.MAX_IMAGE_SIZE_MB || 10) * 1024 * 1024,
    maxVideoBytes: Number(process.env.MAX_VIDEO_SIZE_MB || 100) * 1024 * 1024,
  };
}

export function getCloudinaryEnv() {
  const env = getEnv();
  if (!env.cloudinary.cloudName || !env.cloudinary.apiKey || !env.cloudinary.apiSecret) {
    const error = new Error("Cloudinary is not configured. Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.");
    error.code = "MEDIA_CONFIGURATION_REQUIRED";
    error.statusCode = 503;
    throw error;
  }
  return env;
}
