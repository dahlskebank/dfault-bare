// npm run compare: which shared files differ from dfault-boilerplate?
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { ROOT } from "./helpers.mjs";
import { SHARED, BY_HAND, compareShared } from "../scripts/compare-shared.mjs";

const [file, other] = SHARED;

// Two throw-away folders with the given files in them.
function folders(t, here, there) {
	const root = fs.mkdtempSync(path.join(os.tmpdir(), "dd-compare-"));
	t.after(() => fs.rmSync(root, { recursive: true, force: true }));
	return [here, there].map((files, i) => {
		const dir = path.join(root, i ? "there" : "here");
		fs.mkdirSync(dir);
		for (const [name, text] of Object.entries(files)) {
			fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
			fs.writeFileSync(path.join(dir, name), text);
		}
		return dir;
	});
}
const status = (dirs, name = file) => compareShared(...dirs).find((r) => r.file === name).status;
const run = (...args) => spawnSync(process.execPath, [path.join(ROOT, "scripts/compare-shared.mjs"), ...args], { encoding: "utf8" });

test("the same, different, or missing on one side", (t) => {
	assert.equal(status(folders(t, { [file]: "a\n" }, { [file]: "a\n" })), "same");
	assert.equal(status(folders(t, { [file]: "a\n" }, { [file]: "b\n" })), "differs");
	assert.equal(status(folders(t, {}, { [file]: "a\n" })), "missing here");
	assert.equal(status(folders(t, { [file]: "a\n" }, {})), "missing there");
	assert.equal(compareShared(...folders(t, {}, {})).length, SHARED.length, "every shared file is in the answer");
});

test("Windows and Linux line endings count as the same", (t) => {
	assert.equal(status(folders(t, { [other]: "a\r\nb\r\n" }, { [other]: "a\nb\n" }), other), "same");
});

test("the lists: every shared file exists here, and the script is one of them", () => {
	for (const f of [...SHARED, ...BY_HAND]) assert.ok(fs.existsSync(path.join(ROOT, f)), f);
	assert.ok(SHARED.includes("scripts/compare-shared.mjs"));
	assert.ok(SHARED.includes("src/assets/css/scrollbar.css"));
	for (const f of BY_HAND) assert.ok(!SHARED.includes(f), f);
});

test("a difference is information, not an error", (t) => {
	const [, there] = folders(t, {}, { [file]: "something else\n" });
	const { status: code, stdout } = run(there);
	assert.equal(code, 0);
	assert.match(stdout, new RegExp(`differs +${file.replaceAll(".", "\\.")}`));
	assert.match(stdout, /git diff --no-index/);
	for (const f of BY_HAND) assert.ok(stdout.includes(f), f);
});

test("no such folder: says so and stops", () => {
	const { status: code, stderr } = run("no/such/folder");
	assert.equal(code, 1);
	assert.match(stderr, /no\/such\/folder|no\\such\\folder/);
});
