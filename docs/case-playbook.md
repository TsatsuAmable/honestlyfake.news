# Case authoring and review

## Before drafting

Use the [editorial guardrails](editorial-guardrails.md) alongside this field guide. Record the real-source finding before writing fiction, maintain a ledger of material inventions, and include a screenshot/crop check in the release review.

Record the selection rule, why the story qualifies, how you searched for evidence against your reading, and any blind spots. For each source record publisher, author, date, URL and the particular passage or table checked. Prefer original records and independent corroboration. If an essential claim is not checkable, narrow it or leave the case as a draft. Keep source notes with the draft or review record; do not publish private material or copy an entire article.

Choose the device after identifying the mechanism. Actor inversion can make a possible double standard visible, but cannot establish a reader effect without a separate test. Drop or narrow the swap if legal or geopolitical differences change the claim. Use scale contrast for a missing denominator, chronology for a missing action, bureaucratic translation when unequal obligations hide behind polite language, and genre parody when the format lends a claim more certainty than the evidence. The device is a tool, not the subject of the story. Don't use a swap simply because the last piece did.

### Comparing two real reports

When the reporting itself supplies the contrast, put a factual draft in `src/content/cases/analysis/<slug>.json`. Pair the two original headlines in date order. Link the actions and responses, distinguish allegations from established facts, credit prior local reporting, and explain where the parallel breaks down. Keep the reader check and the disclosure. Omit the fictional opening and reveal.

Use `HFN_PREVIEW=1 npm run dev` to review `/analysis/<slug>/` alongside the homepage and archive. Check both headlines together on a phone and the side-by-side comparison on desktop. The same editorial approval and reader challenge rules apply to both formats.

### Give the reader a real place to stand

Use a real town, city, region or country when its name makes the stakes recognisable. A specific place people know or care about puts them closer to the scene than an invented country does. This matters most in actor inversion, where familiarity helps the reader notice whether their judgement changes, but it can also ground an ordinary scene without a swap. Pick the place because its role fits the finding, not just because it is famous.

Show one checked local detail that matters to the action. Keep invented events clearly labelled, including in detached shares, and don't add real people simply for verisimilitude. If a real place would imply the wrong authority or turn fiction into a plausible allegation, narrow the setting, use a fictional one, or drop the swap. In the cold read, ask what became easier to picture and whether the reader mistook an invented event for a real one.

### Follow the incentive, one step at a time

Use this when several rules or incentives sound reasonable in isolation, but together produce a result the reader can recognise as absurd or unfair.

1. Start with one person trying to do something ordinary. Keep their goal in view as the scene develops.
2. Let each step arise from the previous one. Add one documented rule or incentive at a time, and show what it changes for the person. In the oil story, the seller can ship, then learns which buyers qualify, then discovers they still need permission to spend the proceeds.
3. End on a consequence or a reveal about who benefits. Let the reader make the connection. Don't have a character explain the joke.

Check each step separately against a source. Distinguish a documented sequence from a fictional sequence that illustrates how the rules interact. Don't present optional or alternative outcomes as inevitable, combine rules that did not coexist, or imply someone intended the outcome unless the evidence supports it. If the ending only works with an invented rule, change the ending. On the cold read, ask where the ordinary task changed and who still had a choice.

