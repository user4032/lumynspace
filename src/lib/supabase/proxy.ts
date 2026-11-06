import { NextResponse, type NextRequest } from "next/server"
import { createServerClient } from "@supabase/ssr"
import type { Database } from "@/types/database"
import { isSupabaseConfigured, SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/env"
import { sessionRevoked } from "@/lib/device-sessions"

const PUBLIC_PATHS = ["/robots.txt", "/sitemap.xml", "/manifest.webmanifest", "/login", "/auth", "/welcome", "/download", "/api", "/design", "/post", "/embed", "/terms", "/privacy", "/about", "/contact", "/guidelines", "/updates", "/demo"]

const CRAWLER_RE =
  /(telegrambot|discordbot|twitterbot|facebookexternalhit|facebot|slackbot|linkedinbot|pinterestbot|redditbot|applebot|googlebot|bingbot|yandexbot|duckduckbot|baiduspider|semrushbot|ahrefsbot|embedly|whatsapp|skypeuripreview|vkshare|mastodon|misskey|bluesky)/i

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request })
  if (!isSupabaseConfigured) return response

  const supabase = createServerClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        response = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        )
        Object.entries(headers ?? {}).forEach(([key, value]) =>
          response.headers.set(key, value)
        )
      },
    },
  })

  const { data } = await supabase.auth.getClaims()

  const path = request.nextUrl.pathname
  const desktopCallback=path==="/auth/callback"&&request.nextUrl.searchParams.has("desktop_port")
  if (data?.claims?.sub && !path.startsWith("/api/") && !desktopCallback) {
    const status = await supabase.rpc("my_session_status")
    if (status.data === false || sessionRevoked(status.error)) {
      await supabase.auth.signOut({ scope: "local" })
      const url = request.nextUrl.clone()
      url.pathname = "/login"; url.search = "?reason=session-ended"
      const redirect = NextResponse.redirect(url)
      response.cookies.getAll().forEach(cookie => redirect.cookies.set(cookie))
      return redirect
    }
  }
  const crawler = CRAWLER_RE.test(request.headers.get("user-agent") ?? "")
  if (!data?.claims?.sub && !crawler && !PUBLIC_PATHS.some((p) => path === p || path.startsWith(`${p}/`))) {
    const url = request.nextUrl.clone()
    if (path === "/") {
      url.pathname = /\bLumynDesktop\/\d+\.\d+\.\d+\b/.test(request.headers.get("user-agent") ?? "") ? "/login" : "/welcome"
      url.search = ""
    } else {
      url.pathname = "/login"
      url.search = `?next=${encodeURIComponent(path + request.nextUrl.search)}`
    }
    const redirect = NextResponse.redirect(url)
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c))
    return redirect
  }

  return response
}
