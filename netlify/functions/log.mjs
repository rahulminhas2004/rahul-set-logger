import { createHash, timingSafeEqual } from "node:crypto";
import { getStore } from "@netlify/blobs";

// A private online copy of the log. PUT replaces it and GET reads it back. Both
// need the code held in LOG_CODE, because the site itself is public.
const MAX_BYTES = 5 * 1024 * 1024;

const digest = text => createHash("sha256").update(text).digest();
const plain = code => String(code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");

function reply(status, body) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}
function counts(log) {
  return { workouts: log.history.length, mealDays: Object.keys(log.mealsByDate).length };
}
const object = x => x !== null && typeof x === "object" && !Array.isArray(x);

export default async req => {
  const code = plain(process.env.LOG_CODE);
  if (code.length < 16) return reply(503, { error: "not set up" });
  const given = plain((req.headers.get("authorization") || "").replace(/^Bearer\s+/i, ""));
  if (!timingSafeEqual(digest(given), digest(code))) return reply(401, { error: "wrong code" });

  const store = getStore({ name: "training-log", consistency: "strong" });
  if (req.method === "GET") {
    const saved = await store.get("latest", { type: "json" });
    return saved ? reply(200, saved) : reply(404, { error: "nothing sent yet" });
  }

  const text = await req.text();
  if (Buffer.byteLength(text) > MAX_BYTES) return reply(413, { error: "too large" });
  let log;
  try { log = JSON.parse(text); } catch { return reply(400, { error: "not a log" }); }
  if (!object(log) || log.v !== 1 || !Array.isArray(log.history) || !object(log.mealsByDate) || !object(log.books)) {
    return reply(400, { error: "not a log" });
  }

  // A new or wiped phone sends a shorter log. Keep the fuller one beside it.
  const receivedAt = new Date().toISOString();
  const before = await store.get("latest", { type: "json" });
  if (before) {
    const was = counts(before.log), now = counts(log);
    if (now.workouts < was.workouts || now.mealDays < was.mealDays) await store.setJSON("before/" + receivedAt, before);
  }
  await store.setJSON("latest", { receivedAt, log });
  return reply(200, { receivedAt, ...counts(log) });
};

export const config = { path: "/api/log", method: ["GET", "PUT"] };
