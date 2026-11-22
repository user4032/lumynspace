import assert from "node:assert/strict"
import { execFileSync, spawnSync } from "node:child_process"
import { realpathSync, accessSync, constants } from "node:fs"

assert.equal(process.platform, "linux", "Install the publication worker on the Linux app server")
assert.equal(realpathSync(process.cwd()), "/home/ubuntu/lumyn", "Install from the active Lumyn release")
accessSync("/usr/bin/flock", constants.X_OK)
const quote = value => "'" + value.replaceAll("'", "'\\''") + "'"
const marker = "# lumyn-publications"
let previous = ""
try { previous = execFileSync("crontab", ["-l"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }) }
catch (error) { if (error.status !== 1 || !String(error.stderr).includes("no crontab")) throw new Error("Cannot read existing crontab") }
const lines = previous.split("\n").filter(line => !line.trimEnd().endsWith(marker))
while (lines.at(-1) === "") lines.pop()
const command = `cd /home/ubuntu/lumyn && ${quote(process.execPath)} --env-file=.env --env-file=.env.production scripts/publication-worker.mjs`
lines.push(`* * * * * /usr/bin/flock -n /home/ubuntu/.lumyn-publications.lock /bin/bash -lc ${quote(command)} >> /home/ubuntu/lumyn-publications.log 2>&1 ${marker}`)
execFileSync("crontab", ["-"], { input: lines.join("\n") + "\n", stdio: ["pipe", "ignore", "pipe"] })
const verified = execFileSync("crontab", ["-l"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] })
assert.equal(verified.split("\n").filter(line => line.trimEnd().endsWith(marker)).length, 1)
console.log(JSON.stringify({ event: "publication_cron_installed", intervalSeconds: 60, existingJobsPreserved: true }))
const result = spawnSync(process.execPath, ["--env-file=.env", "--env-file=.env.production", "scripts/publication-worker.mjs"], { stdio: "inherit", timeout: 100000 })
if (result.status !== 0) process.exitCode = 1
