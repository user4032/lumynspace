import {type NextRequest} from "next/server"
import {desktopInstaller} from "@/lib/desktop-download"

export async function GET(request:NextRequest){
  const file=await desktopInstaller(request.nextUrl.searchParams.get("v"))
  if(!file)return Response.json({error:"download_unavailable"},{status:404,headers:{"Cache-Control":"no-store"}})
  if(request.headers.get("if-none-match")===file.headers.ETag)return new Response(null,{status:304,headers:{ETag:file.headers.ETag,"Cache-Control":file.headers["Cache-Control"]}})
  return new Response(new Uint8Array(file.bytes),{headers:file.headers})
}
export async function HEAD(request:NextRequest){
  const file=await desktopInstaller(request.nextUrl.searchParams.get("v"))
  return new Response(null,{status:file?200:404,headers:file?.headers??{"Cache-Control":"no-store"}})
}
