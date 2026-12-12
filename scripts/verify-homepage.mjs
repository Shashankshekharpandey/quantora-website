import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const base = new URL(process.env.QUANTORA_PREVIEW_URL || "http://127.0.0.1:4173/");
const output = path.join(os.tmpdir(), "quantora-brand-review");
fs.mkdirSync(output, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.QUANTORA_BROWSER || undefined });

try {
  const desktop = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const errors = [];
  for (const page of [desktop, mobile]) {
    page.on("pageerror", e => errors.push(e.message));
    page.on("response", response => {
      if (new URL(response.url()).origin === base.origin && !response.ok()) errors.push(response.status() + " " + response.url());
    });
    await page.route("**/*", route => new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort());
  }
  const status = (page, value) => page.waitForFunction(text =>
    document.querySelector("#work-showcase")?.parentElement.querySelector("[data-position]")?.textContent === text, value);

  // Fonts are self-hosted and actually load.
  await desktop.goto(base.href, { waitUntil: "networkidle" });
  assert.ok(await desktop.evaluate(async () => { await document.fonts.ready; return document.fonts.check("16px Geist") && document.fonts.check("italic 40px 'Instrument Serif'"); }));
  // Hero headline uses the masked line reveal and the motion layer initialised.
  assert.equal(await desktop.locator(".qx-hero h1 .qx-lines > span > span, .qx-hero h1 > span > span").first().evaluate(el => getComputedStyle(el).animationName), "qx-line");
  assert.equal(await desktop.evaluate(() => window.qxMotion), true);
  // Hero imagery renders.
  for (const img of await desktop.locator(".qx-hero img").all()) assert.ok(await img.evaluate(el => el.decode().then(() => el.naturalWidth > 0)));

  // Work gallery: buttons, dots and keyboard.
  await desktop.locator("#work").scrollIntoViewIfNeeded();
  await status(desktop, "01 / 0" + await desktop.locator("#work [data-go]:not([hidden])").count());
  await desktop.getByRole("button", { name: "Next walkthrough", exact: true }).click();
  await status(desktop, "02 / 0" + await desktop.locator("#work [data-go]:not([hidden])").count());
  assert.ok(await desktop.locator("#work-showcase").evaluate(e => e.scrollLeft) > 0);
  await desktop.locator("#work-showcase").press("Home");
  await status(desktop, "01 / 0" + await desktop.locator("#work [data-go]:not([hidden])").count());

  // Scroll reveals fire for every observed element, including clip-path reveals.
  const height = await desktop.evaluate(() => document.body.scrollHeight);
  for (let y = 0; y < height; y += 300) { await desktop.evaluate(y => scrollTo(0, y), y); await desktop.waitForTimeout(80); }
  await desktop.waitForTimeout(500);
  assert.deepEqual(await desktop.evaluate(() => [...document.querySelectorAll("[data-reveal],[data-observe]")].filter(e => !e.classList.contains("is-in")).map(e => e.className)), []);
  await desktop.screenshot({ path: path.join(output, "homepage-desktop.png"), fullPage: true });

  // Mobile: swipe the work gallery.
  await mobile.goto(base.href, { waitUntil: "networkidle" });
  const track = mobile.locator("#work-showcase");
  await track.scrollIntoViewIfNeeded();
  const total = await mobile.locator("#work [data-go]:not([hidden])").count();
  await status(mobile, "01 / " + String(total).padStart(2, "0"));
  const bounds = await track.boundingBox();
  const cdp = await mobile.context().newCDPSession(mobile);
  const y = Math.round(bounds.y + Math.min(120, bounds.height / 2));
  const start = Math.round(bounds.x + bounds.width * .85), stop = Math.round(bounds.x + bounds.width * .1);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: start, y }] });
  for (let i = 1; i <= 8; i++) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: Math.round(start + (stop - start) * i / 8), y }] });
    await new Promise(r => setTimeout(r, 12));
  }
  await new Promise(r => setTimeout(r, 125));
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await status(mobile, "02 / " + String(total).padStart(2, "0"));

  // Key routes render on both viewports without horizontal overflow or broken images.
  const routes = ["/", "/internship/", "/shashank-shekhar-pandey/", "/services/ai-consulting/", "/services/ai-product-development/", "/case-studies/", "/internship/study-materials/", "/contact/"];
  for (const [page, tag] of [[desktop, "desktop"], [mobile, "mobile"]]) {
    for (const route of routes) {
      await page.goto(new URL(route, base).href, { waitUntil: "networkidle" });
      assert.ok(await page.locator("h1").first().isVisible(), tag + " " + route);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "overflow " + tag + " " + route);
      for (const img of await page.locator("main img[fetchpriority='high']").all()) await img.evaluate(el => el.decode());
    }
  }
  assert.deepEqual(errors, []);
  console.log("Verified fonts, hero motion and imagery, gallery buttons/keyboard/swipe, scroll reveals and responsive rendering.");
  console.log(output);
} finally {
  await browser.close();
}
