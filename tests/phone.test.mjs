// npm run phone: shows the site to a phone, and nothing else on this PC.
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { serve, portFor } from "../scripts/serve-phone.mjs";

// fetch() tidies up "../" before it sends. A stranger on the Wi-Fi wouldn't.
const get = (port, path) => new Promise((resolve, reject) => {
	http.get({ port, path, host: "127.0.0.1" }, (res) => {
		let body = "";
		res.on("data", (d) => (body += d)).on("end", () => resolve({ status: res.statusCode, type: res.headers["content-type"], body }));
	}).on("error", reject);
});

test("npm run phone shows the site, and nothing else on this PC", async (t) => {
	const server = await serve({ site: "_temp/build-test", host: "127.0.0.1" });
	t.after(() => server.close());
	const { port } = server.address();

	const home = await get(port, "/?x=1");
	assert.equal(home.status, 200);
	assert.match(home.type, /^text\/html/);
	assert.match(home.body, /<html/);

	// Everything the page loads from here, with its type.
	const files = [...home.body.matchAll(/(?:href|src)="(\/[^"#]*\.(css|js)[^"]*)"/g)];
	assert.ok(files.length > 1);
	for (const [, address, kind] of files) {
		const { status, type } = await get(port, address);
		assert.equal(status, 200, address);
		assert.match(type, kind === "css" ? /^text\/css/ : /^text\/javascript/, "or the browser won't use it");
	}
	for (const { body } of [home, ...(await Promise.all(files.map(([, address]) => get(port, address))))]) assert.doesNotMatch(body, /googletagmanager\.com\/gtag/, "testing is no visit in Analytics");

	for (const path of ["/nope/at/all/", "/assets/", "/assets"]) {
		const { status, body } = await get(port, path);
		assert.equal(status, 404, path);
		assert.match(body, /<html/, "the 404 page");
	}
	assert.equal((await get(port, "/.htaccess")).status, 403);

	for (const path of ["/../../package.json", "/..%2f..%2fpackage.json", "/..%5c..%5cpackage.json", "/%2e%2e/%2e%2e/package.json", "/..%2f..%2fREADME.md", "/C:/Windows/win.ini", "//C:/Windows/win.ini", "/C%3A%5CWindows%5Cwin.ini", "/%00"]) {
		const { status, body } = await get(port, path);
		assert.notEqual(status, 200, path);
		assert.doesNotMatch(body, /devDependencies|\[fonts\]/, path);
	}
	assert.equal((await get(port, "/%zz")).status, 400, "a broken address doesn't stop the server");
	assert.equal((await get(port, "/")).status, 200);
});

test("two sites don't share a port, and a site keeps its own", () => {
	const ports = ["https://dahlskebank.com", "https://danieldahl.com", "https://dxd.no", "https://dfault.it"].map(portFor);
	assert.equal(new Set(ports).size, 4);
	assert.deepEqual(ports, ["https://dahlskebank.com", "https://danieldahl.com", "https://dxd.no", "https://dfault.it"].map(portFor));
	for (const port of ports) assert.ok(port >= 2100 && port < 3000);
});
