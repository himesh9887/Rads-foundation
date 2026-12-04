import { db, serialize } from "../../server/db/client.js";
import { json, methodNotAllowed, withErrors } from "../../server/http.js";
export default withErrors(async (request, response) => { if (request.method !== "GET") return methodNotAllowed(response, ["GET"]); const config = await (await db()).collection("paymentConfigurations").find({ active: true }, { projection: { upiId: 1, displayName: 1, instructions: 1, qrMediaId: 1, effectiveAt: 1 } }).sort({ effectiveAt: 1 }).limit(1).next(); json(response, 200, { config: config ? serialize(config) : null }); });
