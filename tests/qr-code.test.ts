import test from "node:test"
import assert from "node:assert/strict"
import encoder from "../src/lib/vendor/qrcodegen.js"
import decode from "../src/lib/vendor/jsqr.js"

test("the generated device QR decodes with the independent camera fallback without any network service",()=>{
  const value="https://lumyn.space/auth/device?id=00000000-0000-4000-8000-000000000001"
  const qr=encoder.QrCode.encodeText(value,encoder.QrCode.Ecc.MEDIUM),scale=6,size=(qr.size+8)*scale,data=new Uint8ClampedArray(size*size*4)
  data.fill(255)
  for(let y=0;y<size;y++)for(let x=0;x<size;x++)if(qr.getModule(Math.floor(x/scale)-4,Math.floor(y/scale)-4)){
    const index=(y*size+x)*4;data[index]=0;data[index+1]=0;data[index+2]=0
  }
  assert.equal(decode(data,size,size,{inversionAttempts:"dontInvert"})?.data,value)
})
