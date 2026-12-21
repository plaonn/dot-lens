// Automated tests for scripts/release.mjs and GitHub release/CI workflows.
// Uses a fake `gh` CLI on PATH backed by a temporary JSON state file; makes zero
// real GitHub or network calls.

import { test, describe, afterEach } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPT = path.join(ROOT, "scripts", "release.mjs");
const TAG = "v9.9.9";
const VERSION = "9.9.9";
const ZIP_NAME = `dot-lens-${TAG}.zip`;
const NOTES =
  "## Dot Lens v9.9.9\n\n- **Reply pane:** Keeps thread replies aligned on wide displays.\n- **Activity list:** Groups items by status with faster updates.\n\nNo new permissions are required.\n\n**Full Changelog**: https://github.com/plaonn/dot-lens/compare/v1.0.2...v9.9.9\n";
const KOREAN_NOTES =
  "## Dot Lens v9.9.9\n\n- 넓은 화면에서 답장창 배치와 활동 목록 묶음 안정성을 개선했습니다.\n";
const COMPARE_ONLY = "**Full Changelog**: https://github.com/plaonn/dot-lens/compare/v1.0.2...v9.9.9";

const FAKE_GH = `#!/usr/bin/env node
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const S = process.env.FAKE_GH_STATE;
const st = JSON.parse(fs.readFileSync(S, "utf8"));
const a = process.argv.slice(2);
st.calls.push(a.join(" "));
const save = () => fs.writeFileSync(S, JSON.stringify(st));
const opt = (n) => a[a.indexOf(n) + 1];
const out = (code, o, e) => { save(); if (o) process.stdout.write(o); if (e) process.stderr.write(e); process.exit(code); };
if (st.failView) out(1, "", "HTTP 401: Bad credentials\\n");
const [g, cmd, tag] = a;
const rel = st.release;
if (g !== "release") out(2, "", "unexpected group\\n");
if (cmd === "view") {
  if (!rel || rel.tagName !== tag) out(1, "", "release not found\\n");
  out(0, JSON.stringify({ ...rel, url: "https://example.invalid/releases/tag/" + tag }));
}
const asset = (f) => {
  const buf = fs.readFileSync(f);
  const sha = crypto.createHash("sha256").update(buf).digest("hex");
  return { name: path.basename(f), state: "uploaded", size: buf.length, digest: "sha256:" + sha };
};
if (cmd === "create") {
  if (rel) out(1, "", "release already exists\\n");
  if (!a.includes("--verify-tag") || a.includes("--generate-notes")) out(3, "", "bad create flags\\n");
  st.release = {
    tagName: tag,
    isDraft: false,
    isPrerelease: false,
    body: fs.readFileSync(opt("--notes-file"), "utf8"),
    assets: [asset(a[3])],
  };
  out(0);
}
if (cmd === "edit") {
  if (!rel) out(1, "", "release not found\\n");
  rel.body = fs.readFileSync(opt("--notes-file"), "utf8");
  out(0);
}
if (cmd === "upload") {
  if (!rel) out(1, "", "release not found\\n");
  if (a.includes("--clobber")) out(4, "", "--clobber is forbidden\\n");
  const next = asset(a[3]);
  if (rel.assets.some((x) => x.name === next.name)) {
    out(1, "", "asset already exists (refusing overwrite without --clobber)\\n");
  }
  if (st.brokenUpload) out(0);
  rel.assets.push(next);
  out(0);
}
out(2, "", "unexpected command\\n");
`;

// Failing gh shim placed ahead of system PATH (preserving /usr/bin tools such as zip/unzip
// on Linux) so any unexpected gh call in dry-run logs and fails loudly.
const FAILING_GH = `#!/usr/bin/env node
const fs = require("fs");
const S = process.env.FAKE_GH_STATE;
const st = JSON.parse(fs.readFileSync(S, "utf8"));
st.calls.push("FORBIDDEN_GH " + process.argv.slice(2).join(" "));
fs.writeFileSync(S, JSON.stringify(st));
process.stderr.write("gh must not be called in dry-run\\n");
process.exit(99);
`;

const tempDirs = [];
afterEach(() => {
  while (tempDirs.length) {
    rmSync(tempDirs.pop(), { recursive: true, force: true });
  }
});

function sha256(filePath) {
  return createHash("sha256").update(readFileSync(filePath)).digest("hex");
}

