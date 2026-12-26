# dfault-bare: design

26 December 2026. Status: built the same day. Approved by Daniel, with his standard footer on the page. The README is what counts now.
Moves to `docs/superpowers/specs/` in the new repo when that exists.

## What and why

A second boilerplate, next to `dfault-boilerplate`, for sites with a look of their own: no Bootstrap, no demo pages, almost no CSS.

Two sites (dfault.it and dxd.no) were made by stripping Bootstrap out of the first boilerplate by hand. It took hours each time, and things got lost on the way. The scrollbar is the known example. Starting stripped solves both.

- Repo: `dahlskebank/dfault-bare`, **public**, WTFPL, branch `dfault`.
- Folder: `e:/www/dev/__boilerplate-bare`. Local address: `https://bare.test` (Laragon).
- Fresh git history. Not a clone of the first boilerplate or of a site.

## Goals

- `git clone`, `npm install`, `npm run build` gives a working site.
- What always got lost or cost time is there from the start, with a test that notices if it disappears.
- Little enough that a new site adds things and removes almost nothing.
- A fix moves between the two boilerplates by copying a file.

## Not in it

Menu, breadcrumbs, blog, lightbox, high contrast, flat mode, theme picker, Google Fonts, CDN files, a legal page, a JS bundle. A site that needs one of these takes it from the first boilerplate, or starts there.

It would be a failure if a new site has to begin by undoing dfault-bare's look.

## Approaches considered

1. **One owner, plain copies. Chosen by Daniel.** The first boilerplate owns the files that both have. dfault-bare has identical copies, and `npm run compare` lists differences. Copying is a manual step.
2. **Fixes through git merge.** Rejected: changes to Bootstrap files that dfault-bare doesn't have can cause conflicts.
3. **A shared npm package.** Rejected: a third repo, and the files end up in `node_modules`, where they are hard to read and change.

## The page

```
[Light/dark]

Site name
One sentence.

───────────────────────────────────────────────
Privacy Policy · Cookie Policy · Terms of Service · Legal Notice · [Cookies]
Copyright © 1984 – 2026 → Your Name. All rights reserved. v1.0.0
Powered by dB / Fueled by dD / Pinnacle of dxD / D-Fault Pending

┌ only when Analytics is on and the visitor hasn't answered ┐
│ Google Analytics cookies to count visits?  [Accept] [Decline] │
└───────────────────────────────────────────────────────────┘
```

- `/`, `/403.html` and `/404.html`. The error pages are the same page with another heading, one sentence and a link home. Every path on them starts with `/`, because Apache shows them at any depth.
- Real elements (`header`, `main`, `footer`, `nav`, `button`), so it reads well with no CSS at all. Buttons keep Chrome's own look.
- **Daniel's standard footer**, the same as in the first boilerplate, with plain characters instead of Bootstrap's icons: the line above it, the copyright line with the years and the version, and the four network links. In pairs on a phone, one line each on a wide screen.
- **The row with legal links** shows when `legalUrl` in `site.json` is filled in. The template has no legal page, so it starts empty. A site that brings `legal.njk` from the first boilerplate sets it to `/legal/`, and the row and the cookie question's "Details" link appear. *(My call.)*
- Footer links from `site.json` → `footer.links`, with the same labels, addresses and "never link to yourself" rule as the first boilerplate.

## CSS

Two files, both loaded on every page:

- **`scrollbar.css`**: the first boilerplate's file, unchanged.
- **`site.css`**: short. The colours as variables in one block at the top (background, text, link, and the four that `scrollbar.css` reads), body font and margin, a maximum text width, `[hidden]`, `.sr-only`, a visible focus outline, buttons hidden without JavaScript, and the cookie box fixed to the bottom edge.

Hover rules go inside `@media (hover: hover)`. Everything must hold from a Pixel's width up to 3840px at 100%.

A page can add its own files with front matter: `css:`, `js:`, `font:`, `themeColor:`, all optional.

## Light and dark

One key in `site.json`:

| `theme` | What happens |
|---|---|
| `"both"` (default) | Follows the visitor's system until they press the button. The choice is remembered |
| `"light"` or `"dark"` | One look, no button |

The theme is set before first paint. Chrome's address bar on Android follows it.

## Analytics and the cookie question

- `gaId: ""` (default): no Analytics, no question, no "Cookies" button.
- With an ID: nothing loads from Google before Accept. Decline after an earlier yes stops Analytics and deletes its cookies.
- The **"Cookies" button in the footer** opens the question again. dfault.it has that on its Legal page, which dfault-bare doesn't have, and changing your mind must be as easy as saying yes.
- When `legalUrl` is filled in, the question gets a "Details" link to `#cookie-policy` on that page. While it's empty there is no link, so nothing can point at a missing page.
- When a pressed button disappears, the focus moves somewhere sensible.
- After Chrome's Back button, and when another tab changes something, theme and answer are put right.

## Security policy (Content-Security-Policy)

On from the start, for HTML pages only, as on dxd.no but with one difference.

- **Scripts: strict.** Only files from the site itself, plus the inline script in `<head>`, allowed by a hash that the build calculates. This is the part that protects visitors.
- **`style="…"` in the HTML: allowed** (`style-src-attr 'unsafe-inline'`). It's handy when a value comes from data, and blocking it protects a static site from very little. `<style>` blocks stay blocked.
- With a `gaId`, the build adds the addresses Google's CSP guide lists for Analytics without ads (checked 26 December 2026). Without one, no other domain is allowed.
- An embed (YouTube, a map) must be added to the policy first. The README shows how, and Laragon applies the same policy, so a forgotten one shows locally.

