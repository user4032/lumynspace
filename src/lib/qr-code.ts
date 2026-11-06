import qrcodegen from "./vendor/qrcodegen.js"

export function qrCodePath(value:string) {
  const qr = qrcodegen.QrCode.encodeText(value,qrcodegen.QrCode.Ecc.MEDIUM)
  const parts:string[]=[]
  for(let y=0;y<qr.size;y++)for(let x=0;x<qr.size;x++)if(qr.getModule(x,y))parts.push(`M${x+4},${y+4}h1v1h-1z`)
  return {size:qr.size+8,path:parts.join("")}
}
