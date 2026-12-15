import test from "node:test";
import assert from "node:assert/strict";
import { buildTimeline, defaultLegMode, formatTime, parseTime, timeWithSuffix } from "../src/evening.js";

const stop = (lat, lng, extra = {}) => ({ geometry: { location: { lat, lng } }, ...extra });

test("saat okuma ve yazma", () => {
  assert.equal(parseTime("19:30"), 19 * 60 + 30);
  assert.equal(formatTime(25 * 60 + 5), "01:05");
});

test("Türkçe saat ekleri son okunan kelimeye göre", () => {
  const cases = [
    ["00:00", "dative", "00:00'a"], ["00:00", "locative", "00:00'da"],
    ["12:00", "dative", "12:00'ye"], ["12:00", "locative", "12:00'de"],
    ["13:00", "dative", "13:00'e"], ["13:00", "locative", "13:00'te"],
    ["16:00", "dative", "16:00'ya"], ["16:00", "locative", "16:00'da"],
    ["19:30", "dative", "19:30'a"], ["20:15", "locative", "20:15'te"],
    ["23:45", "dative", "23:45'e"],
  ];
  for (const [time, kind, expected] of cases) assert.equal(timeWithSuffix(parseTime(time), kind), expected, time);
});

test("zaman çizelgesi kalış ve yol sürelerini toplar", () => {
  const route = [stop(40.98, 29.02, { stay_min: 60 }), stop(40.99, 29.03, { stay_min: 30 })];
  const t = buildTimeline(route, "19:00", () => 15);
  assert.equal(t.stops[0].arrive, 19 * 60);
  assert.equal(t.stops[0].leave, 20 * 60);
  assert.equal(t.stops[1].arrive, 20 * 60 + 15);
  assert.equal(t.end, 20 * 60 + 45);
});

test("yakın duraklar yürüyüş, uzaklar toplu taşıma", () => {
  const p = (lat, lng) => ({ lat, lng });
  assert.equal(defaultLegMode(p(40.98, 29.02), p(40.985, 29.025)), "walk");
  assert.equal(defaultLegMode(p(40.98, 29.02), p(41.04, 28.98)), "transit");
});
