/*
 * ============================================================
 *  A PRETEND DEPLOY  —  tests/deploy-project.mjs   (helper, not a test)
 * ============================================================
 *  The deploy scripts run in a throw-away project in _temp/, with their own
 *  .env (a server that doesn't exist, a key that is none) and pretend
 *  versions of lftp, sftp and sleep first on PATH. Those only write down
 *  what they were asked to do. The real .env and the real tools are never
 *  used: the first test in deploy-batch.test.mjs proves it.
 *
 *    const p = project(t);
 *    p.node("scripts/deploy-batch.mjs");       → { status, stdout, stderr }
 *    p.bash("bash deploy.sh _site");           the same, in Git Bash
 *    p.calls()                                 → ["sftp 1-files.batch", "sleep 120", …]
 * ============================================================
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { ROOT } from "./helpers.mjs";

// Git Bash, found through git itself. A bare "bash" started from Windows can be
// the one that belongs to WSL, which is a different system.
function bashPath() {
	if (process.platform !== "win32") return "bash";
	const exec = execFileSync("git", ["--exec-path"], { encoding: "utf8" }).trim();
	return path.join(exec, "..", "..", "..", "bin", "bash.exe");
}

// What a running `npm run watch` does in the middle of a deploy: DURING_UPLOAD=1
// makes the first upload write a page again.
const WATCH = `if [ "\${DURING_UPLOAD:-}" = 1 ] && [ ! -e "$OUT/saved" ]; then touch "$OUT/saved"; echo '<p>newer</p>' > _site/index.html; fi`;

const TOOLS = {
	// sftp … -b _temp/deploy/1-files.batch user@host
	sftp: `while [ $# -gt 0 ]; do if [ "$1" = -b ]; then batch="$2"; fi; target="$1"; shift; done
name=$(basename "$batch"); echo "sftp $name" >> "$OUT/calls.txt"; cp "$batch" "$OUT/$name"; echo "$target" > "$OUT/target.txt"
${WATCH}
if [ "\${FAIL_ON:-}" = "$name" ]; then exit 1; fi`,
	// lftp gets its commands on stdin
	lftp: `n=$(ls "$OUT" | grep -c '^lftp-'); cat > "$OUT/lftp-$((n + 1)).txt"; echo "lftp $((n + 1))" >> "$OUT/calls.txt"
${WATCH}
if [ "\${FAIL_ON:-}" = "$((n + 1))" ]; then exit 1; fi`,
	// DURING_WAIT is a command that runs while the deploy waits.
	sleep: `echo "sleep $1" >> "$OUT/calls.txt"; if [ -n "\${DURING_WAIT:-}" ]; then cmd="$DURING_WAIT"; unset DURING_WAIT; eval "$cmd"; fi`,
};

// The check at the end of a deploy, without a live site: CHECK_EXIT is its answer.
const CHECK = `import fs from "node:fs";
fs.appendFileSync(process.env.OUT + "/calls.txt", "check " + process.argv.slice(2).join(" ") + "\\n");
process.exitCode = Number(process.env.CHECK_EXIT || 0);
`;

const PAGES = {
	"index.html": "<p>home</p>",
	"about/index.html": "<p>about</p>",
	".htaccess": "# rules",
	"assets/js/a.js": "// a",
	"assets/css/s.css": "/* s */",
	"google1.html": "a file the server owns",
};

export function project(t, { folder = "_site", files = PAGES, deploySh = (text) => text } = {}) {
	fs.mkdirSync(path.join(ROOT, "_temp"), { recursive: true });
	const base = fs.mkdtempSync(path.join(ROOT, "_temp", "test-deploy-"));
	t.after(() => fs.rmSync(base, { recursive: true, force: true }));
	const [dir, bin, out] = ["project", "bin", "out"].map((name) => path.join(base, name));
	const write = (file, text) => {
		fs.mkdirSync(path.dirname(file), { recursive: true });
		fs.writeFileSync(file, text, { mode: 0o755 });
	};

	fs.mkdirSync(out, { recursive: true });
	for (const [name, text] of Object.entries(TOOLS)) write(path.join(bin, name), `#!/usr/bin/env bash\n${text}\n`);
	for (const file of ["scripts/deploy-batch.mjs", "scripts/site-data.js"]) write(path.join(dir, file), fs.readFileSync(path.join(ROOT, file)));
	write(path.join(dir, "deploy.sh"), deploySh(fs.readFileSync(path.join(ROOT, "deploy.sh"), "utf8").replaceAll("\r\n", "\n")));
	write(path.join(dir, "scripts/check-upload.mjs"), CHECK);
	write(path.join(dir, "src/_data/site.json"), JSON.stringify({ url: "https://probe.test", footer: { copyrightName: "Test" } }));
	write(path.join(dir, "no-key"), "not a key\n");
	write(path.join(dir, ".env"), "DEPLOY_HOST=deploy-test.invalid\nDEPLOY_USER=tester\nDEPLOY_REMOTE=/srv/www/tester/probe.test\nDEPLOY_KEY=no-key\n");
	for (const [name, text] of Object.entries(files)) write(path.join(dir, folder, name), text);

	const env = (extra) => {
		const all = { ...process.env, OUT: out.replaceAll("\\", "/"), BIN: bin, ...extra };
		// `npm test --dry-run` or a DRY_RUN of your own must not decide what is tested.
		for (const key of ["DRY_RUN", "npm_config_dry_run"]) if (!(key in extra)) delete all[key];
		return all;
	};
	const run = (command, args, extra) => spawnSync(command, args, { cwd: dir, env: env(extra), encoding: "utf8", timeout: 30000 });
	return {
		dir,
		read: (file) => fs.readFileSync(path.join(dir, file), "utf8"),
		exists: (file) => fs.existsSync(path.join(dir, file)),
		write: (file, text) => write(path.join(dir, file), text),
		node: (script, ...args) => run(process.execPath, [script, ...args], {}),
		// PATH is set INSIDE bash: Git's launcher puts its own folders in front of the PATH it was given.
		bash: (command, extra = {}) =>
			run(bashPath(), ["-c", `if command -v cygpath >/dev/null 2>&1; then BIN=$(cygpath -u "$BIN"); fi; PATH="$BIN:$PATH"; ${command}`], extra),
		calls: () => (fs.existsSync(path.join(out, "calls.txt")) ? fs.readFileSync(path.join(out, "calls.txt"), "utf8").trim().split("\n") : []),
		sent: (name) => fs.readFileSync(path.join(out, name), "utf8"),
	};
}
