import test from "node:test";
import assert from "node:assert/strict";
import { read, pages, buildVariant } from "./helpers.mjs";

test("without a gaId there is no trace of Analytics or a question", () => {
	const dir = buildVariant("ga-none", { gaId: "" });
	for (const p of pages(dir)) assert.doesNotMatch(read(p, dir), /dd-ask|dd-cookies|cookies\.js|googletagmanager|data-dd-ga/, p);
});

test("with a gaId every page can ask, and nothing in the HTML points at Google", () => {
	const dir = buildVariant("ga-html", { gaId: "G-TEST" });
	for (const p of pages(dir)) {
		const html = read(p, dir);
		assert.match(html, /<html[^>]* data-dd-ga="G-TEST"/, p);
		assert.match(html, /<section id="dd-ask"[^>]* hidden>/, p);
		assert.match(html, /<button [^>]*id="dd-cookies"/, p);
		assert.doesNotMatch(html, /googletagmanager|google-analytics/, p);
	}
});

test("Details leads to the legal page, when there is one", () => {
	const ask = (dir) => read("index.html", dir).match(/<section id="dd-ask"[\s\S]*?<\/section>/)[0];
	assert.doesNotMatch(ask(buildVariant("ga-nolegal", { gaId: "G-TEST", legalUrl: "" })), /<a /);
	assert.match(ask(buildVariant("ga-legal", { gaId: "G-TEST", legalUrl: "/legal/" })), /<a href="\/legal\/#cookie-policy">Details<\/a>/);
});
