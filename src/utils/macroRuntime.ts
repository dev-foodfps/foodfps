/**
 * Macro runtime for FoodFPS owner macros.
 *
 * A "macro" is an async JS snippet that controls the running game by
 * dispatching synthetic input events (keydown/keyup, mousemove, click).
 * It runs in the same window as the game so the existing key handlers in
 * each gamemode pick up the events naturally — no game-side changes needed.
 *
 * The runtime is intentionally tiny + side-effect-free so the same string
 * can be embedded in a bookmarklet and executed on any page of the site.
 */

export type MacroLogger = (msg: string) => void;

export interface MacroHandle {
  stop: () => void;
  donePromise: Promise<void>;
}

interface GameStateSnapshot {
  mode?: string;
  player?: {
    x: number; y: number; z: number; angle: number;
    hp: number; maxHp: number;
    ammo: number; maxAmmo: number;
    weapon: string; score: number;
    isMelee: boolean;
  };
  enemies?: Array<{
    id: string | number; x: number; y: number; z: number; hp: number;
    dx: number; dz: number; dist: number; angle: number;
    screenX?: number; screenY?: number;
  }>;
  canvas?: { w: number; h: number };
  gameOver?: boolean;
  cameraMode?: string;
  t?: number;
}

interface MacroApi {
  press: (key: string, ms?: number) => Promise<void>;
  keyDown: (key: string) => void;
  keyUp: (key: string) => void;
  tap: (key: string) => Promise<void>;
  wait: (ms: number) => Promise<void>;
  move: (x: number, y: number) => void;
  aim: (angleDeg: number, radius?: number) => void;
  click: (x?: number, y?: number, button?: number) => void;
  fire: (ms?: number, button?: number) => Promise<void>;
  loop: (times: number, fn: (i: number) => Promise<void> | void) => Promise<void>;
  goto: (path: string) => void;
  isStopped: () => boolean;
  log: MacroLogger;
  forward: (ms?: number) => Promise<void>;
  back: (ms?: number) => Promise<void>;
  left: (ms?: number) => Promise<void>;
  right: (ms?: number) => Promise<void>;
  /** Read live game state published by the running gamemode. */
  getState: () => GameStateSnapshot;
  /** Closest living enemy, or null. */
  nearestEnemy: () => any;
  /** Aim the cursor at an enemy (canvas coords for 2D, angle for 3D). */
  aimAt: (enemy: any) => void;
  /** Aim at an enemy and fire for `ms` ms (auto reloads when empty). */
  aimAtAndFire: (enemy: any, ms?: number) => Promise<void>;
  /** Press R to reload. */
  reload: () => Promise<void>;
}

const KEY_TO_CODE: Record<string, string> = {
  w: "KeyW", a: "KeyA", s: "KeyS", d: "KeyD",
  q: "KeyQ", e: "KeyE", r: "KeyR", f: "KeyF",
  " ": "Space", space: "Space",
  shift: "ShiftLeft", control: "ControlLeft", ctrl: "ControlLeft",
  enter: "Enter", escape: "Escape", esc: "Escape", tab: "Tab",
  arrowup: "ArrowUp", arrowdown: "ArrowDown", arrowleft: "ArrowLeft", arrowright: "ArrowRight",
};

const KEY_TO_KEYCODE: Record<string, number> = {
  w: 87, a: 65, s: 83, d: 68,
  q: 81, e: 69, r: 82, f: 70,
  " ": 32, space: 32,
  shift: 16, control: 17, ctrl: 17,
  enter: 13, escape: 27, esc: 27, tab: 9,
  arrowup: 38, arrowdown: 40, arrowleft: 37, arrowright: 39,
};

function normalizeKey(key: string): { key: string; code: string; keyCode: number } {
  const k = key.toLowerCase();
  const code = KEY_TO_CODE[k] || (k.length === 1 ? `Key${k.toUpperCase()}` : k);
  const keyCode = KEY_TO_KEYCODE[k] ?? (k.length === 1 ? k.toUpperCase().charCodeAt(0) : 0);
  const outKey = k.length === 1 ? k : key;
  return { key: outKey, code, keyCode };
}

function dispatchKey(type: "keydown" | "keyup", rawKey: string): void {
  const { key, code, keyCode } = normalizeKey(rawKey);
  const target = (document.activeElement && document.activeElement !== document.body
    ? document.activeElement
    : window) as EventTarget;
  const ev = new KeyboardEvent(type, {
    key,
    code,
    keyCode,
    which: keyCode,
    bubbles: true,
    cancelable: true,
  });
  try {
    Object.defineProperty(ev, "keyCode", { get: () => keyCode });
    Object.defineProperty(ev, "which", { get: () => keyCode });
  } catch {
  }
  target.dispatchEvent(ev);
  if (target !== window) window.dispatchEvent(ev);
}

