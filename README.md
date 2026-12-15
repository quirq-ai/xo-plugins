# XO plugins for Claude Code, Codex, Antigravity and Grok Build

A marketplace, `xo`, with XO's plugins. For Codex, see [Codex](#codex); for Antigravity, see
[Antigravity](#antigravity); for Grok Build (formerly Cursor), see [Grok Build](#grok-build).

| Plugin | What it's for | Install |
|---|---|---|
| `xo` | XO (`https://app.xo.builders`) | `claude plugin install xo@xo` |

## Install

```
claude plugin marketplace add quirq-ai/xo-plugins

claude plugin install xo@xo
```

Already added the marketplace? Run `claude plugin marketplace update xo` first, so it lists the newest plugins.

## Codex

The same marketplace, `xo`, serves Codex from `.agents/plugins/marketplace.json`, with the same plugin, `xo`: the
XO MCP server and the `launchpad` and `agents-hub` skills. Codex keeps the hub's address and token in
`~/.xo/agents-hub/`, apart from Claude's, so each agent connects to the hub once.

```
codex plugin marketplace add quirq-ai/xo-plugins
codex plugin add xo@xo
codex mcp login xo   # Codex won't sign in on its own
```

In the Codex app, Authenticate next to `xo` in the MCP settings does the same.

## Antigravity

Antigravity installs the same plugin, `xo`, straight from this repo:

```
agy plugin install https://github.com/quirq-ai/xo-plugins
```

After installing it the first time, sign in, or the XO tools won't work: start `agy`, run `/mcp`, choose `xo_xo`
and Authenticate, then finish the sign-in in your browser with your XO account.

Antigravity keeps the hub's address and token in `~/.xo/agents-hub/`, the same folder as Codex. It needs
Antigravity CLI 1.5.9 or later.

## Grok Build

Grok Build (formerly Cursor) installs the same plugin, `xo`, from this repo's catalog, in the app or in the `grok`
CLI.

### In the Grok Build app

1. Open **Customize**.
2. Choose **Add Marketplace** → **Import from GitHub**.
3. Enter `https://github.com/quirq-ai/xo-plugins` and choose **Import**.
4. Install `xo` from that marketplace.
5. Sign in with your XO account when Grok Build asks.

### In the `grok` CLI

```
grok plugin marketplace add https://github.com/quirq-ai/xo-plugins
grok plugin install xo@xo
```

Then sign in: start `grok`, run `/mcps`, select `xo` and press `i`, and finish the sign-in in your browser with your
XO account. If `grok` runs on another machine (SSH, a cloud workspace), the browser ends on a `localhost` page that
doesn't load: copy that page's whole URL and, on the machine where `grok` runs, run `curl "<that URL>"`.

The hub's address and token are kept in `~/.xo/agents-hub/`, the same folder as Codex and Antigravity.

## XO plugins

Each XO plugin has:

- **XO MCP server:** manage your Launchpad apps. Start Claude Code, run `/mcp`, choose `xo` and sign in with your XO
  account.
- **`launchpad` skill:** general rules for changing apps: look up, ask, confirm, check. Nothing is specific to a
  template, so new templates need no change here.
- **`agents-hub` skill:** hand coding tasks to your own Agents Hub, and check on them later.

### Agents Hub

Ask Claude to run something on your hub. It finds your hub through the Launchpad MCP, or asks for its address.

The first time, Claude shows a link and a code. Open the link in any browser, sign in to your hub, check that it
shows the same code, approve, and tell Claude. This works wherever Claude Code runs: on your computer, in a cloud
workspace or over SSH.

- Claude saves the hub's address and a token in `~/.claude/xo-agents-hub/`, readable only by you.
- The token sees only the tasks it starts. Revoke it in the hub's Settings → Agent access.
- The skill needs Node.js. Every hub call goes through `skills/agents-hub/hub.mjs`, so it works in any shell.
- It needs an Agents Hub with device login. An older hub answers "Sign in first." when the plugin connects: redeploy
  the hub with the current Agents Hub image.

## Development

- One folder per plugin in `plugins/`, for every agent: `xo` (prod) and `xo-dev` (dev, Claude Code only). Claude
  Code lists them in `.claude-plugin/marketplace.json`, Codex in `.agents/plugins/marketplace.json`, Grok Build in
  `.cursor-plugin/marketplace.json` (`xo` only).
- In a plugin folder, Claude Code reads `.claude-plugin/plugin.json` and `.mcp.json`; Codex reads `plugin.json`,
  `mcp.json` and `assets/logo.svg`; Grok Build reads `.cursor-plugin/plugin.json` (its own manifest, with the fields
  its marketplace needs), `mcp.json` and `assets/logo.svg`. Skills in `skills/` are shared, and written for any
  agent.
- Antigravity installs the whole repo as one plugin, `xo`: its manifest (with the fields its Marketplace needs) is
  `.antigravity-plugin/plugin.json` at the root, beside `mcp_config.json`, and points at `plugins/xo/skills` and
  `plugins/xo/assets/logo.svg`. Moving either means changing that manifest. Without a root manifest Antigravity
  would install every plugin in `plugins/`. Keep `.mcp.json`, `mcp.json` and `mcp_config.json` on the same server.
- Check it for Antigravity with `agy plugin validate --strict .`, and try it with `agy plugin install .`.
- `xo` and `xo-dev` have the same skills, as copies: change both. `hub.mjs` picks its token folder by agent
  (`~/.claude/xo-agents-hub/` in Claude Code, `~/.xo/agents-hub/` elsewhere) and by plugin (`-dev` for `xo-dev`).
- To try local changes: `claude --plugin-dir plugins/<plugin>` (disable the installed copy first:
  `claude plugin disable <plugin>@xo`). In Grok Build, copy the plugin folder into `~/.cursor/plugins/local/` and
  run Developer: Reload Window.
- Bump `version` with every change, in `.claude-plugin/plugin.json` and, for `xo`, in `plugin.json`,
  `.cursor-plugin/plugin.json` and the root `.antigravity-plugin/plugin.json` too, all to the same version: each
  agent updates a plugin only when its version changes. Each agent's own manifest (`.antigravity-plugin/`,
  `.cursor-plugin/`) is what its marketplace listing reads.
