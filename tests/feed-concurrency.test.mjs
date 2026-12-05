import test from "node:test"
import assert from "node:assert/strict"
import Module from "node:module"

test("feed starts independent activity queries before waiting for the primary response", async () => {
  const original = Module._load
  const started = []
  let finishPrimary
  let primary
  const client = {
    auth: { async getUser() { started.push("user"); return { data: { user: { id: "viewer" } } } } },
    rpc(name) { started.push(name); return primary },
    from(table) {
      const query = new Proxy({}, { get(_target, property) {
        if (property === "then") return (resolve, reject) => { started.push(table); return Promise.resolve({ data: [], error: null }).then(resolve, reject) }
        return () => query
      } })
      return query
    },
  }
  try {
    Module._load = function(request, parent, isMain) {
      if (request.replaceAll("\\", "/").endsWith("/supabase/client")) return { getSupabaseBrowserClient: () => client }
      return original.call(this, request, parent, isMain)
    }
    const { fetchFeedPage } = await import("../src/lib/feed.ts")
    const query = { cursor: 0, prefs: {}, exclude: [], hiddenAuthors: [] }
    for (const tab of ["for-you", "following"]) {
      started.length = 0
      primary = new Promise(resolve => { finishPrimary = resolve })
      // Each path must start its independent requests while its main feed RPC is pending.
      const pending = fetchFeedPage(tab, query)
      await new Promise(resolve => setImmediate(resolve))
      assert.ok(started.includes(tab === "for-you" ? "for_you_feed" : "following_feed"))
      assert.ok(started.includes("follows"), "follow activity is not held behind the primary feed RPC")
      if (tab === "following") assert.ok(started.includes("project_follows"))
      finishPrimary({ data: [], error: null })
      assert.deepEqual((await pending).posts, [])
    }
  } finally { Module._load = original }
})
