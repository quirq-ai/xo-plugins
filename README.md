# XO plugins for Claude Code

A Claude Code marketplace, `xo`, with XO's plugins:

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

- One folder per plugin in `plugins/`, each listed in `.claude-plugin/marketplace.json`.
- An XO plugin's MCP address is in `plugins/<plugin>/.mcp.json`. The dev and prod plugins share their skills
  as copies: change both when a skill changes.
- To try local changes: `claude --plugin-dir plugins/<plugin>` (disable the installed copy first:
  `claude plugin disable <plugin>@xo`).
- Bump `version` in `plugins/<plugin>/.claude-plugin/plugin.json` with every change: Claude Code updates a plugin only
  when its version changes.
