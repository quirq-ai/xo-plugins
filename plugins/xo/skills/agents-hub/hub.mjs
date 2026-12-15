#!/usr/bin/env node
// Talk to the user's Agents Hub: connect with the hub's device login, then start and follow tasks. Every call goes
// through this script, so it runs the same in any shell (PowerShell, bash, zsh) and the hub token never passes
// through the shell or the conversation.
//
//   node hub.mjs connect <hub URL>                       start a login: prints the link and the code for the user
//   node hub.mjs wait                                    wait for the owner's approval, then save the token
//   node hub.mjs new --title <t> --text <t> [--repo o/r] start a task
//   node hub.mjs list [--status <s>]                     the tasks started through this plugin, newest first
//   node hub.mjs get <id>                                one task and its result
//   node hub.mjs reply <id> --text <t>                   follow up on a task that is no longer running
//   node hub.mjs stop <id>                               stop a task's running turn (safe to repeat)
//   node hub.mjs events <id> [--after <n>]               a task's steps
//   node hub.mjs delete <id>                             tear down a finished task (its sandbox and history)
//
// Task calls print the hub's answer, then `HTTP <status>`. The hub binds the login to this script with PKCE, so
// only it can collect the token. Files, readable only by this user, in a folder per agent and plugin (so a dev and a
// prod plugin never share a hub's token): in Claude Code ~/.claude/xo-agents-hub/ (`xo`) or
// ~/.claude/xo-agents-hub-dev/ (`xo-dev`), where its earlier script kept them; in other agents ~/.xo/agents-hub/ or
// ~/.xo/agents-hub-dev/:
//   hub-url      the hub's address             hub-token    the hub token (sees only the tasks it starts)
//   hub-pending  the login being approved (its device code and verifier), cleared when it ends
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import http from "node:http";
import https from "node:https";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

// The plugin's name, from its manifest two folders up (skills/agents-hub/ → the plugin's root). Each agent's
// install keeps a different manifest; all of them have the same name.
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const MANIFEST = [
  "plugin.json", ".antigravity-plugin/plugin.json", ".cursor-plugin/plugin.json", ".codex-plugin/plugin.json",
  ".claude-plugin/plugin.json",
]
  .map((path) => join(ROOT, path))
  .find((path) => existsSync(path));
if (!MANIFEST) throw new Error(`no plugin manifest in ${ROOT}`);
const PLUGIN = JSON.parse(readFileSync(MANIFEST, "utf8")).name;
// Claude Code sets CLAUDECODE in the shells it runs. It keeps its existing folder, so its users stay connected.
const CLAUDE = () => Boolean(process.env.CLAUDECODE);
// Each plugin's copy of this script finds its own folder: xo → xo-agents-hub or agents-hub, xo-dev → …-dev.
const DIR = () => CLAUDE()
  ? join(homedir(), ".claude", PLUGIN.replace(/^xo/, "xo-agents-hub"))
  : join(homedir(), ".xo", PLUGIN.replace(/^xo/, "agents-hub"));
export const files = () => ({
  url: join(DIR(), "hub-url"), token: join(DIR(), "hub-token"), pending: join(DIR(), "hub-pending"),
});
const WAIT_MS = 4 * 60_000; // one `wait` run; run it again to keep waiting

const b64url = (buf) => Buffer.from(buf).toString("base64url");
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** The hub's origin: https, or http on this machine (for tests). */
export function hubOrigin(raw) {
  const url = new URL(String(raw ?? ""));
  const local = url.protocol === "http:" && ["127.0.0.1", "localhost"].includes(url.hostname);
  if ((url.protocol !== "https:" && !local) || url.username || url.password) throw new Error("not a hub address");
  return url.origin;
}

function save(file, text) {
  mkdirSync(DIR(), { recursive: true, mode: 0o700 });
  const temp = `${file}.${process.pid}`;
  writeFileSync(temp, text, { mode: 0o600 });
  renameSync(temp, file);
  try { chmodSync(file, 0o600); } catch {}
}
const read = (file) => { try { return readFileSync(file, "utf8").trim() || null; } catch { return null; } };

