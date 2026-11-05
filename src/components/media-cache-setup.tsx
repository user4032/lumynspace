"use client"

import { useEffect } from "react"
import { isMockMode } from "@/lib/env"
import { getSupabaseBrowserClient } from "@/lib/supabase/client"
import { answerMediaCacheAuthorization, clearPrivateMediaCache, prefetchMediaCache, registerMediaWorker, replayMediaCacheSession, setMediaCacheSession } from "@/lib/media-cache"
import { sessionRevoked } from "@/lib/device-sessions"

export function MediaCacheSetup() {
  useEffect(() => {
    let disposed = false, generation = 0, checking = false, rerun = false
    const client = getSupabaseBrowserClient()
    void registerMediaWorker().catch(() => {})
    const check = async () => {
      if (disposed) return
      if (checking) {rerun=true;return}
      checking = true
      const current = ++generation
      try {
        if (isMockMode) { await setMediaCacheSession({owner:"demo",sessionId:"demo"});return }
        if (!client) return
        const {data} = await client.auth.getClaims()
        if (disposed || current !== generation) return
        const owner = data?.claims?.sub, sessionId = data?.claims?.session_id
        if (!owner || typeof sessionId !== "string") {await setMediaCacheSession(null);return}
        const status = await client.rpc("my_session_status")
        if (disposed || current !== generation) return
        if (status.data === false || sessionRevoked(status.error)) {
          await clearPrivateMediaCache()
          await client.auth.signOut({scope:"local"})
          window.location.replace("/login?reason=session-ended")
          return
        }
        if (status.data === true) {
          await setMediaCacheSession({owner,sessionId})
          window.dispatchEvent(new Event("lumyn:cache-ready"))
          await client.rpc("touch_my_session", {p_user_agent:navigator.userAgent.slice(0,512)})
        } else if (status.error?.message === "mfa_required" || status.error?.message === "account_deletion_pending") await setMediaCacheSession(null)
      } catch {} finally {checking=false;if(rerun&&!disposed){rerun=false;setTimeout(()=>{void check()},0)}}
    }
    const auth = client?.auth.onAuthStateChange(event => {
      generation++
      if (event === "SIGNED_OUT") void clearPrivateMediaCache()
      else setTimeout(() => {void check()},0)
    })
    const onFocus = () => {if(document.visibilityState === "visible")void check()}
    const onPlay = (event: Event) => { const target = event.target; if (target instanceof HTMLMediaElement && target.currentSrc) void prefetchMediaCache(target.currentSrc) }
    const onController = () => {void replayMediaCacheSession()}
    void check()
    const timer = setInterval(() => {if(document.visibilityState === "visible")void check()},30000)
    window.addEventListener("focus",onFocus);document.addEventListener("visibilitychange",onFocus)
    document.addEventListener("play",onPlay,true)
    navigator.serviceWorker?.addEventListener("controllerchange",onController)
    navigator.serviceWorker?.addEventListener("message",answerMediaCacheAuthorization)
    return () => { disposed=true;generation++;clearInterval(timer);auth?.data.subscription.unsubscribe();window.removeEventListener("focus",onFocus);document.removeEventListener("visibilitychange",onFocus);document.removeEventListener("play",onPlay,true);navigator.serviceWorker?.removeEventListener("controllerchange",onController);navigator.serviceWorker?.removeEventListener("message",answerMediaCacheAuthorization) }
  },[])
  return null
}
