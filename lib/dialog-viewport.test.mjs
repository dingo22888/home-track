import { test } from "node:test"
import assert from "node:assert/strict"
import { keyboardBounds, followKeyboard } from "./dialog-viewport.ts"

test("floating iOS controls have clearance even when Safari pans", () => {
  for (const offsetTop of [0, 120, 310]) {
    const bounds = keyboardBounds(802, { height: 482, offsetTop, scale: 1 }, true)
    assert.equal(802 - bounds.bottom, offsetTop + 482 - 64)
    assert.equal(802 - bounds.bottom - bounds.maxHeight, offsetTop + 8)
  }
})
test("normal viewport, resizing Android keyboard and pinch zoom keep CSS layout", () => {
  for (const [layout, height, scale] of [[810,810,1],[440,440,1],[810,750,1],[810,400,2]]) {
    assert.equal(keyboardBounds(layout, { height, offsetTop:0, scale }, true), null)
  }
})
test("landscape leaves room for scrolling", () => {
  assert.deepEqual(keyboardBounds(390,{height:180,offsetTop:0,scale:1},true),{bottom:255,maxHeight:127})
})
test("keyboard resize, focus changes, close and listener cleanup", t => {
  class Element extends EventTarget {
    style = new Map()
    dataset = {}
    scrollTop = 0
    constructor(top, bottom) {
      super()
      this.style.setProperty = this.style.set
      this.style.removeProperty = this.style.delete
      this.getBoundingClientRect = () => ({ top, bottom })
    }
    removeAttribute() { delete this.dataset.keyboard }
    contains(node) { return this === dialog || (this === fields && node !== footer) || node === this }
    querySelector() { return fields }
  }
  const dialog = new Element(8,418)
  const footer = new Element(350,418)
  const fields = new Element(50,342)
  const viewport = Object.assign(new EventTarget(), {height:802,offsetTop:0,scale:1})
  const doc = {documentElement:{clientHeight:802},activeElement:new Element(110,158)}
  const globals = {
    HTMLElement:Element, window:Object.assign(new EventTarget(),{visualViewport:viewport}), document:doc,
    navigator:{userAgent:"iPhone"},
    requestAnimationFrame:fn=>fn(), cancelAnimationFrame:()=>{},
  }
  for (const [key,value] of Object.entries(globals)) {
    const old = Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{configurable:true,value})
    t.after(()=>{ if (old) Object.defineProperty(globalThis,key,old); else delete globalThis[key] })
  }
  const dispose = followKeyboard(dialog)
  viewport.height = 482
  viewport.dispatchEvent(new Event("resize"))
  assert.equal(dialog.dataset.keyboard,"open")
  assert.equal(dialog.scrollTop,0)
  doc.activeElement = new Element(400,464)
  dialog.dispatchEvent(new Event("focusin"))
  assert.equal(fields.scrollTop,126)
  assert.equal(dialog.scrollTop,0)
  doc.activeElement = new Element(-16,32)
  dialog.dispatchEvent(new Event("focusin"))
  assert.equal(fields.scrollTop,56)
  doc.activeElement = footer
  dialog.dispatchEvent(new Event("focusin"))
  assert.equal(fields.scrollTop,56)
  viewport.height = 802
  viewport.dispatchEvent(new Event("resize"))
  assert.equal(dialog.style.size,0)
  assert.equal(dialog.dataset.keyboard,undefined)
  dispose()
  viewport.height = 482
  viewport.dispatchEvent(new Event("resize"))
  assert.equal(dialog.style.size,0)
})
