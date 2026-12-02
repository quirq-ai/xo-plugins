#!/usr/bin/env node
// Connect Claude Code to the user's Agents Hub with the hub's own Connect page.
//
//   node connect-hub.mjs <hub URL>
//
// It opens the hub's /connect page in the browser and waits on this machine (127.0.0.1) for the owner's approval.
// Then it swaps the one-time code for a token, with PKCE: the token is never shown, logged or put in a URL. It is
// saved to ~/.claude/xo-launchpad/hub-token, readable only by this user. The token sees only the tasks it starts,
// and the owner can revoke it in the hub's Settings → Agent access ("Connected · 127.0.0.1:…").
import { createHash, randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import { chmodSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import http from "node:http";
import https from "node:https";
import { homedir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const WAIT_MS = 5 * 60_000;
export const TOKEN_FILE = join(homedir(), ".claude", "xo-launchpad", "hub-token");

const b64url = (buf) => Buffer.from(buf).toString("base64url");

/** The hub's origin: https, or http on this machine (for tests). */
export function hubOrigin(raw) {
  const url = new URL(String(raw ?? ""));
  const local = url.protocol === "http:" && ["127.0.0.1", "localhost"].includes(url.hostname);
  if ((url.protocol !== "https:" && !local) || url.username || url.password) throw new Error("not a hub address");
  return url.origin;
}

/** One JSON request, without an Origin header: the hub refuses cross-site requests that have one. */
function request(method, url, { body, token } = {}) {
  const lib = url.startsWith("https:") ? https : http;
  const data = body === undefined ? undefined : JSON.stringify(body);
  return new Promise((resolve, reject) => {
    const req = lib.request(url, {
      method,
      timeout: 30_000,
      headers: {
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
    req.end(data);
  });
}

function openBrowser(url) {
  const [cmd, args] = process.platform === "win32" ? ["rundll32", ["url.dll,FileProtocolHandler", url]]
    : process.platform === "darwin" ? ["open", [url]] : ["xdg-open", [url]];
  try {
    spawn(cmd, args, { stdio: "ignore", detached: true }).on("error", () => {}).unref();
  } catch {}
}

const page = (title, text) => `<!doctype html><meta charset="utf-8"><title>${title}</title>` +
  `<body style="font-family:system-ui;margin:4rem auto;max-width:32rem"><h1>${title}</h1><p>${text}</p>`;

/** Wait for the hub to send the browser back with a code. */
function waitForCode(server, state) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("no approval within 5 minutes")), WAIT_MS);
    server.on("request", (req, res) => {
      const url = new URL(req.url, "http://127.0.0.1");
      if (url.pathname !== "/callback") return res.writeHead(404).end();
      const done = (status, title, text, result) => {
        res.writeHead(status, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
        res.end(page(title, text));
        clearTimeout(timer);
        result();
      };
      if (url.searchParams.get("state") !== state) {
        return res.writeHead(400, { "Content-Type": "text/plain" }).end("This doesn't match the connection Claude Code started.");
      }
      const code = url.searchParams.get("code");
      if (!code) {
        return done(200, "Not connected", "You can close this tab.", () => reject(new Error("the owner did not approve")));
      }
      done(200, "Connected", "Claude Code can now use your Agents Hub. You can close this tab.", () => resolve(code));
    });
  });
}

function saveToken(token) {
  mkdirSync(join(TOKEN_FILE, ".."), { recursive: true, mode: 0o700 });
  const temp = `${TOKEN_FILE}.${process.pid}`;
  writeFileSync(temp, token, { mode: 0o600 });
  renameSync(temp, TOKEN_FILE);
  try { chmodSync(TOKEN_FILE, 0o600); } catch {}
}

function savedToken() {
  try { return readFileSync(TOKEN_FILE, "utf8").trim() || null; } catch { return null; }
}

export async function connect(hubUrl, { open = openBrowser, log = console.log } = {}) {
  const hub = hubOrigin(hubUrl);
  const verifier = b64url(randomBytes(32));
  const state = b64url(randomBytes(16));
  const server = http.createServer();
  await new Promise((resolve, reject) => server.once("error", reject).listen(0, "127.0.0.1", resolve));
  try {
    const client = `http://127.0.0.1:${server.address().port}`;
    const redirectUri = `${client}/callback`;
    const consent = new URL("/connect", hub);
    for (const [key, value] of Object.entries({
      client, redirect_uri: redirectUri, state,
      code_challenge: b64url(createHash("sha256").update(verifier).digest()), code_challenge_method: "S256",
    })) consent.searchParams.set(key, value);

    const approved = waitForCode(server, state);
    open(consent.href);
    log(`Approve the connection in your browser. If it didn't open, open this address:\n${consent.href}`);
    const code = await approved;

    const answer = await request("POST", `${hub}/api/connect/token`, { body: { code, codeVerifier: verifier, redirectUri } });
    const token = answer.json?.token;
    if (answer.status !== 200 || typeof token !== "string" || !token.startsWith("hub_")) {
      throw new Error(answer.json?.error || `the hub answered ${answer.status}`);
    }

    // Revoke the token this replaces, so tokens don't pile up in the hub. A hub that no longer knows it says 401.
    const old = savedToken();
    saveToken(token);
    if (old && old !== token) await request("DELETE", `${hub}/api/tokens/self`, { token: old }).catch(() => {});
    log(`Connected to ${new URL(hub).host}. The token is saved in ${TOKEN_FILE}.`);
  } finally {
    server.close();
  }
}

// Only when run, not when a test imports it.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  connect(process.argv[2]).then(() => process.exit(0), (error) => {
    console.error(`Not connected: ${error.message}`);
    process.exit(1);
  });
}
