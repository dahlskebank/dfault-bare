// npm run check:live: does a browser get the same files as in the build?
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { ACCEPT_ENCODINGS, checkLive, compare, decode, pageAssets, resolveIp } from "../scripts/check-live.mjs";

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
	const r = await checkLive({ assets: assets(t, ["a.js"]), get, pause: 0 });
	assert.deepEqual(r, { checked: ACCEPT_ENCODINGS.length, failures: [] });
});

test("a copy that is only cut for browsers is found, and the rest is still checked", async (t) => {
	const cut = (encoding) =>
		encoding === "identity" ? { status: 200, body: Buffer.from("0123456789") } : { status: 200, encoding: "gzip", body: zlib.gzipSync("0123") };
	const { get } = server({ "/a.js?v=1": cut, "/b.js?v=1": whole("0123456789") });
	const r = await checkLive({ assets: assets(t, ["a.js", "b.js"]), get, pause: 0 });
	assert.equal(r.checked, 2 * ACCEPT_ENCODINGS.length);
	assert.equal(r.failures.length, ACCEPT_ENCODINGS.length - 1);
	assert.match(r.failures[0], /\/a\.js\?v=1.*4 bytes.*10/);
});

test("a missing file and a redirect are failures", async (t) => {
	const { get } = server({ "/a.js?v=1": () => ({ status: 404, body: Buffer.from("") }), "/b.js?v=1": () => ({ status: 301, body: Buffer.from("") }) });
	const { failures } = await checkLive({ assets: assets(t, ["a.js", "b.js"]), get, pause: 0 });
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
	assert.deepEqual((await checkLive({ assets: assets(t, ["a.js"]), get, pause: 0 })).failures, []);
});

test("a server that stays busy is a failure, not an endless wait", async (t) => {
	const { get, asked } = server({ "/a.js?v=1": () => ({ status: 503, body: Buffer.from("busy") }) });
	const { failures } = await checkLive({ assets: assets(t, ["a.js"]), get, pause: 0 });
	assert.match(failures[0], /503/);
	assert.ok(asked.length < 15, `${asked.length} requests`);
});

test("nothing to check is a failure", async () => {
	const { failures } = await checkLive({ assets: [], get: server({}).get, pause: 0 });
	assert.equal(failures.length, 1);
});

// A first deploy, before the domain or the certificate works, or a site behind
// a login: the upload may be fine, so this must not look like a wrong file.
test("a site it can't get into is not checked, and it says why", async (t) => {
	const down = async () => { throw new Error("ECONNREFUSED"); };
	assert.match((await checkLive({ assets: assets(t, ["a.js"]), get: down, pause: 0 })).unchecked, /ECONNREFUSED/);
	const login = async () => ({ status: 401, body: Buffer.from("") });
	assert.match((await checkLive({ assets: assets(t, ["a.js"]), get: login, pause: 0 })).unchecked, /login/);
});

// The hosts file may point the domain at this PC. The check would then compare
// the build with itself, and always pass.
test("finds the server with a DNS question, never through the hosts file", async () => {
	const dns = { resolve4: async (host) => (host === "probe.test" ? ["203.0.113.7", "203.0.113.8"] : []), lookup: () => assert.fail("reads the hosts file") };
	assert.equal(await resolveIp("probe.test", dns), "203.0.113.7");
});
