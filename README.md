# 🗝️ Secret Menu

**See the WebMCP tools a website offers, and let your agent use them as you.**

[![npm](https://img.shields.io/npm/v/secret-menu)](https://www.npmjs.com/package/secret-menu)
[![CI](https://github.com/israelvicars/secret-menu/actions/workflows/ci.yml/badge.svg)](https://github.com/israelvicars/secret-menu/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

**New to WebMCP?** It's a new browser protocol where a website declares tools in the page itself, like `search-trips` or `add-to-cart`, each with a name, a description and inputs. An agent can call those tools directly instead of reading the screen and clicking around.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/popup-dark.png">
    <img src="docs/screenshots/popup-light.png" width="404" alt="Secret Menu's toolbar popup on a test shop: 14 WebMCP tools grouped into six abilities, each tagged safe, needs sign-in, changes data or spends money.">
  </picture>
</p>

<p align="center"><sub>The popup on Secret Menu's test shop (<code>npx secret-menu serve</code>, then open <code>/explain.html</code>). The shop and its 14 tools are fake.</sub></p>

> [!NOTE]
> WebMCP is an experimental protocol. Turn on Chrome's WebMCP flag (or use a site in Google's trial). macOS or Linux. [Details](#requirements)

## Two parts, use either or both

| | What it does on its own | What you install |
|---|---|---|
| **Chrome extension** | Shows which pages have WebMCP tools, explains each one (safe, needs sign-in, changes data, spends money) and writes a prompt you can copy. It only reads; it never calls a tool. | The extension, from the Chrome Web Store |
| **CLI and MCP server** | Gives your agent (Claude Code, Claude Desktop, Cursor, Codex) MCP tools to open a site, list its WebMCP tools and call them. Without the extension it can only search the built-in list and sites you've explained. | Node 22, then `npx secret-menu setup` and one line in your agent's MCP settings |
| **Both** | Your agent calls a site's own tools in your Chrome, signed in as you, and the extension shows you what it can reach. | Both of the above. Chrome must be open. |

Local only. No servers, accounts or analytics.

## How it works

```mermaid
flowchart LR
  A["Your agent"] -- "MCP<br>(stdio)" --> B["secret-menu mcp<br>(your computer)"]
  B -- "local socket,<br>no network port,<br>native messaging" --> C["Extension<br>in your open Chrome"]
  C --> D["The page's WebMCP tool<br>runs in that tab"]
```

Your agent starts `secret-menu mcp` on your computer. It talks to a small helper that Chrome starts for the extension, over a socket only your user account can open; nothing listens on a network port. The extension asks the page to run one of its own WebMCP tools, so the call runs in your Chrome tab, in your signed-in session, just like clicking the button yourself. Your agent never takes screenshots or clicks; it gets back the site's own result as text.

That's why Chrome has to be open, with the extension on.

<p align="center">
  <img src="docs/screenshots/agent-demo.gif" width="760" alt="An agent opens the test shop through Secret Menu, reads its tools and looks up a product.">
</p>

<p align="center"><sub>An agent opens the test shop through Secret Menu, reads its tools and calls one. The call runs in the Chrome tab, not in the agent. Results shortened; the data is fake.</sub></p>

[Copy agent prompt only copies text; your agent needs Connect your agent first.](#for-copy-agent-prompt-to-work-do-i-have-to-run-the-npx-install-first)

## Try it in 5 minutes

1. In Chrome, open `chrome://flags/#enable-webmcp-testing`, set it to **Enabled**, and relaunch.
2. Install the extension from the [Chrome Web Store](https://chromewebstore.google.com/detail/ldijmoknbnamjlegbeplefpmhhfmjakh).

   <details><summary>Or build it from source</summary>

   ```sh
   git clone https://github.com/israelvicars/secret-menu.git
   cd secret-menu
   npm --prefix ext install && npm run ext:build
   ```

   Open `chrome://extensions`, turn on **Developer mode**, choose **Load unpacked** and pick `ext/.output/chrome-mv3`.

   </details>
3. Run `npx secret-menu serve` and open `http://127.0.0.1:8765/explain.html`. (Port busy? Add `--port 8766`.)
4. Click the 🗝️ in your toolbar (pin it from the puzzle-piece menu), or the badge on the page. You should see 14 tools in six abilities.

The extension works on its own. To let an agent use the tools too, connect it:

## Connect your agent

```sh
npx secret-menu setup
```

This installs a small helper that connects the extension to your computer (technically a Chrome native messaging host, `com.secretmenu.bridge`). Then add this to your agent's MCP settings (for example Claude Desktop or Cursor):

```json
{
  "mcpServers": {
    "secret-menu": { "command": "npx", "args": ["-y", "secret-menu", "mcp"] }
  }
}
```

For Claude Code (available in every project): `claude mcp add --scope user secret-menu -- npx -y secret-menu mcp`

For Codex: `codex mcp add secret-menu -- npx -y secret-menu mcp`

Reload the extension (or restart Chrome), then check it with `npx secret-menu doctor`. Each line says `ok` or `FAIL`, with a fix.

Setup is safe to run again. It finds your Chrome-family browsers and installs into each; pass `--browser chrome`, `chrome-beta`, `chrome-dev`, `chrome-canary` (macOS) or `chromium` to pick one, and `--extension-id <id>` if your extension has a different ID. See [docs/CLI.md](docs/CLI.md#setup).

## FAQ

### Does Secret Menu open a port or a backdoor my agent connects to?

No network port. Your agent starts `secret-menu mcp` itself. That server talks to the helper over a local socket at `~/.secret-menu/run/bridge.sock`, which only your user account can open, and the helper talks to the extension through Chrome's native messaging. Chrome lets only Secret Menu's extension use the helper. [Privacy details](PRIVACY.md#the-native-host-and-local-socket)

### For Copy agent prompt to work, do I have to run the npx install first?

Yes. The button only copies text. Run `npx secret-menu setup` once and add the MCP server to your agent. Then any prompt you copy will work.

### Doesn't a local agent like Claude Code have to drive Chrome itself to use WebMCP?

Without Secret Menu, yes: WebMCP tools live inside a page, so a local agent would need its own browser automation to reach them. Secret Menu gives it a direct channel instead. Your agent calls an MCP tool, and the extension runs the page's WebMCP tool in your open Chrome. No screenshots or clicking.

### Is there a quick way to see how it works?

Yes: [How it works](#how-it-works) has the diagram and a short recording. An agent opens the test shop through Secret Menu, reads its tools and calls one. The call runs in the Chrome tab, not in the agent.

## What it does

- **Explains a page's tools.** It groups them into a few abilities: *safe*, *changes the view*, *needs sign-in*, *changes data*, *spends money*. Each ability lists the real tool names, and each label says whether it came **from a site hint** (the page's own annotations) or is **guessed** (Secret Menu's rules). No model writes any of it, and the popup never calls a tool.
- **Shows you while you browse.** A small badge appears only on pages that have tools; the toolbar popup lists what the page can do, with a prompt to copy to an agent.
- **Gives your agent the same tools.** `secret-menu mcp` is a stdio MCP server. Your agent can open a site, read its tools and call them as you, in your signed-in Chrome.
- **Remembers sites.** It ships with a short list of known WebMCP sites, and adds each site you explain with `npx secret-menu explain <url>` or your agent opens. Discover shows the list, and agents search it with `find_sites`. Viewing a site in the popup doesn't add it. There's no crawler. To start from an empty list, run `npx secret-menu index clear`.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/popup-expanded-dark.png">
    <img src="docs/screenshots/popup-expanded-light.png" width="404" alt="An expanded ability showing its real tool names, whether each label is a site hint or guessed, a prompt to copy to an agent, and a How does this work? link.">
  </picture>
</p>

<p align="center"><sub>An expanded ability: the real tool names, where each label came from, a prompt to copy, and a link to how it works.</sub></p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/badge-dark.png">
    <img src="docs/screenshots/badge-light.png" width="308" alt="A small badge on the page: What more can I do here? 14 WebMCP tools.">
  </picture>
</p>

<p align="center"><sub>The in-page badge. It appears only on pages that have tools.</sub></p>

## MCP tools

| Tool | Needs Chrome open | What it does |
| --- | --- | --- |
| `find_sites` | No | Search a short built-in list of WebMCP sites, plus ones explained on this computer. |
| `list_recipes` | No | List the built-in recipe (`compare-shopify`) and sequences learned on this computer. |
| `run_recipe` | Yes | Run a read-only recipe end to end, for example `compare-shopify` to compare products across Shopify stores. |
| `open_site` | Yes | Open a site (or reuse a tab Secret Menu opened), wait for its WebMCP tools, and explain them. |
| `list_tabs` | Yes | List open web tabs. |
| `list_page_tools` | Yes | List a tab's raw WebMCP tools: name, description, input schema, annotations. |
| `explain_page` | Yes | Explain a tab's tools as labelled abilities, with the exact tool names. |
| `call_page_tool` | Yes | Call one WebMCP tool on a tab, as the signed-in user. |

`call_page_tool` returns the site's own output untouched (capped at 20,000 characters), including any next steps the site suggests. For a read-only server, run `secret-menu mcp --read-only` or `--allow-tools a,b`; see [docs/SAFETY.md](docs/SAFETY.md#read-only-mode).

## Requirements

- Node.js 22 or newer.
- Google Chrome (or Chrome Beta, Dev or Canary on macOS, or Chromium) on **macOS or Linux**. Windows isn't supported yet.
- **WebMCP turned on.** Stable Chrome needs `chrome://flags/#enable-webmcp-testing`. Without it, Chrome only exposes WebMCP tools on sites in Google's WebMCP origin trial ([Chrome 149 to 162, per Chrome Status](https://chromestatus.com/feature/5117755740913664)). WebMCP has no ship date in stable Chrome yet, and most of our testing ran with the flag on.
- The Secret Menu extension. [Chrome Web Store](https://chromewebstore.google.com/detail/ldijmoknbnamjlegbeplefpmhhfmjakh). Or load it unpacked (see [Try it](#try-it-in-5-minutes)).

If the popup can't find WebMCP on a page, it tells you and links to the flag:

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/flag-off-dark.png">
    <img src="docs/screenshots/flag-off-light.png" width="404" alt="The popup when WebMCP is probably off in this Chrome, with a button to open the flag.">
  </picture>
</p>

### Known limits

- WebMCP and Chrome's API names are experimental and may change.
- Labels come from rules, not understanding. Sites that leave out their read-only hints get guessed labels, and sign-in needs aren't always detected.
- Only top frames and HTTP(S) tabs are inspected.
- Safety controls are opt-in (see below).

See [KNOWN_ISSUES.md](KNOWN_ISSUES.md) for the full list.

## Safety and privacy

- **Your agent's approval prompt is the check by default.** Calls run as you, on sites you're signed in to.
- **`secret-menu safety on`** adds an approval step for tools the page doesn't mark read-only, plus a hash-chained audit log. Per-site allowlists and a read-only MCP mode are also available.
- **No servers, accounts, analytics or telemetry.** What Secret Menu saves stays on your computer, and page tools only reach an agent you connect yourself.

Details and limits: [docs/SAFETY.md](docs/SAFETY.md) and [PRIVACY.md](PRIVACY.md).

## Command line

| Command | What it does |
| --- | --- |
| `setup`, `doctor`, `uninstall` | Install, check and remove the helper for your Chrome-family browsers |
| `mcp [--read-only] [--allow-tools a,b]` | Run the stdio MCP server for your agent |
| `serve [--port N]` | Serve the test pages on `http://127.0.0.1:8765/` (the test shop is `/explain.html`) |
| `explain`, `tools`, `call <tool>` | Explain, list and call a page's tools |
| `index [list\|clear [--all]\|restore]` | List the sites Secret Menu knows, or clear the built-in starter list (`--all` also clears sites you explained) |
| `safety [on\|off]`, `allow`, `log` | Safety setting, per-site allowlist and audit log |
| `launch`, `stop` | A separate test Chrome, for development from a clone |

Run `npx secret-menu --help` for everything, or see [docs/CLI.md](docs/CLI.md).

## Development

```sh
npm --prefix ext install
npm test          # Node 22; unit tests, no browser needed
npm run ext:build # extension output in ext/.output/chrome-mv3
```

The extension lives in `ext/` (WXT, React, Tailwind and shadcn/ui on Base UI). See [TESTING.md](TESTING.md) for tests and [docs/CLI.md](docs/CLI.md#the-test-chrome) to run it in its own test Chrome.

## Uninstall

```sh
npx secret-menu uninstall
```

This removes only what setup wrote. Your data in `~/.secret-menu` stays; delete that folder to remove it. Then remove the extension from Chrome.
