# XO plugin for Claude Code

One plugin, `xo`:

- **Launchpad MCP server:** manage your Launchpad apps. You sign in with your XO account when you first use it.
- **`launchpad` skill:** general rules for changing apps (look up, ask, confirm, check). Nothing is specific to a
  template, so new templates need no change here.
- **`agents-hub` skill:** hand coding tasks to your own Agents Hub and check on them later.

## Install

```
claude plugin marketplace add KrishBhimani/xo-claude-plugin
claude plugin install xo@xo
```

Then start Claude Code, run `/mcp`, choose `launchpad` and sign in.

For the Agents Hub skill, create a token in your hub's Settings → Agent access, add it to
`~/.claude/settings.json` as `{"env": {"HUB_TOKEN": "…"}}`, and restart Claude Code. The skill finds your hub's
address through the Launchpad MCP. On Windows, it needs Git Bash.

## Status

A dev POC. The MCP server runs on Launchpad beta with the dev Clerk instance.