function makeWorkspace({ version = VERSION, notes = NOTES, release = null, buildZip = true, ...extra } = {}) {
  const dir = mkdtempSync(path.join(tmpdir(), "dot-lens-rel-test-"));
  tempDirs.push(dir);

  // Copy real repo files into isolated temp workspace (excluding .git and dist).
  for (const name of [
    "manifest.json",
    "background.js",
    "content.js",
    "model.js",
    "model.test.cjs",
    "quiet.js",
    "options.html",
    "options.js",
    "README.md",
    "README.ko.md",
    "PRIVACY.md",
    "_locales",
    "icons",
    "docs",
    "store",
  ]) {
    const src = path.join(ROOT, name);
    if (existsSync(src)) cpSync(src, path.join(dir, name), { recursive: true });
  }

  // Add realistic stray/macOS files that MUST NOT enter the installable ZIP.
  writeFileSync(path.join(dir, ".DS_Store"), "junk");
  writeFileSync(path.join(dir, "_locales", ".DS_Store"), "junk");
  writeFileSync(path.join(dir, "untracked-scratch.txt"), "do not package");

  // Patch manifest.json version for the fake tag.
  const manifestPath = path.join(dir, "manifest.json");
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  manifest.version = version;
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");

  mkdirSync(path.join(dir, "release-notes"), { recursive: true });
  if (notes !== null) {
    writeFileSync(path.join(dir, "release-notes", `${TAG}.md`), notes);
  }

  const binDir = path.join(dir, "bin");
  mkdirSync(binDir, { recursive: true });
  writeFileSync(path.join(binDir, "gh"), FAKE_GH);
  chmodSync(path.join(binDir, "gh"), 0o755);

  const noGhBinDir = path.join(dir, "bin-no-gh");
  mkdirSync(noGhBinDir, { recursive: true });
  writeFileSync(path.join(noGhBinDir, "gh"), FAILING_GH);
  chmodSync(path.join(noGhBinDir, "gh"), 0o755);

  const stateFile = path.join(dir, "gh-state.json");
  writeFileSync(stateFile, JSON.stringify({ calls: [], release, ...extra }));

  const zipPath = path.join(dir, "dist", ZIP_NAME);
  let pkgInfo = null;
  if (buildZip) {
    const r = spawnSync(process.execPath, [SCRIPT, "package", `v${version}`, zipPath], {
      cwd: dir,
      encoding: "utf8",
    });
    assert.equal(r.status, 0, `initial package failed: ${r.stdout}${r.stderr}`);
    const statSize = readFileSync(zipPath).length;
    pkgInfo = { zipPath, size: statSize, digest: `sha256:${sha256(zipPath)}` };
  }

  return { dir, binDir, noGhBinDir, stateFile, zipPath, pkgInfo };
}

function runScript(ws, args, { envExtra = {}, stripGh = false } = {}) {
  const shimDir = stripGh ? ws.noGhBinDir : ws.binDir;
  const pathVal = `${shimDir}${path.delimiter}${process.env.PATH}`;

  const r = spawnSync(process.execPath, [SCRIPT, ...args], {
    cwd: ws.dir,
    encoding: "utf8",
    env: {
      ...process.env,
      PATH: pathVal,
      FAKE_GH_STATE: ws.stateFile,
      ...envExtra,
    },
  });
  return {
    code: r.status,
    stdout: r.stdout,
    stderr: r.stderr,
    out: r.stdout + r.stderr,
    st: JSON.parse(readFileSync(ws.stateFile, "utf8")),
  };
}

const writes = (st) => st.calls.filter((c) => !c.startsWith("release view"));

describe("check-version", () => {
  test("passes when tag matches manifest.json version", () => {
    const ws = makeWorkspace({ version: "9.9.9", buildZip: false });
    const r = runScript(ws, ["check-version", "v9.9.9"]);
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /Version OK: v9\.9\.9 matches manifest\.json \(9\.9\.9\)/);
  });

  for (const [label, tag, why] of [
    ["mismatched version", "v9.9.8", /does not match manifest\.json version/],
    ["missing v prefix", "9.9.9", /Unexpected tag/],
    ["prerelease suffix", "v9.9.9-rc1", /Unexpected tag/],
    ["too many segments", "v1.2.3.4.5", /Unexpected tag/],
    ["leading zero segment", "v01.0.0", /Invalid version segment/],
    ["out-of-range Chrome segment", "v70000.0.0", /outside Chrome's 0\.\.65535 range/],
    ["shell metacharacters", "v9.9.9$(id)", /Unexpected tag/],
  ]) {
    test(`rejects ${label}`, () => {
      const ws = makeWorkspace({ version: "9.9.9", buildZip: false });
      const r = runScript(ws, ["check-version", tag]);
      assert.equal(r.code, 1, r.out);
      assert.match(r.out, /::error::/);
      assert.match(r.out, why);
    });
  }

  test("rejects invalid manifest_version", () => {
    const ws = makeWorkspace({ version: "9.9.9", buildZip: false });
    const manifestPath = path.join(ws.dir, "manifest.json");
    const m = JSON.parse(readFileSync(manifestPath, "utf8"));
    m.manifest_version = 2;
    writeFileSync(manifestPath, JSON.stringify(m));
    const r = runScript(ws, ["check-version", "v9.9.9"]);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /manifest_version must be 3/);
  });
});

