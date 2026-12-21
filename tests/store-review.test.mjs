import assert from "node:assert/strict";
import { test } from "node:test";
import { accessToken, requestReview } from "../scripts/store-review.mjs";

const options = {
  publisher: "test", item: "a".repeat(32), version: "1.2.3", zip: Buffer.from("test"), token: "fake",
};
const name = `publishers/test/items/${options.item}`;
const uploaded = { uploadState: "SUCCEEDED", crxVersion: options.version };
const pending = { state: "PENDING_REVIEW" };
const revision = (state, crxVersion = options.version) => ({
  state, distributionChannels: [{ crxVersion }],
});
const submitted = (state, version) => ({ submittedItemRevisionStatus: revision(state, version) });
const accepted = submitted("PENDING_REVIEW");

function simulate(...replies) {
  const calls = [];
  async function send(url, init) {
    assert.equal(init.headers.Authorization, "Bearer fake");
    const action = url.split(":").at(-1);
    calls.push(action);
    const prefix = action === "upload" ? "/upload" : "";
    assert.equal(url, `https://chromewebstore.googleapis.com${prefix}/v2/${name}:${action}`);
    assert.equal(init.method, action === "fetchStatus" ? "GET" : "POST");
    if (action === "upload") assert.equal(init.body, options.zip);
    if (action === "publish") {
      assert.deepEqual(JSON.parse(init.body), { publishType: "STAGED_PUBLISH", skipReview: false });
    }
    assert.ok(replies.length, "unexpected API call");
    const reply = replies.shift();
    if (reply instanceof Response) return reply;
    return Response.json({ name, itemId: options.item, ...reply });
  }
  return { calls, run: () => requestReview(options, send, async () => {}) };
}

test("uploads the asset, requests staged review once, and reads back the version", async () => {
  const mock = simulate({}, uploaded, {}, pending, {}, accepted);
  assert.equal(await mock.run(), "PENDING_REVIEW");
  assert.deepEqual(mock.calls, ["fetchStatus", "upload", "fetchStatus", "publish", "fetchStatus", "fetchStatus"]);
});

test("waits for async success before submission", async () => {
  const mock = simulate({}, { uploadState: "IN_PROGRESS" }, { lastAsyncUploadState: "IN_PROGRESS" },
    { lastAsyncUploadState: "SUCCEEDED" }, pending, submitted("STAGED"));
  assert.equal(await mock.run(), "STAGED");
  assert.equal(mock.calls.indexOf("publish"), 4);
});

test("same version pending, staged or published needs no write", async () => {
  for (const state of ["STAGED", "PENDING_REVIEW", "PUBLISHED"]) {
    const mock = simulate(state === "PUBLISHED" ? { publishedItemRevisionStatus: revision(state) } : submitted(state));
    assert.equal(await mock.run(), state);
    assert.deepEqual(mock.calls, ["fetchStatus"]);
  }
});

test("stops before publishing on conflict, upload failure, wrong target or version", async () => {
  for (const [pattern, ...responses] of [
    [/Conflicting/, submitted("STAGED", "1.2.2")],
    [/Conflicting/, {}, uploaded, submitted("PENDING_REVIEW", "1.2.2")],
    [/Unexpected item/, { itemId: "different" }],
    [/Another upload/, { lastAsyncUploadState: "IN_PROGRESS" }],
    [/policy/, { takenDown: true }],
    [/mismatch/, {}, { ...uploaded, crxVersion: "1.0" }],
    [/unconfirmed/, {}, { uploadState: "FAILED" }],
    [/unconfirmed/, {}, { uploadState: "IN_PROGRESS" }, { lastAsyncUploadState: "FAILED" }],
    [/unconfirmed/, {}, { uploadState: "IN_PROGRESS" }, ...Array(30).fill({ lastAsyncUploadState: "IN_PROGRESS" })],
  ]) {
    const mock = simulate(...responses);
    await assert.rejects(mock.run(), pattern);
    assert.ok(!mock.calls.includes("publish"));
  }
});

test("does not retry ambiguous writes or trust a mismatched receipt", async () => {
  for (const [pattern, ...responses] of [
    [/HTTP 503/, new Response("private", { status: 503 })],
    [/Unexpected submission/, { state: "REJECTED" }],
    [/version unconfirmed/, pending, ...Array(6).fill(submitted("STAGED", "1.2.2"))],
  ]) {
    const mock = simulate({}, uploaded, {}, ...responses);
    await assert.rejects(mock.run(), pattern);
    assert.equal(mock.calls.filter((action) => action === "publish").length, 1);
  }
});

test("OAuth exchange uses form encoding and keeps credentials out of errors", async () => {
  const env = { CHROME_CLIENT_ID: "client", CHROME_CLIENT_SECRET: "a&b", CHROME_REFRESH_TOKEN: "a+b" };
  const token = await accessToken(env, async (url, init) => {
    assert.equal(url, "https://oauth2.googleapis.com/token");
    assert.equal(init.method, "POST");
    assert.equal(init.redirect, "error");
    assert.deepEqual(Object.fromEntries(init.body), {
      grant_type: "refresh_token", client_id: "client", client_secret: "a&b", refresh_token: "a+b",
    });
    return Response.json({ access_token: "short-lived" });
  });
  assert.equal(token, "short-lived");
  await assert.rejects(accessToken({}, async () => assert.fail()), /Missing OAuth/);
  await assert.rejects(accessToken(env, async () => new Response("sensitive", { status: 400 })),
    { message: "OAuth token exchange failed (HTTP 400)." });
  await assert.rejects(accessToken(env, async () => Response.json({})), /missing access token/);
});
