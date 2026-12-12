import fs from "node:fs";

const header = fs.readFileSync("components/header.inc", "utf8").trim();
const footer = fs.readFileSync("components/footer.inc", "utf8").trim();
for (const file of fs.readdirSync(".", { recursive: true })) {
  const name = file.replaceAll("\\", "/");
  if (!name.endsWith(".html") || name.startsWith(".git/")) continue;
  const route = "/" + name.replace(/index\.html$/, "");
  const html = fs.readFileSync(file, "utf8");
  const activeHeader = header.replace(/href="([^"]+)">/g, (match, url) =>
    url === route ? match.slice(0, -1) + ' aria-current="page">' : match
  );
  const next = html
    .replace(/<header class="q-header">[\s\S]*?<\/header>/, () => activeHeader)
    .replace(/<footer class="q-footer">[\s\S]*?<\/footer>/, () => footer);
  if (next !== html) fs.writeFileSync(file, next);
}
