import test from "node:test";
import assert from "node:assert/strict";
import { site, read, pages, buildVariant } from "./helpers.mjs";

const year = new Date().getFullYear();
const version = site.version.replaceAll(".", "\\.");
const footer = (html) => html.match(/<footer[\s\S]*<\/footer>/)?.[0] || "";
const text = (html) =>
	footer(html)
		.replace(/<[^>]*>/g, "")
		.replace(/\s+/g, " ")
		.trim();

test("the copyright line, on every page: years, name and version", () => {
	for (const p of pages()) assert.match(text(read(p)), new RegExp(`Copyright © 1984 – ${year} → Your Name\\. All rights reserved\\. ${version}`), p);
});

test("in the start year there is one year, not two", () => {
	const html = read("index.html", buildVariant("startyear", { footer: { startYear: year } }));
	assert.match(text(html), new RegExp(`Copyright © ${year} → Your Name`));
});

test("the four network links", () => {
	assert.match(text(read("index.html")), /Powered by dB \/ Fueled by dD \/ Pinnacle of dxD \/ D-Fault Pending/);
	for (const link of site.footer.links) assert.ok(footer(read("index.html")).includes(`href="${link.url}"`), link.url);
});

test("a site doesn't link to itself", () => {
	const html = footer(read("index.html", buildVariant("self", { url: "https://www.dxd.no" })));
	assert.match(html, /Pinnacle of dxD/);
	assert.doesNotMatch(html, /href="https:\/\/dxd\.no"/);
	assert.match(html, /href="https:\/\/dahlskebank\.com"/);
});

test("the legal links show when there is a legal page", () => {
	assert.doesNotMatch(text(read("index.html")), /Privacy|Legal/);
	const html = footer(read("index.html", buildVariant("legal", { legalUrl: "/legal/" })));
	assert.match(text(html), /Privacy Policy · Cookie Policy · Terms of Service · Legal Notice/);
	for (const anchor of ["#privacy-policy", "#cookie-policy", "#terms-of-service", ""]) assert.ok(html.includes(`href="/legal/${anchor}"`), anchor);
});
