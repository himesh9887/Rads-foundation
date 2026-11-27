import { and, asc, eq } from "drizzle-orm";
import { paymentConfigurations } from "../../server/db/schema.js";
import { db } from "../../server/db/client.js";
import { json, methodNotAllowed, withErrors } from "../../server/http.js";
export default withErrors(async (request, response) => { if (request.method !== "GET") return methodNotAllowed(response, ["GET"]); const [config] = await db().select({ upiId: paymentConfigurations.upiId, displayName: paymentConfigurations.displayName, instructions: paymentConfigurations.instructions, qrMediaId: paymentConfigurations.qrMediaId, effectiveAt: paymentConfigurations.effectiveAt }).from(paymentConfigurations).where(and(eq(paymentConfigurations.active, true))).orderBy(asc(paymentConfigurations.effectiveAt)).limit(1); json(response, 200, { config: config || null }); });
