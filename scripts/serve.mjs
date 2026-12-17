#!/usr/bin/env node
/**
 * Secure launcher: starts the Next.js server on a private port and puts an
 * HTTPS (TLS) front door on the campus network.
 *
 *   secure URL  https://<laptop-ip>:3443
 *   port 3000   only redirects to the secure URL
 *   the app     listens on 127.0.0.1 only, so nothing can reach it unencrypted
 *
 * Why: on plain HTTP, PINs, passwords and session cookies cross the Wi-Fi in
 * clear text, and phones refuse to open the camera on a non-HTTPS address, so
 * the QR scanners would not start.
 *
 * Certificates are made locally, offline. A small "KWSMUN Local CA" signs a
 * server certificate that lists this laptop's addresses. Install the CA once
 * on staff phones (/api/ca-certificate) and the browser warning disappears.
 *
 * Set HTTPS=false in .env to run plain HTTP instead.
 */
import { spawn } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import selfsigned from "selfsigned";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function readEnvFile() {
  const values = {};
  try {
    for (const line of fs.readFileSync(path.join(root, ".env"), "utf8").split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (match && !line.trim().startsWith("#")) {
        values[match[1]] = match[2].replace(/^["']|["']$/g, "");
      }
    }
  } catch {
    /* no .env yet */
  }
  return values;
}

const fileEnv = readEnvFile();
const setting = (key, fallback) => process.env[key] ?? fileEnv[key] ?? fallback;

const APP_PORT = Number(setting("PORT", "3000"));
const HTTPS_PORT = Number(setting("HTTPS_PORT", "3443"));
const HTTPS_ENABLED = setting("HTTPS", "true") !== "false";
const certDir = path.join(root, "data", "certs");

// Certificates, database and backups must not be readable by other accounts.
process.umask(0o077);
try {
  fs.chmodSync(path.join(root, ".env"), 0o600);
} catch {
  /* no .env yet, or Windows */
}

const MB = 1024 * 1024;
/** Largest request accepted at the front door, by path. */
function bodyLimit(url = "") {
  if (url.startsWith("/api/admin/backups/import")) return 52 * MB;
  if (url.startsWith("/api/admin/resources")) return 27 * MB;
  return 10 * MB;
}

function listenOrExit(server, port, host) {
  server.on("error", (error) => {
    console.error(
      error.code === "EADDRINUSE"
        ? `\nPort ${port} is already in use. Is the portal already running in another window?`
        : `\nCould not listen on port ${port}: ${error.message}`,
    );
    for (const child of children) child.kill();
    process.exit(1);
  });
  server.listen(port, host);
}

/** An unused port on this machine for the app itself. */
function freePort() {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
}

function lanAddresses() {
  const out = [];
  for (const addrs of Object.values(os.networkInterfaces())) {
    for (const addr of addrs || []) {
      if (addr.family === "IPv4" && !addr.internal) out.push(addr.address);
    }
  }
  return out;
}

const DAY = 24 * 60 * 60 * 1000;

async function ensureCertificates(addresses) {
  fs.mkdirSync(certDir, { recursive: true });
  const file = (name) => path.join(certDir, name);

  // 1. The local certificate authority (created once, valid 10 years).
  if (!fs.existsSync(file("ca.crt.pem")) || !fs.existsSync(file("ca.key.pem"))) {
    const ca = await selfsigned.generate(
      [{ name: "commonName", value: "KWSMUN Local CA" }, { name: "organizationName", value: "KWSMUN 7.0" }],
      {
        keySize: 2048,
        algorithm: "sha256",
        notAfterDate: new Date(Date.now() + 3650 * DAY),
        extensions: [
          { name: "basicConstraints", cA: true, critical: true },
          { name: "keyUsage", keyCertSign: true, cRLSign: true, critical: true },
        ],
      },
    );
    fs.writeFileSync(file("ca.key.pem"), ca.private, { mode: 0o600 });
    fs.writeFileSync(file("ca.crt.pem"), `${ca.cert.trim()}\n`);
  }

  // 2. The server certificate, re-made whenever the laptop's addresses change.
  const names = ["localhost", os.hostname(), ...addresses].filter(Boolean);
  const fingerprint = crypto.createHash("sha256").update(names.join("|")).digest("hex");
  let reuse = false;
  try {
    const meta = JSON.parse(fs.readFileSync(file("server.meta.json"), "utf8"));
    reuse =
      meta.fingerprint === fingerprint &&
      meta.expires - Date.now() > 30 * DAY &&
      fs.existsSync(file("server.crt.pem")) &&
      fs.existsSync(file("server.key.pem"));
  } catch {
    /* regenerate */
  }
  if (!reuse) {
    const altNames = [
      { type: 2, value: "localhost" },
      { type: 7, ip: "127.0.0.1" },
      { type: 7, ip: "::1" },
      ...names
        .filter((n) => n !== "localhost")
        .map((n) => (/^\d+\.\d+\.\d+\.\d+$/.test(n) ? { type: 7, ip: n } : { type: 2, value: n })),
    ];
    // Apple and Chrome reject server certificates valid for more than ~398 days.
    const expires = Date.now() + 390 * DAY;
    const server = await selfsigned.generate([{ name: "commonName", value: "KWSMUN 7.0 Portal" }], {
      keySize: 2048,
      algorithm: "sha256",
      notAfterDate: new Date(expires),
      ca: {
        key: fs.readFileSync(file("ca.key.pem"), "utf8"),
        cert: fs.readFileSync(file("ca.crt.pem"), "utf8"),
      },
      extensions: [
        { name: "basicConstraints", cA: false },
        { name: "keyUsage", digitalSignature: true, keyEncipherment: true, critical: true },
        { name: "extKeyUsage", serverAuth: true },
        { name: "subjectAltName", altNames },
      ],
    });
    fs.writeFileSync(file("server.key.pem"), server.private, { mode: 0o600 });
    fs.writeFileSync(
      file("server.crt.pem"),
      `${server.cert.trim()}\n${fs.readFileSync(file("ca.crt.pem"), "utf8").trim()}\n`,
    );
    fs.writeFileSync(file("server.meta.json"), JSON.stringify({ fingerprint, expires, names }));
  }
  return {
    key: fs.readFileSync(file("server.key.pem")),
    cert: fs.readFileSync(file("server.crt.pem")),
  };
}

function startProxy(tls, appPort) {
  const server = https.createServer({ ...tls, minVersion: "TLSv1.2" }, (req, res) => {
    const limit = bodyLimit(req.url);
    if (Number(req.headers["content-length"] || 0) > limit) {
      // Read and throw away the upload first: answering early would cut the
      // connection and the sender would never see why.
      req.on("end", () => {
        res.writeHead(413, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: "That upload is too large." }));
      });
      req.resume();
      return;
    }
    const headers = { ...req.headers };
    // Overwrite anything the client claimed: the app trusts these for rate
    // limiting, the audit log and the Secure cookie flag.
    headers["x-forwarded-for"] = req.socket.remoteAddress || "";
    delete headers["x-real-ip"];
    headers["x-forwarded-proto"] = "https";
    headers["x-forwarded-host"] = req.headers.host || "";
    const upstream = http.request(
      { host: "127.0.0.1", port: appPort, method: req.method, path: req.url, headers },
      (upstreamRes) => {
        res.writeHead(upstreamRes.statusCode || 502, upstreamRes.headers);
        upstreamRes.pipe(res);
      },
    );
    upstream.on("error", () => {
      if (!res.headersSent) res.writeHead(502, { "content-type": "text/plain" });
      res.end("The portal is starting or unavailable. Refresh in a moment.");
    });
    // Chunked uploads carry no length: count as they arrive.
    let received = 0;
    req.on("data", (chunk) => {
      received += chunk.length;
      if (received > limit) {
        upstream.destroy();
        req.destroy();
      }
    });
    req.pipe(upstream);
  });
  server.on("clientError", (_error, socket) => socket.destroy());
  listenOrExit(server, HTTPS_PORT, "0.0.0.0");
  return server;
}

