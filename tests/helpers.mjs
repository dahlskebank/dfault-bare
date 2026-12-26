/*
 * ============================================================
 *  TEST HELPERS  —  tests/helpers.mjs
 * ============================================================
 *  The tests read a build of their own, not _site/:
 *
 *    npm test  =  eleventy --output=_temp/build-test  +  node --test
 *
 *  It is Eleventy's plain output, before minify, so it's readable.
 *  One file on its own:  node --test tests/footer.test.mjs
 *  (after `npm run test:build`).
 * ============================================================
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const SITE = "_temp/build-test";
export const site = JSON.parse(fs.readFileSync(path.join(ROOT, "src/_data/site.json"), "utf8"));

// read("index.html") → the file as text
export const read = (file, dir = SITE) => fs.readFileSync(path.join(ROOT, dir, file), "utf8");

// pages() → ["403.html", "404.html", "index.html"]
export const pages = (dir = SITE) =>
	fs
		.readdirSync(path.join(ROOT, dir), { recursive: true })
		.map((f) => f.replaceAll("\\", "/"))
		.filter((f) => f.endsWith(".html"))
		.sort();

// plain("Blåbær &amp; co") → "Blåbær & co": the characters a browser shows
const ENTITIES = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'" };
export const plain = (html) => html.replace(/&(?:amp|lt|gt|quot|#39);/g, (e) => ENTITIES[e]);

// meta(html, "og:title") → its content
export const meta = (html, name) => {
	const found = html.match(new RegExp(`<meta (?:name|property)="${name}" content="([^"]*)"`));
	return found && plain(found[1]);
};

/*
 *  Builds the site once more with other values in site.json, without
 *  touching the file, and returns the folder:
 *
 *    buildVariant("legal", { legalUrl: "/legal/" })  →  "_temp/build-test-legal"
 *
 *  The values go in through the DD_TEST_SITE environment variable, which
 *  eleventy.config.js lays over site.json. Give only the keys that change:
 *  a list (footer.links) is ADDED to the one in the file, not replaced.
 *  Test files run at the same time, so each name is used in one file only.
 *
 *  The tests must hold in every site made from the boilerplate, whatever its
 *  site.json says. So a test about "no Analytics" says { gaId: "" } itself
 *  instead of counting on the file, and texts are read from `site`.
 */
export function buildVariant(name, overrides) {
	const dir = `${SITE}-${name}`;
	fs.rmSync(path.join(ROOT, dir), { recursive: true, force: true });
	execFileSync(process.execPath, ["node_modules/@11ty/eleventy/cmd.cjs", "--quiet", `--output=${dir}`], {
		cwd: ROOT,
		env: { ...process.env, DD_TEST_SITE: JSON.stringify(overrides) },
		stdio: ["ignore", "ignore", "pipe"],
	});
	return dir;
}
