import test from "node:test";
import assert from "node:assert/strict";
import { parseOpeningHours, checkStay } from "../src/openingHours.js";

const h = (hh, mm = 0) => hh * 60 + mm;
const monday = new Date(2026, 11, 14); // 14 Aralık 2026 Pazartesi
const saturday = new Date(2026, 11, 19);
const sunday = new Date(2026, 11, 20);

test("gün aralıkları ve kapalı gün", () => {
  const week = parseOpeningHours("Tu-Su 09:00-22:00; Mo off");
  assert.deepEqual(week[0], []);
  assert.deepEqual(week[1], [[h(9), h(22)]]);
  assert.deepEqual(week[6], [[h(9), h(22)]]);
});

test("gece yarısını geçen saatler ertesi güne taşar", () => {
  const week = parseOpeningHours("Fr,Sa 18:00-02:00");
  assert.deepEqual(week[5], [[h(18), h(26)]]);
});

test("virgülle ayrılmış gün listesi kuralları bölmez", () => {
  const week = parseOpeningHours("Mo, We-Su 10:00-20:00");
  assert.deepEqual(week[0], [[h(10), h(20)]]);
  assert.deepEqual(week[1], []);
  assert.deepEqual(week[2], [[h(10), h(20)]]);
});

test("7/24 ve bilinmeyen biçim", () => {
  assert.equal(parseOpeningHours("24/7").length, 7);
  assert.equal(parseOpeningHours("sunrise-sunset"), null);
  assert.equal(parseOpeningHours("07.30-22.30"), null);
  assert.equal(checkStay("bilinmiyor", monday, h(19), h(20)), null);
});

test("kalış sırasında kapanıyor", () => {
  const r = checkStay("Mo-Su 09:00-22:30", monday, h(21, 30), h(23));
  assert.deepEqual(r, { status: "closes", until: h(22, 30) });
});

test("bütün kalış boyunca açık", () => {
  const r = checkStay("Mo-Su 09:00-23:00", monday, h(19), h(20));
  assert.deepEqual(r, { status: "open", until: h(23) });
});

test("o gün kapalı", () => {
  const r = checkStay("Tu-Su 09:00-22:00; Mo off", monday, h(19), h(20));
  assert.equal(r.status, "closed");
  assert.equal(r.opensAt, null);
});

test("açılmadan önce varış", () => {
  const r = checkStay("Mo-Su 20:00-23:00", monday, h(19), h(20));
  assert.deepEqual(r, { status: "closed", opensAt: h(20), closedAt: null });
});

test("cumartesi gecesi gece yarısından sonraki durak", () => {
  const text = "Sa 10:00-02:00; Su off";
  assert.equal(checkStay(text, saturday, h(25), h(27)).status, "closes");
  assert.equal(checkStay(text, sunday, h(20), h(21)).status, "closed");
});
