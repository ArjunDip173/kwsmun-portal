#!/usr/bin/env node
/**
 * KWSMUN 7.0 first-run setup.
 *
 * Creates the portable data directories, writes a real .env with a random
 * session secret, and reports the credentials the master admin will use.
 * Safe to run repeatedly.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";

// Everything created here holds secrets or personal data.
process.umask(0o077);

const root = process.cwd();
const dataRoot = path.join(root, "data");
const checkPlatform = process.argv.includes("--check-platform");
const dirs = [
  dataRoot,
  path.join(dataRoot, "database"),
  path.join(dataRoot, "passes"),
  path.join(dataRoot, "resources"),
  path.join(dataRoot, "backups"),
];

for (const dir of dirs) fs.mkdirSync(dir, { recursive: true });

if (checkPlatform) {
  const marker = path.join(dataRoot, ".platform");
  const current = `${process.platform}-${process.arch}`;
  let previous = "";
  try {
    previous = fs.readFileSync(marker, "utf8").trim();
  } catch {
    previous = "";
  }
  if (previous !== current) {
    fs.writeFileSync(marker, current, "utf8");
    console.log(`• Platform marker ${previous || "(none)"} → ${current}`);
    process.exit(2);
  }
  process.exit(0);
}

const envPath = path.join(root, ".env");
const restrict = () => {
  try {
    fs.chmodSync(envPath, 0o600);
    fs.chmodSync(dataRoot, 0o700);
  } catch {
    /* Windows, or not the owner */
  }
};
const examplePath = path.join(root, ".env.example");

function randomSecret() {
  return crypto.randomBytes(48).toString("hex");
}

function parseEnv(text) {
  const map = new Map();
  for (const line of text.split(/\r?\n/)) {
    const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (match) map.set(match[1], match[2]);
  }
  return map;
}

const forceSeed = process.argv.includes("--force-seed");

if (!fs.existsSync(envPath)) {
  const base = fs.existsSync(examplePath)
    ? fs.readFileSync(examplePath, "utf8")
    : [
        "SESSION_SECRET=replace-with-a-long-random-string",
        "MASTER_ADMIN_USER=master",
        "MASTER_ADMIN_PASS=kwsmun7master",
        "MASTER_ADMIN_NAME=KWSMUN 7.0 Master Admin",
        `PORTAL_URL=http://localhost:3000`,
        "SEED_SAMPLE_DATA=true",
      ].join("\n");
  fs.writeFileSync(
    envPath,
    base.replace(
      /^SESSION_SECRET=.*$/m,
      `SESSION_SECRET=${randomSecret()}`,
    ),
    "utf8",
  );
  console.log("• Created .env with a fresh random SESSION_SECRET.");
} else {
  const env = fs.readFileSync(envPath, "utf8");
  if (
    !/^SESSION_SECRET=.+$/m.test(env) ||
    env.includes("replace-with-a-long-random-string")
  ) {
    fs.writeFileSync(
      envPath,
      /^SESSION_SECRET=.*$/m.test(env)
        ? env.replace(/^SESSION_SECRET=.*$/m, `SESSION_SECRET=${randomSecret()}`)
        : `${env.trimEnd()}\nSESSION_SECRET=${randomSecret()}\n`,
      "utf8",
    );
    console.log("• Replaced the placeholder SESSION_SECRET with a random value.");
  } else {
    console.log("• Existing .env kept.");
  }
}

if (forceSeed) {
  const database = path.join(dataRoot, "database", "kwsmun7.sqlite");
  if (fs.existsSync(database)) {
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    const target = path.join(dataRoot, "backups", `preseed-${stamp}.sqlite`);
    // Move the write-ahead log along with the database, so recent changes
    // that have not been merged into the main file yet are not lost.
    for (const suffix of ["", "-wal", "-shm"]) {
      const source = `${database}${suffix}`;
      if (fs.existsSync(source)) fs.renameSync(source, `${target}${suffix}`);
    }
    console.log(`• Moved the existing database to ${path.relative(root, target)}.`);
    console.log("  The next server start will reseed the sample conference data.");
  } else {
    console.log("• No database yet; the next server start will seed sample data.");
  }
}

restrict();
const env = parseEnv(fs.readFileSync(envPath, "utf8"));
const user = env.get("MASTER_ADMIN_USER") || "master";
const pass = env.get("MASTER_ADMIN_PASS") || "kwsmun7master";

console.log("");
console.log("KWSMUN 7.0 is ready to launch.");
console.log("  Data folder : ./data (database, passes, resources, backups)");
console.log(`  Master user : ${user}`);
// Only the published starter password is echoed; a real one stays in .env.
console.log(
  pass === "kwsmun7master"
    ? "  Password    : kwsmun7master (you will be asked to change it at first sign-in)"
    : "  Password    : as set in .env (unless you have since changed it)",
);
console.log("");