describe("check-syntax", () => {
  test("passes on current repository files", () => {
    const r = spawnSync(process.execPath, [SCRIPT, "check-syntax"], { cwd: ROOT, encoding: "utf8" });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /Syntax OK/);
  });

  test("catches JS syntax error in extension code", () => {
    const ws = makeWorkspace({ buildZip: false });
    writeFileSync(path.join(ws.dir, "quiet.js"), "function broken( {");
    const r = runScript(ws, ["check-syntax"]);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /Syntax check failed/);
  });

  test("catches invalid JSON in _locales messages", () => {
    const ws = makeWorkspace({ buildZip: false });
    writeFileSync(path.join(ws.dir, "_locales", "ko", "messages.json"), "{ invalid json");
    const r = runScript(ws, ["check-syntax"]);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /Invalid JSON in _locales\/ko\/messages\.json/);
  });

  test("catches locale key mismatch against default_locale", () => {
    const ws = makeWorkspace({ buildZip: false });
    const koPath = path.join(ws.dir, "_locales", "ko", "messages.json");
    const ko = JSON.parse(readFileSync(koPath, "utf8"));
    delete ko.optDockReplyDesc;
    writeFileSync(koPath, JSON.stringify(ko, null, 2));
    const r = runScript(ws, ["check-syntax"]);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /Locale key mismatch.*optDockReplyDesc/);
  });
});

describe("check-notes", () => {
  for (const [name, notes, why] of [
    ["missing file", null, /Missing release-notes\/v9\.9\.9\.md/],
    ["empty file", "", /is empty/],
    ["whitespace only", " \n\t\n ", /is empty/],
    ["compare link placeholder only", COMPARE_ONLY + "\n", /compare link placeholder/],
  ]) {
    test(`${name}: fails closed`, () => {
      const ws = makeWorkspace({ notes, buildZip: false });
      const r = runScript(ws, ["check-notes", TAG]);
      assert.equal(r.code, 1, r.out);
      assert.match(r.out, /::error::/);
      assert.match(r.out, why);
      assert.deepEqual(r.st.calls, []);
    });
  }

  for (const [label, notes] of [
    ["short English note", "Fixed layout.\n"],
    ["short Korean note", "버그 수정\n"],
    ["short bullet with link", "- Fixed [issue #12](https://github.com/plaonn/dot-lens/issues/12)\n"],
    ["note mentioning TODO literally", "Fixed TODO badge spacing.\n"],
    ["note mentioning TBD literally", "Clarified TBD status label.\n"],
    ["English notes", NOTES],
    ["Korean notes", KOREAN_NOTES],
  ]) {
    test(`accepts valid ${label}`, () => {
      const ws = makeWorkspace({ notes, buildZip: false });
      const r = runScript(ws, ["check-notes", TAG]);
      assert.equal(r.code, 0, r.out);
      assert.match(r.out, /Release notes OK/);
    });
  }
});

