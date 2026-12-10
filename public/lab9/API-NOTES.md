# Lab 08 – API Notes

## How the Lab 7 form saves feedback

1. The form on `/feedback` has `action={saveFeedback}`.
2. `saveFeedback` in `app/feedback/actions.ts` ("use server") reads `name` and
   `message` from the form, trims them and ignores empty values.
3. It calls `addFeedback()` in `lib/feedback.ts`, which reads
   `data/feedback.json`, adds `{ id: Date.now(), name, message }` and writes
   the file back.
4. `revalidatePath("/feedback")` rebuilds the page, and `getFeedback()` reads
   the file again for the list.

## Resource

- Collection URL: `/api/feedback`
- One item: `{ "id": 123, "name": "Ava", "message": "Helpful session" }`
  - `id`: number chosen by the server
  - `name`: text, 1–80 characters
  - `message`: text, 1–1000 characters
- Responses never include file paths or idempotency data.

## Endpoints

| Request                               | Success     | Purpose                                    |
| ------------------------------------- | ----------- | ------------------------------------------ |
| `GET /api/feedback?limit=2&offset=0`  | 200 OK      | Read a window using an offset              |
| `GET /api/feedback?limit=2&after=123` | 200 OK      | Read items whose IDs come after the cursor |
| `POST /api/feedback`                  | 201 Created | Create one item (needs an Idempotency-Key) |

- GET returns the newest items first, inside a page envelope:
  `{ "data": [...], "page": { ... } }`.
- POST takes a JSON object with `name` and `message`.

## Errors

Every error looks like
`{ "error": { "code": "VALIDATION_ERROR", "message": "Name is required." } }`,
with no stack traces.

| Status | When                                                                |
| ------ | ------------------------------------------------------------------- |
| 400    | Malformed JSON, invalid query, or a missing/invalid Idempotency-Key |
| 409    | The same Idempotency-Key is reused with a different request         |
| 422    | Well-formed JSON whose fields fail validation                       |

## Why POST creates, and why GET must not change data

- POST is used to create a member of a collection because the client sends
  the new item to `/api/feedback` and the server chooses its `id`. POST is
  not idempotent: sending it twice would normally create two items, which is
  why this API asks for an Idempotency-Key.
- GET is a safe method: it only reads. Browsers, caches and Next.js link
  prefetching can send GET requests on their own or repeat them, so if a GET
  changed data, items could be created or deleted without anyone meaning to.

## Offset vs cursor pagination

|                                 | Offset (`limit` + `offset`)                                              | Cursor (`limit` + `after`)                                      |
| ------------------------------- | ------------------------------------------------------------------------ | --------------------------------------------------------------- |
| How it works                    | Skip `offset` items, then take `limit`                                   | Take `limit` items whose id comes after the last id seen        |
| Jump to page 5                  | Easy                                                                     | Not directly; you follow the cursors                            |
| New item added between requests | Everything shifts by one, so the next page repeats an item already shown | The next page starts after the last id seen, so nothing repeats |
| Large collections               | Gets slower as the offset grows                                          | Stays fast with an index on id                                  |

## Task 2: GET results (offset pagination)

Tested with `curl.exe -i` against `npm run dev`, with 4 saved messages.

| Request                              | Status | Response (short)                                                        |
| ------------------------------------ | ------ | ----------------------------------------------------------------------- |
| `GET /api/feedback`                  | 200    | 4 items, newest first; `page: { limit: 10, offset: 0, hasMore: false }` |
| `GET /api/feedback?limit=1&offset=0` | 200    | 1 item (`jawad: hey`); `page: { limit: 1, offset: 0, hasMore: true }`   |
| `GET /api/feedback?limit=abc`        | 400    | `INVALID_QUERY`: limit must be a whole number from 0 to 50.             |
| `GET /api/feedback?limit=99`         | 400    | `INVALID_QUERY`: limit must be a whole number from 0 to 50.             |
| `GET /api/feedback?offset=-1`        | 400    | `INVALID_QUERY`: offset must be a whole number of 0 or more.            |

Every response has `content-type: application/json`.

## Task 3: cursor pagination

- `after` must be a positive whole number (a feedback id). The response has the
  items whose id is greater than `after`, oldest first:
  `page: { limit, after, nextCursor, hasMore }`.
- `nextCursor` is the id of the last item returned when there is another page,
  otherwise `null`. To start from the beginning, use `after=1` (every id is
  larger than 1).
- Offset mode still works. Sending both `after` and `offset` returns 400.

| Request                                         | Status | Response (short)                                                        |
| ----------------------------------------------- | ------ | ----------------------------------------------------------------------- |
| `GET /api/feedback?limit=2&after=1`             | 200    | the 2 oldest items; `nextCursor: 1796003335645, hasMore: true`          |
| `GET /api/feedback?limit=2&after=1796003335645` | 200    | the next 2 items; `nextCursor: null, hasMore: false`                    |
| `GET /api/feedback?limit=2&after=1&offset=0`    | 400    | `INVALID_QUERY`: Use either offset or after, not both.                  |
| `GET /api/feedback?after=0`                     | 400    | `INVALID_QUERY`: after must be a positive whole number (a feedback id). |

### Adding an item between page requests

