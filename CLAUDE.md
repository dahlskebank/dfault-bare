# CLAUDE.md

## This project

<!-- BOILERPLATE BLOCK: a derived site rewrites this section (what the site is, its domain, its quirks) and deletes this line. -->

**dfault-bare**: Daniel Dahl's Eleventy 3 starter without a CSS framework, for sites with a design of their own. Its sibling with
Bootstrap is dfault-boilerplate. Every new site is a clone, detached from this repo (README.md → "Starting a new site").

- Public repo (github.com/dahlskebank/dfault-bare), branch `dfault`. Tracked files must never hold server users, server paths,
  credentials, client data or the names of private projects, comments included. The four sites in the footer links may be named.
- Local: Laragon serves `_site/` at `https://bare.test`. The boilerplate itself is never deployed.
- **Shared files belong to dfault-boilerplate** (`../__boilerplate`; the list is in `scripts/compare-shared.mjs`). To change one:
  change it there, copy it here, run `npm run compare`. Their comments must be true in both projects. `src/htaccess.njk` and
  `eleventy.config.js` are half shared: after a fix, check the other project for the same lines.
- Keep it bare. A feature only some sites need belongs in those sites.

## Commands

- Dev loop: `npm run watch`, then open the project's local domain. Laragon (Apache) serves `_site/`, so the generated
  `.htaccess` applies as on the live host. Don't point Daniel at localhost:8080.
- Before a commit: `npm test` and `npm run build`, and then `npm run test:browser` after a change to markup, CSS, scripts or
  `.htaccess`. `npm test` builds into `_temp/`, so it can run beside the build; the browser tests read `_site/`, so they can't.
- The browser tests need Laragon to serve this project (`localUrl` in site.json, or `url`). If it doesn't, they stop and say so.
- See it on Daniel's phone before it is live: `npm run phone` (run it in the background), then give him the address it prints.
- Deploy only when Daniel asks. lftp hangs in a shell without a terminal (Claude's): use `npm run deploy:batch`, then
  `bash _temp/deploy/upload.sh` (Bash timeout 600000: the pages wait two minutes). See docs/deploy.md.

## Rules

- **`src/assets/css/scrollbar.css` is on every page and stays**, with its four colours in `site.css`. Never add `scrollbar-color`
  or `scrollbar-width`: Chrome then ignores it. `tests/browser/looks.test.mjs` checks it.
- Daniel's name is in no page: no `<meta name="author">`, no Person in the JSON-LD. humans.txt and llms.txt may have it.
  `og:title` on the home page differs from `og:site_name`.
- Nothing loads from another domain, and nothing from Google before the visitor accepts. The policy in `src/htaccess.njk`
  enforces it: no `<style>` blocks and no `onclick` in the HTML (`style="…"` is allowed).
- The Back button brings a page back without running its scripts. Whatever a script shows must be put right on `pageshow` with
  `persisted`, and on `storage` when another tab can change it. See `site.js` and `cookies.js`.
- When a pressed button disappears, move the focus on purpose. A button that needs JavaScript gets the class `dd-js`.
- Hover rules go inside `@media (hover: hover)`. `aria-invalid` is `"true"`, never empty.
- Daniel's screen is 3840px at 100%, his phone a Pixel. Check both widths. Chrome only; nothing Apple.
- **Educational comments.** Daniel is learning Eleventy: explain non-obvious choices where they're made, in the style of the
  existing comments. Keep comments true when the code changes.
- `src/_data/site.json` is the one config file. A new key gets a `_comment_` beside it and a row in the README.
- Own classes, ids and storage keys start with `dd-`. Scripts use `ddStore`, not `localStorage`.
- Tabs. Prettier never formats `.njk` or `.md`.

## Where files go

Top-level folders: `src/` (the only Eleventy input), `scripts/`, `docs/`, `tests/`, `archive/`, `_temp/`,
plus tool dirs (`.vscode/`, `.claude/`, `.superpowers/`). Create these when needed. Root files are config,
entry points, README.md, CLAUDE.md and LICENSE only. Ask before adding anything else to the root.

| What | Where |
|---|---|
| Scratch: downloads, unzipped exports, mockups, screenshots, test output, one-off scripts | `_temp/<topic>/` (ignored) |
| Deploy batch file and deploy logs | `_temp/deploy/` (ignored) |
| Brief: the ask, incl. incoming SPEC / `*-handoff.md` from Claude App or Claude Design | `docs/briefs/<topic>.md` (living) |
| Spec / design doc · implementation plan | `docs/superpowers/specs/…` · `docs/superpowers/plans/…` (superpowers defaults) |
| Review or audit | `docs/reviews/YYYY-MM-DD-<subject>.md` |
| Handoff to a later session (snapshot) · living explainer for another reader | `docs/handoffs/YYYY-MM-DD-<topic>.md` · `docs/handoffs/<subject>.md` |
| Living topic doc (deploy guide, how X works) | `docs/<topic>.md` |
| Design export (Claude Design `design_handoff_*`) | `docs/design/<export-name>/`, unchanged |
| Reference: third-party docs, API notes, client copy | `docs/reference/<source>/` |
| Script whose output is committed | `scripts/<verb-noun>.mjs` |
| Decisions · ideas | `docs/decisions.md` (`## YYYY-MM-DD — decision`, newest first) · `docs/ideas.md` |

- The build stops on anything in the root that isn't on the list in `scripts/check-root.js`.
- Never put docs, plans or scratch inside `src/`: Eleventy builds and publishes almost everything there.
- `_temp/` is disposable. Project-wide Grep/Glob skip it (it's gitignored), so name the path to search it.
  Before a tracked file cites something in `_temp/`, move that thing into `docs/`.
- Move incoming files; don't copy them.
- `docs/` is pushed with the repo. If `git remote -v` points at a public repo, never write server users,
  server paths, credentials or customer data into `docs/`; keep such material in `_temp/` (ignored).
- Orientation for a new session belongs in this file, not in a HANDOFF.md.
- A finished review is saved in `docs/reviews/` (or in the ignored `_temp/reviews/` when it holds material that must not be public); memory may point to it but never replaces it.
- `.data/<project>/`, beside the project folders (on Daniel's machine: `E:/www/.data/<project>/`), is only for files that the running site or its build uses: databases, uploads, logs, caches, runtime config, and media too big for git. Test: does the running site or its build use this file? No → it doesn't go there.
- Backups never go in `.data/`: no `.bak` copies, downloaded exports or archives kept just in case. They go in a backup folder on another disk.
