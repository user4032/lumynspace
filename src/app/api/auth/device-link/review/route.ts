import {getSupabaseServerClient} from "@/lib/supabase/server"
import {validDeviceLinkId} from "@/lib/device-link-api"
import {assuranceDecision} from "@/lib/auth-assurance"
import {deviceLinkBody} from "@/lib/device-link-body"

export async function POST(request:Request){
  const reply=(body:object,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store","Referrer-Policy":"no-referrer"}})
  if(request.headers.get("origin")!==new URL(process.env.NEXT_PUBLIC_SITE_URL||"https://lumyn.space").origin)return reply({error:"Недозволене джерело запиту."},403)
  let body:Record<string,unknown>
  try {body=await deviceLinkBody(request,1024);if(!validDeviceLinkId(body.id)||!["inspect","approve","reject"].includes(String(body.action)))throw Error()}catch{return reply({error:"Некоректний запит."},400)}
  const client=await getSupabaseServerClient({allowPendingMfa:true})
  if(!client)return reply({error:"Потрібно увійти в акаунт."},401)
  const user=await client.auth.getUser()
  if(user.error||!user.data.user)return reply({error:"Потрібно увійти в акаунт."},401)
  const assurance=await client.auth.mfa.getAuthenticatorAssuranceLevel()
  if(assuranceDecision(assurance.data,assurance.error)!=="allowed")return reply({error:"Спочатку підтвердьте двофакторний захист.",mfa:true},403)
  const result=await client.rpc("my_device_link",{p_action:String(body.action),p_id:String(body.id)})
  if(result.error)return reply({error:"Не вдалося перевірити запит входу."},403)
  return reply({request:result.data,account:user.data.user.email||"Ваш акаунт"})
}
