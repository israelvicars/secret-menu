import { readSeedIndex } from "../lib/learn.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CANT_REACH_CHROME, STORE_URL, openSiteHint } from "../lib/messages.mjs";

const cwd = new URL("..", import.meta.url);
const run = (args, home) => spawnSync(process.execPath, ["bin/secret-menu", ...args], { cwd, env: { ...process.env, HOME: home, SECRET_MENU_HOME: home }, encoding: "utf8" });
const entry = { schema: "secret-menu.index/v1", indexKey: "https://explained.example", verifiedAt: "2026-11-12T00:00:00Z", toolsDigest: "sha256:x", title: "Explained", description: "A local entry", counts: { tools: 1 }, abilities: [{ title: "Search", label: "safe", toolNames: ["search"] }] };

test("CLI index lists, clears, restores, and clears all explained entries", () => {
  const home = mkdtempSync(join(tmpdir(), "secret-menu-index-cli-"));
  const starters = readSeedIndex().length; // the bundled starter list, whatever it holds
  try {
    mkdirSync(join(home, "index")); writeFileSync(join(home, "index", "explained.example.json"), JSON.stringify(entry));
    const listed = run(["index"], home); assert.equal(listed.status, 0); assert.match(listed.stdout, /explained\.example\s+Explained\s+1 tools\s+explained here/);
    const cleared = run(["index", "clear"], home); assert.equal(cleared.status, 0); assert.match(cleared.stdout, new RegExp(`Removed ${starters} built-in starter sites?\\. Sites you explained are kept \\(1\\)`)); assert.ok(existsSync(join(home, "index", "explained.example.json")));
    assert.equal(JSON.parse(readFileSync(join(home, "index-settings.json"), "utf8")).starterCleared, true);
    const restored = run(["index", "restore"], home); assert.equal(restored.status, 0); assert.equal(JSON.parse(readFileSync(join(home, "index-settings.json"), "utf8")).starterCleared, false);
    const all = run(["index", "clear", "--all"], home); assert.equal(all.status, 0); assert.match(all.stdout, new RegExp(`Removed ${starters} built-in starter sites? and 1 site explained on this computer`)); assert.ok(!existsSync(join(home, "index", "explained.example.json")));
    assert.equal(run(["index", "bogus"], home).status, 2);
  } finally { rmSync(home, { recursive: true, force: true }); }
});

test("relay fails fast with the shared Chrome message when its socket is absent", () => {
  const home = mkdtempSync(join(tmpdir(), "secret-menu-relay-"));
  try {
    const script = `import { relay } from ${JSON.stringify(new URL("../lib/relay.mjs", import.meta.url).href)}; const start=Date.now(); relay("status").catch(e => { console.log(JSON.stringify({message:e.message, ms:Date.now()-start})); });`;
    const r = spawnSync(process.execPath, ["--input-type=module", "-e", script], { env: { ...process.env, SECRET_MENU_HOME: home }, encoding: "utf8", timeout: 1000 });
    const out = JSON.parse(r.stdout); assert.equal(out.message, CANT_REACH_CHROME); assert.ok(out.ms < 1000);
  } finally { rmSync(home, { recursive: true, force: true }); }
});

test("CLI explain fails fast without Chrome and does not suggest launch", () => {
  const home = mkdtempSync(join(tmpdir(), "secret-menu-explain-no-chrome-"));
  try { const start = Date.now(); const r = run(["explain", "https://example.com"], home); assert.notEqual(r.status, 0); assert.ok(Date.now() - start < 3000); assert.match(r.stderr, new RegExp(CANT_REACH_CHROME.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))); assert.doesNotMatch(`${r.stdout}\n${r.stderr}`, /launch/); }
  finally { rmSync(home, { recursive: true, force: true }); }
});

test("openSiteHint covers insecure pages, WebMCP errors, no tools, and normal pages", () => {
  assert.match(openSiteHint("http://example.com"), /Use an https URL/);
  assert.equal(openSiteHint("http://127.0.0.1:8765"), null);
  assert.match(openSiteHint("https://example.com", "WebMCP is not available on this page (document.modelContext is missing)."), /WebMCP isn't on/);
  assert.match(openSiteHint("https://example.com", "", 0), /no WebMCP tools/);
  assert.equal(openSiteHint("https://example.com", "", 2), null);
  assert.match(STORE_URL, /^https:\/\/chromewebstore\.google\.com\/detail\//);
});
