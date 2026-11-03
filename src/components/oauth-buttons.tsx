"use client"

import { useState } from "react"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { GitHubIcon, GoogleIcon } from "@/components/brand-icons"
import { getSupabaseBrowserClient } from "@/lib/supabase/client"
import { isSupabaseConfigured } from "@/lib/env"
import { useT } from "@/lib/i18n/context"

type Provider = "github" | "google"

const OAUTH_BUTTON =
  "h-10 w-full gap-2 rounded-lg border border-border bg-card text-sm font-medium text-foreground hover:bg-muted"

export function OAuthButtons() {
  const t = useT()
  const [pending, setPending] = useState<Provider | null>(null)

  const signIn = async (provider: Provider) => {
    const supabase = getSupabaseBrowserClient()
    if (!supabase) return
    setPending(provider)
    // після входу повертаємось туди, звідки прийшли (?next= від проксі), а не на головну
    const next = new URLSearchParams(window.location.search).get("next") ?? "/"
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
    })
    if (error) {
      toast.error(t("login.oauthFailed"), { description: error.message })
      setPending(null)
    }
  }

  const disabled = !isSupabaseConfigured || pending !== null

  return (
    <div className="grid gap-2">
      <Button variant="ghost" className={OAUTH_BUTTON} disabled={disabled} onClick={() => signIn("google")}>
        {pending === "google" ? <Loader2 className="size-4 animate-spin" /> : <GoogleIcon className="size-[18px]" />}
        {t("login.oauth.google")}
      </Button>
      <Button variant="ghost" className={OAUTH_BUTTON} disabled={disabled} onClick={() => signIn("github")}>
        {pending === "github" ? <Loader2 className="size-4 animate-spin" /> : <GitHubIcon className="size-[18px]" />}
        {t("login.oauth.github")}
      </Button>
    </div>
  )
}
