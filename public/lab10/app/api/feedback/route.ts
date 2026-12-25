import { revalidatePath } from "next/cache";
import { addFeedback, getFeedback } from "@/lib/feedback";
import { idempotencyStore } from "@/lib/idempotency";

const MAX_LIMIT = 50;
const MAX_NAME = 80;
const MAX_MESSAGE = 1000;
// 1 to 100 visible ASCII characters (no spaces).
const KEY_PATTERN = /^[!-~]{1,100}$/;

function errorResponse(status: number, code: string, message: string) {
  return Response.json({ error: { code, message } }, { status });
}

// Reads a query value as a whole number (0, 1, 2, ...).
// Returns null if it is missing, and NaN if it is not a whole number.
function readWholeNumber(value: string | null): number | null {
  if (value === null) return null;
  return /^\d+$/.test(value) ? Number(value) : NaN;
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const limit = readWholeNumber(params.get("limit")) ?? 10;
  const offset = readWholeNumber(params.get("offset"));
  const after = readWholeNumber(params.get("after"));

  if (Number.isNaN(limit) || limit > MAX_LIMIT) {
    return errorResponse(
      400,
      "INVALID_QUERY",
      `limit must be a whole number from 0 to ${MAX_LIMIT}.`,
    );
  }
  if (offset !== null && after !== null) {
    return errorResponse(
      400,
      "INVALID_QUERY",
      "Use either offset or after, not both.",
    );
  }

  const all = await getFeedback();

  // Cursor mode: items with an id greater than `after`, oldest first.
  if (after !== null) {
    if (Number.isNaN(after) || after < 1) {
      return errorResponse(
        400,
        "INVALID_QUERY",
        "after must be a positive whole number (a feedback id).",
      );
    }
    const newer = all
      .filter((item) => item.id > after)
      .sort((a, b) => a.id - b.id);
    const data = newer.slice(0, limit);
    const hasMore = newer.length > limit;
    const nextCursor = hasMore ? (data.at(-1)?.id ?? after) : null;

    return Response.json({
      data,
      page: { limit, after, nextCursor, hasMore },
    });
  }

  // Offset mode: newest first, skip `offset` items.
  const start = offset ?? 0;
  if (Number.isNaN(start)) {
    return errorResponse(
      400,
      "INVALID_QUERY",
      "offset must be a whole number of 0 or more.",
    );
  }
  const newestFirst = [...all].sort((a, b) => b.id - a.id);
  const data = newestFirst.slice(start, start + limit);
  const hasMore = start + limit < newestFirst.length;

  return Response.json({ data, page: { limit, offset: start, hasMore } });
}

// Checks name and message. Returns the trimmed values, or the first problem.
function validate(
  body: unknown,
): { name: string; message: string } | { problem: string } {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { problem: "The body must be a JSON object with name and message." };
  }
  const { name, message } = body as Record<string, unknown>;
  if (typeof name !== "string" || name.trim() === "") {
    return { problem: "Name is required." };
  }
  if (name.trim().length > MAX_NAME) {
    return { problem: `Name must be at most ${MAX_NAME} characters.` };
  }
  if (typeof message !== "string" || message.trim() === "") {
    return { problem: "Message is required." };
  }
  if (message.trim().length > MAX_MESSAGE) {
    return { problem: `Message must be at most ${MAX_MESSAGE} characters.` };
  }
  return { name: name.trim(), message: message.trim() };
}

export async function POST(request: Request) {
  // 1. Every create needs an Idempotency-Key header.
  const key = request.headers.get("Idempotency-Key");
  if (key === null) {
    return errorResponse(
      400,
      "MISSING_IDEMPOTENCY_KEY",
      "The Idempotency-Key header is required.",
    );
  }
  if (!KEY_PATTERN.test(key)) {
    return errorResponse(
      400,
      "INVALID_IDEMPOTENCY_KEY",
      "Idempotency-Key must be 1 to 100 visible ASCII characters.",
    );
  }

  // 2. Parse the JSON body safely.
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse(400, "INVALID_JSON", "The body is not valid JSON.");
  }

  // 3. Check and trim the fields.
  const input = validate(body);
  if ("problem" in input) {
    return errorResponse(422, "VALIDATION_ERROR", input.problem);
  }
  const normalized = JSON.stringify(input);

  // 4. A key seen before: replay the same item, or refuse a different request.
  const saved = idempotencyStore.get(key);
  if (saved) {
    if (saved.request !== normalized) {
      return errorResponse(
        409,
        "IDEMPOTENCY_CONFLICT",
        "This Idempotency-Key was already used with a different request.",
      );
    }
    return Response.json(await saved.item, {
      status: 201,
      headers: { "Idempotency-Replayed": "true" },
    });
  }

  // 5. A new key: save the key first, so a retry sent while the item is being
  //    saved waits for this same item instead of creating another one.
  const item = addFeedback(input.name, input.message);
  idempotencyStore.set(key, { request: normalized, item });
  try {
    const created = await item;
    revalidatePath("/feedback");
    return Response.json(created, { status: 201 });
  } catch {
    idempotencyStore.delete(key);
    return errorResponse(500, "SAVE_FAILED", "Could not save the feedback.");
  }
}
