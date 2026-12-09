# HonestlyFake.news: adding or editing a case

This repo is a static Astro publication. Add one file under `src/content/cases/<slug>.json`; do not copy the article page or hard-code the homepage. See the Venezuela pilot for a real example and [the case playbook](docs/case-playbook.md) for the editorial and review workflow. Preserve established anchors on a published case so shared links don't break.

- Start with the source, the actual underlying evidence and a good-faith rival reading. Log provenance and omissions, not what you think a reporter privately intended.
- Use original fictional prose. Attribute and link only short, necessary quotes. Describe the counterfactual as fiction on the site, in article metadata and in share copy. No standalone fake-news preview without context.
- Keep the brief dispassionate and move humour into the side-by-side comparison; let a direct question open each evidence card. Distinguish the assumption, our interpretation, and the cited evidence. End with questions a reader can reuse.
- Never invent evidence, quotes, approval, or review. Every new case must use `editorial.status: "draft"`. Agents must not edit approval metadata on the owner’s behalf. Put AI involvement in `aiDisclosure` accurately. A generated case is a draft, not an approved publication. Do not merge, publish, deploy or post on social media without the owner's direction.
- Run `npm ci` and `npm test`. Open the actual homepage and article on narrow and desktop screens; verify quote targets, comparison/evidence round trips, section shares and no footer share.
