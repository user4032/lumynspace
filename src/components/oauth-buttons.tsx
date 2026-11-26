"use client"

import { useState } from "react"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { GitHubIcon, GoogleIcon } from "@/components/brand-icons"
import { getSupabaseBrowserClient } from "@/lib/supabase/client"
import { isSupabaseConfigured } from "@/lib/env"
import { useT } from "@/lib/i18n/context"
import {beginLoginAttempt,clearLoginAttempt,type LoginMethod} from "@/lib/recent-login"
import {desktopBridge} from "@/lib/desktop-bridge"
import {signupReturnPath} from "@/lib/onboarding"

type Provider = "github" | "google"

const OAUTH_BUTTON =
  "h-10 w-full gap-2 rounded-lg border border-border bg-card text-sm font-medium text-foreground hover:bg-muted"

export async function startOAuthSignIn(provider:Provider){
  const supabase=getSupabaseBrowserClient()
  if(!supabase)throw new Error("auth_unavailable")
  beginLoginAttempt(provider)
  const callback=new URL("/auth/callback",window.location.origin)
  callback.searchParams.set("next",signupReturnPath(new URLSearchParams(window.location.search).get("next")))
  const desktop=desktopBridge()
  if(desktop){callback.searchParams.set("desktop_port",String(desktop.port));callback.searchParams.set("desktop_state",desktop.state)}
  const {data,error}=await supabase.auth.signInWithOAuth({provider,options:{redirectTo:callback.href,...(desktop?{skipBrowserRedirect:true}:{})}})
  if(error){clearLoginAttempt();throw error}
  if(desktop&&data.url)desktop.postMessage({type:"open-auth",url:data.url})
}

export function OAuthButtons({lastMethod}:{lastMethod?:LoginMethod|null}={}) {
  const t = useT()
  const [pending, setPending] = useState<Provider | null>(null)

  const signIn = async (provider: Provider) => {
    setPending(provider)
    try{await startOAuthSignIn(provider);if(desktopBridge())setPending(null)}catch{
      toast.error(t("login.oauthFailed"))
      setPending(null)
    }
  }

  const disabled = !isSupabaseConfigured || pending !== null

  return (
    <div className="grid gap-2">
      <Button data-login-provider="google" variant="ghost" className={OAUTH_BUTTON} disabled={disabled} onClick={() => signIn("google")}>
        {lastMethod==="google"&&<span className="absolute -top-2 right-2 rounded-full border bg-foreground px-2 py-0.5 text-[9px] leading-3 text-background">Востаннє використано</span>}
        {pending === "google" ? <Loader2 className="size-4 animate-spin" /> : <GoogleIcon className="size-[18px]" />}
        {t("login.oauth.google")}
      </Button>
      <Button data-login-provider="github" variant="ghost" className={OAUTH_BUTTON} disabled={disabled} onClick={() => signIn("github")}>
        {lastMethod==="github"&&<span className="absolute -top-2 right-2 rounded-full border bg-foreground px-2 py-0.5 text-[9px] leading-3 text-background">Востаннє використано</span>}
        {pending === "github" ? <Loader2 className="size-4 animate-spin" /> : <GitHubIcon className="size-[18px]" />}
        {t("login.oauth.github")}
      </Button>
    </div>
  )
}
