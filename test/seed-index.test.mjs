import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { mergeIndex, normalizeSeed, siteCards, visibleEntries } from "../lib/discover.mjs";
import { clearIndex, findSites, findSitesResult, readIndex, readSeedIndex, restoreStarter } from "../lib/learn.mjs";

const entry = (indexKey, title, toolNames = ["search-trips"], extra = {}) => ({ schema: "secret-menu.index/v1", indexKey, title, description: null, verifiedAt: "2026-11-01T00:00:00Z", counts: { tools: toolNames.length }, abilities: [{ title, label: "safe", toolNames }], ...extra });

test("the bundled seed index is a valid v1 list", () => {
  const seeds = readSeedIndex();
  assert.ok(Array.isArray(seeds));
  assert.ok(seeds.every((e) => e.schema === "secret-menu.index/v1" && typeof e.indexKey === "string" && e.source === "built in"));
});

test("normalizeSeed filters entries and marks valid entries built in", () => {
  assert.deepEqual(normalizeSeed([entry("https://ok.example", "OK"), { schema: "wrong", indexKey: "https://bad.example" }, { schema: "secret-menu.index/v1" }]).map((e) => [e.indexKey, e.source]), [["https://ok.example", "built in"]]);
  assert.deepEqual(normalizeSeed(null), []);
});

test("visibleEntries hides only built-in entries when the starter list is cleared", () => {
  const seed = { ...entry("https://seed.example", "Seed"), builtIn: true, source: "built in" };
  const local = entry("https://local.example", "Local");
  assert.deepEqual(visibleEntries([seed, local], { starterCleared: true }), [local]);
  assert.deepEqual(visibleEntries([seed, local], { starterCleared: false }), [seed, local]);
});

test("clearIndex hides injected starters, preserves locals, and restores them", () => {
  const home = mkdtempSync(join(tmpdir(), "secret-menu-clear-"));
  try {
    mkdirSync(join(home, "index"));
    const local = entry("https://local.example", "Local");
    writeFileSync(join(home, "index", "local.json"), JSON.stringify(local));
    const seed = [entry("https://seed-a.example", "A"), entry("https://seed-b.example", "B")];
    assert.deepEqual(clearIndex(home, { seed }), { builtInRemoved: 2, explainedRemoved: 0 });
    assert.deepEqual(readIndex(home, { seed }).map((e) => e.indexKey), [local.indexKey]);
    assert.equal(restoreStarter(home, { seed }), 2);
    assert.equal(readIndex(home, { seed }).length, 3);
    assert.deepEqual(clearIndex(home, { all: true, seed }), { builtInRemoved: 2, explainedRemoved: 1 });
    assert.deepEqual(readIndex(home, { seed }), []);
  } finally { rmSync(home, { recursive: true, force: true }); }
});

test("mergeIndex keeps local entries first and dedupes seed hosts", () => {
  const local = [entry("https://www.example", "Local")];
  const seed = [entry("https://www.example/path", "Duplicate"), entry("https://seed.example", "Seed")];
  assert.deepEqual(mergeIndex(local, seed).map((e) => [e.title, e.source]), [["Local", undefined], ["Seed", "built in"]]);
});

test("readSeedIndex filters malformed and missing files", () => {
  const dir = mkdtempSync(join(tmpdir(), "secret-menu-seed-"));
  try {
    const path = join(dir, "mixed.json");
    writeFileSync(path, JSON.stringify([entry("https://valid.example", "Valid"), { schema: "wrong", indexKey: "https://wrong.example" }, "not an entry", null]));
    const valid = readSeedIndex(path);
    assert.equal(valid.length, 1); assert.equal(valid[0].indexKey, "https://valid.example"); assert.equal(valid[0].source, "built in");
    assert.deepEqual(readSeedIndex(join(dir, "missing.json")), []);
    writeFileSync(path, "not json"); assert.deepEqual(readSeedIndex(path), []);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("readIndex keeps local hosts first and adds unmatched seeds", () => {
  const home = mkdtempSync(join(tmpdir(), "secret-menu-index-"));
  try {
    mkdirSync(join(home, "index"));
    const local = entry("https://www.allbirds.com", "Local Allbirds", ["search-catalog"]);
    writeFileSync(join(home, "index", "allbirds.json"), JSON.stringify(local));
    const seedAllbirds = entry("https://www.allbirds.com/shop", "Seed Allbirds");
    const seed = { ...entry("https://seed.example", "Seed Fishing", ["search-trips"]), source: "built in" };
  assert.deepEqual(readIndex(home, { seed: [seed, seedAllbirds] }), [local, { ...seed, builtIn: true }]);
  } finally { rmSync(home, { recursive: true, force: true }); }
});

test("readIndex returns seeds when the local home does not exist", () => {
  const seed = { ...entry("https://seed.example", "Seed"), source: "built in" };
  assert.deepEqual(readIndex(join(tmpdir(), "secret-menu-no-such-home"), { seed: [seed] }), [{ ...seed, builtIn: true }]);
});

test("findSites returns built-in fishing sites", () => {
  const seed = { ...entry("https://fishing.example", "Book Your Perfect Fishing Charter", ["search-trips"]), source: "built in" };
  const hits = findSites(join(tmpdir(), "secret-menu-no-such-home"), "fishing charter", { seed: [seed] });
  assert.equal(hits[0].site, "https://fishing.example"); assert.equal(hits[0].source, "built in");
});

test("findSitesResult reports empty, unmatched and matched searches", () => {
  const empty = findSitesResult(join(tmpdir(), "secret-menu-empty-result"), "fishing", { seed: [] });
  assert.deepEqual(empty, { sites: [], indexed: 0, note: "Your local index is empty. Secret Menu only knows sites it has explained on this computer. If you know a site's URL, call open_site with it." });
  const home = mkdtempSync(join(tmpdir(), "secret-menu-result-"));
  try {
    mkdirSync(join(home, "index")); writeFileSync(join(home, "index", "one.json"), JSON.stringify(entry("https://one.example", "Fishing trips")));
    const miss = findSitesResult(home, "shoes", { seed: [] }); assert.equal(miss.indexed, 1); assert.match(miss.note, /No site.*"shoes".*1 site/);
    const hit = findSitesResult(home, "fishing", { seed: [] }); assert.equal(hit.sites[0].source, "explained here"); assert.equal("note" in hit, false);
  } finally { rmSync(home, { recursive: true, force: true }); }
});

test("siteCards marks built-in entries", () => {
  const cards = siteCards([{ ...entry("https://seed.example", "Seed"), source: "built in" }, entry("https://local.example", "Local")]);
  assert.equal(cards.find((c) => c.host === "seed.example").builtIn, true);
  assert.equal(cards.find((c) => c.host === "local.example").builtIn, false);
});
