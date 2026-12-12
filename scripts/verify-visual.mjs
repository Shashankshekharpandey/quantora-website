import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const base = new URL(process.env.QUANTORA_PREVIEW_URL || "http://127.0.0.1:4173/");
const browser = await chromium.launch({
  executablePath: process.env.QUANTORA_BROWSER || undefined
});

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route("**/*", route => {
    const local = new URL(route.request().url()).origin === base.origin;
    return local ? route.continue() : route.abort();
  });

  // Founder page: portrait, navigation, project illustrations, FAQ.
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const response = await page.goto(new URL("/shashank-shekhar-pandey/", base).href);
    assert.equal(response.status(), 200);
    assert.equal(await page.locator("main h1").isVisible(), true);
    assert.match(await page.locator("main h1").innerText(), /Shashank\s+Shekhar\s+Pandey/);
    assert.ok(await page.locator(".qx-fhero img").evaluate(img => img.decode().then(() => img.naturalWidth > 0)));
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await page.getByRole("link", { name: "Explore my work" }).click();
    assert.equal(new URL(page.url()).hash, "#profile-projects");
    assert.equal(await page.locator("#profile-projects figure svg[role='img']").count(), 4);
    assert.equal(await page.locator("#profile-projects .qx-work-kind").count(), 4);
    const question = page.locator("#profile-faq summary").first();
    await question.press("Enter");
    assert.notEqual(await page.locator("#profile-faq details").first().getAttribute("open"), null);
  }

  // Internship: sticky syllabus story follows scroll.
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(new URL("/internship/", base).href);
  const topic = page.locator("#domains [data-topic]").nth(5);
  await topic.evaluate(el => el.scrollIntoView({ block: "center" }));
  await page.waitForFunction(() => document.querySelector(".qx-stage-visual [data-scene='5']")?.classList.contains("is-active"));
  assert.equal(await page.locator("[data-stage-count]").innerText(), "06");
  // Syllabus tabs and program preselection.
  await page.locator("[data-plan='6month']").click();
  assert.equal(await page.locator("#plan-6month").isVisible(), true);
  // Open the 12-month panel (tap behaviour) so it stays expanded while the pointer moves to its button.
  await page.locator(".qx-program--12").scrollIntoViewIfNeeded();
  await page.locator(".qx-program--12").click({ position: { x: 20, y: 20 } });
  await page.waitForFunction(() => document.querySelector(".qx-program--12")?.classList.contains("is-open"));
  await page.waitForTimeout(1000);
  await page.locator(".qx-program--12 a[data-program='1year']").click();
  await page.waitForFunction(() => document.getElementById("program")?.value === "1year");
  // Certificate reveals and tilts.
  await page.locator("#certificate .qx-cert").scrollIntoViewIfNeeded();
  await page.waitForFunction(() => document.querySelector(".qx-cert-wrap")?.classList.contains("is-in"));
  const box = await page.locator(".qx-cert").boundingBox();
  await page.mouse.move(box.x + box.width * .9, box.y + box.height * .2);
  await page.waitForTimeout(300);
  assert.notEqual(await page.locator(".qx-cert").evaluate(el => el.style.getPropertyValue("--ry")), "0deg");

  // Architecture diagrams: homepage pipeline draws in; labs keeps its own motion.
  await page.goto(base.href);
  await page.locator(".q-diagram").scrollIntoViewIfNeeded();
  await page.locator(".q-diagram.is-in").waitFor();
  await page.goto(new URL("/labs/", base).href);
  await page.locator(".q-diagram").scrollIntoViewIfNeeded();
  await page.locator(".q-diagram[data-flow-active]").waitFor();

  // Reduced motion: no reveal animations and content visible immediately.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(new URL("/labs/", base).href);
  const diagram = page.locator(".q-diagram");
  await diagram.scrollIntoViewIfNeeded();
  assert.equal(await diagram.getAttribute("data-flow-active"), null);
  assert.equal(await diagram.locator("path").evaluate(el => getComputedStyle(el).animationName), "none");
  await page.goto(new URL("/internship/", base).href);
  assert.equal(await page.locator("#programs-title").evaluate(el => getComputedStyle(el).opacity), "1");
  assert.equal(await page.locator(".qx-ihero h1 > span > span").first().evaluate(el => getComputedStyle(el).animationName), "none");
  await page.emulateMedia({ reducedMotion: "no-preference" });

  // Syllabus month navigation and application preselection.
  await page.goto(new URL("/internship/syllabus-1year.html", base).href);
  await page.getByRole("navigation", { name: "Curriculum months" }).getByRole("link", { name: "Month 9", exact: true }).click();
  assert.notEqual(await page.locator("#month-9").getAttribute("open"), null);
  await page.getByRole("link", { name: "Apply for 12 months", exact: true }).first().click();
  await page.waitForFunction(() => document.getElementById("program")?.value === "1year");
  assert.deepEqual(errors, []);
  console.log("Verified founder page, internship story/tabs/certificate, diagram motion, reduced motion, syllabus navigation and application preselection.");
} finally {
  await browser.close();
}
