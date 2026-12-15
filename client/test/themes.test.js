import test from "node:test";
import assert from "node:assert/strict";
import { THEMES, channels } from "../src/themes.js";
import { STAY_MINUTES } from "../src/evening.js";

// WCAG kontrast oranı
function luminance(hex) {
  const [r, g, b] = channels(hex).split(" ").map((v) => {
    const c = Number(v) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

test("her kategorinin bir teması var", () => {
  for (const c of Object.keys(STAY_MINUTES)) assert.ok(THEMES[c], c);
});

test("temalarda yazılar okunur (en az 4,5:1)", () => {
  for (const [key, { colors: c }] of Object.entries(THEMES)) {
    const pairs = [
      ["ink yazı / paper zemin", c.ink, c.paper],
      ["nar yazı / paper zemin", c.nar, c.paper],
      ["bogaz yazı / paper zemin", c.bogaz, c.paper],
      ["beyaz yazı / nar düğme", "#FFFFFF", c.nar],
      ["paper yazı / ink panel", c.paper, c.ink],
      ["lamp yazı / ink panel", c.lamp, c.ink],
      ["paper yazı / dusk yüzey", c.paper, c.dusk],
    ];
    for (const [what, fg, bg] of pairs) {
      const ratio = contrast(fg, bg);
      assert.ok(ratio >= 4.5, `${key}: ${what} ${ratio.toFixed(2)}`);
    }
  }
});

test("renk kanalları", () => {
  assert.equal(channels("#C2253F"), "194 37 63");
});
