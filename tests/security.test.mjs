// Security rules from the HACS review (frenck, 31.12.2026): text from outside goes through esc() before it becomes HTML,
// and every place the card writes HTML is known. A new innerHTML fails here until it has been reviewed and added below.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { load, root } from "./harness.mjs";

const P = load().HomeSpaceView.prototype;

test("esc() neutralises markup and attribute breakouts", () => {
  assert.equal(P.esc(`<img src=x onerror="alert(1)">`), "&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
  assert.equal(P.esc(`' onmouseover='x`), "&#39; onmouseover=&#39;x");
  assert.equal(P.esc("Tom & Jerry"), "Tom &amp; Jerry");
  assert.equal(P.esc(null), ""); assert.equal(P.esc(42), "42");
});

// Reviewed places that write HTML (the element each assigns to). Rows and details are built with esc() on every outside value.
const REVIEWED = ["this.root", "this.lyEl", "this.srcEl", "this.scnEl", "this.stgEl", "this.infoEl", "this.evEl", "this.detailEl", "this.srList", "this.lgEl"];

test("every innerHTML in the card has been reviewed", () => {
  const files = fs.readdirSync(path.join(root, "src")).filter((f) => f.endsWith(".js"));
  const found = [];
  for (const f of files) for (const m of fs.readFileSync(path.join(root, "src", f), "utf8").matchAll(/([\w.]+)\.innerHTML\s*=/g)) found.push(`${f}: ${m[1]}`);
  const unknown = found.filter((x) => !REVIEWED.includes(x.split(": ")[1]));
  assert.deepEqual(unknown, [], "new HTML insertion: escape every outside value with esc(), then add it to REVIEWED");
  assert.ok(!found.some((x) => /outerHTML|insertAdjacentHTML/.test(x)));
  for (const f of files) assert.doesNotMatch(fs.readFileSync(path.join(root, "src", f), "utf8"), /\beval\(|new Function\(|insertAdjacentHTML|document\.write/, `${f}: no eval, new Function or document.write`);
});