describe("package (allowlist ZIP)", () => {
  test("includes only installable extension files (including _locales) and excludes dev/store/docs files", () => {
    const ws = makeWorkspace({ buildZip: false });
    const outZip = path.join(ws.dir, "dist", ZIP_NAME);
    const r = runScript(ws, ["package", TAG, outZip]);
    assert.equal(r.code, 0, r.out);

    const entries = execFileSync("unzip", ["-Z1", outZip], { encoding: "utf8" })
      .trim()
      .split(/\r?\n/)
      .sort();

    assert.deepEqual(entries, [
      "_locales/en/messages.json",
      "_locales/ko/messages.json",
      "background.js",
      "content.js",
      "icons/icon-128.png",
      "icons/icon-16.png",
      "icons/icon-32.png",
      "icons/icon-48.png",
      "manifest.json",
      "model.js",
      "options.html",
      "options.js",
      "quiet.js",
    ]);

    // Explicitly assert disallowed files are absent.
    for (const forbidden of [
      "README.md",
      "README.ko.md",
      "PRIVACY.md",
      "icons/icon.svg",
      "model.test.cjs",
      "docs/dock-reply.svg",
      "store/listing.md",
      ".DS_Store",
      "_locales/.DS_Store",
      "untracked-scratch.txt",
    ]) {
      assert.ok(!entries.includes(forbidden), `ZIP must not include ${forbidden}`);
    }

    // Extract and verify byte-for-byte fidelity.
    const extractDir = path.join(ws.dir, "extracted");
    mkdirSync(extractDir);
    execFileSync("unzip", ["-qq", outZip, "-d", extractDir]);
    for (const rel of entries) {
      assert.deepEqual(
        readFileSync(path.join(extractDir, rel)),
        readFileSync(path.join(ws.dir, rel)),
        `extracted file ${rel} must match source`,
      );
    }
  });

  test("produces byte-for-byte deterministic ZIP across repeated runs", () => {
    const ws = makeWorkspace({ buildZip: false });
    const zip1 = path.join(ws.dir, "dist", "run1.zip");
    const zip2 = path.join(ws.dir, "dist", "run2.zip");
    const r1 = runScript(ws, ["package", TAG, zip1, "--print-sha256"]);
    const r2 = runScript(ws, ["package", TAG, zip2, "--print-sha256"]);
    assert.equal(r1.code, 0, r1.out);
    assert.equal(r2.code, 0, r2.out);
    assert.match(r1.stdout.trim(), /^[0-9a-f]{64}$/);
    assert.equal(r1.stdout.trim(), r2.stdout.trim());
    assert.deepEqual(readFileSync(zip1), readFileSync(zip2));
  });

  test("fails closed when manifest.json references a file outside the allowlist", () => {
    const ws = makeWorkspace({ buildZip: false });
    writeFileSync(path.join(ws.dir, "extra.js"), "console.log('hi');\n");
    const manifestPath = path.join(ws.dir, "manifest.json");
    const m = JSON.parse(readFileSync(manifestPath, "utf8"));
    m.content_scripts[0].js.push("extra.js");
    writeFileSync(manifestPath, JSON.stringify(m, null, 2));

    const r = runScript(ws, ["package", TAG, path.join(ws.dir, "dist", ZIP_NAME)]);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /not in the release packaging allowlist/);
  });

  test("fails closed when tag does not match manifest.json version", () => {
    const ws = makeWorkspace({ version: "9.9.9", buildZip: false });
    const r = runScript(ws, ["package", "v9.9.8", path.join(ws.dir, "dist", "dot-lens-v9.9.8.zip")]);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /does not match manifest\.json version/);
  });
});