1. Page 1, offset mode (`limit=2&offset=0`): `hey`, `This one shows up straight away.`
2. Page 1, cursor mode (`limit=2&after=1`): `The office hours table…`,
   `Sent from the production build.`, `nextCursor: 1796003335645`.
3. A new message, "Added between page requests.", was sent with the Lab 7 form.
4. Page 2, offset mode (`limit=2&offset=2`): `This one shows up straight away.`,
   `Sent from the production build.` The first item **repeats** from page 1,
   because the new item pushed every item down by one place.
5. Page 2, cursor mode (`after=1796003335645`): "This one shows up straight
   away." and "hey", with `nextCursor: 1796004073089, hasMore: true`. Page 3
   (`after=1796004073089`) returns only the new item. Nothing repeated and
   nothing was skipped.

**Difference:** offset counts positions, so inserting a record moves every
later record and pages overlap or skip items. A cursor remembers the last id
seen, so new records do not change the pages already read.

## Task 4: POST with validation and an Idempotency-Key

`POST /api/feedback` checks the request in this order:

1. `Idempotency-Key` header: missing gives 400 `MISSING_IDEMPOTENCY_KEY`; not
   1–100 visible ASCII characters gives 400 `INVALID_IDEMPOTENCY_KEY`.
2. JSON body: if it cannot be parsed, 400 `INVALID_JSON`.
3. Fields: `name` and `message` must be strings, are trimmed, and must not be
   empty; `name` at most 80 and `message` at most 1000 characters. Otherwise
   422 `VALIDATION_ERROR` with the first problem, e.g. "Name is required."
4. Idempotency store (`lib/idempotency.ts`): a `Map` from the key to the
   normalized request (trimmed `name` and `message` as JSON) and the created
   item.
   - New key: create one item, return **201** with the item.
   - Same key, same normalized request: return the original item with **201**
     and the header `Idempotency-Replayed: true`; nothing new is saved.
   - Same key, different request: **409** `IDEMPOTENCY_CONFLICT`.
   - The key is saved before the item is written, so a retry that arrives
     while the first request is still saving waits for the same item.

**Storage:** the API uses the same `data/feedback.json` file as the Lab 7 form,
so old feedback stays readable and both show the same list. `addFeedback()`
now returns the new item, writes one save at a time, and makes each id larger
than the newest id. No separate API data file is used. After a create the
route calls `revalidatePath("/feedback")` so the page shows the new item.

## Task 5: API checks with curl

Tested with `curl.exe -i` in PowerShell against `npm run dev`. The JSON body
was piped in with `--data-binary "@-"` because Windows PowerShell breaks the
quotes of `-d "{\"name\":...}"`.

In the table, "JSON" means `content-type: application/json`.

| Case                                  | Status | Headers                            | Body (short)                               |
| ------------------------------------- | ------ | ---------------------------------- | ------------------------------------------ |
| Create Ava, key `lab08-demo-001`      | 201    | JSON                               | item id `1796378522752`, "Helpful session" |
| Same request again                    | 201    | JSON, `idempotency-replayed: true` | the same item and the same id              |
| Same key, different message           | 409    | JSON                               | `IDEMPOTENCY_CONFLICT`                     |
| Malformed JSON, key `lab08-demo-002`  | 400    | JSON                               | `INVALID_JSON`                             |
| Empty name, key `lab08-demo-003`      | 422    | JSON                               | `VALIDATION_ERROR`: Name is required.      |
| 1001-character message, key `...-004` | 422    | JSON                               | `VALIDATION_ERROR`: message too long       |
| No Idempotency-Key header             | 400    | JSON                               | `MISSING_IDEMPOTENCY_KEY`                  |
| `GET /api/feedback?limit=2&offset=0`  | 200    | JSON                               | Ava first, then "Posted through the API."  |

- After the two identical requests, the collection held only **one**
  "Helpful session" item (checked with
  `ConvertFrom-Json ... | Where-Object message -eq "Helpful session"`).
- The Lab 7 page `/feedback` still lists all its messages, now 7, including
  the two created through the API.

### Limitation of the idempotency store

The store is a `Map` in the memory of one Node.js process. It is lost when the
server restarts, so a retry sent after a restart creates a second item, and it
is not shared between server instances, so two instances behind a load
balancer can each create the item once. The keys are also never removed.

For safe concurrent requests and many instances, the keys need a shared,
durable store, for example a database table with a unique constraint on the
key, where the key and the new item are saved in the same transaction (or
Redis with an atomic "set if not exists"). Keys should also expire after a
time, such as 24 hours.

## Task 6: checks run

All commands were run in `public/lab8`.

| Check                               | Outcome                                                       |
| ----------------------------------- | ------------------------------------------------------------- |
| `npx tsc --noEmit`                  | exit code 0, no type errors                                   |
| `npm run lint`                      | ESLint finished with no problems                              |
| `npx prettier --check .`            | All matched files use Prettier code style                     |
| `npm run build`                     | Compiled successfully; `/api/feedback` is a dynamic (ƒ) route |
| curl requests from Tasks 2, 3 and 5 | every status code, header and body matched the contract above |
| `/feedback` page in the browser     | the Lab 7 form still saves, and the page lists all 7 messages |

`npm run build` also prints a warning that Next.js found two
`package-lock.json` files (one in the repository root and one in
`public/lab8`). It is only a warning, and the build still succeeds.
