import type { Feedback } from "@/lib/feedback";

// What the server remembers for one Idempotency-Key.
export interface SavedRequest {
  request: string; // the normalized request: trimmed name and message as JSON
  item: Promise<Feedback>; // the item created by the first request with this key
}

// A Map inside this one Node.js process. It is kept on globalThis so it
// survives hot reloads in `next dev`, but it is lost when the server restarts
// and is not shared between server instances.
const store = globalThis as typeof globalThis & {
  feedbackKeys?: Map<string, SavedRequest>;
};

export const idempotencyStore = (store.feedbackKeys ??= new Map());
