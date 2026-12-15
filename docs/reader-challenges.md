# Reader challenges: one-card pilot

Preview the Venezuela article with `HFN_PREVIEW=1`. Open **Compare → Mistrust the editor → Reader challenges (1)**, then expand the comment header. Approved comments stay linked to the specific comparison, without widening or interrupting the comparison cards. The sample is clearly marked, never included in a normal release, and does not submit data.

## Connect the private inbox

- In the Google account that should own the inbox, run the [one-off Apps Script](../scripts/create-reader-challenge-form.gs) once, or create those same fields in Google Forms manually and link a new Sheet. The script creates an unpublished form and a separate private Sheet. It does not deploy an app or use any GitHub credentials.
- Verify the Sheet is **Restricted**. Do not add Form collaborators unless they are allowed to see replies. Keep email collection, one-response limit, and public response summaries off. Publish the Form for **Anyone with the link**, then test signed out. Use the full prefilled responder URL, not the edit or Sheet URL.
- Submit a marked test response, check it reaches the Sheet with `venezuela/rescue`, and delete it from both Form responses and the Sheet. Confirm private sharing again. Set `formUrl` in [the pilot config](../src/data/challenge-pilot.json) in a PR only after the test passes. Set it back to `null` to hide intake; stop accepting responses in Forms to close direct links. No third-party script runs on the news site.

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

Review as an editorial task and delete the originals from **both** Forms and the linked Sheet within the stated pilot retention period. Do not promise anonymity or use the replies to infer opinions of the readership as a whole. Review the pilot after a small batch of substantive challenges before adding more cards.
