# How it works

One web application, used in a browser on any device. No app store, no separate database server.

| Part | Technology |
|---|---|
| Language | TypeScript on **Node.js 22+** (not PHP) |
| Framework | Next.js 15 (pages and API together), React 19, Tailwind CSS |
| Database | SQLite, one file: `data/database/kwsmun7.sqlite` |
| Gate passes | PNG images drawn on the server, with a QR code |
| Email | SMTP, through the school's mail account |
| Reports | One Excel file with all event data (Data & backups) |
| Offline | The delegate portal saves itself on the phone, so the pass opens without Wi-Fi |

## The screens

| Address | Who |
|---|---|
| `/` | Public: home, schedule, files |
| `/portal` | Everyone attending: pass, meals, hostel, agenda, files, committee (EB) |
| `/login` → `/admin` | Admins and station staff |
| `/admin/scanner/…` | Gate, meal and hostel scanners |
| `/roster` | Printable committee lists |

## Rules the system enforces

- **Gate:** one check-in per person per day.
- **Meals:** vouchers unlock 30 minutes before the meal; each works once; non-residential people get no dinner.
- **Hostel:** a second entry without an exit is refused.
- **Dates:** on 18–20 December the day follows the Nepal calendar. Before then, Settings chooses the day.

## Server needs

2 CPU cores and 2 GB RAM are enough for a few hundred people; 4 cores and 4 GB leave room. Disk use stays under a few GB. Sign-ins use all CPU cores. Run one copy only.
