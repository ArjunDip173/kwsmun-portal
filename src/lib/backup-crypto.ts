import crypto from "node:crypto";

/**
 * Passphrase-encrypted backup container (.kwsbak).
 *
 *   "KWSBAK1\n" | salt(16) | iv(12) | auth tag(16) | AES-256-GCM ciphertext
 *
 * The key comes from the passphrase with scrypt (N=2^15), so the file is
 * useless without it. GCM also detects a wrong passphrase or any tampering.
 */
const MAGIC = Buffer.from("KWSBAK1\n", "utf8");
const SCRYPT = { N: 1 << 15, r: 8, p: 1, maxmem: 128 * 1024 * 1024 };

export const ENCRYPTED_BACKUP_EXTENSION = ".kwsbak";

export function isEncryptedBackup(buffer: Buffer): boolean {
  return buffer.length > MAGIC.length && buffer.subarray(0, MAGIC.length).equals(MAGIC);
}

export function encryptBackup(plain: Buffer, passphrase: string): Buffer {
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const key = crypto.scryptSync(passphrase, salt, 32, SCRYPT);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const body = Buffer.concat([cipher.update(plain), cipher.final()]);
  return Buffer.concat([MAGIC, salt, iv, cipher.getAuthTag(), body]);
}

/** Returns null when the passphrase is wrong or the file was altered. */
export function decryptBackup(data: Buffer, passphrase: string): Buffer | null {
  if (!isEncryptedBackup(data)) return null;
  try {
    let offset = MAGIC.length;
    const salt = data.subarray(offset, (offset += 16));
    const iv = data.subarray(offset, (offset += 12));
    const tag = data.subarray(offset, (offset += 16));
    const key = crypto.scryptSync(passphrase, salt, 32, SCRYPT);
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data.subarray(offset)), decipher.final()]);
  } catch {
    return null;
  }
}
