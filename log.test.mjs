// The online copy's function, against a local blob store. Run with node --test log.test.mjs.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { getStore } from "@netlify/blobs";
import { BlobsServer } from "@netlify/blobs/server";
import handler from "./netlify/functions/log.mjs";

const CODE = "ABCD-EFGH-JKMN-PQRS";
let server, directory;
before(async () => {
  directory = await mkdtemp(join(tmpdir(), "log-"));
  server = new BlobsServer({ directory, token: "t" });
  const { port } = await server.start();
  const edgeURL = "http://127.0.0.1:" + port;
  process.env.NETLIFY_BLOBS_CONTEXT = Buffer.from(JSON.stringify({ edgeURL, uncachedEdgeURL: edgeURL, token: "t", siteID: "site" })).toString("base64");
});
after(async () => { await server.stop(); await rm(directory, { recursive: true }); });
beforeEach(async () => {
  process.env.LOG_CODE = CODE;
  const store = getStore("training-log");
  for (const { key } of (await store.list()).blobs) await store.delete(key);
});

const call = (method, body, code = CODE) => handler(new Request("https://x.test/api/log", {
  method, body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  headers: code ? { Authorization: "Bearer " + code } : {}
}));
const log = (workouts, meals = {}) => ({ v: 1, history: Array.from({ length: workouts }, (_, i) => ({ id: "h" + i })), mealsByDate: meals, books: {} });

test("reading and writing need the code, and nothing works until one is set", async () => {
  for (const code of ["", "wrong", CODE + "X"]) {
    assert.equal((await call("GET", undefined, code)).status, 401);
    assert.equal((await call("PUT", log(1), code)).status, 401);
  }
  assert.equal((await call("GET")).status, 404);
  delete process.env.LOG_CODE;
  assert.equal((await call("GET", undefined, "")).status, 503);
});

test("the log comes back exactly as sent, however the code is typed", async () => {
  const sent = log(2, { "2026-12-25": { lunch: { eaten: true, note: "biryani – extra" } } });
  assert.deepEqual(await (await call("PUT", sent, "abcdefghjkmnpqrs")).json().then(r => [r.workouts, r.mealDays]), [2, 1]);
  const got = await call("GET");
  assert.equal(got.headers.get("cache-control"), "private, no-store");
  assert.deepEqual((await got.json()).log, sent);
});

test("a shorter log never destroys the fuller one", async () => {
  await call("PUT", log(5));
  await call("PUT", log(6));
  await call("PUT", log(0));
  const store = getStore("training-log");
  const kept = (await store.list({ prefix: "before/" })).blobs;
  assert.equal(kept.length, 1);
  assert.equal((await store.get(kept[0].key, { type: "json" })).log.history.length, 6);
});

test("anything that is not a log is refused", async () => {
  await call("PUT", log(1));
  for (const body of ["{", "null", "[]", {}, { v: 1, history: {} }, { v: 1, history: [], books: {}, mealsByDate: [] }]) {
    assert.equal((await call("PUT", body)).status, 400);
  }
  assert.equal((await call("PUT", JSON.stringify({ ...log(1), pad: "x".repeat(6e6) }))).status, 413);
  assert.equal((await (await call("GET")).json()).log.history.length, 1);
});
