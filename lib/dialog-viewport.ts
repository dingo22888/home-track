// Fixed elements use the layout viewport. iOS can both shrink and pan the
// visual viewport while the keyboard animates, leaving the layout size intact.
export function keyboardBounds(layoutHeight: number, viewport: Pick<VisualViewport, "height" | "offsetTop" | "scale">, ios: boolean) {
  const { height, offsetTop, scale } = viewport
  if (scale !== 1 || height <= 0 || layoutHeight - height < 100) return null
  const top = Math.max(0, Math.min(offsetTop, layoutHeight - height))
  // Leave room for the floating iOS previous/next/done controls.
  const clearance = ios ? Math.min(36, Math.floor(height / 4)) : 8
  return {
    bottom: Math.ceil(layoutHeight - top - height + clearance),
    maxHeight: Math.floor(height - clearance - 8),
  }
}

export function followKeyboard(dialog: HTMLElement) {
  const viewport = window.visualViewport
  if (!viewport) return
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  let frame = 0

  function update() {
    const bounds = viewport && keyboardBounds(document.documentElement.clientHeight, viewport, ios)
    if (!bounds) {
      dialog.removeAttribute("data-keyboard")
      dialog.style.removeProperty("--keyboard-bottom")
      dialog.style.removeProperty("--keyboard-height")
      return
    }
    dialog.dataset.keyboard = bounds.maxHeight < 280 ? "compact" : "open"
    dialog.style.setProperty("--keyboard-bottom", bounds.bottom + "px")
    dialog.style.setProperty("--keyboard-height", bounds.maxHeight + "px")

    // Scroll only within the dialog, never the dashboard behind it.
    const active = document.activeElement
    if (!(active instanceof HTMLElement) || !dialog.contains(active)) return
    const fields = dialog.querySelector<HTMLElement>(".reading-fields")
    const scroller = dialog.dataset.keyboard === "open" && fields ? fields : dialog
    if (!scroller.contains(active)) return
    const box = scroller.getBoundingClientRect()
    const field = active.getBoundingClientRect()
    const overflow = field.bottom - box.bottom + 4
    if (field.top < box.top + 4) scroller.scrollTop += field.top - box.top - 4
    else if (overflow > 0) scroller.scrollTop += overflow
  }

  function schedule() {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(update)
  }
  schedule()
  viewport.addEventListener("resize", schedule)
  viewport.addEventListener("scroll", schedule)
  window.addEventListener("resize", schedule)
  dialog.addEventListener("focusin", schedule)
  return () => {
    cancelAnimationFrame(frame)
    viewport.removeEventListener("resize", schedule)
    viewport.removeEventListener("scroll", schedule)
    window.removeEventListener("resize", schedule)
    dialog.removeEventListener("focusin", schedule)
  }
}
