const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const beta = require("../lib/beta.json");

const read = file => readFileSync(join(__dirname, "..", file), "utf8");

test("the Windows download fallback and the public pages agree on the beta", () => {
  const number = beta.version.split("-beta.")[1];
  assert.match(number, /^\d+$/);
  assert.equal(beta.filename, "X1-Chat-Setup-" + beta.version + ".exe");
  assert.equal(beta.update.name, "X1-Chat-Update-" + beta.version + ".exe");
  for (const asset of [beta, beta.update]) {
    assert.ok(asset.bytes > 0);
    assert.match(asset.sha256, /^[a-f0-9]{64}$/);
  }
  assert.ok(read("app/page.tsx").includes("Windows Beta " + number + " is here"));
  assert.ok(read("app/download/page.tsx").includes("Coming from Beta " + (Number(number) - 1) + "?"));
  assert.ok(read("app/roadmap/page.tsx").includes("/releases/tag/v" + beta.version));
  assert.ok(read("app/changelog/page.tsx").includes('beta.version === "' + beta.version + '"'));
});

test("preview examples match built-in desktop skills", () => {
  const catalog = new Set(require("../../lib/skills.json").map(s => s.id));
  const preview = read("components/PromptPreview.tsx");
  const names = Array.from(preview.matchAll(/\["([a-z-]+)", "/g), m => m[1]);
  assert.equal(names.length, 9);
  for (const name of names) assert.ok(catalog.has(name), name);
});
