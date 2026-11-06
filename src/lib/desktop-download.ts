import {readFile,stat} from "node:fs/promises"
import {createHash} from "node:crypto"
import path from "node:path"
import DEFAULT_RELEASE from "../../desktop/release.json"

export async function desktopInstaller(version: string | null,options?:{directory?:string;metadata?:typeof DEFAULT_RELEASE}){
  const release=options?.metadata??DEFAULT_RELEASE
  if(version&&version!==release.version)return null
  if(!/^Lumyn-Setup-\d+\.\d+\.\d+\.exe$/.test(release.filename)||!/^[a-f0-9]{64}$/.test(release.sha256)||release.size<=0)return null
  const directory=options?.directory??(process.env.LUMYN_DESKTOP_DOWNLOAD_DIR||(process.env.NODE_ENV==="production"?"/home/ubuntu/lumyn-downloads":path.join(process.cwd(),"desktop/dist")))
  try{
    const filename=path.join(directory,release.filename),metadata=await stat(filename)
    if(!metadata.isFile()||metadata.size!==release.size||metadata.size>32*1024*1024)return null
    const bytes=await readFile(filename)
    if(createHash("sha256").update(bytes).digest("hex")!==release.sha256)return null
    return {bytes,headers:{"Content-Type":"application/vnd.microsoft.portable-executable","Content-Disposition":`attachment; filename="${release.filename}"`,"Content-Length":String(bytes.length),"Cache-Control":version?"public, max-age=86400, immutable":"public, max-age=300",ETag:`"${release.sha256}"`,"X-Content-Type-Options":"nosniff","Accept-Ranges":"none"}}
  }catch{return null}
}
