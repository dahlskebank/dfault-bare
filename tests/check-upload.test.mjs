// npm run check:upload: does a browser get the same files as in the build?
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { ACCEPT_ENCODINGS, checkUpload, compare, decode, pageAssets, resolveIp } from "../scripts/check-upload.mjs";

// A throw-away build folder with the given files in it.
function build(t, files) {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dd-live-"));
	t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
	for (const [name, text] of Object.entries(files)) {
		fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
		fs.writeFileSync(path.join(dir, name), text);
	}
	return dir;
}
const urls = (dir) => pageAssets(dir, "probe.test").map((a) => a.url);

test("finds the local files a page loads, with and without ?v=", (t) => {
	const dir = build(t, {
		"index.html": `<link href="/s.css?v=1"><script src="https://probe.test/a.js"></script>
			<script src="https://cdn.example.net/a.js"></script><script src="/gone.js?v=1"></script>`,
		"s.css": "",
		"a.js": "",
	});
	assert.deepEqual(urls(dir), ["/a.js", "/s.css?v=1"], "not another host's file, and not one that isn't in the build");
});

test("finds a script that another script picks", (t) => {
	const dir = build(t, {
		"index.html": `<p>Don't trip over this.</p><script>s.src = small ? "/js/phone.js?v=1" : "/js/desk.js?v=1";</script>`,
		"js/phone.js": `import "./part.js?v=2";`,
		"js/desk.js": "",
		"js/part.js": "",
	});
	assert.deepEqual(urls(dir), ["/js/desk.js?v=1", "/js/part.js?v=2", "/js/phone.js?v=1"]);
});

test("reads addresses from the page they stand on", (t) => {
	const dir = build(t, { "about/index.html": `<script src="../a.js"></script><img srcset="/i.webp?v=1 600w, /i.webp?v=2 1200w">`, "a.js": "", "i.webp": "" });
	assert.deepEqual(urls(dir), ["/a.js", "/i.webp?v=1", "/i.webp?v=2"]);
});

test("reads addresses the way sites write them", (t) => {
	const dir = build(t, {
		"index.html": `<link href=/plain.css><script src="/ver.js?ver=6"></script><script src='/date.js?20260101'></script>`,
		"plain.css": `@import "more.css";`,
		"more.css": "",
		"ver.js": "",
		"date.js": "",
	});
	assert.deepEqual(urls(dir), ["/date.js?20260101", "/more.css", "/plain.css", "/ver.js?ver=6"]);
});

// A script that looks up another one's tag names it, but doesn't load it. Asking
// for that bare address would give the host a copy to keep, wrong after the next deploy.
test("a file with ?v= isn't asked for without it", (t) => {
	const dir = build(t, {
		"index.html": `<script src="/a.js?v=1"></script><script src="/plain.js"></script>`,
		"a.js": `document.querySelector('script[src*="/a.js"]')`,
		"plain.js": "",
	});
	assert.deepEqual(urls(dir), ["/a.js?v=1", "/plain.js"]);
});

test("isn't tripped up by odd names and texts", (t) => {
	const dir = build(t, {
		"index.html": `<script src="/a.js?v=1"></script><link href="/style.php?v=1">`,
		"a.js": `log("%s.js", "50%.js", "http://[.js");`,
		"style.php": "<?php echo 1;",
		"vendor/chart.js/readme.txt": "a folder with a name like a script",
	});
	assert.deepEqual(urls(dir), ["/a.js?v=1"], "and never PHP: its answer isn't the file");
});

// A font or a picture written into the page as text is one very long word.
test("a long word doesn't make it slow", (t) => {
	const dir = build(t, { "index.html": `<style>src:url(data:font/woff2;base64,${"A".repeat(5e4)})</style><script src="/a.js?v=1"></script>`, "a.js": "" });
	const start = Date.now();
	assert.deepEqual(urls(dir), ["/a.js?v=1"]);
	assert.ok(Date.now() - start < 500, `${Date.now() - start} ms`);
});

test("undoes every compression it asks for", () => {
	const text = Buffer.from("// a script\n".repeat(50));
	assert.deepEqual(decode(zlib.gzipSync(text), "gzip"), text);
	assert.deepEqual(decode(zlib.deflateSync(text), "deflate"), text);
	assert.deepEqual(decode(zlib.brotliCompressSync(text), "br"), text);
	assert.deepEqual(decode(zlib.zstdCompressSync(text), "zstd"), text);
	assert.deepEqual(decode(text, undefined), text);
	assert.throws(() => decode(text, "compress"), /compress/);
});

