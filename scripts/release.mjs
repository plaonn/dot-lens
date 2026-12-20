#!/usr/bin/env node
// Release validation, allowlist packaging, local dry-run, and GitHub Release gate
// for Dot Lens. Zero external dependencies; GitHub operations use `gh` CLI only in
// `publish` and `verify` (never in local check/package/dry-run commands).
//
//   node scripts/release.mjs check-version <tag>
//   node scripts/release.mjs check-syntax
//   node scripts/release.mjs check-notes <tag>
//   node scripts/release.mjs package <tag> [out-zip] [--print-sha256]
//   node scripts/release.mjs dry-run <tag> [out-zip]
//   node scripts/release.mjs publish <tag> <zip>
//   node scripts/release.mjs verify <tag> <zip>

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  utimesSync,
  chmodSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

export const NOTES_DIR = "release-notes";
export const PACKAGE_PREFIX = "dot-lens";
export const STATIC_ALLOWLIST = [
  "manifest.json",
  "background.js",
  "content.js",
  "model.js",
  "quiet.js",
  "options.html",
  "options.js",
  "icons/icon-16.png",
  "icons/icon-32.png",
  "icons/icon-48.png",
  "icons/icon-128.png",
];

const MIN_LETTERS = 20;
const FIXED_MTIME = new Date("2020-01-01T00:00:00.000Z");
const FIELDS = "tagName,isDraft,isPrerelease,body,url,assets";

export class ReleaseError extends Error {}
const fail = (msg) => {
  throw new ReleaseError(msg);
};

export function parseTag(tag) {
  if (typeof tag !== "string") fail(`Invalid tag "${String(tag)}".`);
  const match = /^v(\d+(?:\.\d+){0,3})$/.exec(tag);
  if (!match) {
    fail(`Unexpected tag "${tag}". Expected v<major>[.<minor>[.<patch>[.<build>]]] (Chrome extension version).`);
  }
  const version = match[1];
  const parts = version.split(".");
  for (const part of parts) {
    if (!/^(0|[1-9]\d*)$/.test(part)) {
      fail(`Invalid version segment "${part}" in tag "${tag}".`);
    }
    const num = Number(part);
    if (!Number.isInteger(num) || num < 0 || num > 65535) {
      fail(`Version segment "${part}" in tag "${tag}" is outside Chrome's 0..65535 range.`);
    }
  }
  return { tag, version };
}

export function defaultZipName(tag) {
  parseTag(tag);
  return `${PACKAGE_PREFIX}-${tag}.zip`;
}

export function readManifest(root = ".") {
  const file = path.join(root, "manifest.json");
  if (!existsSync(file)) fail(`Missing ${file}.`);
  let manifest;
  try {
    manifest = JSON.parse(readFileSync(file, "utf8"));
  } catch (e) {
    fail(`Invalid JSON in ${file}: ${e.message}`);
  }
  if (!manifest || typeof manifest !== "object" || Array.isArray(manifest)) {
    fail(`${file} must be a JSON object.`);
  }
  if (manifest.manifest_version !== 3) {
    fail(`${file} manifest_version must be 3 (got ${JSON.stringify(manifest.manifest_version)}).`);
  }
  if (typeof manifest.version !== "string" || !manifest.version) {
    fail(`${file} is missing a string "version" field.`);
  }
  return manifest;
}

