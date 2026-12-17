# Security

## What protects the data

| Area | Protection |
|---|---|
| Transport | HTTPS everywhere: from Caddy or nginx on the server, or the launcher's own certificate on a laptop |
| Admin passwords | Stored only as salted scrypt hashes; at least 10 characters; the starter password must be changed at first sign-in |
| PINs and staff passwords | Never stored, only hashed. Shown once, or sent in the email. CSV exports contain neither, nor QR codes |
| Sessions | Signed cookies, unreadable by page scripts. Staff 12 hours, portal 7 days. Signing out on a device ends that cookie for good, so a copy of it stops working; other devices stay signed in. Changing a password or role, or issuing a new PIN, signs that account out everywhere |
| Guessing | 8 wrong tries in 5 minutes per device and account, 100 in 15 minutes per account, and a per-address cap high enough for a hall on shared Wi-Fi |
| Cross-site requests | Every change must come from the site itself |
| Least privilege | Each scanner station receives only the details its job needs |
| Backups | Database and archive downloads are always encrypted with a passphrase (AES-256-GCM) |
| Excel report | Master Admin only, logged. Not encrypted; contains no PINs, passwords or QR codes |
| Audit | Failed sign-ins, PIN resets, password and backup actions are logged (Master only) |

## Your responsibilities

- Change the Master password; give each person their own account.
- Turn on disk encryption on the server or laptop.
- Keep `.env` and `data/` private. Anyone who can read them controls the system.
- Keep an encrypted backup off the machine, with the passphrase stored separately.
- After the conference, export what you need, then delete medical notes and guardian contacts.

## Known limits

- Automatic backups in `data/backups` are not encrypted, so that recovery never depends on a passphrase.
- Gate passes are fixed QR codes: a screenshot can be shared. Staff should compare the name on screen with the person.
- Sign-in limits reset when the server restarts.
- The offline copy of a pass stays on a phone until the person signs out.
- On a laptop, phones that have not installed the certificate show a warning.
