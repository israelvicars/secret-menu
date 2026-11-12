import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { HOW_IT_WORKS_URL } from "../ext/src/lib/help-links.ts";

test("how it works link uses the README anchor", () => {
  assert.equal(HOW_IT_WORKS_URL, "https://github.com/israelvicars/secret-menu#how-it-works");
  const source = readFileSync(new URL("../ext/src/entrypoints/popup/Popup.tsx", import.meta.url), "utf8");
  assert.ok(source.includes('data-testid="how-it-works"'));
  assert.ok(source.indexOf("How does this work?") > source.indexOf("Copy agent prompt"));
});
