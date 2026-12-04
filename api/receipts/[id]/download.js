import { withErrors } from "../../../backend/server/http.js";
import { downloadReceipt } from "../../../backend/server/razorpay.js";

export default withErrors(async (request, response) => {
  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    response.status(405).json({ error: "METHOD_NOT_ALLOWED" });
    return;
  }
  await downloadReceipt(request, response);
});
