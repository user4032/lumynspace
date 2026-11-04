import test from "node:test"
import assert from "node:assert/strict"
import React from "react"
import {renderToStaticMarkup} from "react-dom/server"
import {JSDOM} from "jsdom"
import {RichText} from "../src/components/feed/rich-text.tsx"
import {TextHistory,clearTextFormatting} from "../src/lib/text-editor.ts"
import {articlePlainText} from "../src/lib/article-markdown.ts"

test("post formatting keeps links and mentions safe and does not repair paragraph HTML",()=>{
  const html=renderToStaticMarkup(React.createElement("p",null,React.createElement(RichText,{text:'**жирний** _курсив_ ++лінія++ ~~закреслено~~ ||таємниця|| `@code #code` @builder #проєкт https://example.com\n> цитата\n[unsafe](javascript:alert(1)) <img src=x onerror=alert(1)>'})))
  const dom=new JSDOM(html)
  assert.equal(dom.window.document.querySelectorAll("p").length,1)
  assert.equal(dom.window.document.querySelector("strong")?.textContent,"жирний")
  assert.equal(dom.window.document.querySelector("u")?.textContent,"лінія")
  assert.equal(dom.window.document.querySelector("em")?.textContent,"курсив")
  assert.equal(dom.window.document.querySelector("del")?.textContent,"закреслено")
  assert.equal(dom.window.document.querySelector('button[aria-label="Показати спойлер"]')?.getAttribute("aria-expanded"),"false")
  assert.equal(dom.window.document.querySelector("code a"),null)
  assert.ok(dom.window.document.querySelector('a[href="/builder"]'))
  assert.equal(dom.window.document.querySelector("img,script,a[href^='javascript:']"),null)
  assert.ok(!articlePlainText("**видно** ||таємниця||").includes("таємниця"))
  dom.window.close()
})
test("text history groups continuous typing and treats formatting as a separate undo step",()=>{
  const history=new TextHistory("")
  history.record({text:"а",start:1,end:1},true,1000)
  history.record({text:"аб",start:2,end:2},true,1200)
  history.record({text:"**аб**",start:2,end:4},false,1400)
  assert.equal(history.undo()?.text,"аб")
  assert.equal(history.undo()?.text,"")
  assert.equal(history.redo()?.text,"аб")
  assert.equal(clearTextFormatting("**_текст_**",0,11).text,"текст")
  assert.equal(clearTextFormatting("**_текст_**",3,8).text,"текст")
})
