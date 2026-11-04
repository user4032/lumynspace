import { connection } from "next/server"

export async function GET() {
  await connection()
  return Response.json({ status: "ok", release: process.env.LUMYN_RELEASE ?? "development" }, { headers: { "Cache-Control": "no-store" } })
}
