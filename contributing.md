# Contributing

Thanks for helping improve Awesome Ingress Gadget. This project is a curated, community-maintained list of gadgets, tools, and resources for Ingress agents.

## Ways to contribute

- **Add a project** — open a pull request using the template below.
- **Improve an entry** — fix a broken link, refine a description, or update tags.
- **Report an issue** — let us know about dead links, inaccurate information, or a project worth considering.

## Adding a project

1. Fork the repository and create a branch.
2. Add an entry to `data/projects.json` under the most appropriate category.
3. Place a **real** preview image in `assets/` using a short lowercase slug (e.g. `assets/my-tool.png`). Follow the image priority below. Never use a generated placeholder.
4. Run `node scripts/validate.mjs` to check your entry. It needs Node.js 22 or newer and no dependencies.
5. Commit only your changes under `data/` and `assets/`, and open a pull request.

Do **not** commit `README.md`, `README_zh.md`, `docs/index.html` or anything in `docs/assets/`. They are generated, and are rebuilt automatically once your pull request is merged; a pull request that changes them fails its check. To preview the result locally, run `node scripts/build.mjs` and open `docs/index.html`, then discard the generated changes with `git checkout -- README.md README_zh.md docs && git clean -fd docs/assets` before committing.

To add a regional community to the map, add an entry to `data/communities.json` and its logo to `assets/` in the same way.

Category titles and link labels also carry Chinese variants (`title_zh`, `label_zh`). Supply them when adding a category or link.

### Image selection priority

Entries render their preview at roughly 64×64 px, so square, compact images read best. Choose in this order:

1. **The project's icon or favicon.** Prefer a square logo, app icon, or favicon (PNG/SVG/JPEG). This almost always looks best at small sizes.
2. **Homepage screenshot or a signature site image.** If no icon exists, use a distinctive image from the site — a hero graphic, an Open Graph image, or a representative screenshot.
3. **For repositories only, follow this chain in order:**
   1. Check the repository's own files for an icon or favicon (e.g. `public/favicon.svg`, `docs/logo.jpg`). If found, use it.
   2. If there is no icon, check the repository or README for screenshots. If found, use one of those.
   3. If there are no screenshots, check whether the repository has a demo site or social-media presence. If so, capture a screenshot of that page.
   4. Only if none of the above exist, fall back to the GitHub-generated Open Graph card.

Save the chosen image into `assets/` with a short lowercase slug. Store the real image — do not generate a placeholder. Square images are preferred; wide screenshots are acceptable but will be center-cropped in the card view.

### Image rights and attribution

Third-party logos, icons, and screenshots are **not** covered by this repository's MIT License; they stay the property of their respective owners and are used here only to identify the listed projects. See [ASSETS_NOTICE.md](ASSETS_NOTICE.md) for the current per-asset source list and removal policy.

When you add or replace an image:

- Record the **source URL** you took it from (the project's site, repository, or social profile) in the PR description so it can be added to `ASSETS_NOTICE.md`.
- Check whether the source states a license or usage terms for its artwork. If it does, respect them; if it prohibits reuse, do not add the image.
- Prefer the project's own icon over a third-party mirror. A generic favicon from a hosting platform is acceptable only when the site itself declares it as its icon.
- If ownership or permission is unclear, use a text placeholder (e.g. the project's initials on a plain square) instead of copying an image. We would rather show a simple mark than carry an asset whose rights we cannot explain.
- By submitting an image you confirm you have the right to provide it, and you agree it may be removed on request by the rights holder.

### Entry fields

| Field | Required | Notes |
|---|---|---|
| `name` | yes | Display name as the project brands itself. |
| `url` | yes | Primary link. |
| `description` | yes | One or two sentences describing what it does (English). |
| `description_zh` | yes | Chinese translation of the description. |
| `category` | yes | One of the categories already in the file. |
| `tags` | yes | Short lowercase keywords for search. |
| `image` | yes | Path to a real preview image in `assets/` (see below). |
| `added` | yes | ISO date (`YYYY-MM-DD`) the entry was added. |
| `updated` | no | Set to `null` if unavailable (e.g. non-repository projects). |
| `maintainedBy` | no | Set to your GitHub login if you maintain the project, so ownership is disclosed. |
| `links` | no | Additional links (GitHub, Telegram, docs), each with `label` and `url`. |

### Guidelines

- **Websites come first.** This list prioritizes projects with a web page. If the thing you want to add lives only in the Telegram ecosystem (a channel, bot, or group), consider submitting it to [t.me/ingressindex](https://t.me/ingressindex) instead of here.
- Only submit projects you have used or verified. Describe what the project does, not why it is great.
- Keep descriptions neutral and factual. Avoid marketing language.
- If you developed or maintain the project, say so via `maintainedBy`. Disclosure is expected, not penalized.
- One entry per project. Cross-listing is acceptable when a project genuinely fits multiple categories.
- Stale or unmaintained projects are fine to list here, but note their status in the description.

## Pull requests

Fill in the pull request template. Every pull request is checked automatically: the data files are validated, the build is run, and generated files must be left untouched. Reviews are lightweight, but incomplete entries may be asked for clarification.

## License

By contributing, you agree that your contributions are licensed under the MIT License.
