import {readFile,stat} from "node:fs/promises"
import {createHash} from "node:crypto"
import path from "node:path"
import DEFAULT_RELEASE from "../../desktop/release.json"

function validMetadata(release:typeof DEFAULT_RELEASE){return /^Lumyn-Setup-\d+\.\d+\.\d+\.exe$/.test(release.filename)&&/^[a-f0-9]{64}$/.test(release.sha256)&&release.size>0&&release.size<=32*1024*1024}
export function desktopInstallerPayload(bytes:Buffer,release:typeof DEFAULT_RELEASE,version:string|null){
  if(version&&version!==release.version)return null
  if(!validMetadata(release)||bytes.length!==release.size||createHash("sha256").update(bytes).digest("hex")!==release.sha256)return null
  return {bytes,headers:{"Content-Type":"application/vnd.microsoft.portable-executable","Content-Disposition":`attachment; filename="${release.filename}"`,"Content-Length":String(bytes.length),"X-Installer-Size":String(bytes.length),"Cache-Control":version?"public, max-age=86400, immutable":"public, max-age=300",ETag:`"${release.sha256}"`,"X-Content-Type-Options":"nosniff","Accept-Ranges":"none"}}
}
export async function desktopInstaller(version: string | null){
  if(!validMetadata(DEFAULT_RELEASE)||version&&version!==DEFAULT_RELEASE.version)return null
  try{
    const filename=process.env.NODE_ENV==="production"?`/home/ubuntu/lumyn-downloads/${DEFAULT_RELEASE.filename}`:path.join(process.cwd(),"desktop/dist",DEFAULT_RELEASE.filename)
    const metadata=await stat(filename)
    if(!metadata.isFile()||metadata.size!==DEFAULT_RELEASE.size)return null
    const bytes=await readFile(filename)
    return desktopInstallerPayload(bytes,DEFAULT_RELEASE,version)
  }catch{return null}
}
