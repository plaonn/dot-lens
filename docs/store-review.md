# Chrome Web Store review

Pushing a [release tag](../release-notes/README.md) runs the GitHub Release workflow.
Once the stable release passes verification, the store job downloads its ZIP,
checks the validated SHA-256 and release metadata, and submits the package with
[`STAGED_PUBLISH`](https://developer.chrome.com/docs/webstore/api/reference/rest/v2/publishers.items/publish).
After approval, publish manually in the Developer Dashboard.
Editing a GitHub release or publishing a draft for an existing tag does not trigger this job.

## One-time setup

1. Confirm the existing extension and publisher in the [Developer Dashboard](https://chrome.google.com/webstore/devconsole).
   For a new item, [upload the first package and complete the listing and privacy tabs](https://developer.chrome.com/docs/webstore/using-api) there first.
2. Restrict creation and updates of `v*` tags to trusted release maintainers. Tag commits control the workflow and script.
3. Follow the [Chrome Web Store OAuth guide](https://developer.chrome.com/docs/webstore/using-api)
   to enable the API and authorize the publisher account with the
   `https://www.googleapis.com/auth/chromewebstore` scope. Use your own OAuth client and obtain
   a refresh token for offline access. Keep credentials out of logs and source control.
4. In GitHub **Settings → Secrets and variables → Actions → Secrets**, add these repository secrets.

   | Secret | Value |
   | --- | --- |
   | `CHROME_PUBLISHER_ID` | Publisher ID from the dashboard |
   | `CHROME_EXTENSION_ID` | Dot Lens item ID (32 letters) |
   | `CHROME_CLIENT_ID` | Google OAuth client ID |
   | `CHROME_CLIENT_SECRET` | Matching OAuth client secret |
   | `CHROME_REFRESH_TOKEN` | Refresh token granted to this client by the publisher |

5. In **Actions → Variables**, set the repository variable `CWS_ENABLED` to `true` last.
   Only the review step exchanges the refresh token for a short-lived access token.

## Operations

- Keep the dashboard draft free of unrelated changes. The API submits the current draft.
  Avoid concurrent manual uploads and issue one release at a time.
- Confirm the expected version and `PENDING_REVIEW` or `STAGED` in Actions and the dashboard.
  An identical version already pending, staged or published requires no further submission.
  Resolve a conflicting submission in the dashboard before retrying.
- A failed store job leaves the GitHub release intact. Inspect the dashboard before rerunning
  a failed job, especially after a timeout. If the upload succeeded but submission failed,
  verify the draft and submit it manually if necessary. The workflow never retries a write automatically.
- Set `CWS_ENABLED` to `false` to skip future submissions. This leaves existing submissions in place.
