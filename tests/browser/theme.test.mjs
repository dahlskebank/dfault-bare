import test from "node:test";
import assert from "node:assert/strict";
import { buildVariant, site } from "../helpers.mjs";
import { open, visit, onlyPageshow, ORIGIN, label, visible } from "./helpers.mjs";

// A build with both themes and no cookie question, whatever this site's own site.json says.
const dir = buildVariant("both", { theme: "both", gaId: "" });

// What the visitor sees: the theme from the page's real background, not from an attribute.
const look = (page) =>
	page.evaluate(() => {
		const ctx = document.createElement("canvas").getContext("2d");
		const hex = (colour) => ((ctx.fillStyle = colour), ctx.fillStyle);
		return {
			page: hex(getComputedStyle(document.body).backgroundColor),
			bar: hex(document.querySelector('meta[name="theme-color"]').content),
		};
	});
const LIGHT = { page: site.themeColor, bar: site.themeColor };
const DARK = { page: site.themeColorDark, bar: site.themeColorDark };
const system = (page, value) => page.emulateMediaFeatures([{ name: "prefers-color-scheme", value }]);
const settled = (page, text) => page.waitForFunction((t) => document.getElementById("dd-theme").textContent.trim() === t, { timeout: 3000 }, text);

test("follows the visitor's system, also when it changes", async (t) => {
	const { page, errors } = await open(t, { dir, scheme: "dark" });
	await page.goto(ORIGIN + "/");
	assert.deepEqual(await look(page), DARK);
	assert.equal(await label(page, "#dd-theme"), "Switch to light");
	await system(page, "light");
	await settled(page, "Switch to dark");
	assert.deepEqual(await look(page), LIGHT);
	assert.deepEqual(errors, []);
});

test("remembers a choice, whatever the system says", async (t) => {
	const { page } = await open(t, { dir, scheme: "light" });
	await page.goto(ORIGIN + "/");
	await page.click("#dd-theme");
	assert.deepEqual(await look(page), DARK);
	await page.goto(ORIGIN + "/404.html");
	assert.deepEqual(await look(page), DARK);
	assert.equal(await label(page, "#dd-theme"), "Switch to light");
	await page.click("#dd-theme");
	assert.deepEqual(await look(page), LIGHT);
	await system(page, "dark");
	assert.deepEqual(await look(page), LIGHT);
});

test("the Back button: a page that was asleep has the new theme too", async (t) => {
	// Chrome brings the page back as it was left, without running its scripts again.
	const { page } = await open(t, { dir });
	await onlyPageshow(page);
	await visit(page, "/");
	await page.goto(ORIGIN + "/404.html");
	await page.click("#dd-theme");
	await page.goBack();
	assert.equal(await page.evaluate(() => window.fromCache), true, "this test needs Chrome's back/forward cache");
	assert.deepEqual(await look(page), DARK);
	assert.equal(await label(page, "#dd-theme"), "Switch to light");
});

test("two tabs follow each other", async (t) => {
	const { page, newPage } = await open(t, { dir });
	await page.goto(ORIGIN + "/");
	const other = await newPage();
	await other.goto(ORIGIN + "/404.html");
	await other.click("#dd-theme");
	await settled(page, "Switch to light");
	assert.deepEqual(await look(page), DARK);
});

test("works when the site may not save anything", async (t) => {
	const { page, errors } = await open(t, { dir, noStorage: true });
	await page.goto(ORIGIN + "/");
	await page.click("#dd-theme");
	assert.deepEqual(await look(page), DARK);
	await page.click("#dd-theme");
	assert.deepEqual(await look(page), LIGHT);
	assert.deepEqual(errors, []);
});

test("without JavaScript there is no button that does nothing, and the system decides", async (t) => {
	const { page } = await open(t, { dir, js: false, scheme: "dark" });
	await page.goto(ORIGIN + "/");
	assert.equal(await visible(page, "#dd-theme"), false);
	assert.equal((await look(page)).page, site.themeColorDark);
});

test("a site with one look keeps it", async (t) => {
	const { page, errors } = await open(t, { scheme: "light", dir: buildVariant("fixed", { theme: "dark", gaId: "" }) });
	await page.goto(ORIGIN + "/");
	await page.evaluate(() => localStorage.setItem("dd-theme", "light"));
	await page.reload();
	assert.deepEqual(await look(page), DARK);
	assert.deepEqual(errors, []);
});

test("the scrollbar follows the theme", async (t) => {
	const { page } = await open(t, { dir });
	await page.goto(ORIGIN + "/");
	const thumb = () => page.evaluate(() => getComputedStyle(document.documentElement, "::-webkit-scrollbar-thumb").backgroundColor);
	const light = await thumb();
	await page.click("#dd-theme");
	assert.notEqual(await thumb(), light);
});
