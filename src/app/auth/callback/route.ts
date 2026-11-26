import { NextResponse, type NextRequest } from "next/server"
import { getSupabaseServerClient } from "@/lib/supabase/server"
import { safeReturnPath } from "@/lib/auth-assurance"
import { signupReturnPath } from "@/lib/onboarding"
import {desktopCallbackUrl} from "@/lib/desktop-auth"

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  if(searchParams.has("desktop_port")||searchParams.has("desktop_state")){
    const callback=desktopCallbackUrl(searchParams)
    if(!callback)return NextResponse.json({error:"invalid_desktop_callback"},{status:400,headers:{"Cache-Control":"no-store"}})
    const response=NextResponse.redirect(callback,303)
    response.headers.set("Cache-Control","no-store");response.headers.set("Referrer-Policy","no-referrer")
    return response
  }
  const fwdHost = request.headers.get("x-forwarded-host") ?? request.headers.get("host")
  const fwdProto = request.headers.get("x-forwarded-proto") ?? "https"
  const origin =
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
    (fwdHost ? `${fwdProto}://${fwdHost}` : new URL(request.url).origin)
  const code = searchParams.get("code")
  const tokenHash = searchParams.get("token_hash")
  const type = searchParams.get("type")
  const nextParam = searchParams.get("next")
  const next = type === "signup" ? signupReturnPath(nextParam) : safeReturnPath(nextParam ?? "/")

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
