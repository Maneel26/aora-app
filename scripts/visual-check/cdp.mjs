// Minimal Chrome DevTools Protocol driver for local screenshots of the dev server.
import { spawn } from "node:child_process";
import { writeFileSync, mkdirSync, rmSync } from "node:fs";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const DIR = decodeURIComponent(new URL(".", import.meta.url).pathname);
const PORT = 9333;

export async function withBrowser(fn) {
  mkdirSync(DIR + "out", { recursive: true });
  const proc = spawn(CHROME, [
    "--headless=new",
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${DIR}profile`,
    "--no-first-run",
    "--no-default-browser-check",
    "--hide-scrollbars",
    "about:blank",
  ], { stdio: "ignore" });
  try {
    let target;
    for (let i = 0; i < 50; i++) {
      try {
        const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
        target = list.find((t) => t.type === "page");
        if (target) break;
      } catch {}
      await new Promise((r) => setTimeout(r, 200));
    }
    const ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((r) => ws.addEventListener("open", r, { once: true }));
    let id = 0;
    const pending = new Map();
    const listeners = new Map();
    ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && pending.has(msg.id)) {
        pending.get(msg.id)(msg);
        pending.delete(msg.id);
      } else if (msg.method && listeners.has(msg.method)) {
        for (const cb of listeners.get(msg.method)) cb(msg.params);
      }
    });
    const on = (method, cb) => {
      if (!listeners.has(method)) listeners.set(method, new Set());
      listeners.get(method).add(cb);
      return () => listeners.get(method).delete(cb);
    };
    const send = (method, params = {}) =>
      new Promise((resolve, reject) => {
        const mid = ++id;
        pending.set(mid, (m) => (m.error ? reject(new Error(method + ": " + m.error.message)) : resolve(m.result)));
        ws.send(JSON.stringify({ id: mid, method, params }));
      });
    await send("Page.enable");
    await send("Runtime.enable");
    const page = {
      async viewport(width, height, mobile = false) {
        await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 2, mobile });
      },
      async go(url, wait = 3000) {
        await send("Page.navigate", { url });
        await new Promise((r) => setTimeout(r, wait));
      },
      async eval(expression) {
        const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
        if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 400));
        return r.result.value;
      },
      async shot(name, { fullHeight } = {}) {
        const params = { format: "png" };
        if (fullHeight) {
          const h = await this.eval("Math.max(document.documentElement.scrollHeight, document.querySelector('main')?.scrollHeight || 0)");
          params.captureBeyondViewport = true;
          params.clip = { x: 0, y: 0, width: fullHeight, height: Math.min(h, 6000), scale: 1 };
        }
        const { data } = await send("Page.captureScreenshot", params);
        writeFileSync(`${DIR}out/${name}.png`, Buffer.from(data, "base64"));
        return `${DIR}out/${name}.png`;
      },
      wait: (ms) => new Promise((r) => setTimeout(r, ms)),
      /** A real (trusted) mouse-wheel event at viewport point x,y. */
      async wheel(x, y, deltaY) {
        await send("Input.dispatchMouseEvent", { type: "mouseWheel", x, y, deltaX: 0, deltaY });
      },
      /** A real key press (e.g. "PageDown", "End"). */
      async press(key, code = key, keyCode = 0) {
        // Enter carries its character so native <button>s activate exactly as for a person.
        const text = key === "Enter" ? "\r" : undefined;
        await send("Input.dispatchKeyEvent", { type: "keyDown", key, code, windowsVirtualKeyCode: keyCode, ...(text ? { text, unmodifiedText: text } : {}) });
        await send("Input.dispatchKeyEvent", { type: "keyUp", key, code, windowsVirtualKeyCode: keyCode });
      },
      /** Runs `source` in every new document before any page script (Page.addScriptToEvaluateOnNewDocument). */
      async addInitScript(source) {
        await send("Page.addScriptToEvaluateOnNewDocument", { source });
      },
      /** Subscribe to a CDP event (e.g. "Runtime.consoleAPICalled"); returns an unsubscribe function. */
      on,
      /** Real (trusted) pointer events, so :hover and :active apply exactly as for a person. */
      async mouseMove(x, y) {
        await send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
      },
      async mouseDown(x, y) {
        await send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
      },
      async mouseUp(x, y) {
        await send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });
      },
      /** Emulates prefers-reduced-motion: "reduce" | "no-preference". */
      async reducedMotion(value) {
        await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value }] });
      },
      /**
       * Records the screen while `fn` runs (CDP screencast — a frame for every visual change). Frames
       * land in out/<name>/ as PNGs with a frames.json of timestamps (seconds); make-gif.py turns them
       * into a GIF. Returns the number of frames captured.
       */
      async record(name, fn) {
        const dir = `${DIR}out/${name}`;
        rmSync(dir, { recursive: true, force: true });
        mkdirSync(dir, { recursive: true });
        const frames = [];
        const off = on("Page.screencastFrame", (params) => {
          frames.push({ data: params.data, t: params.metadata.timestamp });
          send("Page.screencastFrameAck", { sessionId: params.sessionId }).catch(() => {});
        });
        await send("Page.startScreencast", { format: "png", everyNthFrame: 1 });
        try {
          await fn();
        } finally {
          await new Promise((r) => setTimeout(r, 250));
          await send("Page.stopScreencast");
          off();
        }
        frames.forEach((f, i) => writeFileSync(`${dir}/frame-${String(i).padStart(4, "0")}.png`, Buffer.from(f.data, "base64")));
        writeFileSync(`${dir}/frames.json`, JSON.stringify(frames.map((f) => f.t)));
        return frames.length;
      },
      /**
       * Holds every request whose URL matches `urlPattern` (CDP Fetch, glob syntax) until released —
       * e.g. to keep a loading state on screen for a capture. `release()` lets held requests through
       * (later matches are held again); `stop()` releases everything and stops intercepting.
       */
      async holdRequests(urlPattern) {
        const held = [];
        const off = on("Fetch.requestPaused", (p) => held.push(p.requestId));
        await send("Fetch.enable", { patterns: [{ urlPattern, requestStage: "Request" }] });
        const releaseAll = async () => { for (const id of held.splice(0)) await send("Fetch.continueRequest", { requestId: id }).catch(() => {}); };
        return {
          held: () => held.length,
          release: releaseAll,
          async stop() { off(); await releaseAll(); await send("Fetch.disable"); },
        };
      },
      /** Emulates a touch screen (so `(hover: none)` / `(pointer: coarse)` match, as on a phone). */
      async touch(enabled) {
        await send("Emulation.setTouchEmulationEnabled", enabled ? { enabled, maxTouchPoints: 5 } : { enabled });
      },
      /** Emulates the OS appearance setting (prefers-color-scheme): "light" | "dark". */
      async colorScheme(value) {
        await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value }] });
      },
    };
    return await fn(page);
  } finally {
    proc.kill();
  }
}
