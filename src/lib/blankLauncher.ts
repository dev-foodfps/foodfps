/** Keep the real app on its own origin; never copy credentials into the wrapper. */
export function openFoodFpsBlankTab() {
  const tab = window.open("about:blank", "_blank");
  if (!tab) return false;
  const doc = tab.document;
  doc.title = "FoodFPS";
  doc.documentElement.style.height = "100%";
  doc.body.style.cssText = "margin:0;height:100%;overflow:hidden";
  const frame = doc.createElement("iframe");
  frame.title = "FoodFPS";
  frame.src = new URL("/", window.location.origin).href;
  frame.style.cssText = "border:0;width:100%;height:100%;display:block";
  frame.allow = "fullscreen; microphone; autoplay; clipboard-write";
  frame.allowFullscreen = true;
  doc.body.appendChild(frame);
  tab.opener = null;
  return true;
}