// The files users get: one version everywhere, every chunk present.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { load, root } from "./harness.mjs";

const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));

test("the card's version is package.json's", () => assert.equal(load().VERSION, pkg.version));

test("every chunk the card can load is in dist, with the same version", () => {
  const card = fs.readFileSync(path.join(root, "dist/home-space-view.js"), "utf8");
  const line = card.split("\n").find((l) => l.includes("CHUNK_SET = {")) || "", names = [...line.matchAll(/\b(\w+): \(m\) => \{/g)].map((x) => x[1]);
  assert.ok(names.length >= 5, `chunks named in the card: ${names}`);
  for (const n of names) {
    const f = path.join(root, `dist/hsv-${n}.js`); assert.ok(fs.existsSync(f), `dist/hsv-${n}.js exists`);
    assert.match(fs.readFileSync(f, "utf8").slice(0, 200), new RegExp(`Home Space View ${pkg.version.replace(/\./g, "\\.")}:`), `hsv-${n}.js is ${pkg.version}`);
  }
});
