import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema.js";
import { getEnv } from "../env.js";

let client;
export function db() {
  if (!client) client = drizzle({ client: neon(getEnv().databaseUrl), schema });
  return client;
}