/**
 * One request, without an Origin header: the hub refuses cross-site requests that have one. Resolves with the
 * status, the raw text and the parsed JSON (or null).
 */
function request(method, url, { body, token, headers = {}, timeout = 30_000 } = {}) {
  const lib = url.startsWith("https:") ? https : http;
  const data = body === undefined ? "" : JSON.stringify(body);
  return new Promise((resolve, reject) => {
    const req = lib.request(url, {
      method,
      timeout,
      headers: {
        // The hub shows this to the owner on its approval page, marked as unverified.
        "User-Agent": CLAUDE() ? `${PLUGIN} Claude Code plugin` : `${PLUGIN} plugin`,
        ...(data && { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(data) }),
        ...(token && { Authorization: `Bearer ${token}` }),
        ...headers,
      },
    }, (res) => {
      let text = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => (text += chunk));
      res.on("end", () => {
        let json = null;
        try { json = JSON.parse(text); } catch {}
        resolve({ status: res.statusCode, text, json });
      });
    });
    req.on("timeout", () => req.destroy(new Error("the hub did not answer in time")));
    req.on("error", reject);
    req.end(data || undefined);
  });
}

/** Start a login. Returns what to show the user; the secrets stay in the pending file. */
export async function start(hubUrl) {
  const hub = hubOrigin(hubUrl);
  const verifier = b64url(randomBytes(32));
  const answer = await request("POST", `${hub}/api/connect/device`, {
    body: { codeChallenge: b64url(createHash("sha256").update(verifier).digest()), codeChallengeMethod: "S256" },
  });
  const j = answer.json ?? {};
  if (answer.status !== 200 || !j.deviceCode || !j.userCode || !j.verificationUri) {
    throw new Error(j.error || `the hub answered ${answer.status}`);
  }
  save(files().pending, JSON.stringify({
    hub, deviceCode: j.deviceCode, verifier, interval: Number(j.interval) || 5,
    expiresAt: Date.now() + (Number(j.expiresIn) || 600) * 1000,
  }));
  return { link: j.verificationUri, code: j.userCode };
}

/**
 * Wait for the owner's decision on the pending login, up to `waitMs`. Returns "connected", "waiting" (run again),
 * or throws when the login can't succeed any more (denied, expired, ended).
 */
export async function wait({ waitMs = WAIT_MS, now = Date.now, pause = sleep } = {}) {
  const pending = JSON.parse(read(files().pending) || "null");
  if (!pending?.deviceCode) throw new Error("no login is waiting: start one");
  const end = (reason) => { save(files().pending, "{}"); throw new Error(reason); };
  const until = now() + waitMs;
  let interval = pending.interval;
  for (;;) {
    if (now() >= pending.expiresAt) end("the login expired: start a new one");
    const answer = await request("POST", `${pending.hub}/api/connect/device/token`, {
      body: { deviceCode: pending.deviceCode, codeVerifier: pending.verifier },
    });
    const token = answer.json?.token;
    if (answer.status === 200 && typeof token === "string" && token.startsWith("hub_")) {
      // Revoke the token this replaces, so tokens don't pile up. A hub that no longer knows it answers 401.
      const old = read(files().token);
      const oldHub = read(files().url);
      save(files().token, token);
      save(files().url, pending.hub);
      save(files().pending, "{}");
      if (old && old !== token && oldHub) {
        await request("DELETE", `${oldHub}/api/tokens/self`, { token: old }).catch(() => {});
      }
      return "connected";
    }
    const code = answer.json?.code;
    if (code === "slow_down") interval = Number(answer.json?.interval) || interval + 5;
    else if (code === "access_denied") end("the owner denied the login");
    else if (code !== "authorization_pending") end(answer.json?.error || `the hub answered ${answer.status}`);
    if (now() + interval * 1000 > until) return "waiting";
    await pause(interval * 1000);
  }
}

