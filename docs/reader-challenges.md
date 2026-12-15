# Reader challenges: one-card pilot

Preview the Venezuela article with `HFN_PREVIEW=1`. Open **Compare → Mistrust the editor → Reader challenges (1)**, then expand the comment header. Approved comments stay linked to the specific comparison, without widening or interrupting the comparison cards. The sample is clearly marked, never included in a normal release, and does not submit data.

## Connect the native form to the private inbox

The browser talks only to the purpose-built challenge endpoint. It never sees a Google form, a spreadsheet URL, or a credential. Preview mode shows the form and validates it without making a network request. The release pilot is disabled by default.

1. In the project's Google account, verify the response workbook is restricted and the intended reviewers are its only editors. Use a standalone Apps Script with [the private receiver](../intake/private-inbox.gs). Set script properties `INBOX_SHEET_ID` and `INGRESS_SECRET` (a randomly generated 32+ character secret), run `initializeNativeInbox`, and install and verify a daily trigger for `expireNativeChallenges`. Google's version history and exports are separate from removal of rows; do not promise erasure from backups. Deploy the receiver to execute as the project account. It accepts only properly authenticated server-to-server writes. Leave the older Google Form unpublished.
2. Deploy the [intake Worker](../intake/challenge.mjs) on its own HTTPS hostname and set that host’s full `/api/reader-challenges` URL as `endpoint`. If there is already a same-origin route, leave `endpoint` null. The Worker accepts browser requests only from https://honestlyfake.news. Set Worker secrets `SHEET_INGRESS` (the receiver's deployment URL) and `INGRESS_SECRET`, and provide an IP-keyed `CHALLENGE_LIMIT` rate-limit binding (e.g. 5 attempts per minute). Do not log request bodies, commit secrets, expose preview support on this route, or change the site’s DNS or hosting as part of this pilot.
3. Verify with a single synthetic request from a signed-out browser in a restricted preview or explicitly approved test window. Confirm a matching receipt and verify its article/point, no captured identity and default negative publication consent in the workbook. Confirm a retry uses the same receipt and does not add another row. Confirm that a failed write cannot show success. Delete only the test record. Only then enable the pilot in a reviewed PR by changing `enabled` in [the pilot config](../src/data/challenge-pilot.json). To pause intake, disable the route and set `enabled` to false.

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

Review as an editorial task and delete the originals from the private Sheet within the stated pilot retention period. Do not promise anonymity or use the replies to infer opinions of the readership as a whole. Review the pilot after a small batch of substantive challenges before adding more cards.