Craft reference: [“Daddy’s Muffin” by @noneofthisisok](https://www.instagram.com/p/Dgue3EyG2Vm/). Use it as an example of escalation, not as evidence or a template for the jokes, characters, or artwork.

### Five more ways to make the joke land

These are craft references, not claims about what whole cultures find funny. Choose the move that exposes the supported finding. Use original scenes and voices, not a borrowed punchline, stock accent, or costume.

- **Interrupting chorus.** A recurring response from the people living with a decision can interrupt the official account. Let new circumstances change what the same line means. Try a waiting room that keeps answering a service announcement with its queue number. The joke is the gap between the announcement and the wait, not the people waiting. In Ghana, Efua Sutherland's [*The Marriage of Anansewa*](https://ebooks.inflibnet.ac.in/engp06/chapter/efua-sutherland-the-marriage-of-anansewa/) adapts Akan participatory storytelling into drama; songs and audience involvement are part of the form, not decoration.
- **Absurdly loyal admirer.** Give the speaker such sincere faith in an authority that the standard sounds ridiculous when said plainly. In a verse discussed by [Shamsur Rahman Faruqi](https://rekhta.org/articles/akbar-allahabadi-nau-aabadiyati-nizam-aur-ahd-e-hazir-shamsur-rahman-faruqi-articles), the Urdu poet Akbar Allahabadi makes publication in the *Pioneer* the test of whether a statement is real. Use this when the evidence shows unequal standards of credibility. Don't turn the invented admirer into evidence that a real person held the view.
- **Make the rule physical.** Give an abstract rule a prop and show someone carrying it out. In al-Jāḥiẓ's Arabic [*Book of Misers*](https://www.iranicaonline.org/articles/jahez/), a man who won't pay toward lamp oil is blindfolded so he can't get any of the light. For us, an empty tray wearing a rosette can expose what the office treats as success. Check that the prop makes the same distinction as the evidence.
- **Win by changing the score.** Show the event and then the account that declares it a victory. In China's [*The True Story of Ah Q*](https://www.marxists.org/archive/lu-xun/1921/12/ah-q/ch02.htm), Lu Xun's protagonist even makes exceptional self-belittlement into a distinction. This fits shifting targets, denominators, or definitions of success. Keep the old and new measures visible; don't assume every revision is dishonest.
- **Make the rule judge its author.** In Brazil, Machado de Assis's [*O Alienista*](https://pt.wikisource.org/wiki/O_Alienista/XIII) brings the doctor's revised standard back to the doctor himself. Try applying a publicly stated test to the institution that set it. The joke depends on the comparison being fair. If the same rule doesn't apply under materially similar conditions, let go of the ending.

Where delivery matters, find an original-language reading or performance and note what depends on timing, register, rhythm, or the audience response. A translated premise is not proof that the joke travels. On the cold read, ask what felt funny, where it turned, and what prior knowledge the reader needed. Treat one reader's response as feedback on this draft, not a verdict on a culture.

Cold-read only the headline, standfirst and brief, without the source or comparison. A reader should know who wants what, what stops them, and what they have to do next. If the absurdity only makes sense after the reveal, rewrite the scene. The deck belongs to the story, not to the joke or our explanation of it.

## The case file

| Field | What belongs here |
| --- | --- |
| title, headline, standfirst | A clear headline and a deck that names the predicament, in independent wording. Don’t explain the device or preannounce the verdict. Join the headline parts to get exactly the title. |
| summary, tags, order | A short fiction-aware abstract for discovery and metadata, topic labels, and the legacy order field. Keep the analysis out of the deck. |
| paragraphs | Original fictional prose as arrays of text parts. Wrap the exact text to annotate in a part with an id, such as `{"id":"mandate","text":"Relief was promptly filed under approval."}`. Keep spaces in adjacent parts. |
| reveal, source, reflection | State clearly what was invented, then link and credit the original. No mandatory account of who was swapped, how the device works, or a generic command to read the source. Use reflection for a brief, case-specific observation or question. |
| points[].id, headline, fictionQuote, sourceQuote, sourceUrl, note | Stable per-point slug; witty comparison heading; exact matched invented and original passages, using a full sentence if context needs it; deep link to the original if usable; a short margin note in our voice. A text-fragment URL must still open the publisher page when highlighting is unsupported. |
| points[].question, context, assumption, take, evidence | Open with a pointed question. Give enough case context for a reader arriving via a share link. Name the unstated inference, separate our take from the evidence, and link the source that actually supports it. Include material limits, the strongest competing reading, and base rates or denominators when relevant. |
| readerReview | Required for publication. Give the strongest good-faith reading in `fairReading` (linked prose). In `changeOurMind`, name evidence that could narrow or overturn our own claim. In `check`, write a concrete reader task with `prompt`, `sourceLabel`, and `sourceUrl` drawn from the original or existing evidence. |
| interpretation, questions | Optional additional editorial reading, plainly labeled. Finish with short questions useful beyond this case. |
| editorial | New stories start as `{ "status": "draft" }`. Only the maintainer may record approval after reviewing the exact version, with the approver and date. Revise a signed-off case in a PR and ask for approval again if material changes are made. |
| shareImage | A 1200 × 630 original JPEG in `public/social/`, with a versioned filename, an explicit fiction description in social metadata, and concise alt text. Keep the story illustration wordless; put a visible SATIRE cue on the separate share creative. Follow the image guide for crop and placement. Do not reveal the original story or reuse the publisher's images. Each case’s deep links use its image; they still jump to the selected finding. |
| aiDisclosure | Accurately describe AI’s editorial role where applicable. Do not add a per-article image-generation note or claim human review that did not happen. |

Quoted source text should be no longer than needed to examine the wording, with attribution. Prefer links and paraphrases. Use `{"text":"display text","url":"https://..."}` for links in evidence and interpretation; ordinary segments are `{"text":"..."}`. Never insert raw HTML. Check figures in the underlying material, not just the coverage. For surveys preserve the question, population, timing, sample or subgroup, and any limit on what can be inferred across questions. Apply the same rules to a different actor.

## House style

For illustration, archive crops and social previews, follow the [editorial image style guide](image-style-guide.md).

Warm paper, dark ink, yellow for invented passages and blue for original excerpts. Keep the comic bubble in the masthead and margin notes. Keep the comparison genuinely side by side even on a small phone. Prefer short highlights over microscopic text. Write the fictional brief as a standalone story, in the form that fits it. Let the unfairness or absurdity emerge through actions and consequences; avoid authorial lectures and telegraphing the joke. The comparison can sharpen the point: aim at the framing, not the people affected. Keep the evidence cards plain and fair. Don’t spoil the source connection on the homepage. No faux case numbers, academic throat-clearing, or unmarked quote/comment hybrids. Use the same compact Share control everywhere except the site footer. Public share text should preserve the fiction or analysis context.

## Release gates

1. Check every quote in its source; inspect the primary data and document counterevidence.
2. Run the [satire reviewer skill](../.agents/skills/hfn-satire-review/SKILL.md): first a blind cold read of the brief, then a separate evidence pass. Check that the device exposes the specific framing problem without changing a material fact. Where you use an actor swap or analogy, explain significant differences in the analysis.
3. Build and test. Review the art alongside existing pages at phone and desktop sizes, and run the [image release checklist](image-style-guide.md#4-pre-publication-image-check). Verify each card might make sense if shared on its own. Try deep links and no-JS article reading.
4. Hand the draft, source notes, and proposed sharing copy to the owner for review. Only publish with explicit authorization. Keep moderation private. The existing Pages workflow publishes merges to main.
5. After approval, refresh the receiver’s list with `node scripts/update-challenge-targets.mjs` and follow the [private challenge release checks](reader-challenges.md) for the separate Worker.

## Local preview

Node 22.12+ (Node 24 recommended): `npm ci`, then `HFN_PREVIEW=1 npm run dev` or `HFN_PREVIEW=1 npm run build` to preview drafts locally. A normal `npm run build` must exclude drafts. `npm test` checks the build. Static output is in `dist/`. The prelaunch site uses noindex; it is not access control. Do not deploy or upload the draft build to a public URL; revisit that and hosting settings at launch. A GitHub Pages project subpath can be simulated with `SITE_BASE=/honestlyfake.news npm run build`; the custom domain uses the root default. Point shares use fragments to land on cards; social platforms may show the same article preview for every fragment. Dedicated preview pages would be a separate feature.