// The host sent the new file in the OLD file's length: too short when it had
// grown, too long when it had shrunk.
test("sees a wrong length both ways, and wrong content", () => {
	assert.equal(compare(Buffer.from("abcd"), Buffer.from("abcd")), "ok");
	assert.equal(compare(Buffer.from("abcd"), Buffer.from("abc")), "size");
	assert.equal(compare(Buffer.from("abcd"), Buffer.from("abcd\n")), "size");
	assert.equal(compare(Buffer.from("abcd"), Buffer.from("abcX")), "content");
});

// A pretend server. answers: { "/a.js": (encoding, attempt) => answer }
function server(answers) {
	const asked = [];
	const get = async (url, encoding) => {
		asked.push(`${url} ${encoding}`);
		const attempt = asked.filter((a) => a === `${url} ${encoding}`).length;
		return answers[url] ? answers[url](encoding, attempt) : { status: 200, body: Buffer.from("home") };
	};
	return { get, asked };
}
const whole = (text) => () => ({ status: 200, body: Buffer.from(text) });
const assets = (t, names) => {
	const dir = build(t, Object.fromEntries(names.map((n) => [n, "0123456789"])));
	return names.map((n) => ({ url: `/${n}?v=1`, file: path.join(dir, n) }));
};

test("whole files: nothing to report", async (t) => {
	const { get } = server({ "/a.js?v=1": whole("0123456789") });
	const r = await checkUpload({ assets: assets(t, ["a.js"]), get, pause: 0 });
	assert.deepEqual(r, { checked: ACCEPT_ENCODINGS.length, failures: [] });
});

test("a copy that is only cut for browsers is found, and the rest is still checked", async (t) => {
	const cut = (encoding) =>
		encoding === "identity" ? { status: 200, body: Buffer.from("0123456789") } : { status: 200, encoding: "gzip", body: zlib.gzipSync("0123") };
	const { get } = server({ "/a.js?v=1": cut, "/b.js?v=1": whole("0123456789") });
	const r = await checkUpload({ assets: assets(t, ["a.js", "b.js"]), get, pause: 0 });
	assert.equal(r.checked, 2 * ACCEPT_ENCODINGS.length);
	assert.equal(r.failures.length, ACCEPT_ENCODINGS.length - 1);
	assert.match(r.failures[0], /\/a\.js\?v=1.*4 bytes.*10/);
});

test("a missing file and a redirect are failures", async (t) => {
	const { get } = server({ "/a.js?v=1": () => ({ status: 404, body: Buffer.from("") }), "/b.js?v=1": () => ({ status: 301, body: Buffer.from("") }) });
	const { failures } = await checkUpload({ assets: assets(t, ["a.js", "b.js"]), get, pause: 0 });
	assert.match(failures.join("\n"), /a\.js.*404/);
	assert.match(failures.join("\n"), /b\.js.*301/);
});

test("a busy server or a dropped connection gets another chance", async (t) => {
	const busyOnce = (encoding, attempt) => {
		if (attempt > 1) return { status: 200, body: Buffer.from("0123456789") };
		if (encoding === "gzip") throw new Error("ECONNRESET");
		return { status: 503, body: Buffer.from("busy") };
	};
	const { get } = server({ "/a.js?v=1": busyOnce });
	assert.deepEqual((await checkUpload({ assets: assets(t, ["a.js"]), get, pause: 0 })).failures, []);
});

test("a server that stays busy is a failure, not an endless wait", async (t) => {
	const { get, asked } = server({ "/a.js?v=1": () => ({ status: 503, body: Buffer.from("busy") }) });
	const { failures } = await checkUpload({ assets: assets(t, ["a.js"]), get, pause: 0 });
	assert.match(failures[0], /503/);
	assert.ok(asked.length < 15, `${asked.length} requests`);
});

// A page with its styles inside, or only from a CDN. The upload is fine.
test("nothing to check is not a failure, and it says so", async () => {
	const r = await checkUpload({ assets: [], get: server({}).get, pause: 0 });
	assert.deepEqual(r.failures, []);
	assert.match(r.unchecked, /no CSS or JS/);
});

