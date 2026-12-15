# HonestlyFake.news: adding or editing a case

This repo is a static Astro publication. Add one file under `src/content/cases/<slug>.json`; do not copy the article page or hard-code the homepage. See the Venezuela pilot for a real example and [the case playbook](docs/case-playbook.md) for the editorial and review workflow. Preserve established anchors on a published case so shared links don't break.

## Editorial workflow

Use the [editorial director skill](.agents/skills/hfn-editorial-director/SKILL.md) to coordinate on-demand or scheduled runs. Use these in order; stop when a stage returns no finding, hold, or abstain. Carry the source packet privately and keep it out of the blind reader's context.

1. [Story discovery](.agents/skills/hfn-story-discovery/SKILL.md)
2. [Evidence critique](.agents/skills/hfn-evidence-critique/SKILL.md)
3. [Satirical drafting](.agents/skills/hfn-satirical-drafting/SKILL.md)
4. [Blind satire review](.agents/skills/hfn-satire-review/SKILL.md)

## Editorial rules

Apply the [editorial guardrails](docs/editorial-guardrails.md) to every new or materially revised case. The original-source finding must survive the removal of the fiction; check each detached share asset before release.

- Start with the source, the actual underlying evidence and a good-faith rival reading. Log provenance and omissions, not what you think a reporter privately intended.
- Choose the satirical device to fit the framing problem. Actor inversion is one option, alongside scale contrast, chronology, bureaucratic translation and genre parody. Use original fictional prose and preserve a clear fiction boundary on the site, in article metadata and in share copy.
- Run the [satire reviewer skill](.agents/skills/hfn-satire-review/SKILL.md) for new or materially revised copy. Cold-read the headline, deck and brief before seeing the source. Give the reader a concrete predicament and let the scene make the point on its own. The deck should draw the reader into the story, not explain the joke. The reveal should clarify what was invented and credit the source, without a mandatory explanation of the device.
- Use exact, linked comparison passages with enough context to stand alone. A full sentence is fine when needed, but quote only what's necessary. Let a direct question open each evidence card. Distinguish the assumption, our interpretation, and the cited evidence. Give every story a fair reading, evidence that would change our mind, and one concrete, linked reader check in `readerReview` before approval. End with questions readers can reuse.
- Never invent evidence, quotes, approval, or review. Every new case must use `editorial.status: "draft"`. Agents must not edit approval metadata on the owner’s behalf. Describe AI’s editorial involvement accurately in `aiDisclosure`; omit per-article image-generation notes. A generated case is a draft, not an approved publication. Do not merge, publish, deploy or post on social media without the owner's direction.
- Run `npm ci` and `npm test`. Open the actual homepage and article on narrow and desktop screens; verify quote targets, comparison/evidence round trips, section shares and no footer share.

To surface a key source on an analysis card, add an optional entry to `src/data/key-sources.json` under the story slug and point ID. Give the link a short, specific label and reuse the exact URL already cited under that point’s evidence. Pick a source that supports a concrete claim in the card, not the one with the most familiar publisher; leave the slot empty if no single source is a useful starting point. The full evidence stays intact.

Listing teasers live in `src/data/story-teasers.json`. Write a short, concrete hook (up to 130 characters) in the fictional story’s world. The homepage, archive and More stories use it without changing article prose or the original text used for search. Keep the source and the reveal out of the hook.

Listing cards display one region beside the date. For multi-region stories, set the region most directly affected by the real story in `src/data/story-primary-regions.json`; it must match one of the existing archive tags. Otherwise the first tag is used. Keep all relevant region tags on the story for searching and filtering.
