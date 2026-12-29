const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const appDir = path.join(__dirname, "..", "app");

function pageFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) return pageFiles(file);
    return entry.name === "page.tsx" ? [file] : [];
  });
}

test("skip link is the first focusable element in the layout", () => {
  const layout = fs.readFileSync(path.join(appDir, "layout.tsx"), "utf8");
  const skip = layout.indexOf('href="#main-content"');
  assert.ok(skip > -1, "layout has a skip link to #main-content");
  assert.ok(skip < layout.indexOf("<SiteHeader"), "skip link precedes the header");
});

test("every page main is the skip-link target", () => {
  for (const file of pageFiles(appDir)) {
    const source = fs.readFileSync(file, "utf8");
    for (const match of source.matchAll(/<main\b[^>]*>/g)) {
      assert.match(match[0], /id="main-content"/, `${file}: ${match[0]}`);
      assert.match(match[0], /tabIndex=\{-1\}/, `${file}: ${match[0]}`);
    }
  }
});