## Shared files and `npm run compare`

The first boilerplate owns these:

- `scripts/*`, `deploy.sh`, `docs/deploy.md`, `.env.example`
- `.npmrc`, `.gitignore`, `.editorconfig`, and the Prettier, stylelint and html-validate configs (not `.htmlvalidateignore`: it is only about the Bootstrap cheatsheet)
- `robots.njk`, `sitemap.njk`, `llms.njk`, `security.txt.njk`, `site.webmanifest.njk`, `aiBots.js`, `build.js`
- `scrollbar.css`

`package.json`, `site.json`, layouts and page scripts are not shared.

**Two files are half shared:** `htaccess.njk` (redirects, file types, caching) and `eleventy.config.js` (the `v`, `lastModified` and `hostname` filters). Much of the code is the same in both boilerplates, but the files as a whole can't be. `compare` can't judge them, so it ends with a reminder to look at these two by hand. *(My call. Splitting them into shared parts would mean rebuilding the first boilerplate's config for little gain.)*

**Comments in shared files must be true in both boilerplates.** Today some explain things only the first one has: the JS bundle, the legal page, the cheatsheet. Before anything is copied, those comments are reworded in the first boilerplate, about ten files. Comments only, no code. The deploy checks for a legal page stay: they do nothing when there is none, and work if a site adds one.

`npm run compare`:

- Compares with `../__boilerplate`. Another folder can be given as an argument.
- Prints each shared file that differs or is missing, with the command that shows the difference.
- Changes nothing, and is not part of `npm run build`: a clone elsewhere doesn't have the other folder.
- A difference is information, not an error. A site may have changed a file on purpose.
- The script is a shared file itself, so sites made from either boilerplate can use it.

How a fix moves:

| Fix in | Do this |
|---|---|
| A shared file | Change it in the first boilerplate, copy it to dfault-bare, run `compare` |
| `htaccess.njk` or `eleventy.config.js` | Change it where you found it, then check whether the other one has the same lines |
| Anything else | Change it only in the boilerplate it belongs to |
| A site made from one of them | As today: carried back by hand, when it's worth it |

Package versions are updated in each repo by itself.

## Tests

- **`npm test`** (seconds, no browser): exactly the expected pages; Daniel's name in no meta tag or JSON-LD; `og:title` on the home page differs from `og:site_name`; nothing loaded from another domain; share picture 1200x630 and under 300 KB; the policy's hash matches the inline script; no "Cookies" button or question without a `gaId`; the footer's three rows.
- **`npm run test:browser`** (real Chrome against Laragon, other domains blocked): the scrollbar is 10px with its colours on every page; text width at 3840px and at phone width; theme button, Back button and two tabs; cookie question, focus, and no contact with Google before Accept; Apache's answers for 403, 404 and file types; no errors from the security policy.
- The template has no Analytics ID, so the cookie tests use a second build in `_temp/`, with a made-up one. The test tool serves that build itself and sends the policy line from its `.htaccess` along. It never goes into `_site/`, where a deploy could pick it up. *(My call.)*
- If Laragon serves something else than this project, the browser tests stop and say so.
- The address comes from `site.json`: `localUrl` if it's filled in, otherwise `url`. In the template, `url` is `https://example.com`, which `deploy.sh` refuses to upload, and `localUrl` is `https://bare.test`. A site whose local address is its real domain leaves `localUrl` empty. *(My call.)*

## Documentation

- **README**: starting a site (the same clone-and-detach steps as the first one), when to use which boilerplate, how a fix moves, every `site.json` key.
- **CLAUDE.md**: the project block, the rules above, the "Where files go" table, and "changed a shared file? copy it and run compare".
- Educational comments in the templates, in the first boilerplate's style.
- `.vscode/settings.json` with a Peacock colour of its own.

When to use which:

| Use | For |
|---|---|
| `dfault-boilerplate` | Ordinary pages that should be up quickly: menu, cards, forms, a ready-made look |
| `dfault-bare` | A site with its own design |

## Changes outside the new repo

1. **First boilerplate**
   - Done 26 December: `scrollbar.css` is its own file, and `minify.js` names no other project.
   - Also done: the compare script, the reworded comments (see Shared files), the shared-files rule in CLAUDE.md, and "which boilerplate" in the README.
2. **Laragon**: a vhost for `bare.test`. The line in the hosts file needs administrator rights, so Daniel adds it. The browser tests work without it.
3. **Skills and global CLAUDE.md**: `dd-website-setup`, `dd-deploy` and the scrollbar section should know about both boilerplates. Ask Daniel before editing.

## Constraints

- Public repo: no server users, server paths, credentials, customer data or names of private projects in tracked files, comments included. The four sites in the footer links may be named, since every page links to them. Comments copied from `htaccess.njk` are checked for this too.
- Chrome on Windows 11 and Chrome on a Pixel. Nothing Apple.
- Never `scrollbar-color` or `scrollbar-width` where Chrome can see them.
- `aria-invalid` is `"true"`, never empty.

## Done when

- A fresh clone in another folder passes `npm install`, `npm run build` and `npm test`.
- `npm run test:browser` passes against `bare.test`.
- `npm run compare` shows no differences in the shared files.
- README and CLAUDE.md are written, and the repo is on GitHub.

## Left to the builder

Exact colours and measurements, how the inline script and its hash are put together, how the test build gets its Analytics ID, file names of tests, and the wording of comments.
