import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { ROOT, SITE, site, read, pages, meta, buildVariant } from "./helpers.mjs";

const cssFiles = () => fs.readdirSync(path.join(ROOT, SITE, "assets/css"));

// Every page of the site. Add a new one here. If a page turns up that isn't in
// the list, something is being published by mistake.
const EXPECTED = ["403.html", "404.html", "index.html"];

test("exactly these pages", () => {
	assert.deepEqual(pages(), EXPECTED, "a page came or went on purpose? Then change EXPECTED in this file");
});

test("the author's name is in no meta tag and no structured data", () => {
	for (const p of pages()) {
		const head = read(p).split("</head>")[0];
		assert.match(head, /application\/ld\+json/, `${p}: the JSON-LD is in the head`);
		assert.doesNotMatch(head, /Daniel Dahl|name="author"|"Person"/, p);
	}
});

test("the home page's share title isn't the site name", () => {
	// Telegram drops og:title when it's the same as og:site_name.
	const html = read("index.html");
	assert.equal(meta(html, "og:site_name"), site.name);
	assert.equal(meta(html, "og:title"), `${site.name} – ${site.description}`);
});

test("nothing is loaded from another domain", () => {
	for (const p of pages()) {
		for (const [tag] of read(p).matchAll(/<(?:script|link|img|iframe)\b[^>]*>/g)) {
			if (/rel="canonical"/.test(tag)) continue;
			assert.doesNotMatch(tag, /(?:src|href)="(?:https?:)?\/\//, `${p}: ${tag}`);
		}
	}
	for (const f of cssFiles()) assert.doesNotMatch(read(`assets/css/${f}`), /url\(["']?(https?:)?\/\/|@import/, f);
});

test("the share picture has the size site.json says, and is small enough for WhatsApp", () => {
	const jpg = fs.readFileSync(path.join(ROOT, SITE, site.ogImage));
	assert.ok(jpg.length < 300_000, `${jpg.length} bytes`);
	let i = 2;
	while (![0xc0, 0xc1, 0xc2].includes(jpg[i + 1])) i += 2 + jpg.readUInt16BE(i + 2);
	assert.deepEqual([jpg.readUInt16BE(i + 7), jpg.readUInt16BE(i + 5)], [1200, 630]);
	assert.deepEqual([site.ogImageWidth, site.ogImageHeight], [1200, 630]);
	assert.match(meta(read("index.html"), "og:image"), /\?v=[0-9a-f]{8}$/);
});

test("the scrollbar file is on every page, and nothing switches it off", () => {
	for (const p of pages()) assert.match(read(p), /\/assets\/css\/scrollbar\.css\?v=/, p);
	for (const f of cssFiles()) {
		const rules = read(`assets/css/${f}`).replace(/\/\*[\s\S]*?\*\//g, "");
		assert.doesNotMatch(rules, /scrollbar-(color|width)/, f);
	}
});

test("odd characters in the site's name and description", () => {
	const name = 'Blåbær & "Sønn"';
	const description = "Det's <ok></script>";
	const dir = buildVariant("chars", { name, description });
	const html = read("index.html", dir);
	const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
	assert.equal(ld["@graph"][0].name, name);
	assert.equal(ld["@graph"][0].description, description);
	assert.equal(JSON.parse(read("site.webmanifest", dir)).name, name);
	assert.match(html, /<title>Blåbær &amp; &quot;Sønn&quot; – /);
});

test("a site that must not be indexed says so on every page", () => {
	const dir = buildVariant("noindex", { noindexSite: true });
	for (const p of pages(dir)) assert.equal(meta(read(p, dir), "robots"), "noindex, nofollow", p);
});

test("the error pages work at any depth, and claim no address", () => {
	for (const p of ["403.html", "404.html"]) {
		const html = read(p);
		for (const [, url] of html.matchAll(/(?:src|href)="([^"]*)"/g)) assert.match(url, /^(\/|https:|#)/, `${p}: ${url}`);
		assert.doesNotMatch(html, /rel="canonical"/, p);
		assert.match(html, /<a href="\/">/, p);
	}
});

test("a wrong value in site.json stops the build and says what is allowed", () => {
	const message = (overrides) => {
		try {
			buildVariant("wrong", overrides);
		} catch (e) {
			return String(e.stderr);
		}
		return "it was built";
	};
	assert.match(message({ theme: "Dark" }), /theme is "Dark".*"both", "light" or "dark"/);
	assert.match(message({ legalUrl: "legal" }), /legalUrl is "legal".*"\/legal\/"/);
	assert.match(message({ legalUrl: "/legal" }), /legalUrl is "\/legal".*"\/legal\/"/);
	assert.equal(message({ theme: "light", legalUrl: "/legal/" }), "it was built");
	assert.equal(message({ legalUrl: "" }), "it was built");
});
