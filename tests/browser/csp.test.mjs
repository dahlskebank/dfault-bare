import test from "node:test";
import assert from "node:assert/strict";
import { open, ORIGIN, PAGES } from "./helpers.mjs";

test("the policy stops nothing of our own", async (t) => {
	const { page, errors, outside, blocked } = await open(t);
	for (const url of PAGES) await page.goto(ORIGIN + url, { waitUntil: "networkidle0" });
	assert.deepEqual({ errors, outside, blocked }, { errors: [], outside: [], blocked: [] });
});

test("a script that isn't ours doesn't run, and style attributes work", async (t) => {
	const { page, blocked } = await open(t);
	await page.goto(ORIGIN + "/");
	const seen = await page.evaluate(() => {
		const script = document.createElement("script");
		script.textContent = "window.evil = true";
		document.body.append(script);
		document.querySelector("main").insertAdjacentHTML("beforeend", '<p id="test" style="margin-left: 7px">x</p>');
		return { evil: window.evil === true, margin: getComputedStyle(document.getElementById("test")).marginLeft };
	});
	assert.deepEqual(seen, { evil: false, margin: "7px" });
	assert.equal(blocked.length, 1);
});
