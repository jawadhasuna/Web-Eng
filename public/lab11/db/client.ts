import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import * as schema from "./schema";

// only one process may open the database files, so the extra helper processes of
// `next build` and of [id] pages in `next dev` get an empty in-memory database
const helper =
  process.env.NEXT_PHASE === "phase-production-build" ||
  process.argv[1]?.endsWith("processChild.js");

// keep one connection, even when the dev server reloads this file
const store = globalThis as unknown as { pglite?: PGlite };
export const client =
  store.pglite ?? new PGlite(helper ? undefined : "./data/pgdata");
store.pglite = client;

export const db = drizzle(client, { schema });
