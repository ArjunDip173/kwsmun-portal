# File structure

```
MunWeb2/
├── README.md                 short introduction
├── For developers/           these documents
│   └── server-config/        Caddyfile, nginx.conf, kwsmun.service, env.production.example
├── start-mac-linux.sh        double-click to run on macOS or Linux
├── start-windows.bat         double-click to run on Windows
├── .env                      secrets and settings for this machine (never share)
├── .env.example              template for .env
├── data/                     EVERYTHING that cannot be rebuilt (never share)
│   ├── database/             the SQLite database
│   ├── passes/               gate pass images (redrawn when needed)
│   ├── resources/            uploaded files, e.g. the handbook
│   ├── backups/              automatic and one-off database copies
│   ├── certs/                certificates for laptop HTTPS
│   ├── seed/roster.json      starting data for an empty database
│   └── notes/                private data notes
├── scripts/
│   ├── serve.mjs             starts the app (HTTPS on a laptop)
│   ├── setup.mjs             first-run setup
│   ├── lan-ip.mjs            finds the laptop's address for the launchers
│   ├── make-release.sh       packs the code for the server
│   ├── backup.sh             nightly backup on the server
│   ├── deploy.sh             uploads and installs everything from the laptop
│   ├── server-setup.sh       installs or updates the portal on the server
│   └── make-icons.mjs        redraws the app icons
├── public/                   icons, app manifest, offline worker (sw.js)
└── src/
    ├── app/                  one folder per screen and API address
    │   ├── (site)/           public pages
    │   ├── portal/           attendee portal
    │   ├── admin/            admin console and scanners
    │   └── api/              server endpoints
    ├── components/           screen building blocks
    ├── lib/                  the rules: database, sign-in, passes, email, scans
    └── middleware.ts         who may open what, and security headers
```

`node_modules/` (downloaded libraries) and `.next/` (the built app) are recreated by `npm install` and `npm run build`; they can be deleted at any time.

## Where to change things

| To change | Look in |
|---|---|
| Event name, dates, roles, committee defaults | `src/lib/constants.ts` |
| What the welcome email says | `src/lib/email.ts` |
| How the gate pass looks | `src/lib/pass.ts` |
| What is accepted when adding people | `src/lib/validation.ts` |
| Database tables | `src/lib/schema.ts` |
| Scan rules | `src/lib/scans.ts` |
