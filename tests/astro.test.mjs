// Positions checked against known values.
import test from "node:test";
import assert from "node:assert/strict";
import { load } from "./harness.mjs";

const T = load();
const len = (v) => Math.hypot(...v);
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b} (±${tol})`);

test("latitude/longitude ↔ unit vector round trip", () => {
  for (const [la, lo] of [[0, 0], [60.17, 24.94], [-33.87, 151.21], [89.9, -120], [-45, 179.99]]) {
    const v = T.ll2v(la, lo); near(len(v), 1, 1e-12, "unit length");
    const [la2, lo2] = T.v2ll(v); near(la2, la, 1e-9, "latitude"); near(lo2, lo, 1e-9, "longitude");
  }
});

test("Earth–Sun distance at perihelion and aphelion (JPL: 0.98330 au on 3 Jan 2027, 1.01668 au on 6 Jul 2026)", () => {
  const E = T.PLANETS[2], at = (iso) => len(T.planetXYZ(E, T.days(Date.parse(iso))));
  near(at("2027-01-03T00:00:00Z"), 0.98330, 0.0005, "perihelion 2027");
  near(at("2026-07-06T00:00:00Z"), 1.01668, 0.0005, "aphelion 2026");
});

test("Mars–Sun distance stays within its orbit (1.381–1.666 au)", () => {
  const M = T.PLANETS[3];
  for (let i = 0; i < 24; i++) { const r = len(T.planetXYZ(M, T.days(Date.UTC(2027, i, 1)))); assert.ok(r > 1.38 && r < 1.667, `Mars at ${r} au`); }
});
