export async function deviceLinkBody(request:Request,limit=2048):Promise<Record<string,unknown>>{
  if(Number(request.headers.get("Content-Length"))>limit||!request.body)throw Error("invalid_request")
  const reader=request.body.getReader(),decoder=new TextDecoder()
  let length=0,text=""
  try{
    while(true){const chunk=await reader.read();if(chunk.done)break;length+=chunk.value.byteLength;if(length>limit)throw Error("invalid_request");text+=decoder.decode(chunk.value,{stream:true})}
    text+=decoder.decode()
    const body=JSON.parse(text)
    if(!body||Array.isArray(body)||typeof body!=="object")throw Error("invalid_request")
    return body
  }catch(error){await reader.cancel().catch(()=>{});throw error}finally{reader.releaseLock()}
}
