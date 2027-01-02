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

test("Beta 36 explains publisher status separately from signed updates", () => {
  assert.equal(beta.version, "2.0.2-beta.36");
  assert.ok(read("app/sync/page.tsx").includes("BETA 36"));
  assert.ok(read("components/StudioPreview.tsx").includes("Windows Beta 36"));
  assert.match(read("app/changelog/page.tsx"), /Studio retries interrupted reports/);
  const page = read("app/download/page.tsx");
  assert.match(page, /Beta 36 has no Windows publisher signature/);
  assert.match(page, /signed update manifest/);
  assert.match(page, /reuse intact models/);
  assert.match(page, /Radeon Vega 8 with driver 27\.20\.11044\.5003/);
  assert.match(read("components/StudioPreview.tsx"), /\[1\] Team notes\.pdf/);
  assert.match(read("app/page.tsx"), /simple arithmetic locally/);
  assert.doesNotMatch(page, /seeking SignPath|provided by SignPath/);
});

test("preview examples match built-in desktop skills", () => {
  const catalog = new Set(require("../../lib/skills.json").map(s => s.id));
  const preview = read("components/PromptPreview.tsx");
  const names = Array.from(preview.matchAll(/\["([a-z-]+)", "/g), m => m[1]);
  assert.equal(names.length, 9);
  for (const name of names) assert.ok(catalog.has(name), name);
});

test("stable downloads require a final release with a verified manifest", async () => {
  const ts = require("typescript");
  const js = ts.transpileModule(read("lib/release.ts"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true }
  }).outputText;
  const api = {};
  const entry = (tag_name, options={}) => ({tag_name, prerelease:false, draft:false,
    assets:[{name:"x1-win-x64-v1.json",state:"uploaded"}], ...options});
  const feed = [entry("v3.0.0", {draft:true}), entry("v2.2.0", {prerelease:true}),
    entry("v3.1.0-beta.1"),entry("v2.1.0", {assets:[]}),entry("v2.0.10"),entry("v2.0.9")];
  const mock = async url => Response.json(url.includes("api.github.com") ? feed :
    {release:{version:"2.0.10"}, signature:"invalid"});
  new Function("exports","require","fetch",js)(api, id => id==="node:crypto" ? require(id) : beta,mock);
  assert.equal(api.candidate(feed,true).tag_name,"v2.0.10");
  assert.equal(api.candidate(feed,false).tag_name,"v3.1.0-beta.1");
  assert.equal(await api.getLatestStable(),null);
  assert.equal((await api.getLatestRelease()).version,beta.version);
});

test("Studio and the mobile browser companion are discoverable", () => {
  assert.match(read('app/page.tsx'), /<StudioPreview/)
  assert.match(read('app/download/page.tsx'), /href="\/sync"/)
  assert.match(read('app/sync/page.tsx'), /Save encrypted copy/)
})
