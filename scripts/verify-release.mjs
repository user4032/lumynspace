import assert from "node:assert/strict"
import { pathToFileURL } from "node:url"
import {readFileSync} from "node:fs"
import {createHash} from "node:crypto"
const desktopRelease=JSON.parse(readFileSync(new URL("../desktop/release.json",import.meta.url),"utf8"))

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
  const desktopEntry = await fetch(new URL("/",origin),{redirect:"manual",headers:{"User-Agent":`LumynDesktop/${desktopRelease.version}`},signal:AbortSignal.timeout(20000)})
  assert.ok([302,303,307,308].includes(desktopEntry.status) && new URL(desktopEntry.headers.get("location"),origin).pathname === "/login","desktop guests open login directly")
  await desktopEntry.body?.cancel()
  const browserEntry = await fetch(new URL("/",origin),{redirect:"manual",headers:{"User-Agent":"Mozilla/5.0"},signal:AbortSignal.timeout(20000)})
  assert.ok([302,303,307,308].includes(browserEntry.status) && new URL(browserEntry.headers.get("location"),origin).pathname === "/welcome","browser guests keep welcome")
  await browserEntry.body?.cancel()
  for (const path of ["/welcome", "/download", "/demo", "/updates", "/login", "/auth/mfa", "/auth/complete", "/auth/device", "/about", "/guidelines", "/terms", "/privacy", "/contact"]) {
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
    if (path === "/contact") assert.ok(text.includes("Написати в підтримку") && text.includes('id="support"'), "support form renders")
  }
  const installer=await fetch(new URL(`/api/download/windows?v=${desktopRelease.version}`,origin),{method:"HEAD",signal:AbortSignal.timeout(20000)})
  assert.equal(installer.status,200,"Windows installer available")
  assert.equal(installer.headers.get("x-installer-size"),String(desktopRelease.size),"pinned installer size")
  if(installer.headers.has("content-length"))assert.equal(installer.headers.get("content-length"),String(desktopRelease.size),"installer transport size")
  assert.equal(installer.headers.get("etag"),`"${desktopRelease.sha256}"`,"installer checksum")
  const download=await read(`/api/download/windows?v=${desktopRelease.version}`)
  assert.equal(download.status,200,"full installer download")
  assert.equal(download.headers.get("content-disposition"),`attachment; filename="${desktopRelease.filename}"`,"installer filename")
  const bytes=new Uint8Array(await download.arrayBuffer())
  assert.equal(bytes.byteLength,desktopRelease.size,"actual installer byte length")
  assert.equal(createHash("sha256").update(bytes).digest("hex"),desktopRelease.sha256,"actual installer byte checksum")
  const invalidQr=await fetch(new URL("/api/auth/device-link",origin),{method:"POST",headers:{"Content-Type":"application/json",Origin:new URL(process.env.NEXT_PUBLIC_SITE_URL||"https://lumyn.space").origin},body:'{"action":"poll"}',signal:AbortSignal.timeout(20000)})
  assert.equal(invalidQr.status,400,"malformed QR requests cannot issue a token")
  await invalidQr.body?.cancel()
  const support = await fetch(new URL("/api/support", origin), { method: "POST", headers: { "Content-Type": "application/json", Origin: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://lumyn.space").origin }, body: "{}", signal: AbortSignal.timeout(20000) })
  assert.equal(support.status, 400, "support rejects invalid input without sending mail")
  await support.body?.cancel()
  if (new URL(origin).protocol === "https:") {
    const upload = new FormData()
    for (const name of ["probe-one.png", "probe-two.png"]) upload.append("files", new Blob([new Uint8Array(6 * 1024 * 1024)], { type: "image/png" }), name)
    upload.append("company", "deployment-honeypot-probe")
    const media = await fetch(new URL("/api/support", origin), { method: "POST", headers: { Origin: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://lumyn.space").origin }, body: upload, signal: AbortSignal.timeout(30000) })
    assert.equal(media.status, 200, "12 MiB multipart body reaches support intact; honeypot prevents mail")
    assert.equal((await media.json()).ok, true)
  }
  const telegram = await read("/telegram-logo.jpg")
  assert.equal(telegram.status, 200, "Telegram asset available")
  await telegram.body?.cancel()
  for (const path of ["/admin", "/admin/updates", "/admin/users", "/admin/reports", "/admin/accessories", "/admin/support", "/admin/support/00000000-0000-4000-8000-000000000001", "/admin/unknown"]) {
    const admin = await read(path)
    assert.equal(admin.status, 404, `${path}: generic 404 before rendering for guests`)
    assert.equal(admin.headers.get("location"), null, "admin routes do not disclose a login redirect")
    assert.match(admin.headers.get("cache-control"), /no-store/, "admin denials cannot be cached")
    const adminBody = await admin.text()
    assert.ok(adminBody.includes("Сторінку не знайдено") && adminBody.includes("Можливо, її видалили або посилання містить помилку."), "admin denial uses the standard not-found copy")
  }
  for (const path of ["/projects", "/projects/new", "/settings/reports", "/settings/devices", "/settings/storage"]) {
    const response = await read(path)
    assert.ok([302,303,307,308].includes(response.status) && response.headers.get("location")?.includes("/login"), `${path}: requires authentication`)
    await response.body?.cancel()
  }
  for (const path of ["/sw.js", "/media-cache-core.mjs"]) {
    const response = await read(path)
    assert.equal(response.status, 200, `${path}: worker module available`)
    assert.match(response.headers.get("content-type") || "", /javascript/, `${path}: executable MIME`)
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
