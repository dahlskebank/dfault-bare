/*
 * ============================================================
 *  ELEVENTY CONFIGURATION  —  eleventy.config.js
 * ============================================================
 *
 *  Eleventy reads src/ and writes finished HTML to _site/, which
 *  Apache serves as it is. No PHP and no framework.
 *
 *    src/*.njk        pages (Nunjucks: HTML with {{ values }})
 *    src/_includes/   layouts and partials, never pages themselves
 *    src/_data/       data for all templates: site.json → {{ site.name }}
 *    src/assets/      copied as it is
 *
 *  There is no bundle. Every page loads the shared files plus its own
 *  (front matter `css:` and `js:`), so a page never downloads another
 *  page's code.
 *
 *  COMMANDS:
 *    npm run watch  →  rebuild _site/ on every save
 *    npm run build  →  full production build, with all checks
 *    npm test       →  build into _temp/build-test and run the tests
 *
 *  Half shared with dfault-boilerplate: a fix to a filter here probably
 *  belongs in that project's eleventy.config.js as well (README.md).
 * ============================================================
 */

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { execFileSync } = require("child_process");
const { loadSiteData } = require("./scripts/site-data");

module.exports = function (eleventyConfig) {
	/* ----------------------------------------------------------
	 *  PASSTHROUGH COPIES: files copied as they are
	 * ----------------------------------------------------------
	 *  The filter skips README.md notes and anything that starts with
	 *  "_", so a scratch file next to the images can't be published.
	 * ---------------------------------------------------------- */
	eleventyConfig.addPassthroughCopy("src/assets", {
		filter: (relPath) => !/(^|[\\/])(_[^\\/]*|README\.md)([\\/]|$)/i.test(relPath),
	});
	eleventyConfig.addPassthroughCopy({ "src/favicon.ico": "favicon.ico" });

	// Eleventy watches the templates by itself. CSS, JS and pictures only
	// get copied, so they have to be named here to trigger a rebuild.
	eleventyConfig.addWatchTarget("src/assets/");
	eleventyConfig.addWatchTarget("src/_includes/head-init.js"); // read by _data/inlineScripts.js

	/* ----------------------------------------------------------
	 *  TEST BUILDS: other values in site.json, without touching it
	 * ----------------------------------------------------------
	 *  tests/helpers.mjs sets DD_TEST_SITE to a piece of JSON, for
	 *  example {"gaId":"G-TEST"}, and it is laid over site.json. Nothing
	 *  else sets it, so a normal build never gets here.
	 * ---------------------------------------------------------- */
	const testSite = JSON.parse(process.env.DD_TEST_SITE || "{}");
	if (process.env.DD_TEST_SITE) eleventyConfig.addGlobalData("site", testSite);

	/* ----------------------------------------------------------
	 *  WRONG VALUES in site.json stop the build
	 * ----------------------------------------------------------
	 *  Only the ones that would break something without a word: with
	 *  "Dark" instead of "dark" the theme button would just be gone, and a
	 *  legalUrl without its slashes leads somewhere else from the error
	 *  pages. `eleventy.before` runs at the start of every build.
	 * ---------------------------------------------------------- */
	eleventyConfig.on("eleventy.before", () => {
		const site = { ...loadSiteData(), ...testSite };
		if (!["both", "light", "dark"].includes(site.theme)) {
			throw new Error(`site.json: theme is "${site.theme}". Use "both", "light" or "dark".`);
		}
		if (site.legalUrl && !/^\/(.*\/)?$/.test(site.legalUrl)) {
			throw new Error(`site.json: legalUrl is "${site.legalUrl}". Start and end it with a slash, like "/legal/", or leave it empty.`);
		}
	});

	// {% year %}  →  "2026"   (humans.txt)
	eleventyConfig.addShortcode("year", () => `${new Date().getFullYear()}`);

	// {{ "https://example.com/page" | hostname }}  →  "example.com"
	eleventyConfig.addFilter("hostname", (url) => {
		try {
			return new URL(url).hostname;
		} catch {
			return url;
		}
	});

	// {{ "/assets/img/og-image.jpg" | v }}  →  "/assets/img/og-image.jpg?v=3f2a9c1e"
	// ?v= is a hash of the file's CONTENT, so the address changes exactly
	// when the file does. .htaccess can then let browsers keep files for a
	// year, and Facebook/Telegram fetch a new share picture by themselves.
	// A missing file stops the build instead of going out as a dead link.
	eleventyConfig.addFilter("v", (urlPath) => {
		const file = path.join(__dirname, "src", urlPath);
		const hash = crypto.createHash("md5").update(fs.readFileSync(file)).digest("hex").slice(0, 8);
		return `${urlPath}?v=${hash}`;
	});

	// {{ entry.inputPath | lastModified }}  →  "2026-12-26T12:00:00+01:00"
	// For <lastmod> in the sitemap: the file's last commit, or its
	// modified time while it has changes that aren't committed.
	const lastModified = new Map();
	eleventyConfig.addFilter("lastModified", (inputPath) => {
		if (!inputPath) return "";
		if (lastModified.has(inputPath)) return lastModified.get(inputPath);
		const git = (...args) =>
			execFileSync("git", args, { cwd: __dirname, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
		let stamp = "";
		try {
			if (!git("status", "--porcelain", "--", inputPath)) stamp = git("log", "-1", "--format=%cI", "--", inputPath);
		} catch {
			// No git here: fall through to the modified time.
		}
		if (!stamp) stamp = fs.statSync(inputPath).mtime.toISOString().replace(/\.\d{3}Z$/, "Z");
		lastModified.set(inputPath, stamp);
		return stamp;
	});

	/* ----------------------------------------------------------
	 *  IGNORES: a safety net. Eleventy does NOT skip folders that
	 *  start with "_", so a note saved in src/_temp/ would become a
	 *  public page.
	 * ---------------------------------------------------------- */
	eleventyConfig.ignores.add("src/**/_temp/**");
	eleventyConfig.ignores.add("src/**/_tmp/**");
	eleventyConfig.ignores.add("src/**/_notes/**");
	eleventyConfig.ignores.add("src/**/README.md");

	/* ----------------------------------------------------------
	 *  PLACEHOLDER WARNING: does site.json still have template values?
	 * ----------------------------------------------------------
	 *  Only a warning, because the boilerplate itself is full of them and
	 *  must build. deploy.sh is what refuses to upload the ones that hurt.
	 *  `eleventy.before` runs at the start of every build.
	 * ---------------------------------------------------------- */
	let warned = "";
	eleventyConfig.on("eleventy.before", () => {
		const site = loadSiteData();
		const placeholder = /example\.com|yoursite\.com|^My Site$|^Your Name$|^A short description/i;
		const found = Object.entries({
			name: site.name,
			url: site.url,
			description: site.description,
			"security.contact": site.security?.contact,
			"footer.copyrightName": site.footer?.copyrightName,
			"footer.copyrightUrl": site.footer?.copyrightUrl,
		})
			.filter(([, value]) => placeholder.test(value || ""))
			.map(([key, value]) => `${key} is "${value}"`);
		if (site.url?.endsWith("/")) found.push('url must not end with "/" (pages would get "//" addresses)');
		const warning = found.join("\n  - ");
		if (warning && warning !== warned) {
			console.warn(`[site.json] Template values (fine in the boilerplate, NOT on a real site):\n  - ${warning}`);
		}
		warned = warning;
	});

	return {
		dir: { input: "src", output: "_site", includes: "_includes", data: "_data" },
		// njk = Nunjucks, for pages. md = Markdown, for long texts; {{ }} works there too.
		templateFormats: ["njk", "md"],
		markdownTemplateEngine: "njk",
	};
};
