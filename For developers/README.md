# KWSMUN 7.0 portal: start here

Conference: **18–20 December 2026**, Kathmandu World School. These notes were written on 11 December 2026 and updated on 12 December.

| Read this | When you need to |
|---|---|
| [1-request-to-IT-and-management.md](1-request-to-IT-and-management.md) | Ask for the server, subdomain, mail account and approvals. **Send this first.** |
| [2-hosting-guide.md](2-hosting-guide.md) | Put the portal on the school server |
| [3-event-day-runbook.md](3-event-day-runbook.md) | Run the three days, and fix things when they break |
| [4-roles-logins-and-emails.md](4-roles-logins-and-emails.md) | Add delegates, EB, OC and volunteers, and send their logins |
| [5-open-items.md](5-open-items.md) | See what is still undecided or untested |
| [how-it-works.md](how-it-works.md) | Understand the system (also for IT) |
| [file-structure.md](file-structure.md) | Find your way around the project folder |
| [making-changes.md](making-changes.md) | Change the code and check it still works |
| [security.md](security.md) | Know what protects the data and what does not |
| [server-config/](server-config) | The files the server needs |

## Suggested timeline

| By | Do |
|---|---|
| 12 Dec | Send the request to IT and management |
| 14 Dec | Server and subdomain ready; portal installed; data copied across |
| 15 Dec | Test on real iPhones and Android phones, on every school Wi-Fi zone |
| 16 Dec | Add EB, OC and volunteers; send welcome emails |
| 17 Dec | Dry run at the gate and dining hall; print rosters; take a backup |

## Run it on your own laptop

Double-click `start-mac-linux.sh` (macOS/Linux) or `start-windows.bat` (Windows). It needs [Node.js](https://nodejs.org) 22 or newer. The window prints the address to open.

The data on your laptop and on the server are **separate**. Once the server is live, make changes only there.
