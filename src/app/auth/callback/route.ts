import { NextResponse, type NextRequest } from "next/server"
import { getSupabaseServerClient } from "@/lib/supabase/server"
import { safeReturnPath } from "@/lib/auth-assurance"

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const fwdHost = request.headers.get("x-forwarded-host") ?? request.headers.get("host")
  const fwdProto = request.headers.get("x-forwarded-proto") ?? "https"
  const origin =
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
    (fwdHost ? `${fwdProto}://${fwdHost}` : new URL(request.url).origin)
  const code = searchParams.get("code")
  const tokenHash = searchParams.get("token_hash")
  const type = searchParams.get("type")
  const nextParam = searchParams.get("next") ?? (type === "signup" ? "/onboarding" : "/")
  const next = safeReturnPath(nextParam)

  const supabase = await getSupabaseServerClient({ allowPendingMfa: true })
  if (supabase) {
    if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code)
      if (!error) return NextResponse.redirect(`${origin}${next}`)
    }
    if (tokenHash && (type === "signup" || type === "recovery" || type === "magiclink" || type === "invite")) {
      const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash })
      if (!error) return NextResponse.redirect(`${origin}${next}`)
    }
  }
  return NextResponse.redirect(`${origin}/login?error=auth`)
}
