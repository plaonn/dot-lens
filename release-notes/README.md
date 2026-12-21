# Release Notes

Each GitHub release tag `vX.Y.Z` requires a matching tracked file `release-notes/vX.Y.Z.md` before tagging.

## Before tagging a reviewed release

1. Update `"version"` in `manifest.json` to `X.Y.Z`.
2. Write non-empty release notes for the version in `release-notes/vX.Y.Z.md` (must not be missing, empty/whitespace-only, or only a compare link placeholder).
3. Verify locally without publishing to GitHub:
   ```sh
   node scripts/release.mjs dry-run vX.Y.Z
   ```
   To inspect the installable ZIP locally, pass an output path (for example `dist/dot-lens-vX.Y.Z.zip`):
   ```sh
   node scripts/release.mjs dry-run vX.Y.Z dist/dot-lens-vX.Y.Z.zip
   unzip -l dist/dot-lens-vX.Y.Z.zip
   ```
4. Commit the version bump and release notes, then push tag `vX.Y.Z`.

The `GitHub Release` workflow validates the tag, manifest version, syntax, Node tests, and release notes under read-only permissions, packages the allowlisted extension ZIP, and publishes the GitHub release without overwriting differing hand-edited notes or existing ZIP assets.

After GitHub verification, the optional [Chrome Web Store review job](../docs/store-review.md) submits that exact ZIP for review. An approved version waits for manual publication.