// A first deploy, before the domain or the certificate works, or a site behind
// a login: the upload may be fine, so this must not look like a wrong file.
test("a site it can't get into is not checked, and it says why", async (t) => {
	const down = async () => { throw new Error("ECONNREFUSED"); };
	assert.match((await checkUpload({ assets: assets(t, ["a.js"]), get: down, pause: 0 })).unchecked, /ECONNREFUSED/);
	const login = async () => ({ status: 401, body: Buffer.from("") });
	assert.match((await checkUpload({ assets: assets(t, ["a.js"]), get: login, pause: 0 })).unchecked, /login/);
});

// The hosts file may point the domain at this PC. The check would then compare
// the build with itself, and always pass.
test("finds the server with a DNS question, never through the hosts file", async () => {
	const dns = { resolve4: async (host) => (host === "probe.test" ? ["203.0.113.7", "203.0.113.8"] : []), lookup: () => assert.fail("reads the hosts file") };
	assert.equal(await resolveIp("probe.test", dns), "203.0.113.7");
});

/* --- The command itself ---------------------------------------
 *  deploy.sh and upload.sh go by its exit code. It runs here with a
 *  pretend internet, loaded before it: one address, and `answer` for
 *  every file. */
function command(t, { answer = "whole", files = { "index.html": '<script src="/a.js?v=1"></script>', "a.js": "0123456789" }, url = "https://probe.test", through } = {}) {
	const dir = build(t, Object.fromEntries(Object.entries(files).map(([name, text]) => [`_site/${name}`, text])));
	const here = (file) => fileURLToPath(new URL(`../scripts/${file}`, import.meta.url));
	for (const file of ["check-upload.mjs", "site-data.js"]) {
		fs.mkdirSync(path.join(dir, "scripts"), { recursive: true });
		fs.copyFileSync(here(file), path.join(dir, "scripts", file));
	}
	fs.mkdirSync(path.join(dir, "src/_data"), { recursive: true });
	fs.writeFileSync(path.join(dir, "src/_data/site.json"), JSON.stringify({ url }));
	fs.writeFileSync(
		path.join(dir, "internet.mjs"),
		`import dns from "node:dns"; import https from "node:https"; import { EventEmitter } from "node:events";
		dns.promises.Resolver.prototype.resolve4 = async () => { if (${JSON.stringify(answer)} === "no dns") throw new Error("queryA ENOTFOUND"); return ["203.0.113.7"]; };
		https.get = (options, done) => {
			if (options.host !== "203.0.113.7" || options.servername !== "probe.test") throw new Error("asked the wrong server");
			const answer = Object.assign(new EventEmitter(), { statusCode: 200, headers: {} });
			setImmediate(() => { done(answer); answer.emit("data", Buffer.from(${JSON.stringify(answer)} === "cut" ? "01234" : "0123456789")); answer.emit("end"); });
			return new EventEmitter();
		};`,
	);
	const start = through ? through(dir) : dir;
	return spawnSync(process.execPath, ["--import", pathToFileURL(path.join(dir, "internet.mjs")).href, path.join(start, "scripts/check-upload.mjs")], { encoding: "utf8", timeout: 30000 });
}

test("the command: 0 when every file is right", (t) => {
	const run = command(t);
	assert.equal(run.status, 0, run.stderr);
	assert.match(run.stdout, /1 file/);
});

test("the command: 1 when a browser gets a wrong file, and it says which", (t) => {
	const run = command(t, { answer: "cut" });
	assert.equal(run.status, 1);
	assert.match(run.stderr, /a\.js\?v=1/);
});

test("the command: 2 when it couldn't check", (t) => {
	for (const how of [{ answer: "no dns" }, { url: "https://example.com" }, { files: { "index.html": "<p>no scripts</p>" } }]) {
		const run = command(t, how);
		assert.equal(run.status, 2, JSON.stringify(how) + run.stderr);
		assert.match(run.stderr, /NOT CHECKED/);
	}
});

test("the command: 1 when the build folder is empty or gone", (t) => {
	assert.equal(command(t, { files: { "readme.txt": "" } }).status, 1);
});

test("the command runs through a linked folder too", (t) => {
	const through = (dir) => {
		fs.symlinkSync(dir, `${dir}-link`, "junction");
		t.after(() => fs.rmSync(`${dir}-link`, { force: true, recursive: false }));
		return `${dir}-link`;
	};
	assert.match(command(t, { through }).stdout, /1 file/);
});
