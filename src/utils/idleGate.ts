// Global inactivity gate.
// After IDLE_MS of no user activity (mouse, keyboard, touch, scroll), the gate
// becomes "idle". While idle, polling hooks and the session recorder skip
// network calls to avoid sending or receiving any data. Any input flips the
// gate back to active and dispatches an "idlegate:active" event so listeners
// can immediately resume.

const IDLE_MS = 100_000; // 100 seconds

let lastActivity = Date.now();
let idle = false;

const setActive = () => {
  lastActivity = Date.now();
  if (idle) {
    idle = false;
    window.dispatchEvent(new CustomEvent("idlegate:active"));
  }
};

const checkIdle = () => {
  if (!idle && Date.now() - lastActivity >= IDLE_MS) {
    idle = true;
    window.dispatchEvent(new CustomEvent("idlegate:idle"));
  }
};

if (typeof window !== "undefined") {
  const events = ["mousemove", "mousedown", "keydown", "touchstart", "scroll", "wheel"];
  events.forEach((e) =>
    window.addEventListener(e, setActive, { passive: true, capture: true })
  );
  // Treat tab visibility regain as activity too.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") setActive();
  });
  setInterval(checkIdle, 5_000);
}

export const isIdle = () => idle;
export const getIdleMs = () => IDLE_MS;
