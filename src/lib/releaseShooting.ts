/** Capture releases even when a canvas or overlay never receives mouseup. */
export function bindShootingRelease(release: () => void, win: EventTarget = window, doc: EventTarget = document) {
  const onRelease = (event: Event) => {
    if (!("button" in event) || (event as MouseEvent).button === 0) release();
  };
  const onBlur = () => release();
  win.addEventListener("mouseup", onRelease, true);
  win.addEventListener("pointerup", onRelease, true);
  win.addEventListener("pointercancel", onBlur, true);
  win.addEventListener("blur", onBlur);
  doc.addEventListener("visibilitychange", onBlur);
  return () => {
    release();
    win.removeEventListener("mouseup", onRelease, true);
    win.removeEventListener("pointerup", onRelease, true);
    win.removeEventListener("pointercancel", onBlur, true);
    win.removeEventListener("blur", onBlur);
    doc.removeEventListener("visibilitychange", onBlur);
  };
}