# XO plugin for Claude Code

One plugin, `xo-launchpad`:

- **Launchpad MCP server:** manage your Launchpad apps. You sign in with your XO account when you first use it.
- **`launchpad` skill:** general rules for changing apps (look up, ask, confirm, check). Nothing is specific to a
  template, so new templates need no change here.
- **`agents-hub` skill:** hand coding tasks to your own Agents Hub and check on them later.

## Install

```
claude plugin marketplace add KrishBhimani/xo-launchpad
claude plugin install xo-launchpad@xo
```

Then start Claude Code, run `/mcp`, choose `launchpad` and sign in.

For the Agents Hub skill, just ask Claude to run something on your hub. It finds your hub through the Launchpad
MCP. The first time, a browser page asks you to sign in to your hub and approve. The token is saved in
`~/.claude/xo-launchpad/hub-token` and sees only the tasks it starts. Revoke it in the hub's Settings → Agent access.
The skill needs Node.js, and Git Bash on Windows.

## Status

A dev POC. The MCP server runs on Launchpad beta with the dev Clerk instance.
