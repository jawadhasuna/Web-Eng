# Lab 09 – Database Notes

The office-hours data now lives in PostgreSQL. PGlite runs PostgreSQL inside
Node.js and keeps the files in `data/pgdata`. Drizzle ORM describes the tables
in `db/schema.ts` and runs the queries.

- `slots`: one row per office hour (`day` is UNIQUE, `capacity` must be > 0).
- `bookings`: one row per booked seat. `slot_id` is a foreign key to
  `slots.id`, so one slot has many bookings.
- `feedback`: name, message and `created_at`.

## Task 2: first migration and seed

- `npx drizzle-kit generate --name init` wrote `drizzle/0000_init.sql`. It has
  three `CREATE TABLE` statements with the primary keys, `NOT NULL`,
  `UNIQUE("day")`, `CHECK ("capacity" > 0)` and
  `UNIQUE("slot_id","student")`, then an `ALTER TABLE` that adds the foreign
  key.
- `npx drizzle-kit migrate` applied it, and `npx tsx scripts/seed.mts` printed
  the five slots, Monday to Friday, with ids 1 to 5.

## Task 3: the constraints that stopped bad writes

Output of `npx tsx scripts/break-rules.mts`: writes 1, 3 and 4 were
REJECTED, only write 2 was saved.

1. **Booking for slot 999: REJECTED** by the foreign key
   `bookings_slot_id_slots_id_fk` (`bookings.slot_id` → `slots.id`).
   A booking must belong to an office hour that really exists, otherwise a
   student could hold a seat in a session that is not on the timetable.
2. **Ali books Friday: saved.** Friday exists and Ali has no booking there.
3. **Ali books Friday again: REJECTED** by the unique constraint
   `one_booking_per_student` on (`slot_id`, `student`). One student can take
   only one seat in a slot, so nobody blocks the few seats from other students.
4. **A slot with capacity 0: REJECTED** by the check constraint
   `capacity_positive` (`capacity > 0`). A slot with no seats cannot be
   booked and would break the "seats left" count on the page.

## Task 4: a transaction for booking

`bookSlot()` in `lib/bookings.ts` runs inside `db.transaction()`. It locks the
slot row with `SELECT ... FOR UPDATE`, counts the bookings, and only inserts a
new one if a seat is left. Output of `npx tsx scripts/book.mts`:

```text
Part 1: the seat check
Sara booked Monday (1 of 2 seats).
Omar booked Monday (2 of 2 seats).
Refused: Monday is full.
Part 2: all or nothing
The transaction failed on Bilal's booking.
Wednesday bookings saved: 0
```

- **Seat check:** Monday has 2 seats, so Zain was refused. Because of
  `FOR UPDATE`, two students pressing Book at the same moment are handled one
  after the other, so the second one sees the slot is full.
- **Rolled-back group booking:** Hina and Zara were inserted first, but
  Bilal's booking for slot 999 broke the foreign key. The error ended the
  transaction, so PostgreSQL rolled back all three inserts. Hina and Zara were
  never saved, and Wednesday still has 0 bookings: all or nothing.

## Task 5: EXPLAIN ANALYZE before and after an index

`scripts/explain.mts` adds 20,000 test rows to `feedback` (only when the
table is empty) and runs
`EXPLAIN ANALYZE SELECT * FROM feedback WHERE name = 'Student 12345'`.

**Before the index:**

```text
Seq Scan on feedback (cost=0.00..437.00 rows=1 width=43)
  Filter: (name = 'Student 12345'::text)
  Rows Removed by Filter: 19999
Execution Time: 5.562 ms
```

PostgreSQL read every row of the table and threw away 19,999 of them to find
one student.

Then I added `index("feedback_name_idx").on(t.name)` to the `feedback` table,
ran `npx drizzle-kit generate --name feedback_name_index` (it wrote
`CREATE INDEX "feedback_name_idx" ON "feedback" USING btree ("name");`) and
`npx drizzle-kit migrate`.

**After the index:**

```text
Index Scan using feedback_name_idx on feedback (cost=0.29..8.30 rows=1 width=43)
  Index Cond: (name = 'Student 12345'::text)
Execution Time: 0.675 ms
```

The plan changed from a Seq Scan to an Index Scan, and the time dropped from
5.562 ms to 0.675 ms (about 8 times faster). The index is a sorted list of
names, so PostgreSQL jumps straight to the matching row. The cost is a little
extra disk space and slightly slower inserts, so only columns that are
searched often should get an index.

Note: a PGlite database stays open after the last query, so the script ends
with `await client.close()`; without it the script never exits.
