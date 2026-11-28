import assert from "node:assert/strict"
import test from "node:test"
import { readFile } from "node:fs/promises"

test("desktop home logo and menu chevron are separate controls", async () => {
  const [header, menu, css] = await Promise.all([
    readFile(new URL("../src/components/layout/header.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/components/layout/desktop-menu.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/app/globals.css", import.meta.url), "utf8"),
  ])

  assert.match(header, /href="\/"\s+data-desktop-home/)
  assert.match(header, /md:inline-flex/)
  assert.doesNotMatch(header, /data-desktop-home[\s\S]{0,180}lg:hidden/)
  assert.doesNotMatch(menu, /<Logo\s*\/?>/)
  assert.match(menu, /<span aria-hidden className="h-4 w-px bg-foreground\/10" \/>/)
  assert.match(menu, /<PopoverTrigger[\s\S]{0,1200}<ChevronDown/)
  assert.match(css, /a\[aria-label\]\[href="\/"\]:not\(\[data-desktop-home\]\)/)
})
