# Contributing

Thanks for helping improve Awesome Ingress Gadget. This project is a curated, community-maintained list of gadgets, tools, and resources for Ingress agents.

## Ways to contribute

- **Add a project** — open a pull request using the template below.
- **Improve an entry** — fix a broken link, refine a description, or update tags.
- **Report an issue** — let us know about dead links, inaccurate information, or a project worth considering.

## Adding a project

1. Fork the repository and create a branch.
2. Add an entry to `data/projects.json` under the most appropriate category. Do **not** edit `README.md` or `docs/index.html` — both are generated.
3. Place a **real** preview image in `assets/` using a short lowercase slug (e.g. `assets/my-tool.png`). Use the site's favicon, Open Graph image, or a screenshot — not a generated placeholder. PNG or JPEG, square images preferred.
4. Run `node scripts/build.mjs` to regenerate `README.md`, `README_zh.md`, and `docs/index.html`.
5. Commit all changed files (data, asset, and generated outputs) and open a pull request.

Category titles and link labels also carry Chinese variants (`title_zh`, `label_zh`). Supply them when adding a category or link.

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

- Only submit projects you have used or verified. Describe what the project does, not why it is great.
- Keep descriptions neutral and factual. Avoid marketing language.
- If you developed or maintain the project, say so via `maintainedBy`. Disclosure is expected, not penalized.
- One entry per project. Cross-listing is acceptable when a project genuinely fits multiple categories.
- Stale or unmaintained projects are fine to list here, but note their status in the description.

## Pull requests

Fill in the pull request template. Reviews are lightweight, but incomplete entries may be asked for clarification. There is no automated gate at this time; this may change as the list grows.

## License

By contributing, you agree that your contributions are licensed under the MIT License.
