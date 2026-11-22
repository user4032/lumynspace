import assert from "node:assert/strict"
import {mkdir} from "node:fs/promises"
import {resolve} from "node:path"
import sharp from "sharp"

const origin=new URL(process.env.LUMYN_LAYOUT_URL||"http://127.0.0.1:3000")
assert.ok(["127.0.0.1","localhost"].includes(origin.hostname),"Capture isolated demonstration data only")
const {chromium}=await import(process.env.LUMYN_PLAYWRIGHT_MODULE||"playwright")
const browser=await chromium.launch({headless:true,executablePath:process.env.LUMYN_CHROME_PATH})
const context=await browser.newContext({viewport:{width:1280,height:800},colorScheme:"dark",reducedMotion:"reduce",serviceWorkers:"block"})
await context.route("**/*",route=>new URL(route.request().url()).origin===origin.origin||route.request().url().startsWith("data:")?route.continue():route.abort())
await context.addInitScript(()=>{
  window.__LUMYN_DESKTOP__={shell:1,port:49152,state:"a".repeat(43),version:"preview"}
  window.chrome??={};window.chrome.webview={postMessage:()=>{}}
  if(!localStorage.getItem("theme"))localStorage.setItem("theme","dark")
  const mark=()=>document.documentElement.dataset.lumynDesktop="true"
  if(document.documentElement)mark();else new MutationObserver((_,observer)=>{if(document.documentElement){mark();observer.disconnect()}}).observe(document,{childList:true,subtree:true})
})
try{
  const page=await context.newPage()
  await page.goto(new URL("/messages",origin).href,{waitUntil:"networkidle"})
  const chat=await page.locator('a[href^="/messages/"]').first().getAttribute("href")
  assert.ok(chat,"Mock conversation exists")
  await page.goto(new URL(chat,origin).href,{waitUntil:"networkidle"})
  assert.ok(await page.locator(".chat-bubble").count()>0)
  await page.locator("textarea").last().fill("Тепер і на робочому столі ✨")
  await page.locator("textarea").last().press("Enter")
  await page.locator(".chat-typing-bubble").waitFor({state:"visible"})
  assert.ok(await page.locator(".chat-typing-bubble").evaluate(node=>node.previousElementSibling?.getBoundingClientRect().width>=24),"Typing row includes the participant avatar")
  await page.waitForFunction(()=>getComputedStyle(document.querySelector(".chat-typing-bubble").parentElement).opacity==="1")
  await page.addStyleTag({content:"nextjs-portal{display:none!important}"})
  const output=resolve("public/images")
  await mkdir(output,{recursive:true})
  await sharp(await page.screenshot()).webp({quality:90}).toFile(resolve(output,"desktop-chat-dark.webp"))
  await page.evaluate(()=>localStorage.setItem("theme","light"))
  await page.reload({waitUntil:"networkidle"})
  await page.locator("textarea").last().fill("Тепер і на робочому столі ✨")
  await page.locator("textarea").last().press("Enter")
  await page.locator(".chat-typing-bubble").waitFor({state:"visible"})
  await page.waitForFunction(()=>getComputedStyle(document.querySelector(".chat-typing-bubble").parentElement).opacity==="1")
  await page.addStyleTag({content:"nextjs-portal{display:none!important}"})
  await sharp(await page.screenshot()).webp({quality:90}).toFile(resolve(output,"desktop-chat-light.webp"))
  console.log(JSON.stringify({event:"download_preview_captured",source:chat,width:1280,height:800,output}))
}finally{await context.close();await browser.close()}