describe("dry-run (local mode, no gh / no external publish)", () => {
  test("gh-blocking shim intercepts gh ahead of system PATH while preserving system zip", () => {
    const ws = makeWorkspace({ buildZip: false });
    const env = {
      ...process.env,
      PATH: `${ws.noGhBinDir}${path.delimiter}${process.env.PATH}`,
      FAKE_GH_STATE: ws.stateFile,
    };
    const ghProbe = spawnSync("gh", ["--version"], { cwd: ws.dir, encoding: "utf8", env });
    assert.equal(ghProbe.status, 99, ghProbe.stdout + ghProbe.stderr);
    assert.match(ghProbe.stderr, /gh must not be called in dry-run/);
    const st = JSON.parse(readFileSync(ws.stateFile, "utf8"));
    assert.deepEqual(st.calls, ["FORBIDDEN_GH --version"]);

    const zipProbe = spawnSync("zip", ["-v"], { cwd: ws.dir, encoding: "utf8", env });
    assert.equal(zipProbe.status, 0, zipProbe.stdout + zipProbe.stderr);
  });

  test("succeeds with gh blocked on PATH and produces verified ZIP", () => {
    const ws = makeWorkspace({ buildZip: false });
    const outZip = path.join(ws.dir, "dist", ZIP_NAME);
    const r = runScript(ws, ["dry-run", TAG, outZip], { stripGh: true });
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /Dry-run OK: v9\.9\.9 \(9\.9\.9\)/);
    assert.ok(existsSync(outZip));
    assert.deepEqual(r.st.calls, []);
  });

  test("succeeds with a short valid note and gh blocked on PATH", () => {
    const ws = makeWorkspace({ notes: "Fixed layout.\n", buildZip: false });
    const r = runScript(ws, ["dry-run", TAG], { stripGh: true });
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /Dry-run OK: v9\.9\.9 \(9\.9\.9\)/);
    assert.deepEqual(r.st.calls, []);
  });

  test("fails closed when release notes are missing", () => {
    const ws = makeWorkspace({ notes: null, buildZip: false });
    const r = runScript(ws, ["dry-run", TAG], { stripGh: true });
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /Missing release-notes\/v9\.9\.9\.md/);
    assert.deepEqual(r.st.calls, []);
  });

  test("fails closed when release notes are whitespace only", () => {
    const ws = makeWorkspace({ notes: "  \n\t\n", buildZip: false });
    const r = runScript(ws, ["dry-run", TAG], { stripGh: true });
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /is empty/);
    assert.deepEqual(r.st.calls, []);
  });

  test("fails closed when version mismatches tag", () => {
    const ws = makeWorkspace({ version: "9.9.8", buildZip: false });
    const r = runScript(ws, ["dry-run", TAG], { stripGh: true });
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /does not match manifest\.json version/);
    assert.deepEqual(r.st.calls, []);
  });

  test("fails closed when node unit tests fail", () => {
    const ws = makeWorkspace({ buildZip: false });
    writeFileSync(
      path.join(ws.dir, "model.test.cjs"),
      "const test = require('node:test'); const assert = require('node:assert/strict'); test('boom', () => assert.equal(1, 2));\n",
    );
    const r = runScript(ws, ["dry-run", TAG], { stripGh: true });
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /Node unit tests failed/);
    assert.deepEqual(r.st.calls, []);
  });
});

