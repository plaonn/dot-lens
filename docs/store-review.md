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
2. Enable the Chrome Web Store API and IAM Service Account Credentials API in Google Cloud.
   [Link a service account](https://developer.chrome.com/docs/webstore/service-accounts) under the publisher's Account settings.
   This grants management access to **all items owned by that publisher**. Only one service account can be linked.
3. Restrict creation and updates of `v*` tags to trusted release maintainers. Tag commits control the workflow and script.
   Configure [Workload Identity Federation for GitHub Actions](https://cloud.google.com/iam/docs/workload-identity-federation-with-deployment-pipelines)
   with issuer `https://token.actions.githubusercontent.com`. Map `google.subject=assertion.sub` and
   `attribute.repository_id=assertion.repository_id`. Use a dedicated pool and a provider condition like this
   (replace placeholders with the numeric IDs from `gh api repos/OWNER/REPO --jq '[.id, .owner.id]'` and the repository path).

   ```text
   assertion.repository_id == 'REPO_ID' &&
   assertion.repository_owner_id == 'OWNER_ID' &&
   assertion.event_name == 'push' &&
   assertion.ref.startsWith('refs/tags/v') &&
   assertion.workflow_ref == 'OWNER/REPO/.github/workflows/release.yml@' + assertion.ref
   ```

   Grant `roles/iam.workloadIdentityUser` on the linked service account to
   `principalSet://iam.googleapis.com/projects/PROJECT_NUMBER/locations/global/workloadIdentityPools/POOL_ID/attribute.repository_id/REPO_ID`.
   The workflow uses a short-lived access token. No service account key or refresh token is needed.
4. In GitHub **Settings → Secrets and variables → Actions → Variables**, set these repository variables.
   Set the switch last.

   | Variable | Value |
   | --- | --- |
   | `CWS_PUBLISHER_ID` | Publisher ID from the dashboard |
   | `CWS_EXTENSION_ID` | Dot Lens item ID (32 letters) |
   | `CWS_WORKLOAD_IDENTITY_PROVIDER` | `projects/PROJECT_NUMBER/locations/global/workloadIdentityPools/POOL_ID/providers/PROVIDER_ID` |
   | `CWS_SERVICE_ACCOUNT` | Linked service account email |
   | `CWS_ENABLED` | `true` to enable submission on future releases |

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