function dispatchMouse(
  type: "mousemove" | "mousedown" | "mouseup" | "click",
  x: number,
  y: number,
  button = 0,
): void {
  const target =
    (document.elementFromPoint(x, y) as EventTarget | null) || document.body || window;
  const ev = new MouseEvent(type, {
    clientX: x,
    clientY: y,
    button,
    buttons: type === "mousedown" || type === "click" ? 1 : 0,
    bubbles: true,
    cancelable: true,
    view: window,
  });
  target.dispatchEvent(ev);
  window.dispatchEvent(ev);
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export function runMacro(source: string, log: MacroLogger): MacroHandle {
  let stopped = false;
  // Last cursor position dispatched via move/aim/aimAt — fire() reuses this so
  // shots land at the aimed target instead of the screen center.
  let lastAim: { x: number; y: number } = {
    x: typeof window !== "undefined" ? window.innerWidth / 2 : 0,
    y: typeof window !== "undefined" ? window.innerHeight / 2 : 0,
  };

  const api: MacroApi = {
    press: async (key, ms = 100) => {
      if (stopped) return;
      dispatchKey("keydown", key);
      await sleep(ms);
      dispatchKey("keyup", key);
    },
    keyDown: (key) => {
      if (stopped) return;
      dispatchKey("keydown", key);
    },
    keyUp: (key) => {
      if (stopped) return;
      dispatchKey("keyup", key);
    },
    tap: async (key) => {
      if (stopped) return;
      dispatchKey("keydown", key);
      await sleep(20);
      dispatchKey("keyup", key);
    },
    wait: (ms) => sleep(ms),
    move: (x, y) => {
      if (stopped) return;
      const cx = Math.max(0, Math.min(window.innerWidth - 1, x));
      const cy = Math.max(0, Math.min(window.innerHeight - 1, y));
      lastAim = { x: cx, y: cy };
      dispatchMouse("mousemove", cx, cy);
    },
    aim: (angleDeg, radius = 200) => {
      if (stopped) return;
      const cx = window.innerWidth / 2;
      const cy = window.innerHeight / 2;
      const rad = (angleDeg * Math.PI) / 180;
      // Clamp radius so aim never lands outside the visible window.
      const maxR = Math.min(cx, cy) - 8;
      const r = Math.min(radius, Math.max(20, maxR));
      const x = Math.max(0, Math.min(window.innerWidth - 1, cx + Math.cos(rad) * r));
      const y = Math.max(0, Math.min(window.innerHeight - 1, cy + Math.sin(rad) * r));
      lastAim = { x, y };
      dispatchMouse("mousemove", x, y);
    },
    click: (x, y, button = 0) => {
      if (stopped) return;
      const px = x ?? lastAim.x;
      const py = y ?? lastAim.y;
      dispatchMouse("mousedown", px, py, button);
      dispatchMouse("mouseup", px, py, button);
      dispatchMouse("click", px, py, button);
    },
    fire: async (ms = 200, button = 0) => {
      if (stopped) return;
      const px = lastAim.x;
      const py = lastAim.y;
      dispatchMouse("mousedown", px, py, button);
      await sleep(ms);
      dispatchMouse("mouseup", px, py, button);
      dispatchMouse("click", px, py, button);
    },
    loop: async (times, fn) => {
      for (let i = 0; i < times; i++) {
        if (stopped) return;
        await fn(i);
      }
    },
    goto: (path) => {
      try {
        window.history.pushState({}, "", path);
        window.dispatchEvent(new PopStateEvent("popstate"));
      } catch (e) {
        log(`goto failed: ${(e as Error).message}`);
      }
    },
    isStopped: () => stopped,
    log,
    forward: async (ms = 500) => api.press("w", ms),
    back: async (ms = 500) => api.press("s", ms),
    left: async (ms = 500) => api.press("a", ms),
    right: async (ms = 500) => api.press("d", ms),
    getState: () => ((window as any).__foodfps as GameStateSnapshot) || {},
    nearestEnemy: () => {
      const s = ((window as any).__foodfps as GameStateSnapshot) || {};
      if (!s.enemies || s.enemies.length === 0) return null;
      let best: any = null;
      let bestD = Infinity;
      for (const e of s.enemies) {
        if (e.hp <= 0) continue;
        if (e.dist < bestD) { bestD = e.dist; best = e; }
      }
      return best;
    },
    aimAt: (enemy: any) => {
      if (stopped || !enemy) return;
      const s = ((window as any).__foodfps as GameStateSnapshot) || {};
      const clampX = (v: number) => Math.max(0, Math.min(window.innerWidth - 1, v));
      const clampY = (v: number) => Math.max(0, Math.min(window.innerHeight - 1, v));
      // 2D mode: convert canvas coords -> screen coords using <canvas> rect.
      if (s.mode === "2d-canvas" && enemy.screenX != null) {
        const canvas = document.querySelector("canvas") as HTMLCanvasElement | null;
        if (canvas) {
          const rect = canvas.getBoundingClientRect();
          const sx = clampX(rect.left + (enemy.screenX / (s.canvas?.w || rect.width)) * rect.width);
          const sy = clampY(rect.top + (enemy.screenY / (s.canvas?.h || rect.height)) * rect.height);
          lastAim = { x: sx, y: sy };
          dispatchMouse("mousemove", sx, sy);
          return;
        }
      }
      // 3D mode (or fallback): aim by angle from screen center, clamped to viewport.
      const cx = window.innerWidth / 2;
      const cy = window.innerHeight / 2;
      const rad = (enemy.angle * Math.PI) / 180;
      const r = Math.min(250, Math.min(cx, cy) - 8);
      const x = clampX(cx + Math.cos(rad) * r);
      const y = clampY(cy + Math.sin(rad) * r);
      lastAim = { x, y };
      dispatchMouse("mousemove", x, y);
    },
    aimAtAndFire: async (enemy: any, ms = 150) => {
      if (stopped || !enemy) return;
      api.aimAt(enemy);
      await sleep(20);
      const s = ((window as any).__foodfps as GameStateSnapshot) || {};
      if (s.player && !s.player.isMelee && s.player.ammo <= 0 && s.player.maxAmmo < 999) {
        await api.reload();
        return;
      }
      await api.fire(ms);
    },
    reload: async () => {
      if (stopped) return;
      dispatchKey("keydown", "r");
      await sleep(40);
      dispatchKey("keyup", "r");
      await sleep(400);
    },
  };

  const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor as any;

  const donePromise = (async () => {
    try {
      const fn = new AsyncFunction(
        "press", "keyDown", "keyUp", "tap", "wait", "move", "aim", "click",
        "fire", "loop", "goto", "isStopped", "log", "forward", "back", "left", "right",
        "getState", "nearestEnemy", "aimAt", "aimAtAndFire", "reload",
        source,
      );
      await fn(
        api.press, api.keyDown, api.keyUp, api.tap, api.wait, api.move, api.aim, api.click,
        api.fire, api.loop, api.goto, api.isStopped, api.log, api.forward, api.back, api.left, api.right,
        api.getState, api.nearestEnemy, api.aimAt, api.aimAtAndFire, api.reload,
      );
      if (!stopped) log("✅ Macro finished.");
    } catch (err) {
      log(`❌ Macro error: ${(err as Error).message}`);
    }
  })();

  return {
    stop: () => {
      stopped = true;
      log("⏹ Macro stopped.");
    },
    donePromise,
  };
}

export function buildBookmarklet(source: string, name = "FoodFPS Macro"): string {
  const inlineRuntime = `(function(){
    var stopped=false;
    var KCODE={w:"KeyW",a:"KeyA",s:"KeyS",d:"KeyD",q:"KeyQ",e:"KeyE",r:"KeyR",f:"KeyF"," ":"Space",space:"Space",shift:"ShiftLeft",control:"ControlLeft",ctrl:"ControlLeft",enter:"Enter",escape:"Escape",esc:"Escape",tab:"Tab"};
    var KNUM={w:87,a:65,s:83,d:68,q:81,e:69,r:82,f:70," ":32,space:32,shift:16,control:17,ctrl:17,enter:13,escape:27,esc:27,tab:9};
    function nk(k){var l=k.toLowerCase();return{key:l.length===1?l:k,code:KCODE[l]||(l.length===1?"Key"+l.toUpperCase():l),keyCode:KNUM[l]!=null?KNUM[l]:(l.length===1?l.toUpperCase().charCodeAt(0):0)}}
    function dk(t,k){var n=nk(k);var ev=new KeyboardEvent(t,{key:n.key,code:n.code,keyCode:n.keyCode,which:n.keyCode,bubbles:true,cancelable:true});try{Object.defineProperty(ev,"keyCode",{get:function(){return n.keyCode}});Object.defineProperty(ev,"which",{get:function(){return n.keyCode}})}catch(e){}window.dispatchEvent(ev);(document.activeElement||document.body).dispatchEvent(ev)}
    function dm(t,x,y,b){var tg=document.elementFromPoint(x,y)||document.body;var ev=new MouseEvent(t,{clientX:x,clientY:y,button:b||0,buttons:t==="mousedown"||t==="click"?1:0,bubbles:true,cancelable:true,view:window});tg.dispatchEvent(ev);window.dispatchEvent(ev)}
    function sl(ms){return new Promise(function(r){setTimeout(r,ms)})}
    var lastAim={x:innerWidth/2,y:innerHeight/2};
    var api={
      press:function(k,m){if(stopped)return Promise.resolve();dk("keydown",k);return sl(m||100).then(function(){dk("keyup",k)})},
      keyDown:function(k){if(!stopped)dk("keydown",k)},
      keyUp:function(k){if(!stopped)dk("keyup",k)},
      tap:function(k){if(stopped)return Promise.resolve();dk("keydown",k);return sl(20).then(function(){dk("keyup",k)})},
      wait:sl,
      move:function(x,y){if(!stopped){lastAim={x:x,y:y};dm("mousemove",x,y)}},
      aim:function(a,r){if(stopped)return;r=r||200;var cx=innerWidth/2,cy=innerHeight/2,rd=a*Math.PI/180;var x=cx+Math.cos(rd)*r,y=cy+Math.sin(rd)*r;lastAim={x:x,y:y};dm("mousemove",x,y)},
      click:function(x,y,b){if(stopped)return;var px=x==null?lastAim.x:x,py=y==null?lastAim.y:y;dm("mousedown",px,py,b||0);dm("mouseup",px,py,b||0);dm("click",px,py,b||0)},
      fire:function(m,b){if(stopped)return Promise.resolve();var px=lastAim.x,py=lastAim.y;dm("mousedown",px,py,b||0);return sl(m||200).then(function(){dm("mouseup",px,py,b||0);dm("click",px,py,b||0)})},
      loop:async function(n,f){for(var i=0;i<n;i++){if(stopped)return;await f(i)}},
      goto:function(p){history.pushState({},"",p);dispatchEvent(new PopStateEvent("popstate"))},
      isStopped:function(){return stopped},
      log:function(m){console.log("[Macro]",m)},
      forward:function(m){return api.press("w",m||500)},
      back:function(m){return api.press("s",m||500)},
      left:function(m){return api.press("a",m||500)},
      right:function(m){return api.press("d",m||500)},
      getState:function(){return window.__foodfps||{}},
      nearestEnemy:function(){var s=window.__foodfps||{};if(!s.enemies||!s.enemies.length)return null;var b=null,bd=Infinity;for(var i=0;i<s.enemies.length;i++){var e=s.enemies[i];if(e.hp<=0)continue;if(e.dist<bd){bd=e.dist;b=e}}return b},
      aimAt:function(en){if(stopped||!en)return;var s=window.__foodfps||{};if(s.mode==="2d-canvas"&&en.screenX!=null){var c=document.querySelector("canvas");if(c){var r=c.getBoundingClientRect();var sx=r.left+(en.screenX/((s.canvas&&s.canvas.w)||r.width))*r.width;var sy=r.top+(en.screenY/((s.canvas&&s.canvas.h)||r.height))*r.height;lastAim={x:sx,y:sy};dm("mousemove",sx,sy);return}}var cx=innerWidth/2,cy=innerHeight/2,rd=en.angle*Math.PI/180;var x=cx+Math.cos(rd)*250,y=cy+Math.sin(rd)*250;lastAim={x:x,y:y};dm("mousemove",x,y)},
      reload:function(){if(stopped)return Promise.resolve();dk("keydown","r");return sl(40).then(function(){dk("keyup","r");return sl(400)})},
      aimAtAndFire:function(en,m){if(stopped||!en)return Promise.resolve();api.aimAt(en);return sl(20).then(function(){var s=window.__foodfps||{};if(s.player&&!s.player.isMelee&&s.player.ammo<=0&&s.player.maxAmmo<999){return api.reload()}return api.fire(m||150)})}
    };
    window.__foodfpsStopMacro=function(){stopped=true;console.log("[Macro] stopped")};
    var src=__SOURCE__;
    var AF=Object.getPrototypeOf(async function(){}).constructor;
    try{
      var fn=new AF("press","keyDown","keyUp","tap","wait","move","aim","click","fire","loop","goto","isStopped","log","forward","back","left","right","getState","nearestEnemy","aimAt","aimAtAndFire","reload",src);
      Promise.resolve(fn(api.press,api.keyDown,api.keyUp,api.tap,api.wait,api.move,api.aim,api.click,api.fire,api.loop,api.goto,api.isStopped,api.log,api.forward,api.back,api.left,api.right,api.getState,api.nearestEnemy,api.aimAt,api.aimAtAndFire,api.reload)).then(function(){console.log("[Macro] done")},function(e){console.error("[Macro] error",e)});
      console.log("%c"+__NAME__+" running. Run window.__foodfpsStopMacro() to stop.","color:#0f0;font-weight:bold");
    }catch(e){console.error("[Macro] compile error",e)}
  })();`;
  const filled = inlineRuntime
    .replace("__SOURCE__", JSON.stringify(source))
    .replace("__NAME__", JSON.stringify(name));
  return "javascript:" + encodeURIComponent(filled);
}
