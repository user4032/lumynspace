import {createHash,createHmac,randomBytes,randomInt,randomUUID} from "node:crypto"
import {describeDevice} from "./device-sessions"
import {validDeviceLinkId} from "./device-link-id"
import {deviceLinkBody} from "./device-link-body"
export {validDeviceLinkId} from "./device-link-id"

type Result = {data:Record<string,unknown>|null;error:{message?:string}|null}
type Admin = {
  service:(args:Record<string,string>)=>PromiseLike<Result>
  user:(id:string)=>PromiseLike<{data:{user:{id:string;email?:string;email_confirmed_at?:string|null}|null};error:unknown}>
  link:(email:string)=>PromiseLike<{data:{user:{id:string}|null;properties:{hashed_token:string}|null};error:unknown}>
}
export function createDeviceLinkHandler(deps:{origin:string;key:()=>string;admin:()=>Admin|null}) {
  const reply=(data:object,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store","Pragma":"no-cache","Referrer-Policy":"no-referrer"}})
  return async(request:Request)=>{
    if(request.headers.get("origin")!==deps.origin)return reply({error:"Недозволене джерело запиту."},403)
    if(!request.headers.get("content-type")?.startsWith("application/json"))return reply({error:"Некоректний запит."},415)
    let body:Record<string,unknown>
    try {body=await deviceLinkBody(request)}catch{return reply({error:"Некоректний запит."},400)}
    const admin=deps.admin()
    if(!admin)return reply({error:"QR-вхід поки недоступний. Скористайтеся звичайним входом."},503)
    try {
      if(body.action==="start"){
        const id=randomUUID(),secret=randomBytes(32).toString("base64url"),code=String(randomInt(1000,10000))
        const info=describeDevice(request.headers.get("user-agent")||"")
        const device=`${info.label} · ${info.os} · ${info.browserName}`
        const ip=request.headers.get("x-real-ip")||request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim()||"unknown"
        const result=await admin.service({p_action:"start",p_id:id,p_secret_hash:hash(secret),p_code:code,p_device:device,p_ip_hash:createHmac("sha256",deps.key()).update(ip).digest("hex")})
        if(result.error)return reply({error:result.error.message?.includes("rate_limited")?"Забагато нових QR-кодів. Спробуйте пізніше.":"QR-вхід поки недоступний. Скористайтеся звичайним входом."},result.error.message?.includes("rate_limited")?429:503)
        return reply({id,secret,code,expiresAt:result.data?.expires_at,url:`${deps.origin}/auth/device?id=${id}`})
      }
      if(!["poll","complete","cancel"].includes(String(body.action))||!validDeviceLinkId(body.id)||typeof body.secret!=="string"||!/^[A-Za-z0-9_-]{43}$/.test(body.secret))return reply({error:"Некоректний запит."},400)
      const args={p_action:String(body.action),p_id:body.id as string,p_secret_hash:hash(body.secret),p_lease:randomUUID()}
      let result=await admin.service(args)
      if(result.error)throw Error("storage")
      if(result.data?.status==="issuing"){
        const user=await admin.user(String(result.data.user_id))
        if(user.error||!user.data.user?.email||!user.data.user.email_confirmed_at)throw Error("user")
        const generated=await admin.link(user.data.user.email)
        if(generated.error||generated.data.user?.id!==user.data.user.id||!generated.data.properties?.hashed_token)throw Error("link")
        result=await admin.service({...args,p_action:"issue",p_token:generated.data.properties.hashed_token})
        if(result.error)throw Error("storage")
      }
      const status=result.data?.status
      if(status==="issued"&&typeof result.data?.token_hash==="string")return reply({status:"approved",tokenHash:result.data.token_hash})
      return reply({status:["pending","rejected","expired","completed"].includes(String(status))?status:"pending"})
    }catch{return reply({error:"Не вдалося підтвердити вхід. Спробуйте ще раз."},503)}
  }
}
function hash(secret:string){return createHash("sha256").update(secret).digest("hex")}