/** Plain HTTP does one thing: send the visitor to the encrypted address. */
function startRedirect() {
  const server = http.createServer((req, res) => {
    const host = String(req.headers.host || "localhost").replace(/:\d+$/, "");
    const safeHost = /^[A-Za-z0-9.\-]+$|^\[[0-9a-fA-F:]+\]$/.test(host) ? host : "localhost";
    const target = `https://${safeHost}:${HTTPS_PORT}${req.url?.startsWith("/") ? req.url : "/"}`;
    res.writeHead(308, { location: target });
    res.end();
  });
  server.on("clientError", (_error, socket) => socket.destroy());
  listenOrExit(server, APP_PORT, "0.0.0.0");
  return server;
}

const addresses = lanAddresses();
const children = [];

let secure = false;
let appPort = APP_PORT;
let appHost = setting("BIND", "0.0.0.0");
if (HTTPS_ENABLED) {
  try {
    const tls = await ensureCertificates(addresses);
    appPort = await freePort();
    appHost = "127.0.0.1";
    startProxy(tls, appPort);
    startRedirect();
    secure = true;
  } catch (error) {
    console.error("Could not start HTTPS:", error);
    // Never fall back to sending passwords in clear text without being asked.
    console.error("Fix the problem above, or set HTTPS=false in .env if another server provides HTTPS.");
    process.exit(1);
  }
}

const nextBin = path.join(root, "node_modules", "next", "dist", "bin", "next");
const next = spawn(
  process.execPath,
  [nextBin, "start", "-H", appHost, "-p", String(appPort)],
  {
    cwd: root,
    stdio: "inherit",
    env: {
      ...process.env,
      // Sign-ins hash on worker threads; use every core when a hall logs in at once.
      UV_THREADPOOL_SIZE: process.env.UV_THREADPOOL_SIZE || String(Math.max(4, os.availableParallelism())),
      ...(secure ? { FORCE_HTTPS_PORT: String(HTTPS_PORT), TRUST_PROXY: "true" } : {}),
    },
  },
);
children.push(next);
next.on("exit", (code) => process.exit(code ?? 0));

for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) {
  process.on(signal, () => {
    for (const child of children) child.kill("SIGTERM");
    process.exit(0);
  });
}

if (secure) {
  const host = addresses[0] || "localhost";
  console.log("");
  console.log("  Secure (HTTPS) access is ON");
  console.log(`    Delegates & staff : https://${host}:${HTTPS_PORT}`);
  console.log(`    Admin login       : https://${host}:${HTTPS_PORT}/login`);
  console.log(`    Phone warning?    : install the certificate once from https://${host}:${HTTPS_PORT}/api/ca-certificate`);
  console.log(`    Set Admin → Settings → Portal URL to https://${host}:${HTTPS_PORT}`);
  console.log("");
}