describe("publish & verify (idempotent, conflict-safe against fake gh)", () => {
  const published = (body, assets) => ({
    tagName: TAG,
    isDraft: false,
    isPrerelease: false,
    body,
    assets,
  });

  test("fresh release: creates with --verify-tag and --notes-file, never --generate-notes", () => {
    const ws = makeWorkspace();
    const r = runScript(ws, ["publish", TAG, ws.zipPath]);
    assert.equal(r.code, 0, r.out);
    assert.deepEqual(writes(r.st), [
      `release create ${TAG} ${ws.zipPath} --title ${TAG} --notes-file release-notes/${TAG}.md --verify-tag`,
    ]);
    assert.equal(r.st.release.body, NOTES);
    assert.equal(r.st.release.assets[0].name, ZIP_NAME);
    assert.equal(r.st.release.assets[0].digest, ws.pkgInfo.digest);
  });

  test("missing notes: fails closed before calling gh", () => {
    const ws = makeWorkspace({ notes: null });
    const r = runScript(ws, ["publish", TAG, ws.zipPath]);
    assert.equal(r.code, 1, r.out);
    assert.deepEqual(r.st.calls, []);
  });

  test("compare-only notes: fails closed before calling gh", () => {
    const ws = makeWorkspace({ notes: COMPARE_ONLY });
    const r = runScript(ws, ["publish", TAG, ws.zipPath]);
    assert.equal(r.code, 1, r.out);
    assert.deepEqual(r.st.calls, []);
    assert.equal(r.st.release, null);
  });

  test("version mismatch: fails closed before calling gh", () => {
    const ws = makeWorkspace({ version: "9.9.9" });
    const r = runScript(ws, ["publish", "v9.9.8", ws.zipPath]);
    assert.equal(r.code, 1, r.out);
    assert.deepEqual(r.st.calls, []);
  });

  test("ZIP with disallowed file (README.md): fails closed before calling gh", () => {
    const ws = makeWorkspace();
    execFileSync("zip", ["-q", ws.zipPath, "README.md"], { cwd: ws.dir });
    const r = runScript(ws, ["publish", TAG, ws.zipPath]);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /do not match install allowlist.*README\.md/);
    assert.deepEqual(r.st.calls, []);
  });

  test("idempotent rerun with matching notes and matching ZIP digest: zero writes", () => {
    const ws = makeWorkspace();
    const asset = { name: ZIP_NAME, state: "uploaded", size: ws.pkgInfo.size, digest: ws.pkgInfo.digest };
    writeFileSync(
      ws.stateFile,
      JSON.stringify({
        calls: [],
        release: published(NOTES.replace(/\n/g, "\r\n").trimEnd(), [asset]),
      }),
    );

    const r = runScript(ws, ["publish", TAG, ws.zipPath]);
    assert.equal(r.code, 0, r.out);
    assert.deepEqual(writes(r.st), []);
    assert.match(r.out, /already has matching/);
  });

  for (const [label, body] of [
    ["empty", ""],
    ["compare-only placeholder", COMPARE_ONLY],
  ]) {
    test(`recovery when existing release has ${label} body and missing ZIP: edits body and uploads without --clobber`, () => {
      const ws = makeWorkspace();
      writeFileSync(ws.stateFile, JSON.stringify({ calls: [], release: published(body, []) }));

      const r = runScript(ws, ["publish", TAG, ws.zipPath]);
      assert.equal(r.code, 0, r.out);
      assert.deepEqual(writes(r.st), [
        `release edit ${TAG} --notes-file release-notes/${TAG}.md`,
        `release upload ${TAG} ${ws.zipPath}`,
      ]);
      assert.equal(r.st.release.body, NOTES);
      assert.equal(r.st.release.assets.length, 1);
    });
  }

  test("recovery when existing release has matching notes and missing ZIP: uploads without --clobber", () => {
    const ws = makeWorkspace();
    writeFileSync(ws.stateFile, JSON.stringify({ calls: [], release: published(NOTES, []) }));

    const r = runScript(ws, ["publish", TAG, ws.zipPath]);
    assert.equal(r.code, 0, r.out);
    assert.deepEqual(writes(r.st), [`release upload ${TAG} ${ws.zipPath}`]);
  });

  test("conflict: differing hand-written body fails loudly with zero writes", () => {
    const ws = makeWorkspace();
    const edited = "## Dot Lens v9.9.9\n\nA different hand-edited release note on GitHub.\n";
    const asset = { name: ZIP_NAME, state: "uploaded", size: ws.pkgInfo.size, digest: ws.pkgInfo.digest };
    writeFileSync(ws.stateFile, JSON.stringify({ calls: [], release: published(edited, [asset]) }));

    const r = runScript(ws, ["publish", TAG, ws.zipPath]);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /hand-written body that differs .* Not overwriting/);
    assert.deepEqual(writes(r.st), []);
    assert.equal(r.st.release.body, edited);
  });

  test("conflict: brief hand-written notes are preserved, not treated as placeholder", () => {
    const ws = makeWorkspace();
    writeFileSync(ws.stateFile, JSON.stringify({ calls: [], release: published("Fixed layout.", []) }));

    const r = runScript(ws, ["publish", TAG, ws.zipPath]);
    assert.equal(r.code, 1, r.out);
    assert.deepEqual(writes(r.st), []);
    assert.equal(r.st.release.body, "Fixed layout.");
  });

  test("conflict: existing ZIP with different SHA-256 digest fails loudly with zero writes", () => {
    const ws = makeWorkspace();
    const otherAsset = {
      name: ZIP_NAME,
      state: "uploaded",
      size: ws.pkgInfo.size,
      digest: "sha256:0000000000000000000000000000000000000000000000000000000000000000",
    };
    writeFileSync(ws.stateFile, JSON.stringify({ calls: [], release: published(NOTES, [otherAsset]) }));

    const r = runScript(ws, ["publish", TAG, ws.zipPath]);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /Refusing to overwrite existing release ZIP/);
    assert.deepEqual(writes(r.st), []);
    assert.equal(r.st.release.assets[0].digest, otherAsset.digest);
  });

  test("atomic conflict pre-check: placeholder body + conflicting ZIP performs zero writes (does not edit body)", () => {
    const ws = makeWorkspace();
    const otherAsset = {
      name: ZIP_NAME,
      state: "uploaded",
      size: ws.pkgInfo.size + 10,
      digest: "sha256:1111111111111111111111111111111111111111111111111111111111111111",
    };
    writeFileSync(ws.stateFile, JSON.stringify({ calls: [], release: published(COMPARE_ONLY, [otherAsset]) }));

    const r = runScript(ws, ["publish", TAG, ws.zipPath]);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /Refusing to overwrite existing release ZIP/);
    assert.deepEqual(writes(r.st), []);
    assert.equal(r.st.release.body, COMPARE_ONLY);
  });

  test("conflict: existing ZIP without verifiable digest fails loudly with zero writes", () => {
    const ws = makeWorkspace();
    const noDigestAsset = { name: ZIP_NAME, state: "uploaded", size: ws.pkgInfo.size };
    writeFileSync(ws.stateFile, JSON.stringify({ calls: [], release: published(NOTES, [noDigestAsset]) }));

    const r = runScript(ws, ["publish", TAG, ws.zipPath]);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /without a verifiable digest/);
    assert.deepEqual(writes(r.st), []);
  });

  test("conflict: existing ZIP in non-uploaded state fails loudly with zero writes", () => {
    const ws = makeWorkspace();
    const starterAsset = { name: ZIP_NAME, state: "starter", size: 0, digest: ws.pkgInfo.digest };
    writeFileSync(ws.stateFile, JSON.stringify({ calls: [], release: published(NOTES, [starterAsset]) }));

    const r = runScript(ws, ["publish", TAG, ws.zipPath]);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /state "starter"/);
    assert.deepEqual(writes(r.st), []);
  });

  for (const [label, patch, why] of [
    ["draft release", { isDraft: true }, /draft/],
    ["pre-release", { isPrerelease: true }, /pre-release/],
  ]) {
    test(`conflict: ${label} fails loudly with zero writes`, () => {
      const ws = makeWorkspace();
      writeFileSync(ws.stateFile, JSON.stringify({ calls: [], release: { ...published(NOTES, []), ...patch } }));

      const r = runScript(ws, ["publish", TAG, ws.zipPath]);
      assert.equal(r.code, 1, r.out);
      assert.match(r.out, why);
      assert.deepEqual(writes(r.st), []);
    });
  }

  test("gh error other than release-not-found is fatal, never treated as fresh release", () => {
    const ws = makeWorkspace({ failView: true });
    const r = runScript(ws, ["publish", TAG, ws.zipPath]);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /Bad credentials/);
    assert.deepEqual(writes(r.st), []);
  });

  test("upload that fails to land is caught by post-publish verify", () => {
    const ws = makeWorkspace({ brokenUpload: true });
    writeFileSync(ws.stateFile, JSON.stringify({ calls: [], release: published(NOTES, []), brokenUpload: true }));
    const r = runScript(ws, ["publish", TAG, ws.zipPath]);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /has no dot-lens-v9\.9\.9\.zip asset/);
  });

  test("verify is read-only and rejects bad live states", () => {
    const ws = makeWorkspace();
    const goodAsset = { name: ZIP_NAME, state: "uploaded", size: ws.pkgInfo.size, digest: ws.pkgInfo.digest };

    writeFileSync(ws.stateFile, JSON.stringify({ calls: [], release: published(NOTES, [goodAsset]) }));
    const ok = runScript(ws, ["verify", TAG, ws.zipPath]);
    assert.equal(ok.code, 0, ok.out);
    assert.deepEqual(writes(ok.st), []);

    for (const [label, rel, why] of [
      ["missing release", null, /does not exist/],
      ["empty body", published("", [goodAsset]), /is empty/],
      ["compare-only body", published(COMPARE_ONLY, [goodAsset]), /compare link placeholder/],
      ["mismatched body", published("## Different\n\nSome completely different release note text here.", [goodAsset]), /does not match/],
      ["missing asset", published(NOTES, []), /has no .*\.zip asset/],
      ["bad asset state", published(NOTES, [{ ...goodAsset, state: "starter" }]), /state "starter"/],
      ["size mismatch", published(NOTES, [{ ...goodAsset, size: goodAsset.size + 1 }]), /size mismatch/],
      [
        "digest mismatch",
        published(NOTES, [{ ...goodAsset, digest: "sha256:ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff" }]),
        /digest mismatch/,
      ],
      ["draft", { ...published(NOTES, [goodAsset]), isDraft: true }, /draft/],
      ["prerelease", { ...published(NOTES, [goodAsset]), isPrerelease: true }, /pre-release/],
    ]) {
      writeFileSync(ws.stateFile, JSON.stringify({ calls: [], release: rel }));
      const r = runScript(ws, ["verify", TAG, ws.zipPath]);
      assert.equal(r.code, 1, `${label}: expected failure, got ${r.out}`);
      assert.match(r.out, why, `${label}: unexpected message: ${r.out}`);
      assert.deepEqual(writes(r.st), []);
    }
  });
});

