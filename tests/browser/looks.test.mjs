import test from "node:test";
import assert from "node:assert/strict";
import { buildVariant, site } from "../helpers.mjs";
import { open, checkServer, ORIGIN, PAGES } from "./helpers.mjs";

// These say what the boilerplate looks like. A new design changes some of it on purpose: change the test with it.
// The scrollbar is not one of those.

test("Daniel's scrollbar is on every page", async (t) => {
	// It kept getting lost in new projects. 10px = ours; Chrome's own is 15.
	const { page } = await open(t, { height: 300 });
	for (const url of PAGES) {
		await page.goto(ORIGIN + url);
		// Set from JavaScript: a <style> block would be stopped by the security policy.
		await page.evaluate(() => (document.body.style.minHeight = "2000px"));
		assert.equal(await page.evaluate(() => innerWidth - document.documentElement.clientWidth), 10, url);
		const colours = await page.evaluate(() =>
			["--scroll-track", "--scroll-thumb", "--scroll-hover", "--select"].map((name) =>
				getComputedStyle(document.documentElement).getPropertyValue(name).trim(),
			),
		);
		assert.ok(colours.every(Boolean), `${url}: ${colours}`);
	}
});

test("text stops at a readable width, in the middle of a wide screen", async (t) => {
	const { page } = await open(t, { width: 3840, height: 2000 });
	for (const url of PAGES) {
		await page.goto(ORIGIN + url);
		const { left, right, width } = await page.$eval("main", (el) => {
			const box = el.getBoundingClientRect();
			return { left: box.left, right: document.documentElement.clientWidth - box.right, width: box.width };
		});
		assert.ok(width <= 800, `${url}: ${width}px`);
		assert.ok(Math.abs(left - right) <= 1, `${url}: ${left} left, ${right} right`);
	}
});

test("nothing sticks out on a phone", async (t) => {
	const { page } = await open(t, { width: 360, height: 780, phone: true });
	for (const url of PAGES) {
		await page.goto(ORIGIN + url);
		const { inner, outer } = await page.evaluate(() => ({ inner: document.documentElement.scrollWidth, outer: document.documentElement.clientWidth }));
		assert.equal(inner, outer, url);
	}
});

test("text and links are readable in light and dark", async (t) => {
	const { page } = await open(t);
	await page.goto(ORIGIN + "/404.html");
	for (const scheme of ["light", "dark"]) {
		await page.emulateMediaFeatures([{ name: "prefers-color-scheme", value: scheme }]);
		const ratios = await page.evaluate(() => {
			// WCAG contrast, from the colours Chrome really uses. The canvas turns any colour into r, g, b.
			const ctx = document.createElement("canvas").getContext("2d");
			const light = (colour) => {
				ctx.fillStyle = colour;
				ctx.fillRect(0, 0, 1, 1);
				const [r, g, b] = [...ctx.getImageData(0, 0, 1, 1).data].map((n) => ((n /= 255) <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4));
				return 0.2126 * r + 0.7152 * g + 0.0722 * b;
			};
			const ratio = (a, b) => {
				const [low, high] = [light(a), light(b)].sort((x, y) => x - y);
				return (high + 0.05) / (low + 0.05);
			};
			const bg = getComputedStyle(document.body).backgroundColor;
			const bar = (part) => getComputedStyle(document.documentElement, `::-webkit-scrollbar-${part}`).backgroundColor;
			return {
				text: ratio(getComputedStyle(document.querySelector("main p")).color, bg),
				link: ratio(getComputedStyle(document.querySelector("main a")).color, bg),
				scrollbar: ratio(bar("thumb"), bar("track")),
			};
		});
		assert.ok(ratios.text >= 4.5, `${scheme} text: ${ratios.text}`);
		assert.ok(ratios.link >= 4.5, `${scheme} link: ${ratios.link}`);
		assert.ok(ratios.scrollbar >= 3, `${scheme} scrollbar: ${ratios.scrollbar}`);
	}
});

test("the tests stop when another site answers", async () => {
	await assert.rejects(checkServer("something else"), /doesn't serve this project/);
});

test("the footer: one line on a wide screen, pairs that are easy to hit on a phone", async (t) => {
	const { page } = await open(t);
	const links = () =>
		page.$$eval(".dd-footer-network [title]", (els) =>
			els.map((el) => {
				const box = el.getBoundingClientRect();
				return { top: Math.round(box.top), height: box.height };
			}),
		);
	await page.goto(ORIGIN + "/");
	assert.equal((await links()).length, site.footer.links.length);
	assert.equal(new Set((await links()).map((l) => l.top)).size, 1, "one line");

	await page.setViewport({ width: 360, height: 780, isMobile: true, hasTouch: true });
	const phone = await links();
	assert.deepEqual([phone[0].top === phone[1].top, phone[1].top === phone[2].top, phone[2].top === phone[3].top], [true, false, true], "two and two");
	for (const { height } of phone) assert.ok(height >= 24, `${height}px high`);
});

test("the footer is at the bottom of the screen on a short page", async (t) => {
	// Without the cookie question, which has its place below the footer.
	const { page } = await open(t, { dir: buildVariant("short", { gaId: "" }) });
	await page.goto(ORIGIN + "/");
	const gap = await page.$eval("footer", (el) => innerHeight - el.getBoundingClientRect().bottom);
	assert.ok(gap >= 0 && gap <= 40, `${gap}px`);
});
