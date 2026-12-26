import test from "node:test";
import assert from "node:assert/strict";
import { read } from "../helpers.mjs";
import { get, checkBuild, ORIGIN } from "./helpers.mjs";

// Stops all of these when another site answers.
test.before(checkBuild);

test("the pages answer, and nothing else does", async () => {
	for (const [path, status] of [
		["/", 200],
		["/robots.txt", 200],
		["/sitemap.xml", 200],
		["/humans.txt", 200],
		["/.well-known/security.txt", 200],
		["/a/b/c", 404],
		["/assets/", 403],
		["/.htaccess", 403],
		["/x.exe", 403],
	]) {
		assert.equal((await get(path)).status, status, path);
	}
});

test("the error pages are ours, at any depth", async () => {
	assert.equal((await get("/a/b/c")).body, read("404.html", "_site"));
	assert.equal((await get("/assets/")).body, read("403.html", "_site"));
});

test("/index.html leads to the short address", async () => {
	const answer = await get("/index.html?x=1");
	assert.equal(answer.status, 301);
	assert.equal(new URL(answer.to, ORIGIN).pathname + new URL(answer.to, ORIGIN).search, "/?x=1");
});

test("file types and security headers", async () => {
	// Caching can't be tested here: Laragon's Apache runs without mod_expires.
	assert.match((await get("/site.webmanifest")).headers["content-type"], /manifest\+json/);
	const { headers } = await get("/");
	assert.equal(headers["x-content-type-options"], "nosniff");
	assert.equal(headers["x-frame-options"], "SAMEORIGIN");
	assert.match(headers["content-security-policy"], /^default-src 'self'; /);
	assert.equal((await get("/assets/img/favicon.svg")).headers["content-security-policy"], undefined, "pages only");
});
