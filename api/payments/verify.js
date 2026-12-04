import { withErrors } from "../../backend/server/http.js";
import { verifyPayment } from "../../backend/server/razorpay.js";

export default withErrors(async (request, response) => {
  if (request.method !== "POST") { response.setHeader("Allow", "POST"); response.status(405).json({ error: "METHOD_NOT_ALLOWED" }); return; }
  await verifyPayment(request, response);
});
