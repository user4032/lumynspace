import {safeReturnPath} from "./auth-assurance"

export function desktopCallbackUrl(params: URLSearchParams): string | null {
  const port=params.get("desktop_port")??"",state=params.get("desktop_state")??"",code=params.get("code")
  if(!/^\d{4,5}$/.test(port)||Number(port)<1024||Number(port)>65535||!/^[A-Za-z0-9_-]{43}$/.test(state))return null
  if(code&&(!/^[A-Za-z0-9._~-]{16,1024}$/.test(code)))return null
  const callback=new URL(`http://127.0.0.1:${Number(port)}/auth/callback`)
  callback.searchParams.set("state",state)
  callback.searchParams.set("next",safeReturnPath(params.get("next")))
  if(code)callback.searchParams.set("code",code)
  else callback.searchParams.set("error","auth_failed")
  return callback.href
}
