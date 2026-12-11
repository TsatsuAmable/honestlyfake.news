# HonestlyFake.news private draft workspace

This is a separate Sveltia CMS build, not an admin route on the public site. The CMS edits existing story files in the private checkout's drafts directory. Save writes only to that repository. The next protected build lists the rendered stories at /editor/previews/ and renders each with the same Astro route as the publication. No WordPress migration, mirrored template, or public preview is required.

## Provision the workspace

1. Create a separate **private** GitHub repository, with default branch main. Seed it from a reviewed snapshot of the publication, excluding .github/workflows, existing unapproved articles, and unpublished media. Do not fork the public repo. Do not add drafts to the public repo or copy actions that can deploy the workspace. Put private draft JSON in drafts/, retaining the slug. It must have editorial.status set to draft. An editor revising a published story can use the same slug; only the isolated preview copy is replaced by that draft.
2. Create an empty Netlify project in the owner's account. Set both project and deploy preview visibility to **Private** before connecting the repository; if the account cannot make the entire project private, stop. Connect only the private repository. Set build command to npm run build:editor, publish directory to dist-editor, and Node version to 22 or newer. Disable branch deploys and PR deploy previews for this pilot. The public GitHub Pages build remains unchanged.
3. Set build-only environment variables: HFN_EDITOR_REPO to the private owner/name; HFN_EDITOR_REPO_TOKEN to a fine-grained GitHub token scoped only to that repo, with its mandatory Metadata: Read permission and no write grants. Netlify supplies REPOSITORY_URL and URL. Do not add the token to Git or any client-side config.
4. With no confidential drafts in the repo yet, verify an anonymous browser cannot open the project or its deployment permalink. Then set HFN_EDITOR_HOST_PRIVATE=1 to confirm this prerequisite and deploy. The build independently checks the checkout's repository and GitHub visibility; the environment flag is not a substitute for an access control. Recheck anonymously against the resulting deployment's root, /editor/, direct article route and archive JSON. Do not add private stories unless all these URLs are protected.
5. Open /editor/ as owner and use the CMS's access-token sign-in. Create a separate expiring, fine-grained token scoped to the private repo only, granting Contents: Read and write plus the automatic Metadata: Read. Enter it only in the CMS sign-in UI. Never reuse the public repository credential. The pilot starts without a separate OAuth server. Add a synthetic draft first and verify one real save, GitHub revision, protected Astro rebuild and signed-out denial before importing real drafts.

[Netlify project visibility](https://docs.netlify.com/deploy/protect-deploys/) · [Sveltia GitHub sign-in](https://sveltiacms.app/docs/backends/github)

## Edit, preview, publish

- Open **Story drafts**, edit the story and save. The preview follows the last successful workspace build. Open /editor/previews/ after the build, then select the article.
- Comparison IDs link the exact passages to the corresponding cards. The editor updates those excerpts and the title when the underlying passages change. Astro checks the resulting data and stops the preview build on validation errors.
- The CMS intentionally cannot change editorial approval, create a public PR, or merge to the publication. For release, the owner must approve an exact private commit. Transfer only its selected story and approved assets in a separate PR against public main, preserving existing public anchors and running the publication checks. Do not merge workspace history or include other drafts. A draft PR in the public repo is still public. The first release handoff remains manual.
- No automatic draft feed has been enabled; the editorial director does not write to this workspace yet.

## Verify locally

Run npm ci, npm test and npm run test:editor. The editor tests use synthetic content and exercise the nested JSON round trip, quote matching, the private-repository check, the actual Astro preview build, and exclusion from public output. The hosted login and GitHub write require the owner setup above.
