// npm run deploy:batch: the upload without lftp. The pages go last.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { project } from "./deploy-project.mjs";

const BATCH = "scripts/deploy-batch.mjs";
const UPLOAD = "bash _temp/deploy/upload.sh";
const puts = (text) => [...text.matchAll(/^put "([^"]+)"/gm)].map((m) => m[1]).sort();
const batches = (p) => (p.exists("_temp/deploy") ? fs.readdirSync(path.join(p.dir, "_temp/deploy")) : []);

test("these tests never reach the real lftp, sftp or sleep", (t) => {
	const { stdout } = project(t).bash("command -v lftp sftp sleep");
	const found = stdout.trim().split("\n");
	assert.equal(found.length, 3);
	for (const tool of found) assert.match(tool, /\/_temp\/test-deploy-\w+\/bin\//);
});

test("files first, then the wait, then the pages, then the check", (t) => {
	const p = project(t);
	const made = p.node(BATCH);
	assert.equal(made.status, 0, made.stderr);
	assert.deepEqual(p.calls(), [], "making the batches uploads nothing");
	assert.ok(made.stdout.includes(UPLOAD), "says what to run");

	const up = p.bash(UPLOAD);
	assert.equal(up.status, 0, up.stderr);
	assert.deepEqual(p.calls(), ["sftp 1-files.batch", "sleep 120", "sftp 2-pages.batch", "sleep 10", "check _site"]);
	assert.deepEqual(puts(p.sent("1-files.batch")), ["_site/.htaccess", "_site/assets/css/s.css", "_site/assets/js/a.js"]);
	assert.deepEqual(puts(p.sent("2-pages.batch")), ["_site/about/index.html", "_site/index.html"]);
	assert.match(p.sent("1-files.batch"), /-mkdir "[^"]*\/about"/, "folders exist before anything goes into them");
	assert.equal(p.sent("target.txt").trim(), "tester@deploy-test.invalid");
});

// A service worker goes last too, and the check asks for it: not in the seconds
// when the host may still have its old size.
test("a script that goes up last gets a moment before it is checked", (t) => {
	const p = project(t, {
		files: { "index.html": "", "app.js": "", "sw.js": "" },
		deploySh: (text) => text.replace(/^UPLOAD_LAST=""$/m, `$&\nUPLOAD_LAST+=" --exclude-glob 'sw.js'"`).replace(/^CHECK_WAIT_SECONDS=.*$/m, "CHECK_WAIT_SECONDS=25"),
	});
	p.node(BATCH);
	assert.equal(p.bash(UPLOAD).status, 0);
	assert.deepEqual(puts(p.sent("2-pages.batch")), ["_site/index.html", "_site/sw.js"]);
	assert.deepEqual(p.calls().slice(-2), ["sleep 25", "check _site"]);
});

test("the server's own files are in neither upload", (t) => {
	const p = project(t);
	p.node(BATCH);
	assert.doesNotMatch(p.read("_temp/deploy/1-files.batch") + p.read("_temp/deploy/2-pages.batch"), /google1/);
});

// npm run watch is often on. One save during the wait, and new pages would go
// up with old files.
test("a page saved during the wait stops the upload before the pages", (t) => {
	const p = project(t);
	p.node(BATCH);
	const up = p.bash(UPLOAD, { DURING_UPLOAD: "1" });
	assert.notEqual(up.status, 0);
	assert.deepEqual(p.calls(), ["sftp 1-files.batch", "sleep 120"]);
	assert.match(up.stderr, /_site\/index\.html/, "names the file");
});

test("a build made after the batches isn't uploaded with them", (t) => {
	const p = project(t);
	p.node(BATCH);
	p.write("_site/new/index.html", "<p>new</p>");
	const up = p.bash(UPLOAD);
	assert.notEqual(up.status, 0);
	assert.match(up.stderr, /changed after the batches were made/);
	assert.deepEqual(p.calls(), []);
});

test("a failed upload stops everything after it", (t) => {
	const p = project(t);
	p.node(BATCH);
	assert.notEqual(p.bash(UPLOAD, { FAIL_ON: "1-files.batch" }).status, 0);
	assert.deepEqual(p.calls(), ["sftp 1-files.batch"]);
});

test("a failed upload of the pages is a failed upload", (t) => {
	const p = project(t);
	p.node(BATCH);
	assert.notEqual(p.bash(UPLOAD, { FAIL_ON: "2-pages.batch" }).status, 0);
	assert.deepEqual(p.calls(), ["sftp 1-files.batch", "sleep 120", "sftp 2-pages.batch"]);
});

// A folder's .htaccess may be what keeps strangers out of it.
test("the rules that protect a folder go up before what is in it", (t) => {
	const p = project(t, { files: { "index.html": "", "members/.htaccess": "Require all denied", "members/a-list.pdf": "" } });
	p.node(BATCH);
	const files = p.read("_temp/deploy/1-files.batch");
	assert.ok(files.includes("members/.htaccess"));
	assert.ok(files.indexOf("members/.htaccess") < files.indexOf("members/a-list.pdf"));
});

// Someone builds and makes new batches while the first upload waits. Its pages
// name files that the first upload never sent.
test("batches made again during the wait don't get into this upload", (t) => {
	const p = project(t);
	p.node(BATCH);
	const again = `echo '<script src="/new.js?v=1"></script>' > _site/index.html; echo > _site/new.js; "$NODE" ${BATCH} > /dev/null`;
	const up = p.bash(UPLOAD, { DURING_WAIT: again, NODE: process.execPath });
	assert.notEqual(up.status, 0);
	assert.deepEqual(p.calls(), ["sftp 1-files.batch", "sleep 120"]);
	assert.deepEqual(batches(p).filter((name) => /run/.test(name)), [], "cleans up after itself");
});

// deploy.sh promises that asking for a preview never uploads. So does this.
for (const [name, command, env] of [
	["DRY_RUN=1", UPLOAD, { DRY_RUN: "1" }],
	["--dry-run", `${UPLOAD} --dry-run`, {}],
	["npm's --dry-run", UPLOAD, { npm_config_dry_run: "true" }],
]) {
	test(`asking for a preview (${name}) uploads nothing`, (t) => {
		const p = project(t);
		p.node(BATCH);
		const up = p.bash(command, env);
		assert.notEqual(up.status, 0);
		assert.deepEqual(p.calls(), []);
	});
}

test("a file dated in the future is named, instead of blaming npm run watch", (t) => {
	const p = project(t);
	const later = new Date(Date.now() + 864e5);
	fs.utimesSync(path.join(p.dir, "_site/assets/js/a.js"), later, later);
	const made = p.node(BATCH);
	assert.equal(made.status, 1);
	assert.match(made.stderr, /assets\/js\/a\.js.*future/);
});

test("wrong files on the live site fail the upload, a site it can't reach doesn't", (t) => {
	const p = project(t);
	p.node(BATCH);
	assert.notEqual(p.bash(UPLOAD, { CHECK_EXIT: "1" }).status, 0);
	const unchecked = p.bash(UPLOAD, { CHECK_EXIT: "2" });
	assert.equal(unchecked.status, 0);
	assert.match(unchecked.stdout, /not checked/i);
});

test("a build in another folder is used all the way", (t) => {
	const p = project(t, { folder: "dist" });
	assert.equal(p.node(BATCH, "dist").status, 0);
	assert.equal(p.bash(UPLOAD).status, 0);
	assert.equal(p.calls().at(-1), "check dist");
	assert.ok(puts(p.sent("2-pages.batch")).includes("dist/index.html"));
});

test("what an earlier run left behind is gone, also when this one fails", (t) => {
	const p = project(t, { deploySh: (text) => text.replaceAll(/^UPLOAD_LAST.*\n/gm, "") });
	for (const old of ["deploy.batch", "1-files.batch", "2-pages.batch", "upload.sh"]) p.write(`_temp/deploy/${old}`, "old");
	const made = p.node(BATCH);
	assert.equal(made.status, 1);
	assert.match(made.stderr, /UPLOAD_LAST/);
	assert.deepEqual(batches(p), []);
});

test("a mirror line in deploy.sh that sends the pages early is refused", (t) => {
	const early = 'run_lftp "mirror --reverse $EXCLUDES \\"$LOCAL_DIR\\" \\"$DEPLOY_REMOTE\\";"\n';
	const made = project(t, { deploySh: (text) => text + early }).node(BATCH);
	assert.equal(made.status, 1);
	assert.match(made.stderr, /UPLOAD_LAST/);
});
