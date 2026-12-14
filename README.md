# XO plugins for Claude Code and Codex

A marketplace, `xo`, with XO's plugins. For Codex, see [Codex](#codex).

| Plugin | What it's for | Install |
|---|---|---|
| `xo` | XO (`https://app.xo.builders`) | `claude plugin install xo@xo` |
| `xo-dev` | XO on the dev environment (`https://dev.xo.builders`) | `claude plugin install xo-dev@xo` |

## Install

```
claude plugin marketplace add quirq-ai/xo-plugins

# XO
claude plugin install xo@xo

# XO on dev
claude plugin install xo-dev@xo
```

Already added the marketplace? Run `claude plugin marketplace update xo` first, so it lists the newest plugins.

### Switching from `xo-launchpad-dev`

`xo-launchpad-dev` is now `xo-dev`. Replace it, then sign in again (`/mcp`, choose `xo`) and connect your Agents Hub
again:

```
claude plugin uninstall xo-launchpad-dev@xo
claude plugin marketplace update xo
claude plugin install xo-dev@xo
```

## Codex

The same marketplace, `xo`, serves Codex from `.agents/plugins/marketplace.json`. It has one plugin, `xo`, from
`plugins/xo-openai/`: the XO MCP server and the `launchpad` and `agents-hub` skills.

Its `agents-hub` skill does the same as Claude's, written for any agent: every hub call goes through
`skills/agents-hub/hub.mjs` (Node.js), so it works in PowerShell as well as bash, and it keeps the hub's address and
token in `~/.xo/agents-hub/`. Claude's skill keeps its own in `~/.claude/xo-agents-hub/`, so each agent connects to
the hub once.

```
codex plugin marketplace add quirq-ai/xo-plugins
codex plugin add xo@xo
```

Sign in with `codex mcp login xo`, or with Authenticate next to `xo` in the Codex app's MCP settings.

### OpenAI plugin directory

The directory takes a ZIP of the plugin folder, with the MCP server's sign-in settings in `mcp.json`. Codex 0.173
drops a server whose `mcp.json` has those settings (`extensions`), so the folder keeps a URL-only `mcp.json` and the
directory's version is `openai/mcp.json`. To build the ZIP, copy `plugins/xo-openai/`, replace its `mcp.json` with
`openai/mcp.json`, and zip the folder's contents with forward-slash paths (Windows: `tar -a -c -f xo.zip *`, not
PowerShell 5's `Compress-Archive`).

## XO plugins

Each XO plugin has:

- **XO MCP server:** manage your Launchpad apps. Start Claude Code, run `/mcp`, choose `xo` and sign in with your XO
  account.
- **`launchpad` skill:** general rules for changing apps: look up, ask, confirm, check. Nothing is specific to a
  template, so new templates need no change here.
- **`agents-hub` skill:** hand coding tasks to your own Agents Hub, and check on them later.

The dev and prod plugins can be installed side by side: their tools and saved logins are kept apart.

### Agents Hub

Ask Claude to run something on your hub. It finds your hub through the Launchpad MCP, or asks for its address.

The first time, Claude shows a link and a code. Open the link in any browser, sign in to your hub, check that it
shows the same code, approve, and tell Claude. This works wherever Claude Code runs: on your computer, in a cloud
workspace or over SSH.

- Claude saves the hub's address and a token in `~/.claude/xo-agents-hub-dev/` (`xo-dev`) or `~/.claude/xo-agents-hub/`
  (`xo`), readable only by you.
- The token sees only the tasks it starts. Revoke it in the hub's Settings → Agent access.
- The skill needs Node.js, and Git Bash on Windows.
- It needs an Agents Hub with device login. An older hub answers "Sign in first." when the plugin connects: redeploy
  the hub with the current Agents Hub image.

## Development

- One folder per plugin in `plugins/`. Claude Code's plugins (`xo`, `xo-dev`) are listed in
  `.claude-plugin/marketplace.json`; Codex's (`xo`, from `plugins/xo-openai/`) in `.agents/plugins/marketplace.json`.
- An XO plugin's MCP address is in `plugins/<plugin>/.mcp.json` (Codex: `plugins/xo-openai/mcp.json`, and
  `openai/mcp.json` for the directory).
- The plugins share their skills as copies. The `launchpad` skill has three identical copies (`xo`, `xo-dev`,
  `xo-openai`): change all three. The `agents-hub` skill has two versions: Claude's (`xo` and `xo-dev`, with
  `connect-hub.mjs`) and Codex's (`xo-openai`, with `hub.mjs`). A change to how the skill works goes into both.
- Codex's plugin icon is `plugins/xo-openai/assets/logo.svg`, set as `logo` and `composerIcon` in its `plugin.json`.
- To try local changes: `claude --plugin-dir plugins/<plugin>` (disable the installed copy first:
  `claude plugin disable <plugin>@xo`).
- Bump `version` in `plugins/<plugin>/.claude-plugin/plugin.json` (Codex: `plugins/xo-openai/plugin.json`) with every
  change: Claude Code and Codex update a plugin only when its version changes.
