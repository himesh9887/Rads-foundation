import { withErrors } from "../../backend/server/http.js";
import { createOrder } from "../../backend/server/razorpay.js";

export default withErrors(async (request, response) => {
  if (request.method !== "POST") { response.setHeader("Allow", "POST"); response.status(405).json({ error: "METHOD_NOT_ALLOWED" }); return; }
  await createOrder(request, response);
});
