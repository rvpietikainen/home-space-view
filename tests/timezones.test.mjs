// The new day layer's time zones (dist/hsv-tz.js).
import test from "node:test";
import assert from "node:assert/strict";
import { load, chunkConst } from "./harness.mjs";

const T = load();
const zones = T.decodeTZ(chunkConst("tz", "TZ_ZONES"), chunkConst("tz", "TZ_NAMES").split("|"));
const inBox = (z, la, lo) => la >= z.s && la <= z.n && [lo, lo + 360, lo - 360].some((x) => x >= z.w && x <= z.e);

test("every zone decodes with rings, a name slot and an offset from −12 to +14", () => {
  assert.ok(zones.length > 100, `${zones.length} zones`);
  assert.equal(chunkConst("tz", "TZ_NAMES").split("|").length, zones.length, "one name per zone");
  for (const z of zones) { assert.ok(z.rings.length > 0); assert.ok(z.off >= -12 && z.off <= 14, `offset ${z.off}`); assert.ok(z.e >= z.w); }
});

test("known places fall in a zone with the right offset", () => {
  for (const [name, la, lo, off] of [["Helsinki", 60.17, 24.94, 2], ["Delhi", 28.61, 77.21, 5.5], ["Kathmandu", 27.7, 85.32, 5.75], ["Tehran", 35.69, 51.39, 3.5], ["Kiritimati", 1.87, -157.4, 14], ["Tokyo", 35.68, 139.69, 9]])
    assert.ok(zones.some((z) => z.off === off && inBox(z, la, lo)), `${name} in a UTC${off >= 0 ? "+" : ""}${off} zone`);
});

test("summer time flags: New Zealand south, Finland north, India none", () => {
  const flag = (la, lo, off) => zones.filter((z) => z.off === off && inBox(z, la, lo)).map((z) => z.dst);
  assert.ok(flag(-41.29, 174.78, 12).includes(-1), "Wellington keeps southern summer time");
  assert.ok(flag(60.17, 24.94, 2).includes(1), "Helsinki keeps northern summer time");
  assert.ok(flag(28.61, 77.21, 5.5).every((d) => d === 0), "India keeps none");
});
