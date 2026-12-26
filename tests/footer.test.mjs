import test from "node:test";
import assert from "node:assert/strict";
import { site, read, pages, plain, buildVariant } from "./helpers.mjs";

const year = new Date().getFullYear();
const footer = (html) => html.match(/<footer[\s\S]*<\/footer>/)?.[0] || "";
const text = (html) =>
	plain(footer(html).replace(/<[^>]*>/g, ""))
		.replace(/\s+/g, " ")
		.trim();

test("the copyright line, on every page: years, name and version", () => {
	const dir = buildVariant("years", { footer: { startYear: 1984 } });
	const line = `Copyright © 1984 – ${year} → ${site.footer.copyrightName}. All rights reserved. ${site.version}`;
	for (const p of pages(dir)) assert.ok(text(read(p, dir)).includes(line), `${p}: ${text(read(p, dir))}`);
});

test("in the start year there is one year, not two", () => {
	const html = read("index.html", buildVariant("startyear", { footer: { startYear: year } }));
	assert.ok(text(html).includes(`Copyright © ${year} → ${site.footer.copyrightName}`), text(html));
});

test("the four network links", () => {
	const html = read("index.html", buildVariant("network", { url: "https://example.com" }));
	assert.match(text(html), /Powered by dB \/ Fueled by dD \/ Pinnacle of dxD \/ D-Fault Pending/);
	for (const link of site.footer.links) assert.ok(footer(html).includes(`href="${link.url}"`), link.url);
});

test("a site doesn't link to itself", () => {
	const html = footer(read("index.html", buildVariant("self", { url: "https://www.dxd.no" })));
	assert.match(html, /Pinnacle of dxD/);
	assert.doesNotMatch(html, /href="https:\/\/dxd\.no"/);
	assert.match(html, /href="https:\/\/dahlskebank\.com"/);
});

test("no separator is left hanging without JavaScript", () => {
	// The Cookies button is hidden then, so the dot in front of it must be too.
	const html = footer(read("index.html", buildVariant("dot", { legalUrl: "/legal/", gaId: "G-TEST" })));
	const before = html.slice(0, html.indexOf('id="dd-cookies"'));
	assert.match(before.slice(before.lastIndexOf("<i ")), /^<i class="[^"]*\bdd-js\b[^"]*"/);
});

test("the legal links show when there is a legal page", () => {
	assert.doesNotMatch(text(read("index.html", buildVariant("nolegal", { legalUrl: "" }))), /Privacy|Legal/);
	const html = footer(read("index.html", buildVariant("legal", { legalUrl: "/legal/" })));
	assert.match(text(html), /Privacy Policy · Cookie Policy · Terms of Service · Legal Notice/);
	for (const anchor of ["#privacy-policy", "#cookie-policy", "#terms-of-service", ""]) assert.ok(html.includes(`href="/legal/${anchor}"`), anchor);
});
