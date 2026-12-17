import path from "node:path";
import fs from "node:fs";

/**
 * Every persistent artifact lives under ./data at the project root.
 * Nothing in the application hardcodes an operating-system path.
 */
export const DATA_ROOT = path.join(process.cwd(), "data");
export const DATABASE_DIR = path.join(DATA_ROOT, "database");
export const DATABASE_PATH = path.join(DATABASE_DIR, "kwsmun7.sqlite");
export const PASSES_DIR = path.join(DATA_ROOT, "passes");
export const RESOURCES_DIR = path.join(DATA_ROOT, "resources");
export const BACKUPS_DIR = path.join(DATA_ROOT, "backups");

export function ensureDataDirectories() {
  for (const dir of [
    DATA_ROOT,
    DATABASE_DIR,
    PASSES_DIR,
    RESOURCES_DIR,
    BACKUPS_DIR,
  ]) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

export function passFileName(delegateCode: string) {
  return `${delegateCode.replace(/[^A-Za-z0-9_-]/g, "-")}.png`;
}

export function passPath(delegateCode: string) {
  return path.join(PASSES_DIR, passFileName(delegateCode));
}

/** A bare file name. "..", "." and path separators cannot leave the folder. */
function plainFileName(name: string) {
  const base = path.basename(String(name).replace(/\\/g, "/"));
  return base === "" || base === "." || base === ".." ? "_invalid_" : base;
}

export function backupPath(name: string) {
  // Prevent path traversal when a filename arrives from the client.
  return path.join(BACKUPS_DIR, plainFileName(name));
}

export function resourcePath(storedName: string) {
  return path.join(RESOURCES_DIR, plainFileName(storedName));
}

/**
 * The data folder holds personal details of students: readable by the account
 * that runs the portal and nobody else. (A no-op on Windows.)
 */
export function restrictDataPermissions() {
  process.umask(0o077);
  const walk = (target: string) => {
    let stat: fs.Stats;
    try {
      stat = fs.lstatSync(target);
    } catch {
      return;
    }
    if (stat.isSymbolicLink()) return;
    try {
      fs.chmodSync(target, stat.isDirectory() ? 0o700 : 0o600);
    } catch {
      /* not ours to change */
    }
    if (stat.isDirectory()) {
      for (const entry of fs.readdirSync(target)) walk(path.join(target, entry));
    }
  };
  walk(DATA_ROOT);
}
