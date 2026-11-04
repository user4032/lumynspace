import assert from "node:assert/strict"
import { pathToFileURL } from "node:url"

export async function verifyRelease(origin, release) {
  async function read(path) {
    return fetch(new URL(path, origin), { redirect: "manual", signal: AbortSignal.timeout(20000), headers: { "Cache-Control": "no-cache" } })
  }
  const health = await read("/api/health")
  assert.equal(health.status, 200, "liveness")
  assert.equal((await health.json()).release, release, "exact release")
  assert.equal(health.headers.get("x-powered-by"), null)
  assert.equal(health.headers.get("x-content-type-options"), "nosniff")
  const ready = await read("/api/health/ready")
  assert.equal(ready.status, 200, "database readiness")
  await ready.body?.cancel()
  for (const path of ["/welcome", "/demo", "/updates", "/login", "/auth/mfa", "/about", "/guidelines"]) {
    const response = await read(path)
    assert.equal(response.status, 200, path)
    const text = await response.text()
    assert.ok(text.includes(`data-dpl-id="${release}"`), `${path}: deployment identity for stale-tab protection`)
    assert.ok(!text.includes('id="__next_error__"'), `${path}: SSR error`)
    if (path === "/updates") {
      assert.ok(text.includes("Стаємо кращими разом."))
      assert.ok(!text.includes("Не вдалося завантажити оновлення."))
    }
    if (path === "/welcome") assert.ok(text.includes('href="/demo"'))
  }
  const admin = await read("/admin/updates")
  assert.ok([302, 303, 307, 308].includes(admin.status) && admin.headers.get("location")?.includes("/login"), "admin requires authentication")
  await admin.body?.cancel()
  for (const path of ["/projects", "/projects/new", "/settings/reports"]) {
    const response = await read(path)
    assert.ok([302,303,307,308].includes(response.status) && response.headers.get("location")?.includes("/login"), `${path}: requires authentication`)
    await response.body?.cancel()
  }
  const invalid = await read("/api/media/post-media/invalid/image.jpg")
  assert.equal(invalid.status, 404, "invalid media paths rejected")
  await invalid.body?.cancel()
  console.log(JSON.stringify({ event: "release_verified", origin, release }))
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [origin, release] = process.argv.slice(2)
  if (!origin || !/^[0-9a-f]{40}$/.test(release ?? "")) throw new Error("Usage: node scripts/verify-release.mjs <origin> <git-sha>")
  await verifyRelease(origin, release)
}
