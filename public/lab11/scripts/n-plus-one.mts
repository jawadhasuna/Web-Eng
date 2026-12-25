import { asc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { client } from "../db/client";
import * as schema from "../db/schema";
import { bookings, slots } from "../db/schema";

// A second db object with a logger, so every query is counted.
let queries = 0;
const db = drizzle(client, {
  schema,
  logger: { logQuery: () => void queries++ },
});

console.log("Version A: one query for the slots, then one per slot (N+1)");
const allSlots = await db.select().from(slots).orderBy(asc(slots.id));
for (const slot of allSlots) {
  const rows = await db
    .select()
    .from(bookings)
    .where(eq(bookings.slotId, slot.id));
  console.log(`  ${slot.day}: ${rows.length} booked`);
}
console.log(`Version A query count: ${queries}`);

queries = 0;
console.log("Version B: one query that brings the bookings with the slots");
const slotsWithBookings = await db.query.slots.findMany({
  with: { bookings: true },
  orderBy: [asc(slots.id)],
});
for (const slot of slotsWithBookings) {
  console.log(`  ${slot.day}: ${slot.bookings.length} booked`);
}
console.log(`Version B query count: ${queries}`);

await client.close();
