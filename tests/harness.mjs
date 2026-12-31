// Loads the built card (dist/home-space-view.js, the file users get) into a sandbox with a minimal browser stub,
// and hands back the names the tests need. No browser, no dependencies: plain `node --test`.
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const NAMES = ["CHUNK_SET", "decodeStars", "BSC_DIST", "farStars", "VERSION", "ll2v", "v2ll", "days", "planetXYZ", "PLANETS", "decodeTZ", "STR", "LY", "SS", "EV", "FL", "CZ", "BD", "PHASES", "SCENE_LAYERS", "CZ_LYR", "HomeSpaceView"];

let cached;
export function load() {
  if (cached) return cached;
  const src = fs.readFileSync(path.join(root, "dist/home-space-view.js"), "utf8").replace(/import\.meta\.url/g, '"file:///card/home-space-view.js"');
  class El { attachShadow() { return { innerHTML: "", querySelector: () => null, querySelectorAll: () => [], appendChild() {}, addEventListener() {} }; } }
  const store = new Map();
  const ctx = {
    console, Intl, performance, setTimeout, clearTimeout, URL,
    HTMLElement: El, customElements: { define() {}, get() {} },
    document: { createElement: () => ({ getContext: () => null, style: {}, addEventListener() {} }), addEventListener() {} },
    navigator: { language: "en" }, location: { href: "" },
    localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) },
    fetch: () => Promise.reject(new Error("no network in tests")), atob: (s) => Buffer.from(s, "base64").toString("binary"),
    matchMedia: () => ({ matches: false, addEventListener() {} }), requestAnimationFrame() {}, ResizeObserver: class { observe() {} },
  };
  ctx.window = ctx; ctx.window.customCards = [];
  vm.createContext(ctx);
  // the build wraps everything in one function scope: hand the names out from inside it, just before it closes
  const grab = `;globalThis.__exports = { ${NAMES.map((n) => `${n}: typeof ${n} === "undefined" ? undefined : ${n}`).join(", ")} };`;
  const end = src.lastIndexOf("})();"); if (end < 0) throw new Error("dist/home-space-view.js: the closing })(); is missing");
  vm.runInContext(src.slice(0, end) + grab + "\n" + src.slice(end), ctx, { filename: "home-space-view.js" });
  cached = ctx.__exports;
  return cached;
}

// A chunk (dist/hsv-<name>.js) is an ES module of constants; read one constant's value by evaluating the file in a sandbox.
export function chunkConst(name, constName) {
  const src = fs.readFileSync(path.join(root, `dist/hsv-${name}.js`), "utf8").replace(/^export\s+/gm, "");
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext(`${src}\n;globalThis.__v = typeof ${constName} === "undefined" ? undefined : ${constName};`, ctx);
  return ctx.__v;
}
