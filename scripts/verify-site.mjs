
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const root = process.cwd();
const pages = fs.readdirSync(root, { recursive: true }).filter(file =>
  file.endsWith(".html") && !file.startsWith(".git") && !/^dist[\\/]/.test(file)
);
const pageIds = new Map();
const origin = "https://www.quantoraanalytics.in";
const published = new Set([...fs.readFileSync("sitemap.xml", "utf8").matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => url));
for (const page of pages) {
  const html = fs.readFileSync(page, "utf8");
  const route = "/" + page.split(path.sep).join("/").replace(/index\.html$/, "");
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(([, id]) => id);
  assert.equal(ids.length, new Set(ids).size, "Duplicate IDs in " + page);
  pageIds.set(route, new Set(ids));
  if (route !== "/404.html") {
    const canonical = html.match(/rel="canonical"\s+href="([^"]+)"/)?.[1];
    assert.equal(canonical, origin + route, "Unexpected canonical in " + page);
    assert.ok(published.has(canonical), "Missing sitemap entry for " + page);
  }
}
for (const page of pages) {
  const route = "/" + page.split(path.sep).join("/").replace(/index\.html$/, "");
  const html = fs.readFileSync(page, "utf8");
  for (const [, href] of html.matchAll(/\shref="([^"]*#[^"]+)"/g)) {
    const url = new URL(href, origin + route);
    if (url.origin !== origin) continue;
    const known = pageIds.get(url.pathname) || pageIds.get(url.pathname + "/");
    assert.ok(known?.has(decodeURIComponent(url.hash.slice(1))), "Broken fragment: " + page + " → " + href);
  }
}

const missing = [];
for (const file of pages) {
  const html = fs.readFileSync(file, "utf8");
  assert.match(html, /<h1\b/i, file);
  assert.equal([...html.matchAll(/<main\b/g)].length, 1, file);
  for (const script of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (script[1].includes("application/ld+json")) JSON.parse(script[2]);
    else if (!/\bsrc=/.test(script[1])) new vm.Script(script[2], { filename: file });
  }
  for (const [, value] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    if (/^(?:[a-z]+:|\/\/|#)/i.test(value)) continue;
    const local = decodeURI(value.split(/[?#]/)[0]);
    const target = local.startsWith("/") ? local.slice(1) || "." : path.join(path.dirname(file), local);
    if (!fs.existsSync(target)) missing.push({ file, value });
  }
}
assert.deepEqual(missing, []);
console.log("Verified local references and scripts across " + pages.length + " HTML pages.");

for (const [file, id] of [["contact/index.html", "contact-form"], ["internship/index.html", "internshipForm"]]) {
  const html = fs.readFileSync(file, "utf8");
  assert.match(html, new RegExp('id="' + id + '"[^>]*data-ajax-form'));
  assert.equal([...html.matchAll(/addEventListener\(["']submit/g)].length, 0);
}

async function testSubmission(ok) {
  let requests = 0;
  let resets = 0;
  let handler;
  const button = { textContent: "Submit" };
  const status = { dataset: {} };
  const attributes = new Map();
  const form = {
    action: "https://example.invalid",
    method: "POST",
    reportValidity: () => true,
    getAttribute: name => attributes.get(name),
    setAttribute: (name, value) => attributes.set(name, value),
    removeAttribute: name => attributes.delete(name),
    querySelector: selector => selector === ".form-status" ? status : button,
    reset: () => { resets++; },
    addEventListener: (name, listener) => {
      assert.equal(name, "submit");
      assert.equal(handler, undefined);
      handler = listener;
    }
  };
  const document = {
    addEventListener: (_, listener) => listener(),
    querySelector: () => null,
    querySelectorAll: selector => selector === "[data-ajax-form]" ? [form] : [],
    getElementById: () => null
  };
  vm.runInNewContext(fs.readFileSync("assets/js/main.js", "utf8"), {
    document,
    FormData: class {},
    fetch: async () => { requests++; return { ok }; }
  });
  const event = { preventDefault() {}, currentTarget: form };
  await Promise.all([handler(event), handler(event)]);
  assert.equal(requests, 1);
  assert.equal(resets, ok ? 1 : 0);
  assert.equal(status.dataset.state, ok ? "success" : "error");
  assert.equal(button.textContent, "Submit");
  assert.equal(button.disabled, false);
}

await testSubmission(true);
await testSubmission(false);
console.log("Mocked form success, failure and concurrent double-submit checks passed.");
