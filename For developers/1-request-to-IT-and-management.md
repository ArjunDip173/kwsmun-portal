# KWSMUN 7.0: what we need from IT and management

**Event:** 18–20 December 2026. **Needed by:** 14 December, so there is time to test.
**Contact:** _(your name and phone)_

## What it is

A website for the conference: gate passes with QR codes, attendance, committee roll call, meal vouchers, hostel in/out, schedule and files. About **270 people** (delegates, Executive Board, Organising Committee, volunteers). It runs on a school server under a school subdomain.

## From the IT department

| # | We need | Detail |
|---|---|---|
| 1 | A small Linux server or VM | Ubuntu 22.04 or 24.04 LTS, 2 CPU cores (4 is better), 4 GB RAM, 20 GB disk. `sudo` access for us, or someone to run the steps in the hosting guide. |
| 2 | A subdomain | For example `mun.<school domain>`, with a DNS record pointing to the server. |
| 3 | Reachable from everywhere on campus | Every Wi-Fi zone, **including the hostel**, the gate and the dining hall. Preferably also from mobile data. |
| 4 | HTTPS certificate | Either ports 80 and 443 open from the internet (a free certificate is then automatic), or the school's certificate and key for the subdomain. Phone cameras will not scan without HTTPS. |
| 5 | Firewall | Inbound 80 and 443 only. Outbound 587 (mail) and 443 (installing and certificate renewal). |
| 6 | A mail account | `mun@<school domain>` with an app password or SMTP relay: host, port, username, password. It must be allowed to send about **500 messages a day**. |
| 7 | Wi-Fi capacity | The dining hall and gate will have 200+ phones. Client isolation is fine as long as devices can reach the server. |
| 8 | Backups | A second machine or drive for a nightly copy. Disk encryption on the server if possible. |
| 9 | Power and uptime | Server on UPS from 17 to 21 December, no updates or restarts in that window, and one named person to call. |

**Software on the server:** Node.js 22, the Caddy web server (or the existing nginx). The database is a single SQLite file, so there is no database server to run. One copy of the app only.

## From management

| # | We need |
|---|---|
| 1 | Approval to hold personal data: names, emails, phone numbers, dietary and medical notes, hostel room and guardian contact. |
| 2 | Agreement on how long it is kept. Suggested: export attendance for certificates, then delete medical and guardian details by 31 January 2027. |
| 3 | The subdomain name and the sender email address. |
| 4 | Payment status for anyone not yet confirmed, so they can be placed in a committee or removed. |
| 5 | **6 to 10 phones or tablets** for scanning (gate, meals, hostel), with chargers or power banks, and power points at the gate and dining hall. |
| 6 | Staff to cover the gate, dining hall and hostel desk, and one teacher with authority over the hostel list. |
| 7 | Permission to print committee rosters as a paper fallback. |
| 8 | The Wi-Fi name and password to give delegates. |

## Questions for IT

1. Will the subdomain be reachable from outside the school, or only on campus?
2. Is there already a web server (nginx, Apache) on that machine?
3. Which mail system does the school use, and what is its daily sending limit?
4. Can the hostel Wi-Fi reach the same server as the rest of the campus?
