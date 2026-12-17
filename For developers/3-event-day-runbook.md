# Event-day runbook

## The day before (17 December)

- [ ] Download an **encrypted backup** (Data & backups). Keep the passphrase somewhere else.
- [ ] Print rosters (Print roster) as the paper fallback.
- [ ] Sign every scanner phone in to its station and scan one test pass.
- [ ] Check meal times in Schedule: vouchers unlock 30 minutes before each meal.
- [ ] Charge phones and power banks.

## Each morning

- [ ] Open the site on a phone. The header shows the right day (it follows the calendar on 18–20 December).
- [ ] Gate, meal and hostel scanners say **Camera live**.
- [ ] Emergency banner is off.

## Each evening

- [ ] Hostel & curfew: everyone expected is inside.
- [ ] Attendance & quorum: export the day.
- [ ] Download an encrypted backup.

## After the conference (21 December)

1. Sign in as Master Admin → **Data & backups** → **Download all event data (Excel)**. One file, one sheet each for people, gate check-ins, meals, hostel, roll call, committees, schedule, files, notices, staff accounts, deleted people and the activity log, plus a summary. Times are Nepal time.
2. Open it and check the Summary and People sheets look complete.
3. Also download an encrypted backup (the complete system, if you ever need it back).
4. Keep both files private: the Excel file is **not** encrypted and holds phone numbers and medical notes. PINs, passwords and QR codes are left out.
5. Only then delete medical notes and guardian contacts.

## When something goes wrong

| Problem | Do this |
|---|---|
| Someone lost their PIN | Check-in desk → search their name → **New PIN** |
| Someone has no phone or a dead battery | Scanner → **Manual** check-in, search by name |
| Camera will not start | Allow camera access in the browser and reload. Use the `https://` address. Manual lookup works meanwhile. |
| Scan shows red "already" | Do not admit twice. If it really was a mistake, press **Undo** on the scanner. |
| Wi-Fi drops | Gate passes still open on phones that visited the portal. Scanners need the server: tick names on the printed roster and enter them later from the check-in desk. |
| Site does not load for anyone | On the server: `sudo systemctl restart kwsmun`, then `sudo journalctl -u kwsmun -n 50`. |
| Site loads for some zones only | Wi-Fi or DNS, not the app. Call IT. |
| Wrong meal day or window | Check Schedule (meal events) and Settings → active day (used only outside the event dates). |
| Email will not send | Email dispatch → SMTP → check host, port, username, app password. Use **Offline** to hand someone their pass and PIN directly. |
| "Too many attempts" | Wait 5 minutes. A new PIN from the desk works straight away. |
| Someone deleted by mistake | Recently deleted → Restore |
| Data damaged | Data & backups → Import → choose your encrypted backup → **replace** |

## Urgent message to everyone

Announcements → write the notice → turn it on. It appears on every screen within about 20 seconds. Turn it off afterwards.

## Shared phones and laptops

Sign out when you hand a scanner to someone else. Never share the Master login: give each person their own account.
