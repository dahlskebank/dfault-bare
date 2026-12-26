# dfault-bare Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A second boilerplate without Bootstrap, plus a command that shows when the files it shares with the first one differ.

**Architecture:** Eleventy 3 builds `src/` into `_site/`, which Laragon serves. Shared files are byte-for-byte copies owned by the first boilerplate. One inline script in `<head>` (hashed for the security policy), one page script for the theme, and one for cookies that loads only when Analytics is on.

**Tech Stack:** Node 22.22+/24.8+, Eleventy 3.1, Nunjucks, plain CSS and ES modules, Apache `.htaccess`, `node:test`, puppeteer-core with the installed Chrome.

**Spec:** `2026-12-26-dfault-bare-design.md`, in the same folder as this plan (both move to the new repo in Task 2).

**Folders:** FIRST = `e:/www/dev/__boilerplate` · BARE = `e:/www/dev/__boilerplate-bare` · DFI = `e:/www/dev/dfault.it` (read only; another session works there, so read committed files with `git show HEAD:<path>`) · DXD = `e:/www/dev/dxd.no` (read only)

## Global Constraints

- BARE becomes public: no server users, server paths, credentials, customer data or private project names in tracked files, comments included. Only the four sites in the footer links may be named.
- No Bootstrap, no CDN, no file from another domain without a `gaId`.
- Daniel's name in no meta tag and no JSON-LD. `og:title` on the home page differs from `og:site_name`.
- Never `scrollbar-color` or `scrollbar-width` where Chrome can see them.
- Hover rules inside `@media (hover: hover)`. `aria-invalid` is `"true"`, never empty.
- Must hold from 360px to 3840px wide. Chrome on Windows and Android; nothing Apple.
- Tabs. Own classes, ids and storage keys start with `dd-`. Educational comments in FIRST's style.
- FIRST: commit straight to `dfault`. Nothing is pushed, and no GitHub repo is created, before Daniel says so (Task 9).

## Review Focus

1. Chrome set to "Don't allow sites to save data", so every `localStorage` call throws: the page and both buttons still work, nothing is remembered. (Tasks 5, 7)
2. No JavaScript: no button that does nothing. (Tasks 5, 7)
3. The cookie box on a 360px phone: the last footer row can still be scrolled clear of it. (Task 7)
4. `&`, quotes and æøå in the site's name and description: titles, JSON-LD, manifest and `.htaccess` stay valid. (Task 2)
5. A new site where `localUrl` still points at another project: the browser tests stop and say why, instead of testing the wrong site. (Task 3)

---

### Task 1: Comments in FIRST that are true in both boilerplates

**Files:** Modify in FIRST, comments only: `scripts/{bump-version,check-js,check-refs,minify,site-data}.js`, `scripts/deploy-batch.mjs`, `deploy.sh`, `docs/deploy.md`, `stylelint.config.mjs`, `src/_data/build.js`, `src/sitemap.njk`, `src/llms.njk`

- [ ] **Step 1:** Save "before" copies: each JS file through `terser` (drops comments), `deploy.sh` without lines matching `^\s*#`, and a scratch build in `_temp/build-c1`.
- [ ] **Step 2:** Reword each comment that states as fact something only FIRST has: `bundle.js`, the legal page's three ids, the cheatsheet, the offcanvas, high contrast. Say "in a site with a JS bundle …" or leave the example out. `stylelint.config.mjs:11` must no longer name another site's stylesheet. Checks and messages for the legal page stay.
- [ ] **Step 3:** Compare with the "before" copies. Expected: terser output identical, `deploy.sh` code lines identical, scratch builds identical apart from the `?v=` build stamps and `build.time`.
- [ ] **Step 4:** `npm run build` → exit 0. Commit: `Comments in the shared files hold for a site without Bootstrap too`

---

### Task 2: A project that builds

