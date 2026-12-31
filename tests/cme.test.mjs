// Coronal mass ejections: hit classes and the front timed to NASA's arrival.
import test from "node:test";
import assert from "node:assert/strict";
import { load } from "./harness.mjs";

const P = load().HomeSpaceView.prototype;
const t21 = Date.parse("2026-12-30T00:00:00Z"), arr = Date.parse("2027-01-01T12:00:00Z");

test("hit class: no forecast 0, head on 2, glancing blow 1", () => {
  assert.equal(P.cmeHit.call({}, { lat: 0, lon: 0, ha: 40 }), 0);
  assert.equal(P.cmeHit.call({}, { lat: 0, lon: 5, ha: 40, arr, gb: false }), 2);
  assert.equal(P.cmeHit.call({}, { lat: 0, lon: 50, ha: 40, arr, gb: true }), 1);
  assert.equal(P.cmeHit.call({}, { lat: 0, lon: 5, ha: 40, arr, gb: true }), 2, "a 'glancing' flag inside the cone is still head on");
});

test("the front reaches the Earth (0.985 au) exactly at the forecast arrival", () => {
  const c = { t21, arr, v: 1144 };
  assert.ok(Math.abs(P.cmeFront.call({}, c, arr) - 0.985) < 1e-9);
  assert.ok(P.cmeFront.call({}, c, arr - 36e5) < 0.985, "an hour before it is short of the Earth");
  assert.equal(P.cmeFront.call({}, c, t21 - 1000), 0.1, "nothing before it leaves the Sun");
});

test("without a forecast the front moves by the drag model alone", () => {
  const c = { t21, v: 1000 }, r1 = P.cmeFront.call({}, c, t21 + 864e5), r2 = P.cmeFront.call({}, c, t21 + 2 * 864e5);
  assert.ok(r1 > 0.1 && r2 > r1, `moves outward: ${r1} → ${r2}`);
  assert.ok(r2 - r1 < r1 - 0.1, "and slows down (drag)");
});
