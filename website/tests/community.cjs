const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const source = fs.readFileSync(require.resolve("../lib/community.ts"), "utf8");
const js = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
    esModuleInterop: true,
  },
}).outputText;

function load(fetch) {
  const api = {};
  new Function("exports", "require", "fetch", js)(api, id => require("../lib/" + id), fetch);
  return api;
}

test("offline builds preserve the starter list, credits and PR links", async () => {
  const api = load(async () => { throw Error("Offline"); });
  const data = await api.community();
  assert.equal(data.snapshot, true);
  assert.equal(new Set(data.available.map(([id]) => id)).size, 15);
  assert.ok(data.contributors.every(person => api.validLogin(person.login)));
  assert.ok(data.changes.length > 0);
  assert.ok(data.changes.every(pr => pr.number > 0 && api.validLogin(pr.login)));
});

test("only open, unassigned issues from the curated list are shown", async () => {
  const { community } = load(async url => ({
    ok: true,
    json: async () => url.includes("/issues?")
      ? [{ number: 331 }, { number: 536, assignees: [{}] }, { number: 465, pull_request: {} }, { number: 99 }]
      : [],
  }));
  const { available } = await community();
  assert.deepEqual(available.map(([id]) => id), [331]);
});

test("spotlight shares ties, excludes owner, bots and unmerged work", async () => {
  const user = login => ({ login, type: "User", contributions: 1 });
  const pr = (login, number) => ({
    user: user(login), base: { ref: "main" }, number, title: "Example", merged_at: new Date().toISOString(),
  });
  const { community } = load(async url => ({
    ok: true,
    json: async () => url.includes("/contributors?")
      ? [user("one"), user("http://example.com")]
      : url.includes("/pulls?")
        ? [pr("one", 1), pr("two", 2), pr("0xMudit", 3),
           { ...pr("one", 4), merged_at: null },
           { ...pr("bot", 5), user: { login: "bot", type: "Bot" } }]
        : [],
  }));
  const data = await community();
  assert.equal(data.snapshot, false);
  assert.deepEqual(data.contributors, [user("one")].map(({ login, contributions }) => ({ login, contributions })));
  assert.deepEqual(data.leaders.sort(), ["one", "two"]);
  assert.equal(data.weekly.length, 3);
});