**Files:**
- Create BARE with `git init -b dfault`.
- Copy unchanged from FIRST: every file in the spec's shared list, `LICENSE`, `_temp/README.md`, `.vscode/tasks.json`, `src/favicon.ico`, and the seven placeholder pictures in `src/assets/img/` (not `dfault-boilerplate-v1.jpg` or `favicon.ico`).
- Create: `package.json`, `eleventy.config.js`, `.vscode/settings.json`, `src/_data/site.json`, `src/_includes/{base,head-meta,head-assets}.njk`, `src/assets/css/site.css`, `src/{index,403,404,humans}.njk`, `docs/superpowers/{specs,plans}/`
- Test: `tests/helpers.mjs`, `tests/build.test.mjs`

**Interfaces — Produces:**
- `site.json` keys: `name` "My Site", `url` "https://example.com", `localUrl` "https://bare.test", `description` "A short description of your site", `alternateName` [], `lang` "en", `locale` "en_US", `version` "v1.0.0", `author`, `security`, `robots`, `noindexSite`, `aiPolicy`, `llmsTxt`, `ogImage*`, `webmanifest`, `footer` (all as in FIRST), `theme` "both", `themeColor` "#ffffff", `themeColorDark` "#16181b", `gaId` "", `legalUrl` "". Each has a `_comment_<key>`.
- Front matter for pages, all optional: `title`, `description`, `robots`, `css`, `js`, `font`, `themeColor`.
- `DD_TEST_SITE`: an environment variable with JSON that is laid over `site.json`. In the config: `if (process.env.DD_TEST_SITE) eleventyConfig.addGlobalData("site", JSON.parse(process.env.DD_TEST_SITE));` (tested: it wins over the file and leaves the other keys alone, also inside `footer`). Give it only the keys that change.
- `tests/helpers.mjs`: `site` (parsed `site.json`), `SITE = "_temp/build-test"`, `read(file, dir = SITE): string`, `pages(dir = SITE): string[]` (sorted, `/`-separated), `meta(html, name): string | undefined`, `buildVariant(name, overrides): string` (builds synchronously into `_temp/build-test-<name>` with `DD_TEST_SITE`, returns the folder).

- [ ] **Step 1:** Create the folder, copy the shared files, move the spec and this plan from FIRST's `_temp/dfault-bare/` to `docs/superpowers/`. `package.json`: name `dfault-bare`, version `1.0.0`, scripts as in DFI without `dates`, same devDependencies as DFI. `npm install`.
- [ ] **Step 2: Write `tests/build.test.mjs`:**

```js
test("exactly these pages", () => assert.deepEqual(pages(), ["403.html", "404.html", "index.html"]));
test("no author's name in the head", () => {
	for (const p of pages()) assert.doesNotMatch(read(p).split("</head>")[0], /Daniel Dahl|name="author"|"Person"/, p);
});
test("the home page's share title isn't the site name", () => {
	const html = read("index.html");
	assert.equal(meta(html, "og:site_name"), site.name);
	assert.equal(meta(html, "og:title"), `${site.name} – ${site.description}`);
});
test("nothing is loaded from another domain");   // as in DFI's build.test.mjs, CSS files included
test("the share picture is 1200x630 and under 300 KB");   // as in DFI's build.test.mjs
test("the scrollbar file is on every page, and Chrome's own properties nowhere", () => {
	for (const p of pages()) assert.match(read(p), /\/assets\/css\/scrollbar\.css\?v=/, p);
	for (const f of ["scrollbar.css", "site.css"]) assert.doesNotMatch(read(`assets/css/${f}`).replace(/\/\*[\s\S]*?\*\//g, ""), /scrollbar-(color|width)/, f);
});
test("odd characters in the site's name", () => {
	const dir = buildVariant("chars", { name: 'Blåbær & "Sønn"', description: "Det's <ok>" });
	const html = read("index.html", dir);
	const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
	assert.equal(ld["@graph"][0].name, 'Blåbær & "Sønn"');
	assert.equal(JSON.parse(read("site.webmanifest", dir)).name, 'Blåbær & "Sønn"');
	assert.match(html, /<title>Blåbær &amp; &quot;Sønn&quot; – /);
});
test("a site that must not be indexed says so on every page", () => {
	const dir = buildVariant("noindex", { noindexSite: true });
	for (const p of pages(dir)) assert.equal(meta(read(p, dir), "robots"), "noindex, nofollow", p);
});
```

