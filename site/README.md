# Secret Menu introduction

Buildless HTML, CSS and JavaScript at https://trysecretmenu.dev.
Vercel project `try-secret-menu` deploys the `site` root of this repository.
Framework: Other. Install/build commands: empty. Output directory: `.`.

The scrolling story works without setup. Preview actions never count as live
calls. On WebMCP-capable Chrome, the page registers `set_theme`, `set_scale` and
`set_column`. Their validated callbacks update the same reading view and create
current-tab receipts. Reload clears receipt evidence.

The setup drawer checks actual API registration. On the exact production origin,
it can ask the store extension for its version and helper-response status.
This requires extension 0.1.1 or later. An older, disabled or restricted extension
may not respond; manual confirmation remains available. The status endpoint
cannot enumerate tabs or execute tools. A live receipt proves a page tool ran,
not which agent called it.

Run locally with `python3 -m http.server 8777 --directory site` from the repo root.
Connection detection is intentionally unavailable on localhost and Vercel preview
hosts. Do not widen the production allowlist for testing.

Fonts are bundled locally with their OFL licenses. There is no analytics or
application backend. Ordinary page requests are served by Vercel.

Verification: `npm test`, `npm --prefix ext run typecheck`, and an actual MCP →
native host → extension → page-tool round-trip in a dedicated Chrome for Testing
profile. Preview/receipt separation, Escape/focus restoration and horizontal
layout at 390, 768 and 1440px are checked in-browser.
