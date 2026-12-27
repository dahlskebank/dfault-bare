// npm run deploy: deploy.sh with lftp. The pages go last here too.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { project } from "./deploy-project.mjs";

const DEPLOY = "bash deploy.sh _site";

test("files first, then the wait, then the full mirror, then the check", (t) => {
	const p = project(t);
	const run = p.bash(DEPLOY);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(p.calls(), ["lftp 1", "sleep 120", "lftp 2", "sleep 10", "check _site"]);

	const [files, full] = [p.sent("lftp-1.txt"), p.sent("lftp-2.txt")];
	// Without --delete: a file that is leaving stays until the pages that use it are gone.
	assert.match(files, /^mirror --reverse /m);
	assert.doesNotMatch(files, /--delete/);
	for (const pattern of ["*.html", "*.php"]) {
		assert.ok(files.includes(`--exclude-glob '${pattern}'`), `${pattern} waits`);
		assert.ok(!full.includes(`--exclude-glob '${pattern}'`), `${pattern} goes up in the end`);
	}
	assert.ok(!files.includes("'.htaccess'"), "the rules that protect a folder don't wait");
	assert.match(full, /^mirror --reverse --delete /m);
	for (const text of [files, full]) {
		assert.ok(text.includes("--exclude-glob '.htpasswd*'"), "the server's own files are left alone both times");
		assert.ok(text.includes("open -u tester, sftp://deploy-test.invalid;"), "an empty password, so lftp doesn't ask");
		assert.ok(text.includes('"_site" "/srv/www/tester/probe.test";'));
	}
});

for (const [name, command, env] of [
	["DRY_RUN=1", DEPLOY, { DRY_RUN: "1" }],
	["--dry-run", `${DEPLOY} --dry-run`, {}],
	["npm run deploy --dry-run", DEPLOY, { npm_config_dry_run: "true" }],
]) {
	test(`a preview (${name}) is one dry run and nothing else`, (t) => {
		const p = project(t);
		const run = p.bash(command, env);
		assert.equal(run.status, 0, run.stderr);
		assert.deepEqual(p.calls(), ["lftp 1"]);
		assert.match(p.sent("lftp-1.txt"), /^mirror --reverse --delete .*--dry-run/m);
	});
}

test("a page saved during the wait stops the deploy before the pages", (t) => {
	const p = project(t);
	const run = p.bash(DEPLOY, { DURING_UPLOAD: "1" });
	assert.notEqual(run.status, 0);
	assert.deepEqual(p.calls(), ["lftp 1", "sleep 120"]);
	assert.match(run.stderr, /_site\/index\.html/, "names the file");
});

test("a failed upload stops everything after it", (t) => {
	const p = project(t);
	assert.notEqual(p.bash(DEPLOY, { FAIL_ON: "1" }).status, 0);
	assert.deepEqual(p.calls(), ["lftp 1"]);
});

test("a failed upload of the pages is a failed deploy", (t) => {
	const p = project(t);
	assert.notEqual(p.bash(DEPLOY, { FAIL_ON: "2" }).status, 0);
	assert.deepEqual(p.calls(), ["lftp 1", "sleep 120", "lftp 2"]);
});

test("a build and a second deploy during the wait don't get the first one's pages up early", (t) => {
	const p = project(t);
	const second = `echo '<p>newer</p>' > _site/index.html; bash deploy.sh _site > /dev/null 2>&1`;
	assert.notEqual(p.bash(DEPLOY, { DURING_WAIT: second }).status, 0);
	// lftp 2, sleep, lftp 3 and the check belong to the second deploy. The first stops.
	assert.deepEqual(p.calls(), ["lftp 1", "sleep 120", "lftp 2", "sleep 120", "lftp 3", "sleep 10", "check _site"]);
});

test("without the check script it stops before anything is uploaded", (t) => {
	const p = project(t);
	fs.rmSync(path.join(p.dir, "scripts/check-upload.mjs"));
	const run = p.bash(DEPLOY);
	assert.notEqual(run.status, 0);
	assert.deepEqual(p.calls(), []);
	assert.match(run.stderr, /check-upload\.mjs/);
});

test("a file dated in the future is named, instead of blaming npm run watch", (t) => {
	const p = project(t);
	const later = new Date(Date.now() + 864e5);
	fs.utimesSync(path.join(p.dir, "_site/assets/js/a.js"), later, later);
	const run = p.bash(DEPLOY);
	assert.notEqual(run.status, 0);
	assert.deepEqual(p.calls(), []);
	assert.match(run.stderr, /assets\/js\/a\.js.*future/);
});

test("wrong files on the live site fail the deploy, a site it can't reach doesn't", (t) => {
	const p = project(t);
	assert.notEqual(p.bash(DEPLOY, { CHECK_EXIT: "1" }).status, 0);
	const unchecked = p.bash(DEPLOY, { CHECK_EXIT: "2" });
	assert.equal(unchecked.status, 0);
	assert.match(unchecked.stdout, /not checked/i);
});

test("deploy:batch understands this deploy.sh", (t) => {
	const made = project(t).node("scripts/deploy-batch.mjs");
	assert.equal(made.status, 0, made.stderr);
});
