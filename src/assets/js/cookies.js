/*
 * ============================================================
 *  COOKIES.JS: Google Analytics, but only after a yes
 * ============================================================
 *  Loaded only when site.json has a gaId (base.njk). Nothing is loaded
 *  from Google, and nothing sent there, before the visitor presses
 *  Accept.
 *
 *  1. Starting and stopping Analytics.
 *  2. The question (_includes/ask.njk) and the "Cookies" button in the
 *     footer that opens it again.
 *  3. Keeping up when the answer was given somewhere else.
 *
 *  The answer is stored as analyticsConsent = granted | denied. ddStore
 *  comes from the inline script in <head> (_includes/head-init.js).
 * ============================================================
 */

const GA_ID = document.documentElement.dataset.ddGa;

/* --- 1. Google Analytics -------------------------------------
 *  start: Google's own tag, added by script instead of in the HTML.
 *  stop:  for a yes that becomes a no. Google's official off switch
 *         (ga-disable-<ID>), plus deleting the cookies it has set. */
let loaded = false;

function startAnalytics() {
	window[`ga-disable-${GA_ID}`] = false;
	if (loaded) return;
	loaded = true;
	const script = document.createElement("script");
	script.async = true;
	script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`;
	document.head.append(script);
	window.dataLayer = window.dataLayer || [];
	// Google's code wants the real `arguments` object here, not an array.
	window.gtag = function () {
		window.dataLayer.push(arguments);
	};
	window.gtag("js", new Date());
	window.gtag("config", GA_ID);
}

function stopAnalytics() {
	window[`ga-disable-${GA_ID}`] = true;
	// Analytics sets its cookies on the widest domain it can, so try each
	// parent domain. The browser ignores the ones that don't apply.
	const parts = location.hostname.split(".");
	const domains = parts.map((_, i) => `; domain=${parts.slice(i).join(".")}`);
	for (const cookie of document.cookie.split(";")) {
		const name = cookie.split("=")[0].trim();
		if (!name.startsWith("_ga")) continue;
		for (const domain of ["", ...domains]) document.cookie = `${name}=; Max-Age=0; path=/${domain}`;
	}
}

/* --- 2. The question ----------------------------------------- */
const ask = document.getElementById("dd-ask");
const again = document.getElementById("dd-cookies");
let opened = false; // by the button in the footer

function follow(answer) {
	if (answer === "granted") startAnalytics();
	if (answer === "denied") stopAnalytics();
	ask.hidden = Boolean(answer);
}

ask.addEventListener("click", (e) => {
	const answer = e.target.closest("[data-dd-answer]")?.dataset.ddAnswer;
	if (!answer) return;
	ddStore.set("analyticsConsent", answer);
	follow(answer);
	// The pressed button is gone. Without a new place for the focus, a
	// keyboard user would start from the top again: back to the button that
	// opened the question, or on to the page itself.
	(opened ? again : document.getElementById("dd-main")).focus({ preventScroll: true });
	opened = false;
});

again.addEventListener("click", () => {
	opened = true;
	ask.hidden = false;
	ask.querySelector("[data-dd-answer]").focus();
});

follow(ddStore.get("analyticsConsent"));

/* --- 3. Answered somewhere else ------------------------------
 *  Chrome's Back button brings a page back as it was left, without running
 *  its scripts again (`pageshow` with `persisted`), and `storage` comes
 *  when ANOTHER tab saved something. */
addEventListener("pageshow", (e) => e.persisted && follow(ddStore.get("analyticsConsent")));
addEventListener("storage", (e) => e.key === "analyticsConsent" && follow(e.newValue));
