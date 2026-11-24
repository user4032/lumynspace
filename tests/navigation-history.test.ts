import test from "node:test"
import assert from "node:assert/strict"
import { backDistance, readBackTrail } from "../src/lib/navigation-history"

test("Back skips consecutive update articles and pages without leaving the known local history", () => {
  assert.equal(backDistance(["/fear", "/updates", "/updates?page=2", "/updates/article"]), 4)
  assert.equal(backDistance(["/fear", "/settings"]), 1)
  assert.equal(backDistance(["/updates", "/updates/article"]), null)
  assert.equal(backDistance([]), null)
  assert.equal(backDistance(["/updates-old"]), 1)
  for (const unsafe of [["//external.test"], ["https://external.test"], ["/\\external.test"], ["/safe", null]]) assert.deepEqual(readBackTrail(unsafe), [])
})
