// The security policy (Content-Security-Policy) in .htaccess.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { read, pages, buildVariant } from "./helpers.mjs";

const line = (dir) => read(".htaccess", dir).match(/^\s*Header always set Content-Security-Policy .*$/m)?.[0] || "";
const policy = (dir) => line(dir).match(/Policy "([^"]*)"/)?.[1] || "";
const hash = (code) => `'sha256-${createHash("sha256").update(code, "utf8").digest("base64")}'`;
// Every script written in the page itself. JSON-LD is data, and the policy doesn't touch it.
const inline = (html) => [...html.matchAll(/<script(?![^>]*\ssrc=)(?![^>]*ld\+json)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);

const theHash = () => hash(inline(read("index.html"))[0]);

test("without Analytics, everything comes from the site itself", () => {
	assert.equal(
		policy(buildVariant("csp-none", { gaId: "" })),
		`default-src 'self'; script-src 'self' ${theHash()}; style-src 'self'; style-src-attr 'unsafe-inline'; ` +
			"img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'",
	);
});

test("it is sent with pages only", () => {
	// favicon.svg, for one, has a <style> of its own that the policy would stop.
	assert.ok(line().endsWith('"expr=%{CONTENT_TYPE} =~ m#^text/html#"'), line());
});

test("with Analytics, only the addresses Google lists are added", () => {
	const dir = buildVariant("csp", { gaId: "G-TEST" });
	const google = "https://www.googletagmanager.com";
	assert.equal(
		policy(dir),
		`default-src 'self'; script-src 'self' ${theHash()} ${google}; style-src 'self'; style-src-attr 'unsafe-inline'; ` +
			`img-src 'self' data: ${google} https://*.google-analytics.com; font-src 'self'; ` +
			`connect-src 'self' ${google} https://*.google-analytics.com https://*.google.com; ` +
			"object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'",
	);
});

test("no page has a script or a <style> block that the policy would stop", () => {
	for (const p of pages()) {
		for (const code of inline(read(p))) assert.ok(policy().includes(hash(code)), `${p}: ${code.slice(0, 60)}`);
		assert.doesNotMatch(read(p), /<style[\s>]| on[a-z]+="/, p);
	}
});

test("a site that must not be indexed says so for every file", () => {
	const dir = buildVariant("csp-noindex", { noindexSite: true });
	assert.match(read(".htaccess", dir), /^\s*Header always set X-Robots-Tag "noindex, nofollow"$/m);
	assert.doesNotMatch(read(".htaccess", buildVariant("csp-index", { noindexSite: false })), /^\s*Header always set X-Robots-Tag/m);
});
