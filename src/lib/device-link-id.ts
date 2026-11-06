export function validDeviceLinkId(value:unknown){return typeof value==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)}
export function deviceLinkFromUrl(value:string,origin:string):string|null{
  try {const url=new URL(value);return url.origin===origin&&url.pathname==="/auth/device"&&validDeviceLinkId(url.searchParams.get("id"))?url.pathname+url.search:null}catch{return null}
}
