import {createDeviceLinkHandler} from "@/lib/device-link-api"
import {getSupabaseAdminClient} from "@/lib/supabase/admin"
import type {Json} from "@/types/database"

export const POST=createDeviceLinkHandler({
  origin:new URL(process.env.NEXT_PUBLIC_SITE_URL||"https://lumyn.space").origin,
  key:()=>process.env.SUPABASE_SERVICE_ROLE_KEY||"",
  admin:()=>{
    const client=getSupabaseAdminClient()
    return client?{
      service:async(args:Record<string,string>)=>{
        const result=await client.rpc("device_link_service",args as {p_action:string;p_id:string})
        return {error:result.error,data:result.data as Record<string,Json>|null}
      },
      user:(id:string)=>client.auth.admin.getUserById(id),
      link:(email:string)=>client.auth.admin.generateLink({type:"magiclink",email}),
    }:null
  },
})