export function manifestReferencedFiles(manifest) {
  const refs = new Set(["manifest.json"]);
  const add = (value) => {
    if (typeof value === "string" && value.trim()) {
      refs.add(value.replace(/^\.\//, ""));
    }
  };
  add(manifest.background?.service_worker);
  if (Array.isArray(manifest.content_scripts)) {
    for (const cs of manifest.content_scripts) {
      if (Array.isArray(cs.js)) cs.js.forEach(add);
      if (Array.isArray(cs.css)) cs.css.forEach(add);
    }
  }
  add(manifest.options_ui?.page);
  add(manifest.options_page);
  add(manifest.action?.default_popup);
  if (typeof manifest.action?.default_icon === "string") {
    add(manifest.action.default_icon);
  } else if (manifest.action?.default_icon && typeof manifest.action.default_icon === "object") {
    Object.values(manifest.action.default_icon).forEach(add);
  }
  if (manifest.icons && typeof manifest.icons === "object") {
    Object.values(manifest.icons).forEach(add);
  }
  if (Array.isArray(manifest.web_accessible_resources)) {
    for (const entry of manifest.web_accessible_resources) {
      if (Array.isArray(entry.resources)) entry.resources.forEach(add);
    }
  }
  if (typeof manifest.default_locale === "string" && manifest.default_locale.trim()) {
    refs.add(`_locales/${manifest.default_locale}/messages.json`);
  }
  return [...refs].sort();
}

export function discoverLocaleFiles(root = ".") {
  const localesDir = path.join(root, "_locales");
  if (!existsSync(localesDir)) fail(`Missing _locales directory in ${root}.`);
  const entries = readdirSync(localesDir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (entry.name === ".DS_Store") continue;
    if (!entry.isDirectory()) {
      fail(`Unexpected non-directory entry in _locales: ${entry.name}`);
    }
    if (!/^[A-Za-z0-9_-]+$/.test(entry.name)) {
      fail(`Invalid locale directory name in _locales: ${entry.name}`);
    }
    const rel = `_locales/${entry.name}/messages.json`;
    const abs = path.join(root, rel);
    if (!existsSync(abs)) {
      fail(`Locale directory _locales/${entry.name} is missing messages.json.`);
    }
    files.push(rel);
  }
  if (files.length === 0) fail("No locale messages.json files found under _locales/.");
  return files.sort();
}

export function resolveAllowlist(root = ".") {
  const manifest = readManifest(root);
  const localeFiles = discoverLocaleFiles(root);
  const allowSet = new Set([...STATIC_ALLOWLIST, ...localeFiles]);

  for (const ref of manifestReferencedFiles(manifest)) {
    if (!allowSet.has(ref)) {
      fail(`manifest.json references "${ref}", which is not in the release packaging allowlist.`);
    }
  }

  const resolvedRoot = path.resolve(root);
  const sorted = [...allowSet].sort();
  for (const rel of sorted) {
    const abs = path.resolve(root, rel);
    if (!abs.startsWith(resolvedRoot + path.sep)) {
      fail(`Allowlist entry escapes repository root: ${rel}`);
    }
    if (!existsSync(abs)) {
      fail(`Missing allowlisted extension file: ${rel}`);
    }
    const st = lstatSync(abs);
    if (!st.isFile()) {
      fail(`Allowlisted extension path must be a regular file: ${rel}`);
    }
  }
  return sorted;
}

export function checkVersion(tag, root = ".") {
  const { version: expected } = parseTag(tag);
  const manifest = readManifest(root);
  if (manifest.version !== expected) {
    fail(`Tag ${tag} does not match manifest.json version (${manifest.version}).`);
  }
  resolveAllowlist(root);
  return { tag, version: manifest.version, manifest };
}

function checkNodeSyntax(filePath) {
  try {
    execFileSync(process.execPath, ["--check", filePath], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch (e) {
    fail(`Syntax check failed for ${filePath}:\n${String(e.stderr || e.message).trim()}`);
  }
}

export function checkLocales(root = ".") {
  const manifest = readManifest(root);
  const localeFiles = discoverLocaleFiles(root);
  const defaultLocale = manifest.default_locale;
  if (typeof defaultLocale !== "string" || !defaultLocale) {
    fail("manifest.json must declare default_locale when _locales is packaged.");
  }
  const defaultRel = `_locales/${defaultLocale}/messages.json`;
  if (!localeFiles.includes(defaultRel)) {
    fail(`manifest.json default_locale "${defaultLocale}" is missing ${defaultRel}.`);
  }

  const keySets = new Map();
  for (const rel of localeFiles) {
    const abs = path.join(root, rel);
    let parsed;
    try {
      parsed = JSON.parse(readFileSync(abs, "utf8"));
    } catch (e) {
      fail(`Invalid JSON in ${rel}: ${e.message}`);
    }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      fail(`${rel} must be a JSON object.`);
    }
    const keys = Object.keys(parsed).sort();
    if (keys.length === 0) fail(`${rel} has no message entries.`);
    for (const key of keys) {
      const item = parsed[key];
      if (!item || typeof item !== "object" || typeof item.message !== "string" || !item.message.trim()) {
        fail(`${rel} entry "${key}" must have a non-empty string "message".`);
      }
    }
    keySets.set(rel, keys);
  }

  const expectedKeys = keySets.get(defaultRel);
  for (const [rel, keys] of keySets.entries()) {
    if (rel === defaultRel) continue;
    const missing = expectedKeys.filter((k) => !keys.includes(k));
    const extra = keys.filter((k) => !expectedKeys.includes(k));
    if (missing.length || extra.length) {
      fail(
        `Locale key mismatch in ${rel} compared to ${defaultRel}: ` +
          `${missing.length ? `missing=[${missing.join(", ")}]` : ""}` +
          `${missing.length && extra.length ? " " : ""}` +
          `${extra.length ? `extra=[${extra.join(", ")}]` : ""}`,
      );
    }
  }
  return localeFiles;
}

export function checkSyntax(root = ".") {
  const files = resolveAllowlist(root);
  checkLocales(root);

  const jsFiles = files.filter((f) => f.endsWith(".js") || f.endsWith(".mjs") || f.endsWith(".cjs"));
  for (const optional of ["model.test.cjs", "scripts/release.mjs"]) {
    if (existsSync(path.join(root, optional))) jsFiles.push(optional);
  }
  const testsDir = path.join(root, "tests");
  if (existsSync(testsDir) && statSync(testsDir).isDirectory()) {
    for (const name of readdirSync(testsDir).sort()) {
      if (/\.(m|c)?js$/.test(name)) jsFiles.push(path.join("tests", name));
    }
  }

  const checked = [...new Set(jsFiles)].sort();
  for (const rel of checked) {
    checkNodeSyntax(path.join(root, rel));
  }
  return { checkedJs: checked, allowlist: files };
}

// Prose left after dropping headings, comments, URLs and the auto-generated
// "Full Changelog" compare line. A link-only or heading-only body has none.
export function proseOf(md) {
  return md
    .replace(/<!--[\s\S]*?-->/g, "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !/^#{1,6}\s/.test(l) && !/full changelog/i.test(l))
    .map((l) => l.replace(/!?\[[^\]]*\]\([^)]*\)/g, " ").replace(/<?https?:\/\/\S+>?/g, " "))
    .join(" ");
}

export function notesProblem(md) {
  if (!md || !md.trim()) return "is empty";
  if (/\b(TODO|TBD)\b/.test(md)) return "still contains TODO/TBD";
  if ((proseOf(md).match(/\p{L}/gu) || []).length < MIN_LETTERS) {
    return "has no human-readable description (only headings, links or a compare line)";
  }
  return null;
}

export const normalize = (s) =>
  String(s || "")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((l) => l.trimEnd())
    .join("\n")
    .trim();

export function isPlaceholderBody(body) {
  const norm = normalize(body);
  return (
    !norm ||
    /^\*{0,2}Full Changelog\*{0,2}\s*:\s*<?https:\/\/github\.com\/[^\s>]+\/compare\/[^\s>]+>?\s*$/i.test(norm)
  );
}

export function notesPath(tag, root = ".") {
  parseTag(tag);
  return path.join(root, NOTES_DIR, `${tag}.md`);
}

export function checkNotes(tag, root = ".") {
  const file = notesPath(tag, root);
  if (!existsSync(file)) {
    fail(`Missing ${file}. Write the release notes for ${tag} and commit them before tagging.`);
  }
  const md = readFileSync(file, "utf8");
  const problem = notesProblem(md);
  if (problem) fail(`${file} ${problem}.`);
  return { file, md };
}

export function sha256File(filePath) {
  return createHash("sha256").update(readFileSync(filePath)).digest("hex");
}

export function listZipEntries(zipPath) {
  let out;
  try {
    out = execFileSync("unzip", ["-Z1", zipPath], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch (e) {
    fail(`Failed to inspect ZIP ${zipPath}: ${String(e.stderr || e.message).trim()}`);
  }
  return out
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
}

export function verifyZipContents(zipPath, root = ".") {
  if (!existsSync(zipPath)) fail(`Missing package ${zipPath}.`);
  const st = statSync(zipPath);
  if (!st.isFile() || !(st.size > 0)) fail(`Package ${zipPath} is empty or not a regular file.`);

  try {
    execFileSync("unzip", ["-tqq", zipPath], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch (e) {
    fail(`ZIP integrity check failed for ${zipPath}: ${String(e.stderr || e.message).trim()}`);
  }

  const expected = resolveAllowlist(root);
  const entries = listZipEntries(zipPath);
  const unique = new Set(entries);
  if (unique.size !== entries.length) {
    fail(`ZIP ${zipPath} contains duplicate entries.`);
  }
  for (const entry of entries) {
    if (entry.startsWith("/") || entry.split("/").includes("..")) {
      fail(`ZIP ${zipPath} contains unsafe path "${entry}".`);
    }
    if (path.basename(entry) === ".DS_Store") {
      fail(`ZIP ${zipPath} contains disallowed .DS_Store file.`);
    }
  }

  const sortedEntries = [...entries].sort();
  const extra = sortedEntries.filter((e) => !expected.includes(e));
  const missing = expected.filter((e) => !sortedEntries.includes(e));
  if (extra.length || missing.length) {
    fail(
      `ZIP ${zipPath} contents do not match install allowlist: ` +
        `${extra.length ? `extra=[${extra.join(", ")}]` : ""}` +
        `${extra.length && missing.length ? " " : ""}` +
        `${missing.length ? `missing=[${missing.join(", ")}]` : ""}`,
    );
  }
  return { entries: sortedEntries, size: st.size, sha256: sha256File(zipPath) };
}

function setFixedTimesRecursive(dirPath) {
  const items = readdirSync(dirPath, { withFileTypes: true });
  for (const item of items) {
    const abs = path.join(dirPath, item.name);
    if (item.isDirectory()) {
      setFixedTimesRecursive(abs);
      chmodSync(abs, 0o755);
      utimesSync(abs, FIXED_MTIME, FIXED_MTIME);
    } else {
      chmodSync(abs, 0o644);
      utimesSync(abs, FIXED_MTIME, FIXED_MTIME);
    }
  }
}

export function packageExtension(tag, outZip, root = ".") {
  checkVersion(tag, root);
  const files = resolveAllowlist(root);
  const targetZip = path.resolve(outZip || path.join(root, "dist", defaultZipName(tag)));
  const stageDir = mkdtempSync(path.join(tmpdir(), "dot-lens-pkg-"));
  try {
    for (const rel of files) {
      const dst = path.join(stageDir, rel);
      mkdirSync(path.dirname(dst), { recursive: true });
      copyFileSync(path.join(root, rel), dst);
    }
    setFixedTimesRecursive(stageDir);

    const tmpZip = path.join(stageDir, defaultZipName(tag));
    try {
      execFileSync("zip", ["-X", "-q", tmpZip, ...files], {
        cwd: stageDir,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
        env: { ...process.env, TZ: "UTC", LC_ALL: "C" },
      });
    } catch (e) {
      fail(`zip command failed: ${String(e.stderr || e.message).trim()}`);
    }

    const verified = verifyZipContents(tmpZip, root);
    mkdirSync(path.dirname(targetZip), { recursive: true });
    copyFileSync(tmpZip, targetZip);
    return {
      zip: targetZip,
      sha256: verified.sha256,
      digest: `sha256:${verified.sha256}`,
      size: verified.size,
      files: verified.entries,
    };
  } finally {
    rmSync(stageDir, { recursive: true, force: true });
  }
}

export function dryRun(tag, outZip, root = ".") {
  const versionInfo = checkVersion(tag, root);
  const syntaxInfo = checkSyntax(root);
  const notesInfo = checkNotes(tag, root);

  const modelTest = path.join(root, "model.test.cjs");
  if (existsSync(modelTest)) {
    const childEnv = { ...process.env };
    delete childEnv.NODE_TEST_CONTEXT;
    try {
      execFileSync(process.execPath, ["--test", modelTest], {
        cwd: root,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
        env: childEnv,
      });
    } catch (e) {
      fail(`Node unit tests failed:\n${String(e.stdout || "")}${String(e.stderr || e.message)}`);
    }
  }

  let tempOutDir = null;
  const targetZip =
    outZip ||
    (() => {
      tempOutDir = mkdtempSync(path.join(tmpdir(), "dot-lens-dryrun-"));
      return path.join(tempOutDir, defaultZipName(tag));
    })();

  try {
    const pkg = packageExtension(tag, targetZip, root);
    return {
      tag: versionInfo.tag,
      version: versionInfo.version,
      notesFile: notesInfo.file,
      checkedJs: syntaxInfo.checkedJs,
      zip: outZip ? pkg.zip : null,
      sha256: pkg.sha256,
      size: pkg.size,
      files: pkg.files,
    };
  } finally {
    if (tempOutDir) rmSync(tempOutDir, { recursive: true, force: true });
  }
}

function gh(args) {
  return execFileSync("gh", args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}

// Returns the release, or null ONLY when GitHub explicitly reports it does not exist.
// Any other gh error (auth, network, rate limit) fails closed.
export function viewRelease(tag) {
  try {
    return JSON.parse(gh(["release", "view", tag, "--json", FIELDS]));
  } catch (e) {
    if (/release not found/i.test(String(e.stderr))) return null;
    fail(`gh release view ${tag} failed: ${String(e.stderr || e.message).trim()}`);
  }
}

function checkExistingAssetConflict(rel, zipName, localSize, localDigest) {
  const existing = (rel.assets || []).find((a) => a.name === zipName);
  if (!existing) return "upload";

  if (existing.state && existing.state !== "uploaded") {
    fail(
      `Release ${rel.tagName} already has ${zipName} in state "${existing.state}". ` +
        `Refusing to overwrite; inspect or delete the incomplete asset on GitHub, then rerun.`,
    );
  }
  if (!existing.digest) {
    fail(
      `Release ${rel.tagName} already has ${zipName} without a verifiable digest. ` +
        `Refusing to overwrite an existing release ZIP.`,
    );
  }
  if (existing.digest.toLowerCase() !== localDigest.toLowerCase() || existing.size !== localSize) {
    fail(
      `Release ${rel.tagName} already has a different ${zipName} ` +
        `(live=${existing.digest}/${existing.size}B, local=${localDigest}/${localSize}B). ` +
        `Refusing to overwrite existing release ZIP.`,
    );
  }
  return "keep";
}

export function publish(tag, zip, root = ".") {
  checkVersion(tag, root);
  const { file, md } = checkNotes(tag, root);
  const expectedName = defaultZipName(tag);
  if (path.basename(zip) !== expectedName) {
    fail(`Unexpected ZIP filename "${path.basename(zip)}"; expected "${expectedName}".`);
  }
  const zipInfo = verifyZipContents(zip, root);
  const localDigest = `sha256:${zipInfo.sha256}`;

  const rel = viewRelease(tag);
  if (!rel) {
    // --verify-tag: never let gh create the tag; it must already exist on GitHub.
    gh(["release", "create", tag, zip, "--title", tag, "--notes-file", file, "--verify-tag"]);
    console.log(`Created release ${tag} from ${file} with ${expectedName}.`);
  } else {
    if (rel.tagName !== tag) {
      fail(`gh returned release ${rel.tagName}, expected ${tag}.`);
    }
    if (rel.isDraft) {
      fail(`Release ${tag} is a draft. Publish or delete it on GitHub, then rerun.`);
    }
    if (rel.isPrerelease) {
      fail(`Release ${tag} is marked as a pre-release. Refusing to modify it.`);
    }

    // Evaluate BOTH notes and ZIP conflicts before mutating either one.
    let notesAction;
    const liveNorm = normalize(rel.body || "");
    const expectedNorm = normalize(md);
    if (liveNorm === expectedNorm) {
      notesAction = "keep";
    } else if (isPlaceholderBody(liveNorm)) {
      notesAction = "replace";
    } else {
      fail(
        `Release ${tag} has a hand-written body that differs from ${file}. Not overwriting it.\n` +
          `Copy the live body into ${file} (or edit the release to match), commit, and rerun.`,
      );
    }

    const assetAction = checkExistingAssetConflict(rel, expectedName, zipInfo.size, localDigest);

    if (notesAction === "replace") {
      gh(["release", "edit", tag, "--notes-file", file]);
      console.log(`Replaced the placeholder body of ${tag} with ${file}.`);
    } else {
      console.log(`Release ${tag} body already matches ${file}.`);
    }

    if (assetAction === "upload") {
      // No --clobber: never overwrite an existing asset even under concurrent races.
      gh(["release", "upload", tag, zip]);
      console.log(`Uploaded ${expectedName} to ${tag}.`);
    } else {
      console.log(`Release ${tag} already has matching ${expectedName} (${localDigest}); skipping upload.`);
    }
  }

  return verify(tag, zip, root);
}

export function verify(tag, zip, root = ".") {
  checkVersion(tag, root);
  const { file, md } = checkNotes(tag, root);
  const expectedName = defaultZipName(tag);
  if (path.basename(zip) !== expectedName) {
    fail(`Unexpected ZIP filename "${path.basename(zip)}"; expected "${expectedName}".`);
  }
  const zipInfo = verifyZipContents(zip, root);
  const localDigest = `sha256:${zipInfo.sha256}`;

  const rel = viewRelease(tag);
  if (!rel) fail(`GitHub release ${tag} does not exist.`);
  if (rel.tagName !== tag) fail(`gh returned release ${rel.tagName}, expected ${tag}.`);
  if (rel.isDraft) fail(`Release ${tag} is still a draft.`);
  if (rel.isPrerelease) fail(`Release ${tag} is marked as a pre-release.`);

  const problem = notesProblem(rel.body || "");
  if (problem) fail(`Live body of release ${tag} ${problem}.`);
  if (normalize(rel.body || "") !== normalize(md)) {
    fail(`Live body of release ${tag} does not match ${file}.`);
  }

  const asset = (rel.assets || []).find((a) => a.name === expectedName);
  if (!asset) fail(`Release ${tag} has no ${expectedName} asset.`);
  if (asset.state && asset.state !== "uploaded") {
    fail(`Asset ${expectedName} is in state "${asset.state}".`);
  }
  if (!(asset.size > 0)) fail(`Asset ${expectedName} is empty.`);
  if (asset.size !== zipInfo.size) {
    fail(`Asset ${expectedName} size mismatch (live=${asset.size}B, local=${zipInfo.size}B).`);
  }
  if (asset.digest && asset.digest.toLowerCase() !== localDigest.toLowerCase()) {
    fail(`Asset ${expectedName} digest mismatch (live=${asset.digest}, local=${localDigest}).`);
  }

  console.log(
    `Verified ${rel.url || tag}: published, ${normalize(rel.body).length} chars of notes, ` +
      `${expectedName} (${asset.size} bytes, ${asset.digest || localDigest}).`,
  );
  return rel;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const args = process.argv.slice(2);
  const flags = new Set(args.filter((a) => a.startsWith("--")));
  const pos = args.filter((a) => !a.startsWith("--"));
  const [cmd, a1, a2] = pos;

  try {
    if (cmd === "check-version" && a1) {
      const info = checkVersion(a1);
      console.log(`Version OK: ${info.tag} matches manifest.json (${info.version}).`);
    } else if (cmd === "check-syntax") {
      const info = checkSyntax();
      console.log(`Syntax OK: ${info.checkedJs.length} JS files, manifest.json, and locales verified.`);
    } else if (cmd === "check-notes" && a1) {
      const info = checkNotes(a1);
      console.log(`Release notes OK: ${info.file}`);
    } else if (cmd === "package" && a1) {
      const pkg = packageExtension(a1, a2);
      if (flags.has("--print-sha256")) {
        process.stdout.write(`${pkg.sha256}\n`);
      } else {
        console.log(`Packaged ${pkg.zip} (${pkg.size} bytes, ${pkg.files.length} files, ${pkg.digest}).`);
      }
    } else if (cmd === "dry-run" && a1) {
      const res = dryRun(a1, a2);
      console.log(
        `Dry-run OK: ${res.tag} (${res.version}), notes=${res.notesFile}, ` +
          `zip=${res.zip || "(verified in temp dir)"}, ${res.files.length} files, sha256:${res.sha256}.`,
      );
    } else if (cmd === "publish" && a1 && a2) {
      publish(a1, a2);
    } else if (cmd === "verify" && a1 && a2) {
      verify(a1, a2);
    } else {
      fail(
        "Usage: release.mjs check-version <tag> | check-syntax | check-notes <tag> | " +
          "package <tag> [out-zip] [--print-sha256] | dry-run <tag> [out-zip] | " +
          "publish <tag> <zip> | verify <tag> <zip>",
      );
    }
  } catch (e) {
    if (!(e instanceof ReleaseError)) throw e;
    console.log(`::error::${e.message.replace(/\n/g, "%0A")}`);
    process.exit(1);
  }
}
