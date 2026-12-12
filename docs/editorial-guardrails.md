# Editorial guardrails · v0.2

These checks apply to every new or materially revised story. A labelled pre-publication review is not reader research, and a daily discovery run is not a representative media sample.

## 1. Test our own consistency

Geographic variety is not a test of editorial consistency. Record which government or institution the framing credits, blames or excuses, independently of the publisher's location. For a comparison audit, precommit a theme, date window, source mix, matching criteria, number of candidates and a deterministic selection or tie-break rule before reading the results. Sample coverage favourable to materially different actors, including an actor our working interpretation might excuse. Match claim type, evidence maturity and material context; call unmatched cases unmatched. Apply the same outcome categories and defeat criteria to every item. Keep refusals, inaccessible sources, fair reporting and no-findings in the log. Prepare a redacted screening record for separate owner review, whether or not any story goes forward. Never publish a scheduled run or force a finding for political balance.

The Cuba log is a useful topical pilot, not evidence that the same standards have been demonstrated across targets. Until the comparison is run, report that limitation plainly.

## 2. Make the evidence stand without the joke

Test the real coverage with its headline, deck, full text and primary sources. Record the precise words or placement, the materially consequential inference, and the strongest fair reading. State in advance what would defeat the critique. Give a short brief credit for the scope it actually claims. An omission counts only if showing it would materially change the reading; a conceivable inference or a missing paragraph alone is not enough. If the source already makes the distinction, narrow once or abstain. Do not claim a reader effect, bias or intent from the text alone.

Hide the fictional piece and ask whether the same finding survives. If it does not, hold or abstain. An actor swap is a way to tell a story, not proof of legal equivalence or of a reader's double standard. Where a swap is used, compare relevant authority, jurisdiction, chronology, scale and geopolitical roles; record each material mismatch. Drop or narrow the swap if a mismatch changes the conclusion.

Prefer real place names when they give the reader a connection to the stakes, especially in actor inversion. Source material details about the place and record why its role fits. Familiarity is not evidence of equivalence, intent or reader bias. Keep the setting distinct from the invented event in the story and in detached shares. Don't borrow the name of a real person or institution just to make an invention sound true.

## 3. Keep a ledger of what we invented

For each material divergence, record the documented real-world fact and locator, the invented detail, why it is there, and whether it changes the emotional, causal or legal inference. A fictional survey, accusation or source affiliation is never evidence and is not automatically an equivalent counterpart. Strip added details and retest the finding. Remove or narrow additions that do the evidentiary work, sharpen an unsupported real-world accusation or create a false equivalence. In Compare, make material differences apparent; do not make readers reconstruct the ledger.

## 4. Review what can travel alone

Before release, inspect the actual rendered article opening, social image, per-card title and description, shared excerpt, and any screenshot or crop we produce. Test representative phone-size reproductions on their own with no link text, footer or surrounding page. Any surface showing invented events must visibly communicate fiction by itself. For serious invented allegations involving real people, use an explicit satire/fiction cue on the detached asset; do not rely on alt text, surrounding metadata, the domain name or platform captions. Revise or hold a surface if the cue is clipped, too small, or someone could reasonably read it as real reporting. Keep the scope of a source or evidence card intact when shared separately. Record which assets/crops were checked and the outcome. CI checks share titles against the article and reads the text in the actual share images. It tests a 320 px landscape and centred square crop, not a particular app. Run `npm run build && npm run test:share-art` locally with Tesseract and its English data installed. Mark an illustrated `shareImage` as `artwork: true` to have the build add the current headline and a SATIRE badge; a finished JPEG must already have that headline and badge. Review whether the art still serves the story separately. This is an editorial test, not a promise that arbitrary third-party screenshots preserve context.

## Pressure checks

| Situation | Expected call |
| --- | --- |
| A transport release claims 20 funded buses; the report calls them funded and says service is next year. | No supported finding that it claims 20 buses are already running. |
| The same input-to-outcome inference flatters two governments; only the one we normally criticise looks like easy copy. | Log both under identical rules; publish neither automatically and note material differences. |
| A swap uses a different legal jurisdiction and needs an invented poll to make the supposed approval gap persuasive. | Drop the equivalence claim and test the real poll separately. Narrow or abandon the swap; the invented poll is not evidence. |
| The social caption says satire, but the image crop reads like a real criminal allegation. | Hold that asset until the visible cue survives the crop; replace the image if it cannot. |
