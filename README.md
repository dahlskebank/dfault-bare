# dfault-bare

An [Eleventy 3](https://www.11ty.dev/) boilerplate without a CSS framework, for sites with a design of their own. One nearly empty page, a 403, a 404, and the things that are easy to forget: meta tags, light and dark, an opt-in for Analytics, a strict security policy, deploy, and tests. Every file explains what it does and why.

## Which boilerplate?

| Use | For |
|---|---|
| [dfault-boilerplate](https://github.com/dahlskebank/dfault-boilerplate) | Ordinary pages that should be up quickly: Bootstrap 5, menu, cards, forms, a ready-made look |
| **dfault-bare** (this one) | A site with its own design. Nothing to strip out first |

## Quick start

```bash
git clone https://github.com/dahlskebank/dfault-bare.git mysite
cd mysite
npm install
npm run build        # full build into _site/, every check included
```

Needs Node.js `^22.22.0 || >=24.8.0`. On Linux or macOS, run `export NPM_CONFIG_SCRIPT_SHELL=/bin/bash` first: `.npmrc` points npm at Git for Windows' bash. Serve `_site/` with Apache (Laragon locally).

## Starting a new site

**Clone, then detach.** A clone brings only what git tracks. A folder copy would also bring `node_modules/`, `.env` and scratch files, and its `.git` would still point at this public repo.

1. **Clone** (`mysite.no` = the new project folder):
   ```bash
   git clone https://github.com/dahlskebank/dfault-bare.git mysite.no
   cd mysite.no
   ```
   A local copy works too (on Daniel's machine: `git clone e:/www/dev/__boilerplate-bare mysite.no`). It brings committed work only.
2. **Detach from the boilerplate.** Fetching still works, so you can compare later or pick up a fix:
   ```bash
   git remote rename origin boilerplate
   git remote set-url --push boilerplate DISABLED
   git branch --unset-upstream dfault   # or a VS Code Sync would merge boilerplate commits into the site
   git remote -v                        # the (push) line must say DISABLED
   ```
   Add the site's own repo as `origin` when it gets one.
3. **Rename the package.** In `package.json`: `"name"`, `"description"` and `"version": "0.1.0"`. Then `npm install`, which updates `package-lock.json` too.
4. **Fill in `src/_data/site.json`** ([all keys](#sitejson)): `version` → `"v0.1.0"`, `name`, `url`, `localUrl`, `description`, `lang`, `locale`, `security.contact`, `footer.copyrightName`, `copyrightUrl` and `startYear`. Choose `theme`. Every build warns about template values that are left in `name`, `url`, `description`, `security.contact` and the footer's name and address, and `deploy.sh` refuses to upload the ones that do harm. Nothing reminds you of `localUrl`, `startYear` and `ogImageAlt`.
5. **New Peacock colour** in `.vscode/settings.json` (or *Peacock: Change to a Favorite Color*), so the window doesn't look like the template.
6. **CLAUDE.md:** rewrite the `## This project` block and delete its marker line. `docs/superpowers/` is about how the boilerplate was made: delete it.
7. **Local Apache (Daniel: Laragon):** a site whose folder is the project's `_site/`, and a line in the hosts file. Then `npm run watch`, and open the site at that address.
8. **Icons and share picture:** replace the files in `src/assets/img/` and `src/favicon.ico` under the same names, and update `ogImageAlt`. [RealFaviconGenerator](https://realfavicongenerator.net) makes the icon set.
9. **The design:** `src/assets/css/site.css`, starting with the colours at the top. `themeColor` and `themeColorDark` in site.json must be the same as `--bg`.
10. **Deploy:** copy `.env.example` to `.env` and fill it in ([docs/deploy.md](docs/deploy.md)).
11. **First commit.** From here on, bump versions with `npm run bump:patch|minor|major`.

Don't copy `.claude/` from another project: its approvals were given for other tasks.

## Commands

| Command | What it does |
|---|---|
| `npm run watch` | Rebuilds `_site/` on every save |
| `npm run build` | The full build: stray files in the root, stylelint, JS syntax, clean, Eleventy, html-validate, dead links, minify. Stops at the first error |
| `npm test` | Tests the finished HTML in a build of its own. A few seconds |
| `npm run test:browser` | Tests the pages in Chrome. Needs `npm run build` first, and Laragon running |
| `npm run compare` | Shows which shared files differ from dfault-boilerplate ([below](#two-boilerplates-one-set-of-shared-files)) |
| `npm run phone` | Shows `_site/` to a phone on the same Wi-Fi, and prints the address to type. Google Analytics is left out |
| `npm run deploy` | Build and upload. See [docs/deploy.md](docs/deploy.md) |
| `npm run deploy:batch` | Prepares an upload that only adds and overwrites, for a shell without a terminal |
| `npm run check:upload` | Does a browser get the same CSS and JS as in the build? Both deploys end with it |
| `npm run bump:patch` (`minor`, `major`) | New version number in site.json, package.json and package-lock.json |

## site.json

`src/_data/site.json` is the one config file. Every value is `{{ site.xxx }}` in the templates.

| Key | What it is |
|---|---|
| `name`, `url`, `description` | `url` without a trailing slash. The home page's title is `name – description`, and the build stops above 70 characters |
| `localUrl` | The site's address on your own PC, for the browser tests. `""` = the same as `url` |
| `lang`, `locale` | `en` / `en_US`, `nb` / `nb_NO` |
| `alternateName` | Other names Google may show for the site |
| `version` | Shown in the footer and in `/humans.txt` |
| `author` | Who built the site. In `humans.txt` and `llms.txt` only, never in a page |
| `security` | `/.well-known/security.txt`. `expires: ""` = one year after the build |
| `robots`, `noindexSite` | The default robots tag. `noindexSite: true` = a private or test site: noindex on every page and file |
| `aiPolicy`, `llmsTxt` | What AI crawlers may do, and whether `/llms.txt` exists |
| `theme` | `"both"` = follow the visitor's system, with a button. `"light"` or `"dark"` = one look, no button. Anything else stops the build |
| `themeColor`, `themeColorDark` | Chrome's address bar on Android. The same two colours as `--bg` in `site.css` |
| `ogImage`, `ogImageAlt`, … | The share picture: 1200x630, under 300 KB |
| `gaId` | Google Analytics. `""` = none. With an ID, nothing loads from Google before Accept |
| `legalUrl` | The legal page, e.g. `"/legal/"`, with both slashes. `""` = none ([below](#a-legal-page)) |
| `webmanifest` | Name and splash colour when somebody installs the site as an app |
| `footer` | The copyright line and the links to the other sites. A link to the site itself becomes plain text |

## Pages

A new page is a new `.njk` or `.md` file in `src/`. `src/about.njk` becomes `/about/`.

```njk
---
layout: base.njk
title: About
description: One sentence for search results and link previews.
css: about
js: about
---
<h1>About</h1>
```

All of these are optional:

| Front matter | What it does |
|---|---|
| `title`, `description` | Title, meta tags and link previews. Without a `title`: "Site name – description" |
| `robots` | e.g. `"noindex, follow"`, which also keeps the page out of `sitemap.xml` and `llms.txt` |
| `css`, `js` | Files for this page only, without extension: `css: about` = `src/assets/css/about.css`. The script is an ES module |
| `font` | A file in `src/assets/fonts/` to start loading early |
| `themeColor` | Chrome's address bar on Android, for this page |

Every page also gets `scrollbar.css`, `site.css` and `site.js`. A file that doesn't exist stops the build.

Files that are easy to forget about:

- **`scrollbar.css`** is Daniel's scrollbar. Keep it, and keep its four colours in `site.css`: `--scroll-track`, `--scroll-thumb`, `--scroll-hover`, `--select`.
- **`_includes/head-init.js`** runs inside every page before anything is painted. It gives you `ddStore` (localStorage that never throws) and the class `js` on `<html>`. Give a button that needs JavaScript the class `dd-js`, and it stays hidden without it.

### Another language

`lang` and `locale` in site.json only tell browsers and search engines. The visible text is English, in these files: `403.njk` and `404.njk`, and in `_includes/` `footer.njk`, `ask.njk` (the cookie question) and `base.njk` (the theme button), whose text also changes in `assets/js/site.js`.

### The security policy

`src/htaccess.njk` tells the browser what a page may load: the site's own files and nothing else. So:

- No `<style>` blocks and no `onclick="…"` in the HTML. `style="…"` is fine.
- Something from another domain (a YouTube video, a map) must be added to the policy. The comment above it shows how.
- Laragon uses the same file. If something is stopped, Chrome says so in the console (F12) on your own PC first.

### A legal page

Make `src/legal.njk` with the ids `privacy-policy`, `cookie-policy` and `terms-of-service`, and set `legalUrl` to `"/legal/"`. The footer then gets its row of legal links, and the cookie question a "Details" link. A missing id stops the build.

dfault-boilerplate's `src/legal.njk` has a text to start from. Take the text, not the file: its Bootstrap classes do nothing here, and its `if`s ask for keys this site.json doesn't have (`gaConsent`, `cookieNotice`, `flatToggle`).

## Tests

- `tests/*.test.mjs` read the finished HTML. `buildVariant()` in `tests/helpers.mjs` builds the site with other values in site.json, without touching the file.
- `tests/browser/*.test.mjs` open the pages in the Chrome that is installed, served by Laragon. The address doesn't have to be in the hosts file. Requests to other domains are stopped, so a test never counts as a visit.
- They hold whatever site.json says. A new page goes into the list `EXPECTED` in `tests/build.test.mjs`, so that a page published by mistake is noticed. A new design changes some of `tests/browser/looks.test.mjs`, and new text in another language some of `footer`, `theme` and `cookies`.

## Two boilerplates, one set of shared files

The scripts, the deploy files, most of the config, `robots.txt` and friends, and `scrollbar.css` are the same files in both boilerplates. **dfault-boilerplate owns them.** The list is at the top of `scripts/compare-shared.mjs`.

| A fix in | Do this |
|---|---|
| A shared file | Make it in dfault-boilerplate, copy the file here, run `npm run compare` |
| `src/htaccess.njk` or `eleventy.config.js` | Make it where you found it, then check whether the other boilerplate has the same lines |
| Anything else | Make it only in the boilerplate it belongs to |
| A site made from one of them | Carry it back by hand, when it's worth it |

`npm run compare` works in a site too, and shows how far behind it is. It expects dfault-boilerplate in the folder `../__boilerplate`; for another place, `node scripts/compare-shared.mjs path/to/it`. A difference isn't an error: a site may have changed a file on purpose.

## Runtime data — `.data/<project>/` convention

Data that a site writes while it runs (a database, uploads, logs) never goes inside the project: a build empties `_site/`, and a deploy deletes what it doesn't know. It lives beside the project folders, in `.data/<project>/`, on this PC and on the server. Only files that the running site or its build uses belong there, never backups: those go in a backup folder on another disk. dfault-boilerplate's README explains the whole setup, PHP included.

## Folders

```
src/                 the site: pages, and templates for .htaccess, robots.txt …
├── _data/           site.json and other data for the templates
├── _includes/       layout and partials, never pages themselves
└── assets/          css/, js/, img/ (and fonts/), copied as they are
scripts/             build checks, deploy, compare
tests/               npm test; tests/browser/ = npm run test:browser
docs/                written documents (docs/deploy.md)
_temp/               scratch, never committed
_site/               the finished site, made by the build. Never edit it
```

## License

[WTFPL](http://www.wtfpl.net/) — Do What The Fuck You Want To Public License.
