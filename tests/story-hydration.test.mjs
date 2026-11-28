import test from "node:test"
import assert from "node:assert/strict"
import React, { act } from "react"
import { renderToString } from "react-dom/server"
import { hydrateRoot } from "react-dom/client"
import { JSDOM } from "jsdom"
import { StoryEntryControl } from "../src/components/stories/story-entry-control.tsx"

test("story avatar and add controls hydrate without HTML repair or React #418", async () => {
  const previous = { window: globalThis.window, document: globalThis.document, navigator: Object.getOwnPropertyDescriptor(globalThis, "navigator"), act: globalThis.IS_REACT_ACT_ENVIRONMENT }
  let dom
  try {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    for (const hasStory of [false, true]) {
      let opened = 0, created = 0
      const element = React.createElement(StoryEntryControl, {
        hasStory, storyCount: hasStory ? 2 : 0, onOpen() { opened++ }, onCreate() { created++ },
      }, React.createElement("span", null, "Avatar"))
      const html = renderToString(element)
      dom = new JSDOM(`<div id="root">${html}</div>`, { url: "https://lumyn.invalid" })
      globalThis.window = dom.window
      globalThis.document = dom.window.document
      Object.defineProperty(globalThis, "navigator", { configurable: true, value: dom.window.navigator })
      const container = document.getElementById("root")
      assert.equal(container.querySelectorAll(":scope > div > button").length, 2)
      assert.equal(container.querySelectorAll("button button").length, 0)
      const addStory = container.querySelectorAll(":scope > div > button")[1]
      assert.match(addStory.className, /border-foreground/)
      assert.match(addStory.className, /bg-background/)
      assert.doesNotMatch(addStory.className, /group-hover:scale|transition-transform/)
      const errors = []
      let root
      await act(async () => { root = hydrateRoot(container, element, { onRecoverableError(error) { errors.push(error.message) } }) })
      assert.deepEqual(errors, [])
      const buttons = container.querySelectorAll("button")
      await act(async () => { buttons[1].click() })
      assert.equal(created, 1)
      assert.equal(opened, 0, "add must not also open the story viewer")
      await act(async () => { buttons[0].click() })
      assert.equal(opened, 1)
      await act(async () => root.unmount())
      dom.window.close()
      dom = null
    }
  } finally {
    dom?.window.close()
    globalThis.window = previous.window
    globalThis.document = previous.document
    if (previous.navigator) Object.defineProperty(globalThis, "navigator", previous.navigator)
    else delete globalThis.navigator
    globalThis.IS_REACT_ACT_ENVIRONMENT = previous.act
  }
})
