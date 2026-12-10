#!/usr/bin/env node
// Connect Claude Code to the user's Agents Hub with the hub's device login. It works wherever this runs (a laptop,
// a cloud workspace, SSH): the browser and this script never need to reach each other, only the hub.
//
//   node connect-hub.mjs start <hub URL>   starts a login: prints the link and the code to show the user
//   node connect-hub.mjs wait              waits for the owner's approval, then saves the token
//
// The hub binds the login to this script with PKCE, so only it can collect the token. The token is never shown,
// logged or put in a URL. Files, readable only by this user, in ~/.claude/xo-agents-hub/ for the `xo` plugin and
// ~/.claude/xo-agents-hub-dev/ for `xo-dev` (so a dev and a prod plugin never share a hub's token):
//   hub-url      the hub's address             hub-token    the hub token (sees only the tasks it starts)
//   hub-pending  the login being approved (its device code and verifier), cleared when it ends
import { createHash, randomBytes } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import http from "node:http";
import https from "node:https";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

// The plugin's name, from its manifest two folders up (skills/agents-hub/ → the plugin's root). Every agent's
// manifest has the same name: Claude's, Codex's (plugin.json) or Antigravity's, whichever this install kept.
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const MANIFEST = [".claude-plugin/plugin.json", "plugin.json", ".antigravity-plugin/plugin.json"]
  .map((path) => join(ROOT, path))
  .find((path) => existsSync(path));
if (!MANIFEST) throw new Error(`no plugin manifest in ${ROOT}`);
const PLUGIN = JSON.parse(readFileSync(MANIFEST, "utf8")).name;
// xo → xo-agents-hub, xo-dev → xo-agents-hub-dev: each plugin's copy of this script finds its own folder.
const DIR = () => join(homedir(), ".claude", PLUGIN.replace(/^xo/, "xo-agents-hub"));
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

/** One JSON POST, without an Origin header: the hub refuses cross-site requests that have one. */
function post(url, body, token) {
  const lib = url.startsWith("https:") ? https : http;
  const data = body === undefined ? "" : JSON.stringify(body);
  return new Promise((resolve, reject) => {
    const req = lib.request(url, {
      method: url.endsWith("/api/tokens/self") ? "DELETE" : "POST",
      timeout: 30_000,
      headers: {
        // The hub shows this to the owner on its approval page, marked as unverified.
        "User-Agent": `${PLUGIN} Claude Code plugin`,
        ...(data && { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(data) }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
    }, (res) => {
      let text = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => (text += chunk));
      res.on("end", () => {
        let json = null;
        try { json = JSON.parse(text); } catch {}
        resolve({ status: res.statusCode, json });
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
  const answer = await post(`${hub}/api/connect/device`, {
    codeChallenge: b64url(createHash("sha256").update(verifier).digest()), codeChallengeMethod: "S256",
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
    const answer = await post(`${pending.hub}/api/connect/device/token`, {
      deviceCode: pending.deviceCode, codeVerifier: pending.verifier,
    });
    const token = answer.json?.token;
    if (answer.status === 200 && typeof token === "string" && token.startsWith("hub_")) {
      // Revoke the token this replaces, so tokens don't pile up. A hub that no longer knows it answers 401.
      const old = read(files().token);
      const oldHub = read(files().url);
      save(files().token, token);
      save(files().url, pending.hub);
      save(files().pending, "{}");
      if (old && old !== token && oldHub) await post(`${oldHub}/api/tokens/self`, undefined, old).catch(() => {});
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

// Only when run, not when a test imports it.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [command, hub] = process.argv.slice(2);
  const run = command === "start"
    ? start(hub).then(({ link, code }) => {
      console.log(`Open ${link} and approve the code ${code}. Then run: node "${process.argv[1]}" wait`);
    })
    : command === "wait"
      ? wait().then((result) => {
        console.log(result === "connected" ? "Connected." : "Still waiting for approval: run wait again.");
        if (result !== "connected") process.exitCode = 2;
      })
      : Promise.reject(new Error("use: start <hub URL> | wait"));
  run.catch((error) => {
    console.error(`Not connected: ${error.message}`);
    process.exitCode = 1;
  });
}
