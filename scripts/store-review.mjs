import { readFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import { parseTag } from "./release.mjs";

const reviewStates = new Set(["PENDING_REVIEW", "STAGED"]);

function matches(revision, version) {
  const channels = revision?.distributionChannels;
  return channels?.length === 1 && channels[0].crxVersion === version;
}

export async function accessToken(env, send = fetch) {
  const { CHROME_CLIENT_ID, CHROME_CLIENT_SECRET, CHROME_REFRESH_TOKEN } = env;
  if (!CHROME_CLIENT_ID || !CHROME_CLIENT_SECRET || !CHROME_REFRESH_TOKEN) {
    throw new Error("Missing OAuth credentials. See docs/store-review.md.");
  }
  const response = await send("https://oauth2.googleapis.com/token", {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(30000),
    body: new URLSearchParams({
      client_id: CHROME_CLIENT_ID,
      client_secret: CHROME_CLIENT_SECRET,
      refresh_token: CHROME_REFRESH_TOKEN,
      grant_type: "refresh_token",
    }),
  });
  if (!response.ok) throw new Error(`OAuth token exchange failed (HTTP ${response.status}).`);
  const data = await response.json().catch(() => null);
  if (!data?.access_token) throw new Error("OAuth response missing access token.");
  return data.access_token;
}

export async function requestReview({ publisher, item, token, version, zip }, send = fetch, wait = sleep) {
  parseTag(`v${version}`);
  if (!publisher || !/^[a-zA-Z0-9_-]+$/.test(publisher) || !/^[a-p]{32}$/.test(item) || !token) {
    throw new Error("Invalid Chrome Web Store configuration. See docs/store-review.md.");
  }

  const name = `publishers/${publisher}/items/${item}`;
  async function call(method, body) {
    const upload = method === "upload";
    const url = `https://chromewebstore.googleapis.com${upload ? "/upload" : ""}/v2/${name}:${method}`;
    const headers = { Authorization: `Bearer ${token}` };
    if (body) headers["Content-Type"] = upload ? "application/zip" : "application/json";
    const response = await send(url, {
      method: body ? "POST" : "GET", headers, body, redirect: "error", signal: AbortSignal.timeout(60000),
    });
    if (!response.ok) throw new Error(`${method} failed (HTTP ${response.status}). Check the developer dashboard.`);
    const result = await response.json();
    if (result.name !== name || result.itemId !== item) throw new Error(`Unexpected item in ${method} response.`);
    return result;
  }

  // Publishing a staged revision again can make it public. Never advance an existing submission.
  function checkStatus(status) {
    const submitted = status.submittedItemRevisionStatus;
    if (status.takenDown || status.warned) throw new Error("Resolve store policy issues first.");
    if (submitted && !["REJECTED", "CANCELLED"].includes(submitted.state)) {
      if (reviewStates.has(submitted.state) && matches(submitted, version)) return submitted.state;
      throw new Error("Conflicting submission. Check the developer dashboard.");
    }
    if (matches(status.publishedItemRevisionStatus, version)) return "PUBLISHED";
    if (status.lastAsyncUploadState === "IN_PROGRESS") throw new Error("Another upload is in progress.");
  }

  const existing = checkStatus(await call("fetchStatus"));
  if (existing) return existing;

  const upload = await call("upload", zip);
  let state = upload.uploadState;
  if (state === "SUCCEEDED" && upload.crxVersion !== version) throw new Error("Upload version mismatch.");
  // Async uploads omit crxVersion. The workflow verified the release digest before this call.
  let status;
  for (let i = 0; state === "IN_PROGRESS" && i < 30; i++) {
    await wait(5000);
    status = await call("fetchStatus");
    state = status.lastAsyncUploadState;
  }
  if (state !== "SUCCEEDED") throw new Error("Upload success unconfirmed. Inspect the dashboard before retrying.");
  const concurrent = checkStatus(status ?? await call("fetchStatus"));
  if (concurrent) return concurrent;

  const result = await call("publish", JSON.stringify({ publishType: "STAGED_PUBLISH", skipReview: false }));
  if (!reviewStates.has(result.state)) throw new Error("Unexpected submission state. Inspect the dashboard.");
  for (let i = 0; i < 6; i++) {
    const { submittedItemRevisionStatus: revision } = await call("fetchStatus");
    if (reviewStates.has(revision?.state) && matches(revision, version)) return revision.state;
    if (i < 5) await wait(5000);
  }
  throw new Error("Submission version unconfirmed. Inspect the dashboard before retrying.");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , version, file] = process.argv;
  const state = await requestReview({
    publisher: process.env.CHROME_PUBLISHER_ID,
    item: process.env.CHROME_EXTENSION_ID,
    token: await accessToken(process.env),
    version,
    zip: readFileSync(file),
  });
  console.log(`Chrome Web Store ${version}: ${state}`);
}
