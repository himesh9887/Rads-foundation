/**
 * RADS Foundation – Cloudflare Worker Entry Point
 * Handles all /api/* requests; static assets are served by Cloudflare automatically.
 */

import { handleAuth } from "./routes/auth.js";
import { handleAdmin } from "./routes/admin.js";
import { handleContact } from "./routes/contact.js";
import { handleAppointments } from "./routes/appointments.js";
import { handleMedia } from "./routes/media.js";
import { handlePublic } from "./routes/public.js";
import { handleHealth } from "./routes/health.js";
import { handlePayments, handleRazorpayWebhook, handleReceipts, handleAdminReceipts } from "./routes/payments.js";
import { corsHeaders, securityHeaders } from "./middleware/headers.js";
import { json, logServerError } from "./utils/response.js";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const pathname = url.pathname;

    // Always add security headers to every response
    const withHeaders = (response) => {
      const next = new Response(response.body, response);
      securityHeaders(next.headers);
      corsHeaders(request, next.headers, env);
      return next;
    };

    // Handle CORS preflight
    if (request.method === "OPTIONS") {
      const preflightResponse = new Response(null, { status: 204 });
      securityHeaders(preflightResponse.headers);
      corsHeaders(request, preflightResponse.headers, env);
      return preflightResponse;
    }

    try {
      // Dependency-free liveness probe. Keep this before every route that can
      // touch configuration, authentication, or the database.
      if (pathname === "/__debug/ping") {
        return withHeaders(json(200, { ok: true }));
      }

      // Health check
      if (pathname === "/api/health") {
        return withHeaders(await handleHealth(request, env));
      }

      // Authentication endpoints
      if (pathname.startsWith("/api/auth/")) {
        return withHeaders(await handleAuth(request, env, pathname));
      }

      if (pathname.startsWith("/api/payments/")) {
        return withHeaders(await handlePayments(request, env, pathname));
      }

      if (pathname === "/api/webhooks/razorpay") {
        return withHeaders(await handleRazorpayWebhook(request, env));
      }

      if (pathname.startsWith("/api/receipts/")) {
        return withHeaders(await handleReceipts(request, env, pathname));
      }

      // Admin endpoints (protected)
      if (pathname.startsWith("/api/admin/")) {
        if (pathname.startsWith("/api/admin/receipts")) return withHeaders(await handleAdminReceipts(request, env, pathname));
        return withHeaders(await handleAdmin(request, env, pathname));
      }

      // Media signature endpoint
      if (pathname.startsWith("/api/media/")) {
        return withHeaders(await handleMedia(request, env, pathname));
      }

      // Contact/enquiry form
      if (pathname === "/api/contact") {
        return withHeaders(await handleContact(request, env));
      }

      // Appointment booking & official letter submission/tracking
      if (pathname === "/api/appointments" || pathname.startsWith("/api/appointments/")) {
        return withHeaders(await handleAppointments(request, env, pathname));
      }

      // Public data endpoints
      if (pathname.startsWith("/api/public/")) {
        return withHeaders(await handlePublic(request, env, pathname));
      }

      // Unknown API route
      if (pathname.startsWith("/api/")) {
        return withHeaders(json(404, { error: "NOT_FOUND", message: "API route not found." }));
      }

      // Hand non-API requests to the configured static-assets binding. Its
      // single-page-application fallback returns index.html for React routes
      // such as /admin/login, while real /api/* paths remain handled above.
      if (env.ASSETS) return withHeaders(await env.ASSETS.fetch(request));

      return withHeaders(json(404, { error: "NOT_FOUND", message: "Static assets are not available. Build the frontend before starting the Worker." }));
    } catch (error) {
      logServerError("Unhandled worker error", error);
      return withHeaders(json(500, { error: "INTERNAL_ERROR", message: "An unexpected error occurred." }));
    }
  },
};
