/*
 * ============================================================
 *  BROWSER TEST HELPERS  —  tests/browser/helpers.mjs
 * ============================================================
 *  Runs the site in the Chrome that is installed on this PC.
 *
 *  Normally the pages come from _site/ through Laragon's Apache, so
 *  .htaccess counts too:  npm run build && npm run test:browser
 *
 *  The address is localUrl in site.json, or url when localUrl is empty.
 *  It doesn't have to be in the hosts file: this Chrome gets a rule of its
 *  own that says "this name is this PC". That also makes it safe for a site
 *  that is live on the internet under the same name.
 *
 *  Requests to other domains are stopped and written down (`outside`). So
 *  the tests can see whether Google is contacted, and no test ever counts
 *  as a visit.
 * ============================================================
 */
import fs from "node:fs";
import https from "node:https";
import path from "node:path";
import puppeteer from "puppeteer-core";
import { ROOT, site, pages, read } from "../helpers.mjs";

export const ORIGIN = new URL(site.localUrl || site.url).origin;
const host = new URL(ORIGIN).hostname;
const CHROME = process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe";
// Where Apache listens. DD_TEST_SERVER=127.0.0.1:8443 = another Apache than Laragon's.
const [ip, port] = (process.env.DD_TEST_SERVER || "127.0.0.1:443").split(":");

// get("/x") → { status, to, headers, body }: straight to Apache, without a browser.
export const get = (url) =>
	new Promise((resolve, reject) => {
		const options = { host: ip, port, path: url, servername: host, headers: { Host: host }, rejectUnauthorized: false };
		https
			.get(options, (r) => {
				let body = "";
				r.setEncoding("utf8").on("data", (part) => (body += part));
				r.on("end", () => resolve({ status: r.statusCode, to: r.headers.location, headers: r.headers, body }));
			})
			.on("error", reject);
	});

/*
 *  Is it really this project that answers? With the wrong localUrl, or
 *  before Laragon knows the site, Apache happily shows another one, and
 *  every test would be about that.
 */
export async function checkServer(expectedHtml) {
	const answer = await get("/").catch((e) => ({ body: null, status: e.code }));
	if (answer.body === expectedHtml) return;
	throw new Error(
		`${ORIGIN} doesn't serve this project's _site/ (answer: ${answer.status}).\n` +
			"  1. Is _site/ from the last `npm run build`, and is Laragon running?\n" +
			"  2. Does Laragon have a site for this name, with this project's _site/ as its folder?\n" +
			"  3. Is localUrl in src/_data/site.json right? Empty = the same as url.",
	);
}

export const checkBuild = () => checkServer(read("index.html", "_site"));

const TYPES = {
	".html": "text/html; charset=UTF-8",
	".css": "text/css",
	".js": "text/javascript",
	".svg": "image/svg+xml",
	".png": "image/png",
	".ico": "image/x-icon",
	".webmanifest": "application/manifest+json",
};

/*
 *  Answers a request from a folder, for builds that never go into _site/
 *  (buildVariant in tests/helpers.mjs). Apache isn't involved, so the
 *  security policy is read from the build's own .htaccess and sent along.
 */
function answerFrom(dir, request) {
	const root = path.join(ROOT, dir);
	const wanted = path.join(root, decodeURIComponent(new URL(request.url()).pathname));
	const file = [wanted, path.join(wanted, "index.html")].find((f) => fs.existsSync(f) && fs.statSync(f).isFile());
	const shown = file || path.join(root, "404.html");
	const headers = {};
	if (shown.endsWith(".html") && fs.existsSync(path.join(root, ".htaccess"))) {
		const policy = fs.readFileSync(path.join(root, ".htaccess"), "utf8").match(/^\s*Header always set Content-Security-Policy "([^"]*)"/m);
		if (policy) headers["Content-Security-Policy"] = policy[1];
	}
	return request.respond({
		status: file ? 200 : 404,
		contentType: TYPES[path.extname(shown)] || "application/octet-stream",
		headers,
		body: fs.readFileSync(shown),
	});
}

/*
 *  open(t, options) → { browser, page, errors, outside, blocked }
 *
 *    scheme     "light" or "dark": what the visitor's system prefers
 *    js: false  JavaScript off
 *    noStorage  Chrome's "Don't allow sites to save data": every use of
 *               localStorage throws an error
 *    dir        a folder from buildVariant() instead of Laragon
 *
 *    errors     JavaScript errors on the page
 *    outside    addresses on other domains the page asked for
 *    blocked    what the security policy stopped
 */
export async function open(t, { width = 1360, height = 900, phone = false, scheme = "light", js = true, noStorage = false, dir = null } = {}) {
	if (!dir) await checkBuild();
	const browser = await puppeteer.launch({
		executablePath: CHROME,
		headless: true,
		acceptInsecureCerts: true, // Laragon's certificate is home-made
		protocolTimeout: 15000,
		// Puppeteer hides scrollbars. Here they are what we want to see.
		ignoreDefaultArgs: ["--hide-scrollbars"],
		args: [`--host-resolver-rules=MAP ${host}:443 ${ip}:${port}`],
	});
	t.after(() => browser.close());
	const errors = [];
	const outside = [];
	const blocked = [];
	const page = await newPage();
	return { browser, page, newPage, errors, outside, blocked };

	// Another tab, with the same settings and the same stored data.
	async function newPage() {
		const p = await browser.newPage();
		await p.setViewport({ width, height, isMobile: phone, hasTouch: phone });
		await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: scheme }]);
		await p.setJavaScriptEnabled(js);
		if (noStorage) {
			await p.evaluateOnNewDocument(() => {
				Object.defineProperty(window, "localStorage", {
					get() {
						throw new DOMException("Access is denied for this document.", "SecurityError");
					},
				});
			});
		}
		p.on("pageerror", (e) => errors.push(String(e)));
		p.on("console", (m) => /Content Security Policy/.test(m.text()) && blocked.push(m.text()));
		await p.setRequestInterception(true);
		p.on("request", (r) => {
			if (r.url().startsWith("data:")) return r.continue();
			if (new URL(r.url()).origin === ORIGIN) return dir ? answerFrom(dir, r) : r.continue();
			outside.push(r.url());
			return r.abort();
		});
		return p;
	}
}

// Opens a page and waits until everything has arrived. Before leaving a page
// this matters: a late answer to a page that is asleep makes Chrome throw it
// away, and then Back is an ordinary load.
export async function visit(page, url) {
	await page.goto(ORIGIN + url);
	await page.waitForNetworkIdle({ idleTime: 100 });
}

// Every page in _site/, as addresses: ["/403.html", "/404.html", "/", …]
export const PAGES = pages("_site").map((p) => "/" + p.replace(/(^|\/)index\.html$/, "$1"));
// For the tests of the Back button. A page that wakes up from Chrome's cache can
// also get `storage` and system-theme events, and those would put it right even
// if the script had forgotten `pageshow`. This switches them off, and notes in
// window.fromCache whether the page really came from the cache.
export const onlyPageshow = (page) =>
	page.evaluateOnNewDocument(() => {
		addEventListener("storage", (e) => e.stopImmediatePropagation());
		MediaQueryList.prototype.addEventListener = () => {};
		addEventListener("pageshow", (e) => (window.fromCache = e.persisted));
	});

export const visible = (page, selector) => page.$eval(selector, (el) => el.checkVisibility());
export const label = (page, selector) => page.$eval(selector, (el) => el.textContent.trim());
export const focused = (page) => page.evaluate(() => document.activeElement.id || document.activeElement.textContent.trim());
