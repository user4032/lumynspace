export type LoginMethod = "email" | "google" | "github" | "qr"
export type RecentLogin = { id: string; name: string; username: string; email: string; avatarUrl: string | null; method: LoginMethod | null; usedAt: number }
export const RECENT_LOGIN_KEY = "lumyn:recent-login:v1"
const ATTEMPT_KEY = "lumyn:login-attempt:v1"
const MAX_AGE = 30 * 86400000
const isMethod = (value: unknown): value is LoginMethod => ["email","google","github","qr"].includes(value as string)
export function soleLoginMethod(providers: unknown): LoginMethod | null {return Array.isArray(providers)&&providers.length===1&&isMethod(providers[0])?providers[0]:null}
const notify = () => { if(typeof window!=="undefined")window.dispatchEvent(new Event("lumyn:recent-login")) }

export function readRecentLogin(storage: Pick<Storage,"getItem">, now = Date.now()): RecentLogin | null {
  try {
    const value=JSON.parse(storage.getItem(RECENT_LOGIN_KEY)||"null")
    if(!value || typeof value.id!=="string" || value.id.length>80 || typeof value.usedAt!=="number" || value.usedAt>now+60000 || now-value.usedAt>MAX_AGE)return null
    const text=(key:string,max:number)=>typeof value[key]==="string"?value[key].slice(0,max):""
    let avatarUrl:string|null=null
    try{const url=new URL(value.avatarUrl);if(url.protocol==="https:"&&!url.username&&!url.password&&!url.pathname.includes("/object/sign/"))avatarUrl=url.href.slice(0,2048)}catch{}
    return {id:value.id,name:text("name",100)||"Акаунт Lumyn",username:text("username",40),email:text("email",254),avatarUrl,method:isMethod(value.method)?value.method:null,usedAt:value.usedAt}
  }catch{return null}
}
export function beginLoginAttempt(method: LoginMethod) {
  try{sessionStorage.setItem(ATTEMPT_KEY,JSON.stringify({method,at:Date.now()}))}catch{}
}
export function clearLoginAttempt() {try{sessionStorage.removeItem(ATTEMPT_KEY)}catch{}}
export function pendingLoginMethod(): LoginMethod | null {
  try{const value=JSON.parse(sessionStorage.getItem(ATTEMPT_KEY)||"null");return value&&isMethod(value.method)&&Date.now()-value.at>=0&&Date.now()-value.at<15*60000?value.method:null}catch{return null}
}
export function rememberLogin(account: Omit<RecentLogin,"usedAt"|"method">, method: LoginMethod | null, storage?: Storage) {
  try{
    const target=storage??localStorage
    const previous=readRecentLogin(target)
    const next={id:account.id,name:account.name,username:account.username,email:account.email,avatarUrl:account.avatarUrl,method:method??(previous?.id===account.id?previous.method:null),usedAt:method||previous?.id!==account.id?Date.now():previous.usedAt}
    target.setItem(RECENT_LOGIN_KEY,JSON.stringify(next));notify()
  }catch{}
}
export function forgetRecentLogin(storage?: Storage) {try{(storage??localStorage).removeItem(RECENT_LOGIN_KEY);notify()}catch{};clearLoginAttempt()}
