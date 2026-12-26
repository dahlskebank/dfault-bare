// The inline <script> in <head>, made small and hashed at build time.
//
// WHY A DATA FILE: head-init.js must run INLINE (as a file it would load too
// late, and the page would flash white before going dark). But the security
// policy (src/htaccess.njk) only lets an inline script run if it lists the
// SHA-256 hash of the exact text. A hash made by hand would be wrong after
// the first edit. So this file:
//
//   1. reads the readable source (src/_includes/head-init.js),
//   2. makes it small with terser (comments don't ship in every page),
//   3. hashes the result: "sha256-" + base64(SHA-256(code)).
//
// base.njk prints {{ inlineScripts.headInit.code }} and htaccess.njk
// {{ inlineScripts.headInit.hash }}: from the SAME text, so they can't
// drift apart. A syntax error in the source stops the build here.
//
// An `async` function: Eleventy waits for it, because terser's minify()
// returns a Promise. Eleventy runs data files again on every build, and
// eleventy.config.js watches head-init.js, so `npm run watch` follows too.

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { minify } = require("terser");

async function inline(file) {
	const source = fs.readFileSync(path.join(__dirname, "..", "_includes", file), "utf8");
	const { code } = await minify(source, { compress: true, mangle: true, format: { comments: false } });
	const hash = "sha256-" + crypto.createHash("sha256").update(code, "utf8").digest("base64");
	return { code, hash };
}

module.exports = async () => ({ headInit: await inline("head-init.js") });
