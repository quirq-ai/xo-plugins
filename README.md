# Dev Launchpad plugin for Claude Code

The XO Launchpad plugin for Claude Code, connected to the **dev** Launchpad (`https://dev.xo.builders`). One plugin,
`xo-launchpad-dev`:

- **Launchpad MCP server:** manage your Launchpad apps. You sign in with your XO account the first time.
- **`launchpad` skill:** general rules for changing apps: look up, ask, confirm, check. Nothing is specific to a
  template, so new templates need no change here.
- **`agents-hub` skill:** hand coding tasks to your own Agents Hub, and check on them later.

## Install

```
claude plugin marketplace add KrishBhimani/xo-launchpad
claude plugin install xo-launchpad-dev@xo
```

Start Claude Code, run `/mcp`, choose `launchpad` and sign in with your XO account.

Installed it before as `xo-launchpad@xo`? Remove that first, then install as above and connect your hub again:
`claude plugin uninstall xo-launchpad@xo`, then `claude plugin marketplace update xo`.

## Agents Hub

Ask Claude to run something on your hub. It finds your hub through the Launchpad MCP, or asks for its address.

The first time, Claude shows a link and a code. Open the link in any browser, sign in to your hub, check that it
shows the same code, approve, and tell Claude. This works wherever Claude Code runs: on your computer, in a cloud
workspace or over SSH.

- Claude saves the hub's address and a token in `~/.claude/xo-launchpad-dev/`, readable only by you.
- The token sees only the tasks it starts. Revoke it in the hub's Settings → Agent access.
- The skill needs Node.js, and Git Bash on Windows.
- It needs an Agents Hub with device login. An older hub answers "Sign in first." when the plugin connects: redeploy
  the hub with the current Agents Hub image.

## Development

- The MCP address is in `plugins/xo-launchpad-dev/.mcp.json`: the dev site's MCP for now.
- To try local changes: `claude --plugin-dir plugins/xo-launchpad-dev` (disable the installed copy first:
  `claude plugin disable xo-launchpad-dev@xo`).
- Bump `version` in `plugins/xo-launchpad-dev/.claude-plugin/plugin.json` with every change: Claude Code updates a plugin
  only when its version changes.
