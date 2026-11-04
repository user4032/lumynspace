import { execFileSync } from "node:child_process"
import { createHash } from "node:crypto"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import { resolve, join } from "node:path"

if (execFileSync("git", ["status", "--porcelain"], { encoding: "utf8" }).trim()) throw new Error("Commit reviewed source before packaging a release")
const release = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim()
const files = execFileSync("git", ["ls-tree", "-r", "--name-only", "HEAD"], { encoding: "utf8" }).split("\n")
if (files.some(path => /(^|\/)\.env(?!\.example$)/.test(path) || /\.(key|pem)$/.test(path))) throw new Error("Release contains a secret file")
const output = resolve(process.argv[2] ?? ".releases")
await mkdir(output, { recursive: true })
const archive = join(output, `lumyn-release-${release}.tar.gz`)
execFileSync("git", ["archive", "--format=tar.gz", "-o", archive, "HEAD"])
const sha256 = createHash("sha256").update(await readFile(archive)).digest("hex")
await writeFile(`${archive}.json`, JSON.stringify({ release, sha256, createdAt: new Date().toISOString() }, null, 2) + "\n")
console.log(JSON.stringify({ release, sha256, archive }))
