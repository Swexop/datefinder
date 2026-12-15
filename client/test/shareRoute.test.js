import test from "node:test";
import assert from "node:assert/strict";
import { buildShareUrl, readShareHash } from "../src/shareRoute.js";

globalThis.window = { location: { origin: "https://datefinder.example", pathname: "/" } };

const route = [
  { place_id: "osm-1", name: "KONT Moda", address: "Moda", geometry: { location: { lat: 40.98123456, lng: 29.0251 } }, category: "cafe", stay_min: 60, leg_mode: "walk", opening_hours_text: "Mo-Su 08:00-22:30", source: "osm" },
  { place_id: "ChIJabcdefghij", name: "Çikolata Dükkanı", address: "Kadıköy", geometry: { location: { lat: 40.99, lng: 29.03 } }, category: "patisserie", source: "google" },
];

const hashOf = (url) => url.slice(url.indexOf("#"));

test("link gidip geldiğinde rota aynı kalır", async () => {
  const url = await buildShareUrl({ routeName: "Moda akşamı", startTime: "19:15", start: { query: "Kadıköy İskele", label: "Kadıköy", lat: 40.99, lng: 29.02 }, route });
  assert.ok(url.startsWith("https://datefinder.example/#rota="));
  const shared = await readShareHash(hashOf(url));
  assert.equal(shared.routeName, "Moda akşamı");
  assert.equal(shared.startTime, "19:15");
  assert.equal(shared.start.query, "Kadıköy İskele");
  assert.equal(shared.route.length, 2);
  assert.equal(shared.route[0].name, "KONT Moda");
  assert.equal(shared.route[0].geometry.location.lat, 40.98123); // 5 basamağa yuvarlanır
  assert.equal(shared.route[0].leg_mode, "walk");
  assert.equal(shared.route[0].source, "osm");
  assert.equal(shared.route[1].source, "google");
  assert.equal(shared.route[1].stay_min, undefined);
});

test("o anki konum linke girmez", async () => {
  const url = await buildShareUrl({ routeName: "", startTime: "19:00", start: { current: true, lat: 41.0, lng: 29.0 }, route });
  const shared = await readShareHash(hashOf(url));
  assert.equal(shared.start, null);
});

test("bozuk ya da değiştirilmiş link yok sayılır", async () => {
  assert.equal(await readShareHash("#rota=zBOZUK!!"), null);
  assert.equal(await readShareHash("#baska"), null);
  const bad = Buffer.from(JSON.stringify({ v: 1, st: "99:99", r: [{ n: "x", y: 200, x: 29 }, { n: "<b>ok</b>", y: 41, x: 29, m: "uçak", s: 9999 }] })).toString("base64url");
  const shared = await readShareHash("#rota=j" + bad);
  assert.equal(shared.route.length, 1); // geçersiz koordinatlı durak atıldı
  assert.equal(shared.startTime, null);
  assert.equal(shared.route[0].leg_mode, undefined);
  assert.equal(shared.route[0].stay_min, undefined);
});
