import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { siteCards } from "../lib/discover.mjs";
import { findSitesResult, readSeedIndex } from "../lib/learn.mjs";

const raw = JSON.parse(readFileSync(new URL("../lib/seed-index.json", import.meta.url), "utf8"));
const seed = readSeedIndex();

test("every starter entry is a real v1 explain entry, marked built in, with its live check date", () => {
  assert.equal(seed.length, raw.length, "no entry is dropped by normalizeSeed");
  const hosts = new Set();
  for (const e of raw) {
    assert.equal(e.schema, "secret-menu.index/v1"); assert.equal(e.builtIn, true); assert.equal(e.source, "built in");
    assert.match(e.verifiedAt, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$/); assert.match(e.toolsDigest, /^sha256:[0-9a-f]{16}$/);
    assert.ok(e.counts.tools > 0 && e.abilities.length > 0);
    assert.equal(e.abilities.reduce((n, a) => n + a.toolNames.length, 0), e.counts.tools, `${e.indexKey}: abilities cover every tool`);
    const host = new URL(e.indexKey).host; assert.ok(!hosts.has(host), `duplicate ${host}`); hosts.add(host);
  }
});

test("the fishing-charter site, when listed, is found by find_sites and filed under Travel", { skip: !seed.some((e) => e.indexKey === "https://reelezfishing.com") }, () => {
  const r = findSitesResult("/nonexistent-secret-menu-home", "book a fishing charter");
  assert.equal(r.sites[0].site, "https://reelezfishing.com"); assert.equal(r.sites[0].source, "built in"); assert.ok(!r.note);
  const card = siteCards(seed).find((c) => c.host === "reelezfishing.com");
  assert.equal(card.category, "Travel"); assert.equal(card.builtIn, true);
  assert.ok(card.abilities.every((a) => a.label === "safe"), "all five public tools are read-only by site hint");
});
