# Case authoring and review

## Before drafting

Record the selection rule, why the story qualifies, how you searched for evidence against your reading, and any blind spots. For each source record publisher, author, date, URL and the particular passage or table checked. Prefer original records and independent corroboration. If an essential claim is not checkable, narrow it or leave the case as a draft. Keep source notes with the draft or review record; do not publish private material or copy an entire article.

## The case file

| Field | What belongs here |
| --- | --- |
| title, headline, standfirst | A dispassionate wire-service headline and deck, in independent wording. Change the scene and article structure; preserve the implied argument. No jokes or editorial asides in the brief. Join the headline parts to get exactly the title. |
| summary, tags, order | A short fiction-aware abstract for discovery and metadata, topic labels, and a display order (lower appears first). Don't give away the analysis in the deck. |
| paragraphs | Original fictional prose as arrays of text parts. Wrap the exact text to annotate in a part with an id, such as `{"id":"mandate","text":"Relief was promptly filed under approval."}`. Keep spaces in adjacent parts. |
| reveal, source, reflection | Say what was fictional, who was swapped and what was kept fixed. Link to the actual article and credit it. An optional judgment prompt can be stated here without leading the reader to the verdict. |
| points[].id, headline, fictionQuote, sourceQuote, sourceUrl, note | Stable per-point slug; witty comparison heading; exact matched fictional and original snippets; deep link to the original if usable; a short margin note in our voice. A text-fragment URL must still open the publisher page when highlighting is unsupported. |
| points[].question, context, assumption, take, evidence | Open with a pointed question. Give enough case context for a reader arriving via a share link. Name the unstated inference, separate our take from the evidence, and link the source that actually supports it. Include material limits, the strongest competing reading, and base rates or denominators when relevant. |
| interpretation, questions | Optional editorial reading, plainly labeled and including a fair objection. Finish with short questions useful beyond this case. |
| editorial | New stories start as `{ "status": "draft" }`. Only the maintainer may record approval after reviewing the exact version, with the approver and date. Revise a signed-off case in a PR and ask for approval again if material changes are made. |
| shareImage | A 1200 × 630 original JPEG in `public/social/`, with a versioned filename, a visible “In a parallel universe” label, with an explicit fiction description in social metadata, and concise alt text. Do not reveal the original story or reuse the publisher's images. Each case’s deep links use its image; they still jump to the selected finding. |
| aiDisclosure | An accurate plain-language description of AI involvement. Don't claim human review that hasn't happened. |

Quoted source text should be no longer than needed to examine the wording, with attribution. Prefer links and paraphrases. Use `{"text":"display text","url":"https://..."}` for links in evidence and interpretation; ordinary segments are `{"text":"..."}`. Never insert raw HTML. Check figures in the underlying material, not just the coverage. For surveys preserve the question, population, timing, sample or subgroup, and any limit on what can be inferred across questions. Apply the same rules to a different actor.

## House style

Warm paper, dark ink, yellow for invented passages and blue for original excerpts. Keep the comic bubble in the masthead and margin notes. Keep the comparison genuinely side by side even on a small phone. Prefer short highlights over microscopic text. The fictional brief reads like a dispassionate wire report, not a revolutionary editorial. The comparison is where the sting goes: roast the framing or the claim to credit, never the people affected. Drop the snark in the evidence cards. The homepage must not reveal which real story or actors were swapped. No faux case numbers, academic throat-clearing, or unmarked quote/comment hybrids. Use the same compact Share control everywhere except the site footer. Public share text should preserve the fiction or analysis context.

## Release gates

1. Check every quote in its source; inspect the primary data and document counterevidence.
2. Verify the actor swap doesn't remove a material difference; explain differences in the analysis when they matter.
3. Build and test. Verify each card might make sense if shared on its own. Try deep links and no-JS article reading.
4. Hand the draft, source notes, and proposed sharing copy to the owner for review. Only publish with explicit authorization. No tracking, live feedback, scheduler or automated publishing is enabled by this template.

## Local preview

Node 22.12+ (Node 24 recommended): `npm ci`, then `HFN_PREVIEW=1 npm run dev` or `HFN_PREVIEW=1 npm run build` to preview drafts locally. A normal `npm run build` must exclude drafts. `npm test` checks the build. Static output is in `dist/`. The prelaunch site uses noindex; it is not access control. Do not deploy or upload the draft build to a public URL; revisit that and hosting settings at launch. A GitHub Pages project subpath can be simulated with `SITE_BASE=/honestlyfake.news npm run build`; the custom domain uses the root default. Point shares use fragments to land on cards; social platforms may show the same article preview for every fragment. Dedicated preview pages would be a separate feature.
