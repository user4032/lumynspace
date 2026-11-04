import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { pathToFileURL } from "node:url"

export function verifyActionContinuity(previous, candidate) {
  // Compare secrets in memory; never include their values in assertions or logs.
  assert.ok(previous.encryptionKey === candidate.encryptionKey, "Server Actions encryption key changed")
  for (const name of ["saveUpdate", "deleteUpdate"]) {
    const ids = manifest => Object.entries(manifest.node).filter(([, action]) => action.exportedName === name).map(([id]) => id).sort()
    const oldIds = ids(previous), newIds = ids(candidate)
    assert.ok(oldIds.length && newIds.length, `${name} action missing`)
    assert.ok(JSON.stringify(oldIds) === JSON.stringify(newIds), `${name} changed its action identity`)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [oldPath, newPath] = process.argv.slice(2)
  const [previous, candidate] = await Promise.all([oldPath, newPath].map(async path => JSON.parse(await readFile(path, "utf8"))))
  verifyActionContinuity(previous, candidate)
  console.log(JSON.stringify({ event: "action_continuity_verified", actions: ["saveUpdate", "deleteUpdate"] }))
}
