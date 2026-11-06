const INFORMATION_PATHS = new Set(["/welcome","/about","/guidelines","/terms","/privacy","/contact","/download"])

export function desktopExternalUrl(value:string,origin:string):string|null {
  try {
    const url = new URL(value,origin)
    if(url.username||url.password)return null
    if(url.protocol==="mailto:")return url.href
    if(url.protocol!=="https:"&&url.protocol!=="http:")return null
    if(url.origin!==origin)return url.href
    const path = url.pathname.replace(/\/+$/,"")||"/"
    return INFORMATION_PATHS.has(path)?url.href:null
  } catch {return null}
}
