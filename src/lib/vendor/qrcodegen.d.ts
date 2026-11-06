declare const qrcodegen: {
  QrCode: {
    encodeText(text:string,ecc:unknown):{size:number;getModule(x:number,y:number):boolean}
    Ecc:{MEDIUM:unknown}
  }
}
export default qrcodegen
