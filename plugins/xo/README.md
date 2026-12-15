# XO

Manage your XO Launchpad apps (`https://app.xo.builders`) from chat, and hand coding tasks to your own Agents Hub.

- **XO MCP server:** create apps from templates, deploy them, check their status and logs, restart, stop or roll
  them back, and set ports, health checks and domains. Every change is confirmed with you first.
- **`launchpad` skill:** the rules the agent follows when it changes your apps: look up, ask, confirm, check.
- **`agents-hub` skill:** run coding tasks in the background on your own Agents Hub (a cloud sandbox that can work
  on GitHub as you), and check on them later.

## Sign in

The XO MCP server signs in with your XO account. In Antigravity, run `/mcp`, choose `xo_xo` and Authenticate, or
open `/plugin`, expand `xo` and choose Sign in.

## Agents Hub

Ask the agent to run something on your hub. It finds your hub through the XO MCP server, or asks for its address.
The first time, it shows a link and a code: open the link, sign in to your hub, check that it shows the same code,
and approve.

- The hub's address and a token are saved in `~/.xo/agents-hub/` (`~/.claude/xo-agents-hub/` under Claude Code),
  readable only by you. The token sees only the
  tasks it starts; revoke it in the hub's Settings → Agent access.
- The skill needs Node.js.

Source and other agents (Claude Code, Codex): https://github.com/quirq-ai/xo-plugins
