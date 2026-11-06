type NativeWebView = {postMessage:(message:object)=>void}
export function desktopBridge(){
  if(typeof window==="undefined")return null
  const host=window as Window&{__LUMYN_DESKTOP__?:{port:number;state:string;shell?:number;version?:string};chrome?:{webview?:NativeWebView}}
  const config=host.__LUMYN_DESKTOP__,view=host.chrome?.webview
  if(!config||!view||!Number.isInteger(config.port)||config.port<1024||config.port>65535||!/^[A-Za-z0-9_-]{43}$/.test(config.state))return null
  return {...config,postMessage:(message:object)=>view.postMessage(message)}
}
