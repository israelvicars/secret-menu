export const STORE_URL = "https://chromewebstore.google.com/detail/ldijmoknbnamjlegbeplefpmhhfmjakh";
export const WEBMCP_FLAG = "chrome://flags/#enable-webmcp-testing";
export const CANT_REACH_CHROME = `Can't reach Chrome. Open Chrome with the Secret Menu extension on (get it: ${STORE_URL}). First time? Run npx secret-menu setup. npx secret-menu doctor shows what's missing.`;

export function openSiteHint(url, errorMessage = "", toolCount) {
  let parsed; try { parsed = new URL(String(url)); } catch {}
  if (parsed?.protocol === "http:" && !["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname)) return "Use an https URL; WebMCP only works on https pages (and localhost).";
  if (/WebMCP is not available on this page \(document\.modelContext is missing\)\.?/i.test(String(errorMessage))) return "WebMCP isn't on in this tab. Turn on chrome://flags/#enable-webmcp-testing and relaunch Chrome, or use an https site in Google's WebMCP trial.";
  if (toolCount === 0) return "This page has no WebMCP tools. Most sites don't yet. find_sites lists sites that do.";
  return null;
}
