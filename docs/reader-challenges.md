# Private reader challenges

Preview the Venezuela article with `HFN_PREVIEW=1`. Open **Compare → Mistrust the editor → Reader challenges (1)**, then expand the comment header. Approved comments stay linked to the specific comparison, without widening or interrupting the comparison cards. The sample is clearly marked, never included in a normal release, and does not submit data.

## Connect the native form to the private inbox

The browser talks only to the purpose-built challenge endpoint. It never sees a Google form, a spreadsheet URL, or a credential. Preview mode shows the form and validates it without making a network request. Each approved comparison has a direct link to its own form. A reader can check the source and challenge the precise point. The public corrections tracker remains separate.

### Release the article list and the Worker

1. After a maintainer approves a new article or retires a comparison, run `node scripts/update-challenge-targets.mjs`. Review `intake/targets.json` alongside the story. The site test checks this file against all approved comparisons. No drafts or private feedback belong in it.
2. Run `npm test`. Build the module with `node_modules/.bin/esbuild intake/challenge.mjs --bundle --format=esm --platform=browser --outfile=../reader-inbox.mjs`. Deploy that bundle to the existing Worker through the authorised release process, keeping its existing bindings, secrets and daily schedule. A Pages build alone cannot update this Worker.
3. From the allowed origin, a GET on the existing endpoint should return only the approved route names in `targets`. The GET does no spreadsheet I/O. It indicates supported routes, never successful delivery. Check a marked test submission as described below before opening wider intake.
4. The original Venezuela oil-sales form is compatible with the pilot Worker. Other forms check support when opened. If the older Worker is still running or a target is missing, the send button stays disabled. Reopening retries the check. Preview forms stay entirely offline.
5. Retention checks the receipt against the complete row even if that story has since been withdrawn. Keep the daily job active when pausing new submissions. Never revert to a cleanup job that recognises only the pilot while other receipts could remain.

### Direct Sheets service account (preferred)

1. Enable the Sheets API in the project. Share only the restricted inbox workbook with the dedicated service account as an editor. Do not grant Drive scope, project roles, domain-wide delegation, or folder access. Create a dedicated `Native reader challenges` tab with the headers listed in the legacy receiver. Leave the older Google Form unpublished.
2. Use a separately hosted Worker with the existing `CHALLENGE_LIMIT` binding, and set `SHEETS_MODE=direct`, `SHEETS_EXPECTED_EMAIL`, `SHEETS_WORKBOOK_ID`, and numeric `SHEETS_TAB_ID`. Store the matching service-account credentials directly in the host's encrypted `SHEETS_SERVICE_ACCOUNT` secret. Never send the key by chat, check it into Git, or add it to the front end. Set a side-effect-free staging review first. The code exchanges a signed assertion for a short-lived Sheets-only token; browser requests never receive any credential.
3. The direct receiver appends literal cells and a project-visible receipt marker in one atomic Google batch. A matching receipt can be repeated, but a reused ID with a different payload, permission errors, and unknown outcomes cannot report success. Set the Worker Cron Trigger to `0 4 * * *` (daily UTC). It clears originals older than 30 days and their matching project-visible receipt markers in a single Sheets batch, up to 50 per invocation. Keep the inbox tab append-only: do not sort, move, or edit rows in place. Use a separate review view. If a run reports a mismatch, inspect the exact private row and receipt rather than editing or reordering the inbox. Logs contain counts only, not submissions.
4. Test one marked synthetic submission from a signed-out, approved test window on the allowed origin (the ordinary preview cannot submit). Confirm matching receipt, one private row, content and consent, no identifying data, and a retry without duplication. Confirm an unverified write shows no success. Remove only the marked test row and its receipt metadata. Confirm the source, consent and editorial review steps without publishing the test text. Set the endpoint and release switch in `src/data/challenge-pilot.json`. Disable both submissions and the flag to pause intake, keeping retention active.

### Legacy Apps Script path

The unlaunched Apps Script supports only the original Venezuela oil-sales point. It runs as the approved Google account and has its own retention helper. Do not use that path or approve its OAuth flow if the direct service-account receiver is selected.

## Publish an approved response

Check the claim and URL, confirm the editable reference against the quotation, and record explicit consent from the private submission. Do not publish raw rows, names, contact details, timestamps from the inbox, or unreviewed remarks (even on a PR branch). Add only the approved, redacted wording as one JSON file under `src/data/reader-challenges/`. For example:

```json
{
  "id": "rescue-example-id",
  "article": "venezuela",
  "point": "rescue",
  "publicationConsent": true,
  "disputed": "The exact words the reader disputes",
  "objection": "The approved objection",
  "reply": "The editorial response or correction"
}
```

An optional `source` must be an HTTPS URL. Merge only after owner review. Correct a material error in the actual article as well as in the response panel. Keep the record of the original disputed wording. If the wording was changed before consent, make sure the approval still covers the public version.

Review as an editorial task and delete the originals from the private Sheet after 30 days. Do not promise anonymity or use the replies to infer opinions of the readership as a whole. Review intake after a small batch of substantive challenges before adding more cards.
