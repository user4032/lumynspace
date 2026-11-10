import assert from "node:assert/strict"
import {resolve} from "node:path"
import release from "../desktop/release.json" with {type:"json"}

const origin=new URL(process.env.LUMYN_LAYOUT_URL||"http://127.0.0.1:3000")
assert.ok(["127.0.0.1","localhost"].includes(origin.hostname))
const {chromium}=await import(process.env.LUMYN_PLAYWRIGHT_MODULE||"playwright")
const browser=await chromium.launch({headless:true,executablePath:process.env.LUMYN_CHROME_PATH})
const context=await browser.newContext({viewport:{width:1280,height:1000},colorScheme:"dark",reducedMotion:"reduce",serviceWorkers:"block"})
await context.route("**/*",route=>new URL(route.request().url()).origin===origin.origin?route.continue():route.abort())
const page=await context.newPage(),errors=[]
page.on("pageerror",error=>errors.push(error.message))
try{
  for(const theme of ["dark","light"]){
    await page.goto(new URL("/download",origin).href,{waitUntil:"networkidle"})
    await page.evaluate(theme=>localStorage.setItem("theme",theme),theme)
    await page.reload({waitUntil:"networkidle"})
    for(const width of [1280,390]){
      await page.setViewportSize({width,height:1000})
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`${theme} ${width}: no horizontal overflow`)
      assert.equal(await page.getByRole("link",{name:"Завантажити для Windows",exact:true}).getAttribute("href"),`/api/download/windows?v=${release.version}`)
      const image=page.locator(`img[src="/images/desktop-chat-${theme}.webp"]`)
      await image.scrollIntoViewIfNeeded()
      await image.waitFor({state:"visible"})
      await page.waitForFunction(src=>{const image=document.querySelector(`img[src="${src}"]`);return image.complete&&image.naturalWidth===1280},`/images/desktop-chat-${theme}.webp`)
      assert.equal(await page.locator("figure img:visible").count(),1)
      await page.locator("summary").click()
      const copy=page.getByRole("button",{name:"Скопіювати SHA-256",exact:true})
      assert.equal(await copy.getAttribute("title"),null)
      await copy.hover()
      await page.getByRole("tooltip",{name:"Скопіювати SHA-256",exact:true}).waitFor()
      await page.mouse.move(0,0)
      await page.locator("summary").click()
      await page.screenshot({path:resolve(`node_modules/.lumyn-layout-results/download-${theme}-${width}.png`),fullPage:true})
    }
  }
  assert.deepEqual(errors,[])
  console.log(JSON.stringify({event:"download_layout_verified",themes:["dark","light"],widths:[1280,390],realPreview:true,pinnedInstaller:release.version,customTooltip:true}))
}finally{await context.close();await browser.close()}
