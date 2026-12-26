/*
 * ============================================================
 *  SITE.JS: loaded on every page
 * ============================================================
 *  The light/dark button, and keeping it right when something changed
 *  somewhere else. What belongs to one page goes in a file of its own
 *  (`js:` in the page's front matter).
 *
 *  ddStore and ddApplyTheme come from the inline script in <head>
 *  (src/_includes/head-init.js), which has already put the theme on the
 *  page before the first paint.
 * ============================================================
 */

// Not there when `theme` in site.json is "light" or "dark".
const button = document.getElementById("dd-theme");

// The button says what it does, not what is on now.
function showTheme() {
	const theme = ddApplyTheme();
	if (button) button.textContent = theme === "dark" ? "Switch to light" : "Switch to dark";
}

button?.addEventListener("click", () => {
	ddStore.set("dd-theme", ddApplyTheme() === "dark" ? "light" : "dark");
	showTheme();
});

showTheme();

/* --- Changed somewhere else -----------------------------------
 *  - pageshow with `persisted`: Chrome's Back button brings a page back
 *    exactly as it was left, without running its scripts again.
 *  - storage: ANOTHER tab saved something.
 *  - change: the visitor's system went from light to dark, or back.
 *  In all three, read what counts now and follow it. */
addEventListener("pageshow", (e) => e.persisted && showTheme());
addEventListener("storage", (e) => e.key === "dd-theme" && showTheme());
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", showTheme);
