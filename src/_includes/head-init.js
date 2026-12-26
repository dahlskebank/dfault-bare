/*
 * ============================================================
 *  HEAD INIT  —  src/_includes/head-init.js
 * ============================================================
 *  Runs INSIDE every page, in <head>, before anything is painted.
 *  As a file of its own it would come too late, and a visitor in the
 *  dark would see a white flash.
 *
 *  src/_data/inlineScripts.js makes it small and works out the hash that
 *  lets it through the security policy, on every build. So edit it
 *  freely: the page and the hash follow by themselves.
 *
 *  1. class="js" on <html>: until it is there, the CSS hides the buttons
 *     that need JavaScript (.dd-js).
 *
 *  2. window.ddStore: localStorage that never throws. With "Don't allow
 *     sites to save data" in Chrome, EVERY localStorage call throws an
 *     error and would stop the script. Here the value is then kept in
 *     memory: the buttons still work, and it's forgotten with the page.
 *       ddStore.get(key)         → the text, or null
 *       ddStore.set(key, value)
 *
 *  3. window.ddApplyTheme(): puts the right theme on the page and
 *     returns it, "light" or "dark". site.js calls it again later.
 *       - `theme` in site.json is "light" or "dark": <html> already has
 *         data-theme, and it stays.
 *       - The visitor has chosen: data-theme = the choice.
 *       - Otherwise no data-theme, and the CSS follows the system.
 *     It also gives Chrome's address bar on Android the same colour.
 * ============================================================
 */
(function () {
	var html = document.documentElement;
	var fixed = html.dataset.theme;
	var memory = {};

	html.classList.add("js");

	window.ddStore = {
		get: function (key) {
			try {
				return localStorage.getItem(key);
			} catch (e) {
				return key in memory ? memory[key] : null;
			}
		},
		set: function (key, value) {
			try {
				localStorage.setItem(key, value);
			} catch (e) {
				memory[key] = value;
			}
		},
	};

	window.ddApplyTheme = function () {
		var theme = fixed || window.ddStore.get("dd-theme");
		if (theme === "light" || theme === "dark") {
			html.dataset.theme = theme;
		} else {
			delete html.dataset.theme;
			theme = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
		}
		// data-light and data-dark are only there when the page has no
		// colour of its own (head-meta.njk).
		var bar = document.querySelector('meta[name="theme-color"]');
		if (bar.dataset[theme]) bar.content = bar.dataset[theme];
		return theme;
	};

	window.ddApplyTheme();
})();
