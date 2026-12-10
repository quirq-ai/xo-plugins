# XO plugins for coding agents

XO's plugins for Claude Code, Codex and Antigravity, in one marketplace, `xo`:

| Plugin | What it's for |
|---|---|
| `xo-dev` | XO on the dev environment (`https://dev.xo.builders`) |
| `xo` | XO in production. Coming later. |

## Install

### Claude Code

```
claude plugin marketplace add quirq-ai/xo-plugins
claude plugin install xo-dev@xo
```

Then run `/mcp`, choose `xo` and sign in with your XO account.

### Codex

```
codex plugin marketplace add quirq-ai/xo-plugins
codex plugin add xo-dev@xo
```

Then sign in with your XO account when Codex asks for the `xo` server.

### Antigravity

Clone this repository, then install the plugin's folder:

```
git clone https://github.com/quirq-ai/xo-plugins.git
agy plugin install ./xo-plugins/plugins/xo-dev
```

Then sign in with your XO account when Antigravity asks for the `xo` server.

### Switching from `xo-launchpad-dev`

`xo-launchpad-dev` is now `xo-dev`. Replace it, then sign in again (`/mcp`, choose `xo`) and connect your Agents Hub
again:

```
claude plugin uninstall xo-launchpad-dev@xo
claude plugin marketplace update xo
claude plugin install xo-dev@xo
```

## XO plugins

Each XO plugin has:

- **XO MCP server (`xo`):** manage your Launchpad apps. Sign in with your XO account.
- **`launchpad` skill:** general rules for changing apps: look up, ask, confirm, check. Nothing is specific to a
  template, so new templates need no change here.
- **`agents-hub` skill:** hand coding tasks to your own Agents Hub, and check on them later.

The dev and prod plugins can be installed side by side: their tools and saved logins are kept apart.

### Agents Hub

Ask your agent to run something on your hub. It finds your hub through the Launchpad MCP, or asks for its address.

The first time, your agent shows a link and a code. Open the link in any browser, sign in to your hub, check that it
shows the same code, approve, and tell the agent. This works wherever the agent runs: on your computer, in a cloud
workspace or over SSH.

- The agent saves the hub's address and a token in `~/.claude/xo-agents-hub-dev/` (`xo-dev`) or `~/.claude/xo-agents-hub/`
  (`xo`), readable only by you.
- The token sees only the tasks it starts. Revoke it in the hub's Settings → Agent access.
- The skill needs Node.js, and Git Bash on Windows.
- It needs an Agents Hub with device login. An older hub answers "Sign in first." when the plugin connects: redeploy
  the hub with the current Agents Hub image.

## Development

- One folder per plugin in `plugins/`, listed in `.claude-plugin/marketplace.json` (Claude Code) and
  `.agents/plugins/marketplace.json` (Codex).
- Each plugin folder holds every agent's files side by side, with one shared `skills/`:

  | Agent | Manifest | MCP server |
  |---|---|---|
  | Claude Code | `.claude-plugin/plugin.json` | `.mcp.json` |
  | Codex | `plugin.json` | `mcp.json` (with the sign-in endpoints) |
  | Antigravity | `.antigravity-plugin/plugin.json` | `mcp_config.json` |

  A change to the MCP address goes in all three MCP files. Each agent ignores the others' files.
- The dev and prod plugins share their skills as copies: change both when a skill changes.
- To try local changes: `claude --plugin-dir plugins/<plugin>` (disable the installed copy first:
  `claude plugin disable <plugin>@xo`).
- Bump `version` in all three manifests with every change: agents update a plugin only when its version changes.
- Check before a release: `claude plugin validate ./plugins/<plugin>`, and `agy plugin validate --strict ./plugins/<plugin>`
  for Antigravity.
