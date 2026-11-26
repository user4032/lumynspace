import { NextResponse, type NextRequest } from "next/server"
import { createServerClient } from "@supabase/ssr"
import type { Database } from "@/types/database"
import { isSupabaseConfigured, SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/env"
import { sessionRevoked } from "@/lib/device-sessions"
import { isOnboardingExitPath, isPublicAssetOrApi, onboardingGuardRedirect } from "@/lib/onboarding"

// The rewrite may pass through the proxy again in a production build.
const missingPagePath = "/404/not-found"

const PUBLIC_PATHS = ["/robots.txt", "/sitemap.xml", "/manifest.webmanifest", "/login", "/auth", "/welcome", "/download", "/api", "/design", "/post", "/embed", "/terms", "/privacy", "/about", "/contact", "/support", "/guidelines", "/updates", "/demo"]

function redirectTo(request: NextRequest, response: NextResponse, path: string, search = "") {
  const url = request.nextUrl.clone()
  url.pathname = path
  url.search = search
  url.hash = ""
  const redirect = NextResponse.redirect(url)
  response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie))
  return redirect
}

function adminNotFound(request: NextRequest, response: NextResponse) {
  // TLS terminates at the reverse proxy; the rewrite must stay on the internal HTTP listener.
  const rewriteTarget = new URL(missingPagePath, `http://${request.nextUrl.host}`)
  const missing = NextResponse.rewrite(rewriteTarget, { status: 404 })
  missing.headers.set("Cache-Control", "private, no-store")
  missing.headers.set("X-Robots-Tag", "noindex, nofollow")
  response.cookies.getAll().forEach(cookie => missing.cookies.set(cookie))
  return missing
}

const CRAWLER_RE =
  /(telegrambot|discordbot|twitterbot|facebookexternalhit|facebot|slackbot|linkedinbot|pinterestbot|redditbot|applebot|googlebot|bingbot|yandexbot|duckduckbot|baiduspider|semrushbot|ahrefsbot|embedly|whatsapp|skypeuripreview|vkshare|mastodon|misskey|bluesky)/i

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request })
  if (request.nextUrl.pathname === missingPagePath) return response
  const adminPath = /^\/admin(?:\/|$)/i.test(request.nextUrl.pathname)
  if (!isSupabaseConfigured) return adminPath ? adminNotFound(request, response) : response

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
      if (adminPath) return adminNotFound(request, response)
      const url = request.nextUrl.clone()
      url.pathname = "/login"; url.search = "?reason=session-ended"
      const redirect = NextResponse.redirect(url)
      response.cookies.getAll().forEach(cookie => redirect.cookies.set(cookie))
      return redirect
    }
  }
  if (data?.claims?.sub && !isPublicAssetOrApi(path) && !isOnboardingExitPath(path)) {
    // Authoritative gate: a session alone does not mean the profile is usable.
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("onboarded_at, username")
      .eq("id", data.claims.sub)
      .maybeSingle()
    // An unreadable profile cannot prove onboarding, so non-onboarding paths
    // fall back to /onboarding (which is exempt, so this cannot loop).
    if (profileError) {
      if (path !== "/onboarding") return redirectTo(request, response, "/onboarding")
    } else {
      const target = onboardingGuardRedirect(
        path,
        profile ? { onboardedAt: profile.onboarded_at, username: profile.username } : null
      )
      if (target) return redirectTo(request, response, target)
    }
  }
  if (adminPath) {
    if (!data?.claims?.sub) return adminNotFound(request, response)
    const admin = await supabase.rpc("is_admin")
    if (admin.error || admin.data !== true) return adminNotFound(request, response)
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
