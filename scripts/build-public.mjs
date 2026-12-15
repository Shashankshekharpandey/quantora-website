
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const output = path.join(root, "dist");
const origin = "https://www.quantoraanalytics.in";
const sitemap = fs.readFileSync("sitemap.xml", "utf8");
const routes = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => {
  const parsed = new URL(url);
  assert.equal(parsed.origin, origin);
  const route = parsed.pathname.slice(1);
  assert.ok(!route.includes("..") && !route.includes("\\"));
  return parsed.pathname.endsWith("/") ? route + "index.html" : route;
});

const publicFiles = new Set([
  ...routes, "404.html", "robots.txt", "sitemap.xml", "manifest.json",
  "_redirects", "CNAME", ".nojekyll",
  ...["3month", "6month", "1year"].map(duration => "internship/syllabus-" + duration + ".txt"),
  "assets/css/style.css", "assets/css/quantora.css", "assets/css/academy.css",
  "assets/js/main.js", "assets/js/academy.js", "assets/js/refinement.js", "assets/css/refinement.css", "assets/css/homepage.css", "assets/js/homepage.js",
  "assets/img/homepage-voice.webp", "assets/img/homepage-knowledge.webp",
  "assets/img/favicon.svg", "favicon.ico", "assets/img/favicon-48.png", "assets/img/favicon-96.png", "assets/img/favicon-192.png", "assets/img/favicon-512.png", "assets/img/favicon-maskable-512.png", "assets/img/apple-touch-icon.png", "assets/img/shashank-pandey.jpg",
  "assets/img/architecture-flow.svg", "assets/img/quantora-engineering.jpg",
  "assets/img/quantora-share.png", "assets/img/quantora-workbench.webp",
  "assets/img/academy-study.webp", "assets/img/academy-study-small.webp",
  "assets/img/academy-share.jpg", "assets/img/academy-certificate-specimen.svg", "assets/img/academy-recommendation-specimen.svg",
  // Brand layer: design system, motion controller, self-hosted OFL fonts and the licensed image library.
  "assets/css/brand.css", "assets/js/motion.js",
  ...["geist-latin", "geist-mono-latin", "instrument-serif-latin", "instrument-serif-italic-latin"].map(font => "assets/fonts/" + font + ".woff2"),
  ...["circuit-dark", "circuit-gold", "circuit-gold-small", "product-brief",
    "product-dashboard", "study-notebook", "lens-green", "server-cables", "desk-flatlay", "interchange-night", "light-trails"].map(image => "assets/img/library/" + image + ".webp")
]);

function enumerate(directory, prefix = "") {
  if (!fs.existsSync(directory)) return [];
  const result = [];
  for (const item of fs.readdirSync(directory, { withFileTypes: true })) {
    const file = prefix + item.name;
    const target = path.join(directory, item.name);
    assert.ok(!item.isSymbolicLink(), "Symlink is outside the release contract: " + target);
    if (item.isDirectory()) result.push(...enumerate(target, file + "/"));
    else result.push(file);
  }
  return result;
}

if (fs.existsSync(output)) {
  assert.ok(!fs.lstatSync(output).isSymbolicLink(), "The dist directory must be local.");
  const unexpected = enumerate(output).filter(file => !publicFiles.has(file));
  assert.deepEqual(unexpected, [], "Remove unexpected or stale files from dist before packaging.");
}

for (const file of publicFiles) {
  const source = path.join(root, file);
  assert.ok(fs.lstatSync(source).isFile(), "Expected a regular public file: " + file);
}
// Every asset a published page or stylesheet references must be in the release contract,
// otherwise it would silently 404 in production.
const unpublished = new Set();
for (const file of publicFiles) {
  if (!/\.(html|css)$/.test(file)) continue;
  const text = fs.readFileSync(path.join(root, file), "utf8");
  for (const [, asset] of text.matchAll(/["'(]\/(assets\/[^"')?#\s]+)/g)) {
    if (!publicFiles.has(asset)) unpublished.add(file + " → /" + asset);
  }
}
assert.deepEqual([...unpublished], [], "Referenced assets missing from the release contract.");

for (const file of publicFiles) {
  const target = path.join(output, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.copyFileSync(path.join(root, file), target);
}

assert.equal(enumerate(output).length, publicFiles.size);
console.log("Packaged " + publicFiles.size + " approved public files into dist.");