- [ ] **Step 3:** `npm test` → FAIL (no templates yet).
- [ ] **Step 4: Write the templates.**
  - `eleventy.config.js`: DFI's, without the tracker watch; plus `DD_TEST_SITE` and FIRST's placeholder warning (keys that exist here). `templateFormats: ["njk", "md"]`. The `v` filter stops the build on a missing file.
  - `head-meta.njk`: DFI's short version, with FIRST's `robotsValue` (DFI's ignores `noindexSite`) and `\u003c` for `<` in the JSON-LD. One `<meta name="theme-color">`: `content` = `themeColor` from the page, or `site.themeColor` plus `data-light`/`data-dark` with the two colours.
  - `head-assets.njk`: DFI's, with `font`, `css` and `js` optional. Order: `scrollbar.css`, `site.css`, the page's own.
  - `base.njk`: `<html lang>`, `<header>` (empty for now), `<main id="dd-main" tabindex="-1">`, `<footer>`.
  - Home: site name as `h1`, the description as one sentence. 403 "Access denied" and 404 "Page not found": one sentence and a link to `/`; permalinks `/403.html` and `/404.html`; `robots: "noindex, follow"`.
  - `site.css`: `[hidden] { display: none !important; }` only, for now.
- [ ] **Step 5:** `npm test` → PASS. `npm run build` → exit 0 (the placeholder warning is expected).
- [ ] **Step 6:** Commit: `A site that builds: layout, home, 403, 404 and the shared files`

---

### Task 3: The look, and tests in Chrome

**Files:** Modify `src/assets/css/site.css` · Create `tests/browser/helpers.mjs`, `tests/browser/looks.test.mjs`, `tests/browser/apache.test.mjs`, and outside the repo `E:/vlaragon/etc/apache2/sites-enabled/__boilerplate-bare.conf` (a copy of `__boilerplate.conf` with `ROOT` = BARE's `_site` and `SITE` = `bare.test`)

**Interfaces — Produces, in `tests/browser/helpers.mjs`:**
- `ORIGIN`: `new URL(site.localUrl || site.url).origin`
- `checkServer(expectedHtml): Promise<void>`: gets `/` from 127.0.0.1 with this host name and throws `<ORIGIN> doesn't serve this project's _site/ …` when the answer isn't exactly `expectedHtml`, or nothing answers.
- `open(t, { width = 1360, height = 900, phone = false, scheme = "light", js = true, noStorage = false, dir = null })` → `{ browser, page, errors, outside, blocked }`
  - Without `dir`: the pages come from Laragon, after `checkServer`. With `dir` (from `buildVariant`): the helper answers requests to `ORIGIN` from that folder and sends the policy line from its `.htaccess` along with HTML.
  - Requests to other domains are stopped and listed in `outside`. `errors` = page errors. `blocked` = console messages about Content Security Policy.
  - `noStorage`: reading `window.localStorage` throws.
  - Chrome starts with `--host-resolver-rules=MAP <host> 127.0.0.1` and without `--hide-scrollbars`.

- [ ] **Step 1:** Write the vhost file. Ask Daniel, in one message: add `127.0.0.1 bare.test` to the hosts file, and press Reload in Laragon. Continue meanwhile: only tests without `dir` need it.
- [ ] **Step 2: Write the tests.** `looks.test.mjs`:

```js
const PAGES = ["/", "/403.html", "/404.html"];
// "Daniel's scrollbar is on every page": page height forced with document.body.style.minHeight
// (page.addStyleTag is a <style> block, which the policy blocks)
//   innerWidth - documentElement.clientWidth === 10, for every page
//   --scroll-track, --scroll-thumb, --scroll-hover and --select are all set
// "text stops at a readable width, in the middle": at 3840px, for main:
//   width <= 800 and |left - (clientWidth - right)| <= 1
// "nothing sticks out on a phone": at 360px, documentElement.scrollWidth === clientWidth
// "the wrong site is noticed": assert.rejects(checkServer("something else"), /doesn't serve this project/)
```

  `apache.test.mjs` (as in DFI, host from `ORIGIN`): `/` 200, `/robots.txt` 200, `/a/b/c` 404 with the 404 page's `<h1>`, `/assets/` 403, `/.htaccess` 403, `/x.exe` 403, `/index.html` 301 to `/`, `site.webmanifest` is `manifest+json`.
- [ ] **Step 3:** `npm run build && npm run test:browser` → the width and scrollbar-colour tests FAIL. `apache` fails until Task 6.
- [ ] **Step 4: Write `site.css`**, about 60 lines before the footer: a colour block on `:root` with `light-dark()` (`--bg` = the two `themeColor`s, `--text`, `--link`, `--line`, and the four scrollbar variables, text at least 4.5:1 and thumb 3:1), `color-scheme: light dark`, `[data-theme="light"]` / `[data-theme="dark"]` set `color-scheme`, body font `system-ui` and margin, `header, main, footer` with `max-width: 70ch` and centred, `.sr-only`, `:focus-visible`, `main:focus { outline: none }`, `html:not(.js) .dd-js { display: none }`.
- [ ] **Step 5:** `npm run build && npm run test:browser` → `looks` PASS. Commit: `The look, Daniel's scrollbar, and tests in Chrome`

---

### Task 4: The standard footer

**Files:** Create `src/_includes/footer.njk` · Modify `base.njk`, `site.css` · Test: `tests/footer.test.mjs`, `tests/browser/looks.test.mjs`

- [ ] **Step 1: Write `tests/footer.test.mjs`** (`text(html)` = the footer without tags, whitespace collapsed):

```js
test("copyright line with years, name and version", () => {
	const y = new Date().getFullYear();
	assert.match(text(read("index.html")), new RegExp(`Copyright © 1984 – ${y} → Your Name\\. All rights reserved\\. ${site.version.replaceAll(".", "\\.")}`));
});
test("only this year in the start year", () => { /* variant: { footer: { startYear: y } } → "© y →", no "–" */ });
test("the four network links", () => { for (const l of site.footer.links) assert.ok(read("index.html").includes(`href="${l.url}"`)); });
test("a site doesn't link to itself", () => { /* variant: url https://www.dxd.no → label there, no href="https://dxd.no" */ });
test("legal links only with a legalUrl", () => {
	assert.doesNotMatch(read("index.html"), /Privacy Policy/);
	const html = read("index.html", buildVariant("legal", { legalUrl: "/legal/" }));
	for (const a of ["#privacy-policy", "#cookie-policy", "#terms-of-service", ""]) assert.ok(html.includes(`href="/legal/${a}"`), a);
});
```

- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Port FIRST's `footer.njk`: the same rows, texts, `title`s, `target="_blank" rel="noopener"`, self-link guard and `batch(2)`. Icons become characters with `aria-hidden="true"`: `·` in the legal row, `/` between network links, `→` before the name. `©` and `–` are plain text. Port the CSS for `.dd-footer-inner` (the line, 10% wider than the text) and `.dd-footer-row` (pairs below 576px, 0.25rem padding) without Bootstrap's variables.
- [ ] **Step 4:** Browser test: at 360px each network link is at least 24px high; at 1360px the four links have the same `top`. `npm test && npm run build && npm run test:browser` → PASS (except `apache`). Commit: `Daniel's standard footer, without Bootstrap`

---

### Task 5: Light and dark

**Files:** Create `src/_includes/head-init.js`, `src/_data/inlineScripts.js`, `src/assets/js/site.js` · Modify `base.njk`, `eleventy.config.js` (watch `head-init.js`) · Test: `tests/browser/theme.test.mjs`, `tests/build.test.mjs`

**Interfaces — Produces:**
- `{{ inlineScripts.headInit.code }}` and `.hash` (`sha256-…`), made as in DXD's `inlineScripts.js`. `base.njk` prints `<script>{{ … | safe }}</script>` with nothing around the code.
- `window.ddStore.get(key): string | null`, `window.ddStore.set(key, value): void`. Neither ever throws.
- `window.ddApplyTheme(): "light" | "dark"`: reads `dd-theme`, sets or removes `data-theme` on `<html>`, sets `theme-color` from `data-light`/`data-dark` when they exist, returns the theme in use.
- `theme: "light"` or `"dark"` in `site.json`: `<html data-theme="…" data-dd-fixed>` and no button. `ddApplyTheme` then never reads storage.
- `<button type="button" id="dd-theme" class="dd-js">` in `<header>`. Its text is what it does: "Switch to dark" / "Switch to light".

- [ ] **Step 1: Write the tests.** HTML: `theme: "dark"` variant has `data-theme="dark"` and no `id="dd-theme"`; the template has the button and no `data-theme`. Browser (`theme.test.mjs`):

```js
// "follows the system": scheme "dark" → button "Switch to light", theme-color === themeColorDark === body background.
//    Then emulateMediaFeatures light, without reload → "Switch to dark"
// "remembers the choice": click, reload → same theme, although the system says otherwise
// "Back": click on /404.html, page.goBack() → persisted is true, the theme and button text on / follow
// "two tabs": click in one, the other follows
// "storage blocked" (noStorage): click still switches; errors is []
// "no JavaScript" (js: false): #dd-theme isn't visible
// "scrollbar": ::-webkit-scrollbar-thumb has different colours in light and dark
```

- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. `site.js` handles the click, `pageshow` with `persisted`, `storage`, and `matchMedia("(prefers-color-scheme: dark)")` changes; each calls `ddApplyTheme()` and updates the button.
- [ ] **Step 4:** `npm test && npm run build && npm run test:browser` → PASS (except `apache`). Commit: `Light and dark, before first paint and after the Back button`

---

### Task 6: `.htaccess` and the security policy

**Files:** Create `src/htaccess.njk` · Test: `tests/csp.test.mjs`, `tests/browser/csp.test.mjs`

- [ ] **Step 1: Write the tests.** `tests/csp.test.mjs`, from DXD's: every inline script except JSON-LD has its hash in the policy; the line ends with `"expr=%{CONTENT_TYPE} =~ m#^text/html#"`; exact policy without a `gaId`:

```
default-src 'self'; script-src 'self' '<hash>'; style-src 'self'; style-src-attr 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'
```

  With `gaId: "G-TEST"` these are added, and nothing else changes: `script-src` + `https://www.googletagmanager.com`; `img-src` + `https://www.googletagmanager.com https://*.google-analytics.com`; `connect-src` + `https://www.googletagmanager.com https://*.google-analytics.com https://*.google.com`.
  Browser: on every page `blocked` and `errors` are `[]`; an injected inline script doesn't run; an element with `style="margin-left:7px"` gets 7px.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Start from FIRST's `htaccess.njk`. Add the policy with DXD's explanation, updated for `style-src-attr` and Google, and how to allow an embed. Add `AddType` for `font/woff`, `font/woff2` and `image/webp`. No comment names another project.
- [ ] **Step 4:** `npm test && npm run build && npm run test:browser` → all PASS, `apache.test.mjs` included. Commit: `.htaccess with a strict policy for scripts`

---

### Task 7: Analytics and the cookie question

**Files:** Create `src/_includes/ask.njk`, `src/assets/js/cookies.js` · Modify `base.njk`, `footer.njk`, `site.css` · Test: `tests/cookies.test.mjs`, `tests/browser/cookies.test.mjs`

**Interfaces — Produces:** everything here is printed only with a `gaId`.
- `<html data-dd-ga="G-…">`, `<script type="module" src="/assets/js/cookies.js?v=…">`
- `<section id="dd-ask" aria-label="Cookies" hidden>`, first in `<body>`: "Google Analytics cookies to count visits?", buttons Accept (`data-dd-answer="granted"`) and Decline (`"denied"`), and a "Details" link to `{{ legalUrl }}#cookie-policy` when there is a `legalUrl`
- `<button type="button" id="dd-cookies" class="dd-js">Cookies</button>` at the end of the footer's first row (alone there without a `legalUrl`)
- Storage key `analyticsConsent` = `granted` | `denied`, as in FIRST

- [ ] **Step 1: Write the tests.** HTML: without a `gaId`, no page contains `dd-ask`, `dd-cookies`, `cookies.js` or `googletagmanager`. Browser, all with `dir: buildVariant("ga", { gaId: "G-TEST" })`:

```js
// "nothing goes to Google before a yes": question visible, outside is []; Decline → hidden, outside still []
// "yes": Accept → outside[0] matches /^https:\/\/www\.googletagmanager\.com\/gtag\/js\?id=G-TEST$/; after reload not asked again
// "changed to no": Cookies → Decline → window["ga-disable-G-TEST"] is true, and a _ga cookie set before is gone
// "focus": first Tab is Accept; after answering, activeElement is #dd-main; opened from the footer → back on #dd-cookies
// "another tab": answered in one, the question disappears in the other
// "Back": answered on /404.html, goBack() → not visible on /
// "storage blocked": Accept hides the question, errors is []
// "no JavaScript": neither #dd-ask nor #dd-cookies is visible
// "phone": 360px, scrolled to the end: the last .dd-footer-row's bottom <= #dd-ask's top
```

  If Chrome's back/forward cache doesn't keep pages the helper serves itself, dispatch `new PageTransitionEvent("pageshow", { persisted: true })` in that test and say so in a comment. Task 5 tests the real thing.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement `cookies.js` from DFI's `analytics.njk` (load and stop) and sections 2 and 3 of its `site.js`. The box is `position: fixed` at the bottom edge; `body:has(#dd-ask:not([hidden]))` gets bottom padding so the footer can be scrolled clear.
- [ ] **Step 4:** All three commands → PASS. Commit: `Analytics that asks first, and a way to change the answer`

---

### Task 8: `npm run compare`, and the documentation

**Files:**
- Create `scripts/compare-shared.mjs` in FIRST and copy it to BARE; add `"compare": "node scripts/compare-shared.mjs"` to both `package.json` files
- Create in BARE: `README.md`, `CLAUDE.md`, `tests/compare.test.mjs`
- Modify in FIRST: `README.md`, `CLAUDE.md`

**Interfaces — Produces:** `SHARED: string[]` (the spec's list plus the script itself), `BY_HAND = ["src/htaccess.njk", "eleventy.config.js"]`, `compareShared(here, there): { file, status }[]` with status `"same" | "differs" | "missing here" | "missing there"`. CRLF and LF count as the same.

- [ ] **Step 1: Write `tests/compare.test.mjs`** with two temporary folders: one test per status, one for CRLF, and that the command exits 0 when files differ and 1 with a clear message when the other folder doesn't exist.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. The default folder is `../__boilerplate`. For each file that isn't the same: its status and a `git diff --no-index` command. Last line: look at the `BY_HAND` files yourself. Run in FIRST itself, it says that this is the owner.
- [ ] **Step 4:** `npm run compare` in BARE → no differences.
- [ ] **Step 5: BARE's README:** quick start; starting a new site (FIRST's ten steps, adapted: `localUrl`, `theme`, `gaId`, `legalUrl`; clone and detach with the same commands); which boilerplate when, and how a fix moves (the spec's two tables); every `site.json` key and front matter key; adding a page with its own CSS and JS; adding `legal.njk` from FIRST (needs `id`s `privacy-policy`, `cookie-policy`, `terms-of-service`); allowing an embed; commands and tests. **CLAUDE.md:** the `## This project` block with FIRST's marker line, the rules under Global Constraints, commands, "Where files go" from FIRST, and: changed a shared file? Change it in FIRST, copy it, run `npm run compare`.
- [ ] **Step 6: FIRST:** README gets "Which boilerplate?" and a row for `compare`; CLAUDE.md gets the shared-files rule. `npm run build` → exit 0.
- [ ] **Step 7: Clone test:** `git clone` BARE into the session's scratch folder, `npm install`, `npm run build`, `npm test` → all exit 0. Search BARE's tracked files for private names: no hits.
- [ ] **Step 8:** Commit in both. A fresh reviewer then reads both repos' changes against the spec.

---

### Task 9: With Daniel

- [ ] Daniel looks at `https://bare.test` on his screen and his phone.
- [ ] Ask, naming each one: create the public repo `dahlskebank/dfault-bare` and push `dfault`; bump and push FIRST; update `dd-website-setup`, `dd-deploy` and the global CLAUDE.md (two boilerplates, and `scrollbar.css` now lives in FIRST).
