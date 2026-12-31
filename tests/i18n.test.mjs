// Every language has the same shape as English: no missing layer names, menu entries or strings.
import test from "node:test";
import assert from "node:assert/strict";
import { load } from "./harness.mjs";

const T = load();
const LANGS = ["en", "fi", "sv", "nb", "da", "de", "fr", "es", "it", "nl", "pt", "pl", "zh", "ja"];
const shape = (v) => Array.isArray(v) ? v.map(shape) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, shape(v[k])])) : typeof v;

for (const name of ["STR", "LY", "SS", "EV", "FL", "CZ", "BD"]) {
  test(`${name}: all 14 languages, same shape as English`, () => {
    const t = T[name]; assert.ok(t, `${name} is defined`);
    for (const l of LANGS) {
      assert.ok(t[l], `${name}.${l} exists`);
      assert.deepEqual(shape(t[l]), shape(t.en), `${name}.${l} has the same entries as ${name}.en`);
    }
  });
}

test("every solar-system layer has a name in the menu", () => {
  const lyr = T.CZ_LYR, solar = T.SCENE_LAYERS.solar;
  for (const k of solar) if (k in lyr) for (const l of LANGS) assert.equal(typeof T.CZ[l].lyr[lyr[k]], "string", `${k} in ${l}`);
});
