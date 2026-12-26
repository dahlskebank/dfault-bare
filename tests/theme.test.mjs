import test from "node:test";
import assert from "node:assert/strict";
import { site, read, pages, buildVariant } from "./helpers.mjs";

const themeColour = (html) => html.match(/<meta name="theme-color" content="([^"]*)"/)[1];

test("the button is on every page, and the HTML itself chooses no theme", () => {
	const dir = buildVariant("both-html", { theme: "both" });
	for (const p of pages(dir)) {
		assert.match(read(p, dir), /<button [^>]*id="dd-theme"/, p);
		assert.doesNotMatch(read(p, dir), /<html[^>]* data-theme/, p);
	}
});

test('theme "dark" or "light": one look, no button', () => {
	const dark = read("index.html", buildVariant("dark", { theme: "dark" }));
	assert.match(dark, /<html[^>]* data-theme="dark"/);
	assert.doesNotMatch(dark, /id="dd-theme"/);
	assert.equal(themeColour(dark), site.themeColorDark);

	const light = read("index.html", buildVariant("light", { theme: "light" }));
	assert.match(light, /<html[^>]* data-theme="light"/);
	assert.doesNotMatch(light, /id="dd-theme"/);
	assert.equal(themeColour(light), site.themeColor);
});

test("an installed app gets the colour of the theme too", () => {
	const colour = (theme) => JSON.parse(read("site.webmanifest", buildVariant(`app-${theme}`, { theme }))).theme_color;
	assert.equal(colour("dark"), site.themeColorDark);
	assert.equal(colour("light"), site.themeColor);
	assert.equal(colour("both"), site.themeColor);
});

test("the inline script is printed exactly as it was hashed", async () => {
	// The security policy lets it run only if every character fits the hash.
	const { createHash } = await import("node:crypto");
	const { createRequire } = await import("node:module");
	const { headInit } = await createRequire(import.meta.url)("../src/_data/inlineScripts.js")();
	for (const p of pages()) {
		const code = read(p).match(/<script>([\s\S]*?)<\/script>/)[1];
		assert.equal("sha256-" + createHash("sha256").update(code, "utf8").digest("base64"), headInit.hash, p);
	}
});
