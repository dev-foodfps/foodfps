import { useEffect, useRef, useState } from "react";

type TrustpilotApi = { loadFromElement: (element: HTMLElement, forceReload?: boolean) => void };

// TrustBox widget - Review Collector (ported from index.html).
// Trustpilot's script swaps the link for a frame, so the box is added only after the page has
// started up in the browser; otherwise the swap happens first and the page start-up fails.
export const TrustpilotWidget = () => {
  const [mounted, setMounted] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    const box = boxRef.current;
    if (!mounted || !box) return;
    const load = () => {
      const api = (window as unknown as { Trustpilot?: TrustpilotApi }).Trustpilot;
      if (api && !box.querySelector("iframe")) api.loadFromElement(box);
    };
    load();
    const script = document.querySelector<HTMLScriptElement>('script[src*="tp.widget.bootstrap"]');
    script?.addEventListener("load", load);
    return () => script?.removeEventListener("load", load);
  }, [mounted]);

  if (!mounted) return null;
  return (
    <div
      ref={boxRef}
      className="trustpilot-widget"
      data-locale="en-US"
      data-template-id="56278e9abfbbba0bdcd568bc"
      data-businessunit-id="6a1f4f93248cdf89b0e278dd"
      data-style-height="52px"
      data-style-width="100%"
      data-token="12775308-7232-4895-b38a-15a3ed6bbc67"
    >
      <a href="https://www.trustpilot.com/review/foodfps.com" target="_blank" rel="noopener">
        Trustpilot
      </a>
    </div>
  );
};