describe("GitHub Actions workflow contracts", () => {
  const releaseWf = readFileSync(path.join(ROOT, ".github", "workflows", "release.yml"), "utf8");
  const ciWf = readFileSync(path.join(ROOT, ".github", "workflows", "ci.yml"), "utf8");

  test("release.yml: tag v* driven, no --generate-notes or --clobber", () => {
    assert.match(releaseWf, /tags:\s*\n\s*-\s*"v\*"/);
    assert.ok(!/chromewebstore|CHROME_|skip_github_release|Chrome Web Store|id-token/i.test(releaseWf.split("  store-review:")[0]));
    assert.ok(!releaseWf.includes("--generate-notes"));
    assert.ok(!releaseWf.includes("--clobber"));

    const at = (s) => {
      const i = releaseWf.indexOf(s);
      assert.ok(i >= 0, `release.yml missing: ${s}`);
      return i;
    };
    const order = [
      at('node scripts/release.mjs check-version "${REF_NAME}"'),
      at("node scripts/release.mjs check-syntax"),
      at('node scripts/release.mjs check-notes "${REF_NAME}"'),
      at("node --test model.test.cjs tests/*.test.mjs"),
      at('node scripts/release.mjs package "${TAG}" "${OUT}" --print-sha256'),
      at('node scripts/release.mjs publish "${TAG}" "${RUNNER_TEMP}/${ZIP_NAME}"'),
      at('node scripts/release.mjs verify "${TAG}" "${RUNNER_TEMP}/${ZIP_NAME}"'),
    ];
    assert.deepEqual([...order].sort((a, b) => a - b), order);

    const verifyBlock = releaseWf.slice(releaseWf.indexOf("- name: Verify GitHub Release"), releaseWf.indexOf("  store-review:"));
    assert.ok(!/\bif:/.test(verifyBlock), "verify step must not be conditional");
  });

  test("release.yml: least-privilege split (validate is read-only; only publish gets contents: write)", () => {
    const beforeJobs = releaseWf.slice(0, releaseWf.indexOf("\njobs:"));
    assert.match(beforeJobs, /permissions:\s*\n\s*contents:\s*read/);
    assert.ok(!/contents:\s*write/.test(beforeJobs));

    const validateStart = releaseWf.indexOf("  validate:");
    const publishStart = releaseWf.indexOf("  publish:");
    assert.ok(validateStart > 0 && publishStart > validateStart);

    const validateJob = releaseWf.slice(validateStart, publishStart);
    const publishJob = releaseWf.slice(publishStart, releaseWf.indexOf("  store-review:"));

    assert.match(validateJob, /permissions:\s*\n\s*contents:\s*read/);
    assert.ok(!/contents:\s*write/.test(validateJob));
    assert.ok(!/GH_TOKEN/.test(validateJob));

    assert.match(publishJob, /needs:\s*validate/);
    assert.match(publishJob, /permissions:\s*\n\s*contents:\s*write/);
  });

  test("only the opt-in post-release job authenticates to Google, after asset verification", () => {
    const [, job] = releaseWf.split("  store-review:");
    assert.ok(job.includes("needs: [validate, publish]"));
    assert.ok(job.includes("if: vars.CWS_ENABLED == 'true'"));
    assert.ok(job.includes("id-token: write"));
    assert.ok(job.includes("contents: read"));
    assert.ok(!job.includes("contents: write"));
    assert.ok(job.includes("needs.validate.outputs.zip_sha256"));
    const steps = ["gh release download", "sha256sum --check", "node scripts/release.mjs verify",
      "google-github-actions/auth@", "node scripts/store-review.mjs"];
    let last = -1;
    for (const step of steps) {
      assert.ok(job.indexOf(step) > last, step);
      last = job.indexOf(step);
    }
  });

  test("ci.yml: test-only workflow has no write/publish permissions or publish steps", () => {
    assert.match(ciWf, /permissions:\s*\n\s*contents:\s*read/);
    assert.ok(!/:\s*write\b/.test(ciWf), "ci.yml must not request any write permission");
    assert.ok(!/\bpublish\b/.test(ciWf.replace(/no publish/gi, "")), "ci.yml must not invoke publish");
    assert.ok(!/\bgh\s+release\b/.test(ciWf));
    assert.ok(ciWf.includes("node scripts/release.mjs check-syntax"));
    assert.ok(ciWf.includes("node --test model.test.cjs tests/*.test.mjs"));
    assert.ok(ciWf.includes("node scripts/release.mjs package"));
  });
});
