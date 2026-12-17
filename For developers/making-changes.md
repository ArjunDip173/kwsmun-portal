# Making changes

## Commands

```bash
npm install
npm run dev
```

`npm run dev` serves http://localhost:3000 and reloads as you edit. Before using changes for real:

```bash
npm run typecheck
npm run build
```

Then restart (`npm run serve` on a laptop, `sudo systemctl restart kwsmun` on the server). The launchers rebuild by themselves when the code has changed.

## Test on a copy, never on live data

Copy the whole project folder somewhere else, change `.env` there (a different `PORT` and password, and clear every `SMTP_` line), and clear the mail settings in the copy's Settings screen **before** pressing any send button. The copy has real names and emails.

## Checklist after a change

1. Sign in as Master Admin, add one person of each role, delete them again.
2. Sign in to the portal as a delegate and as a Chair.
3. Scan a pass at each of the three scanners.
4. Send one email to yourself.
5. Check one admin page and one portal page on a phone.

## Keep a history

The folder is not under version control, so there is no undo. Run `git init` once and commit after each working change. `.gitignore` already keeps personal data and secrets out. Do not upload the folder to a public site.
