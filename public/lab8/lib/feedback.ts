import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

export interface Feedback {
  id: number;
  name: string;
  message: string;
}

const file = path.join(process.cwd(), "data", "feedback.json");

export async function getFeedback(): Promise<Feedback[]> {
  try {
    return JSON.parse(await readFile(file, "utf8")) as Feedback[];
  } catch {
    return [];
  }
}

// Saves wait in this queue, so two saves never read and write the file at once.
let lastSave: Promise<unknown> = Promise.resolve();

// Adds one item to data/feedback.json and returns it.
// The Lab 7 form and POST /api/feedback both use it, so they share one list.
export function addFeedback(name: string, message: string): Promise<Feedback> {
  const save = lastSave.then(async () => {
    const all = await getFeedback();
    // The id is the current time, but always bigger than the newest id.
    const newestId = all.reduce((max, item) => Math.max(max, item.id), 0);
    const item = { id: Math.max(Date.now(), newestId + 1), name, message };
    all.push(item);
    await writeFile(file, JSON.stringify(all, null, 2));
    return item;
  });
  lastSave = save.catch(() => {});
  return save;
}
