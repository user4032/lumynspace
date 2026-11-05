import { spawn } from "node:child_process"
import net from "node:net"
import { verifyRelease } from "./verify-release.mjs"
import nextEnv from "@next/env"
import assert from "node:assert/strict"

nextEnv.loadEnvConfig(process.cwd(), false)
assert.ok(["SMTP_HOST", "SMTP_USER", "SMTP_PASS", "SUPPORT_TO", "SUPABASE_SERVICE_ROLE_KEY"].every(name => process.env[name]?.trim()), "Support email and private storage configuration required")
assert.ok(process.env.RESEND_API_KEY?.trim() || process.env.SMTP_HOST === "smtp.resend.com", "Idempotent support replies require Resend")
assert.match(process.env.SUPPORT_TO, /^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/, "Support recipient required")
assert.ok(Number(process.env.SMTP_PORT ?? 587) > 0 && Number(process.env.SMTP_PORT ?? 587) < 65536, "Valid SMTP port required")
console.log(JSON.stringify({ event: "support_config_verified" }))

const port = 39073
const probe = net.createServer()
await new Promise((resolve, reject) => probe.once("error", reject).listen(port, "127.0.0.1", resolve))
await new Promise(resolve => probe.close(resolve))
const child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(port), "-H", "127.0.0.1"], { stdio: ["ignore", "inherit", "inherit"] })
try {
  let running = false
  for (let attempt = 0; attempt < 40; attempt++) {
    if (child.exitCode !== null) throw new Error("Candidate process stopped")
    try {
      const response = await fetch(`http://127.0.0.1:${port}/api/health`, { signal: AbortSignal.timeout(2000) })
      running = response.ok
      await response.body?.cancel()
      if (running) break
    } catch {   }
    await new Promise(resolve => setTimeout(resolve, 500))
  }
  if (!running) throw new Error("Candidate startup timed out")
  await verifyRelease(`http://127.0.0.1:${port}`, process.env.LUMYN_RELEASE)
} finally {
  child.kill("SIGTERM")
  const forced = setTimeout(() => child.kill("SIGKILL"), 10000)
  await new Promise(resolve => child.exitCode !== null ? resolve() : child.once("exit", resolve))
  clearTimeout(forced)
}
