/*
 *  The template has no Analytics ID, so these run on a build of their own
 *  with a made-up one. It never goes into _site/, where a deploy could pick
 *  it up, and nothing is ever sent to Google (see helpers.mjs).
 */
import test from "node:test";
import assert from "node:assert/strict";
import { buildVariant } from "../helpers.mjs";
import { open, visit, onlyPageshow, visible, focused } from "./helpers.mjs";

const dir = buildVariant("ga", { gaId: "G-TEST" });
const GTAG = "https://www.googletagmanager.com/gtag/js?id=G-TEST";
const ACCEPT = '[data-dd-answer="granted"]';
const DECLINE = '[data-dd-answer="denied"]';
const asked = (page) => visible(page, "#dd-ask");
const start = async (t, options) => {
	const all = await open(t, { dir, ...options });
	await visit(all.page, "/");
	return all;
};

test("nothing goes to Google before a yes, or after a no", async (t) => {
	const { page, outside, errors, blocked } = await start(t);
	assert.equal(await asked(page), true);
	assert.deepEqual(outside, []);
	await page.click(DECLINE);
	assert.equal(await asked(page), false);
	await visit(page, "/404.html");
	assert.equal(await asked(page), false, "asked once is enough");
	assert.deepEqual({ outside, errors, blocked }, { outside: [], errors: [], blocked: [] });
});

test("a yes loads Analytics, on the next page too", async (t) => {
	const { page, outside, errors, blocked } = await start(t);
	await page.click(ACCEPT);
	await page.waitForNetworkIdle();
	assert.deepEqual(outside, [GTAG]);
	assert.deepEqual(await page.evaluate(() => [...window.dataLayer.at(-1)]), ["config", "G-TEST"]);
	await visit(page, "/404.html");
	assert.equal(await asked(page), false);
	assert.deepEqual(outside, [GTAG, GTAG]);
	assert.deepEqual({ errors, blocked }, { errors: [], blocked: [] });
});

test("a yes can become a no: Analytics stops and its cookies are gone", async (t) => {
	const { page } = await start(t);
	await page.click(ACCEPT);
	// As Google does it: one on the whole domain. And one on this host only.
	await page.evaluate(() => {
		document.cookie = `_ga=1; path=/; domain=${location.hostname}`;
		document.cookie = "_ga_TEST=1; path=/";
	});
	assert.match(await page.evaluate(() => document.cookie), /_ga=1.*_ga_TEST=1/);
	await page.click("#dd-cookies");
	assert.equal(await asked(page), true);
	await page.click(DECLINE);
	assert.equal(await page.evaluate(() => window["ga-disable-G-TEST"]), true);
	assert.equal(await page.evaluate(() => document.cookie), "");
});

test("the keyboard never loses its place", async (t) => {
	const { page } = await start(t);
	await page.keyboard.press("Tab");
	assert.equal(await focused(page), "Accept", "the question is the first stop");
	await page.keyboard.press("Enter");
	assert.equal(await focused(page), "dd-main", "the button is gone, so on to the page itself");

	await page.focus("#dd-cookies");
	await page.keyboard.press("Enter");
	assert.equal(await focused(page), "Accept");
	await page.keyboard.press("Enter");
	assert.equal(await focused(page), "dd-cookies", "back to where it was opened");
});

test("answered in another tab", async (t) => {
	const { page, newPage } = await start(t);
	const other = await newPage();
	await visit(other, "/404.html");
	await other.click(DECLINE);
	await page.waitForFunction(() => document.getElementById("dd-ask").hidden, { timeout: 3000 });
});

test("answered on another page before Back", async (t) => {
	const { page } = await open(t, { dir });
	await onlyPageshow(page);
	await visit(page, "/");
	assert.equal(await asked(page), true);
	await visit(page, "/404.html");
	await page.click(DECLINE);
	await page.goBack();
	assert.equal(await page.evaluate(() => window.fromCache), true, "this test needs Chrome's back/forward cache");
	assert.equal(await asked(page), false);
	assert.equal(await page.evaluate(() => window["ga-disable-G-TEST"]), true);
});

test("works when the site may not save anything", async (t) => {
	const { page, errors } = await start(t, { noStorage: true });
	await page.click(ACCEPT);
	assert.equal(await asked(page), false);
	assert.deepEqual(errors, []);
});

test("without JavaScript there is no question and no button that does nothing", async (t) => {
	const { page } = await start(t, { js: false });
	assert.equal(await asked(page), false);
	assert.equal(await visible(page, "#dd-cookies"), false);
});

test("on a phone the footer can be scrolled clear of the question", async (t) => {
	const { page } = await start(t, { width: 360, height: 640, phone: true });
	const gap = await page.evaluate(() => {
		scrollTo(0, document.documentElement.scrollHeight);
		return document.getElementById("dd-ask").getBoundingClientRect().top - document.querySelector(".dd-footer-network").getBoundingClientRect().bottom;
	});
	assert.ok(gap >= 0, `the question covers ${-gap}px of the footer`);
	assert.ok((await page.$eval("#dd-cookies", (el) => el.offsetWidth)) < 120, "the Cookies button is no wider than its text needs");
	for (const s of [ACCEPT, DECLINE]) assert.ok((await page.$eval(s, (el) => el.getBoundingClientRect().height)) >= 24, s);
});
