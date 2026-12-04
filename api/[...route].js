import { withErrors, json } from "../backend/server/http.js";
import { createOrder, downloadReceipt, razorpayWebhook, verifyPayment } from "../backend/server/razorpay.js";

// The Hobby plan permits at most 12 Serverless Function entries. Keep the
// Razorpay endpoints in one Vercel entry while retaining their public URLs.
// Raw-body mode is required for webhook-signature verification; JSON bodies
// for the two checkout endpoints are parsed below instead.
export const config = { api: { bodyParser: false } };

async function readRawBody(request) {
  const chunks = [];
  for await (const chunk of request) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  return Buffer.concat(chunks).toString("utf8");
}

function routeParts(request) {
  const route = request.query?.route;
  return Array.isArray(route) ? route : typeof route === "string" ? [route] : [];
}

function methodNotAllowed(response, method) {
  response.setHeader("Allow", method);
  json(response, 405, { error: "METHOD_NOT_ALLOWED" });
}

export default withErrors(async (request, response) => {
  const route = routeParts(request);

  if (route[0] === "payments" && route[1] === "create-order" && route.length === 2) {
    if (request.method !== "POST") return methodNotAllowed(response, "POST");
    request.body = JSON.parse((await readRawBody(request)) || "{}");
    return createOrder(request, response);
  }

  if (route[0] === "payments" && route[1] === "verify" && route.length === 2) {
    if (request.method !== "POST") return methodNotAllowed(response, "POST");
    request.body = JSON.parse((await readRawBody(request)) || "{}");
    return verifyPayment(request, response);
  }

  if (route[0] === "receipts" && route[2] === "download" && route.length === 3) {
    if (request.method !== "GET") return methodNotAllowed(response, "GET");
    request.query.id = route[1];
    return downloadReceipt(request, response);
  }

  if (route[0] === "webhooks" && route[1] === "razorpay" && route.length === 2) {
    if (request.method !== "POST") return methodNotAllowed(response, "POST");
    return razorpayWebhook(request, response, await readRawBody(request));
  }

  return json(response, 404, { error: "NOT_FOUND" });
});
