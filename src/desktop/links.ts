export const isDesktop = () =>
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

/** Returns the URL if it belongs in the system browser, otherwise null. */
export function externalUrl(href: string, origin: string): string | null {
  try {
    const url = new URL(href, origin);
    if (url.protocol === "mailto:") return url.href;
    return /^https?:$/.test(url.protocol) && url.origin !== origin
      ? url.href
      : null;
  } catch {
    return null;
  }
}
