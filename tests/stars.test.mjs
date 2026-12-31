// Named stars: directions from the catalogue and distances from the table, checked against known values,
// so a shifted index or a broken data chunk shows up (a star would land in another star's place).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { load, root } from "./harness.mjs";

const T = load();
const chunk = (f) => { const ctx = { M: {} }; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(root, "dist", f), "utf8").replace(/^export\s+const\s+(\w+)/gm, "M.$1"), ctx); return ctx.M; };
const M = chunk("hsv-stars.js"); T.CHUNK_SET.stars(M);
const S = T.decodeStars(), idx = new Map(S.map((s, i) => [s.n, i]).filter(([n]) => n)), dist = new Map(M.BSC_DIST.map((r) => [r[0], r[1]]));
const deg = (x) => (x * 180) / Math.PI;

// RA, Dec (J2000, degrees) and distance in light years (the table's Wikipedia values)
const KNOWN = { Polaris: [37.95, 89.26, 447], Dubhe: [165.93, 61.75, 123], Merak: [165.46, 56.38, 79.7], Canopus: [95.99, -52.70, 309], Betelgeuse: [88.79, 7.41, null], Vega: [279.23, 38.78, null] };

for (const [n, [ra, de, ly]] of Object.entries(KNOWN)) test(`${n} is where it should be`, () => {
  assert.ok(idx.has(n), `${n} is named`);
  const v = S[idx.get(n)].v, r = (deg(Math.atan2(v[1], v[0])) + 360) % 360, d = deg(Math.asin(v[2]));
  assert.ok(Math.abs(r - ra) < 0.05 && Math.abs(d - de) < 0.05, `${n}: RA ${r.toFixed(2)} Dec ${d.toFixed(2)}`);
  if (ly != null) assert.ok(Math.abs(dist.get(idx.get(n)) - ly) <= 1, `${n}: ${dist.get(idx.get(n))} ly`);
});

test("Polaris–Dubhe 28.7° apart, as on the sky", () => {
  const u = S[idx.get("Polaris")].v, w = S[idx.get("Dubhe")].v;
  assert.ok(Math.abs(deg(Math.acos(u[0] * w[0] + u[1] * w[1] + u[2] * w[2])) - 28.7) < 0.1);
});