const RETRYABLE = new Set([408, 429, 500, 502, 503, 504]);

/**
 * One call to the hub's task API with the saved address and token. `retry` repeats it up to 3 times on a network
 * error or a passing server error, with the same Idempotency-Key, so a retried start can't start a task twice.
 */
export async function call(method, path, { body, retry = false, idempotent = false, timeout, pause = sleep } = {}) {
  const hub = read(files().url);
  const token = read(files().token);
  if (!hub || !token) throw new Error("not connected to a hub: connect first");
  const headers = idempotent ? { "Idempotency-Key": randomUUID() } : {};
  for (let attempt = 0; ; attempt++) {
    const last = !retry || attempt === 3;
    try {
      const answer = await request(method, `${hub}${path}`, { body, token, headers, timeout });
      if (last || !RETRYABLE.has(answer.status)) return answer;
    } catch (error) {
      if (last) throw error;
    }
    await pause(1000 * 2 ** attempt);
  }
}

/** `--name value` options after the positional arguments. */
export function parseArgs(args) {
  const positional = [];
  const options = {};
  for (let i = 0; i < args.length; i++) {
    if (args[i].startsWith("--")) {
      const value = args[i + 1];
      if (value === undefined) throw new Error(`${args[i]} needs a value`);
      options[args[i].slice(2)] = value;
      i++;
    } else positional.push(args[i]);
  }
  return { positional, options };
}

const need = (value, what) => {
  if (!value) throw new Error(`missing ${what}`);
  return value;
};
const taskPath = (id) => `/api/tasks/${encodeURIComponent(need(id, "the task id"))}`;

/** Runs one task command and returns the hub's answer. */
export function task(command, args) {
  const { positional: [id], options } = parseArgs(args);
  switch (command) {
    case "new":
      return call("POST", "/api/tasks", {
        body: {
          title: need(options.title, "--title"), text: need(options.text, "--text"),
          ...(options.repo && { repo: options.repo }),
        },
        retry: true, idempotent: true,
      });
    case "list":
      return call("GET", `/api/tasks${options.status ? `?status=${encodeURIComponent(options.status)}` : ""}`,
        { retry: true });
    case "get":
      return call("GET", taskPath(id), { retry: true });
    case "reply":
      return call("POST", `${taskPath(id)}/messages`,
        { body: { text: need(options.text, "--text") }, retry: true, idempotent: true });
    case "stop":
      return call("POST", `${taskPath(id)}/stop`);
    case "events":
      return call("GET", `${taskPath(id)}/events?after=${encodeURIComponent(options.after ?? "0")}`, { retry: true });
    case "delete":
      return call("DELETE", taskPath(id), { timeout: 60_000 });
    default:
      throw new Error(`unknown command: ${command}`);
  }
}

const USAGE = "use: connect <hub URL> | wait | new --title <t> --text <t> [--repo o/r] | list [--status <s>] | "
  + "get <id> | reply <id> --text <t> | stop <id> | events <id> [--after <n>] | delete <id>";

// Only when run, not when a test imports it.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [command, ...args] = process.argv.slice(2);
  const run = command === "connect"
    ? start(args[0]).then(({ link, code }) => {
      console.log(`Open ${link} and approve the code ${code}. Then run: node "${process.argv[1]}" wait`);
    }).catch((error) => { throw new Error(`Not connected: ${error.message}`); })
    : command === "wait"
      ? wait().then((result) => {
        console.log(result === "connected" ? "Connected." : "Still waiting for approval: run wait again.");
        if (result !== "connected") process.exitCode = 2;
      }).catch((error) => { throw new Error(`Not connected: ${error.message}`); })
      : command
        ? Promise.resolve().then(() => task(command, args))
          .then(({ status, text }) => { console.log(`${text}\nHTTP ${status}`); })
        : Promise.reject(new Error(USAGE));
  run.catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
