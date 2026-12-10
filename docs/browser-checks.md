# Browser regression checks

Run `npm ci`, then `npx playwright install --only-shell chromium` and `npm run test:browser`.
The command builds the production site and serves that build locally. It does not
visit live publisher URLs or post anything to social platforms.

The GitHub Actions browser job runs on pull requests and main alongside the
static checks. It exercises desktop Chromium and touch viewports 320 and 390
pixels wide. It checks the masthead and first card, searching the archive from
the homepage, and the shared article template on every approved story: opening, art,
comparison, quote links, and footer. It reads each story’s own approved text;
no one story supplies a wording template for the others.
It checks behaviour and layout boundaries rather than matching screenshots
pixel for pixel. Failed CI runs attach Playwright traces and screenshots.
