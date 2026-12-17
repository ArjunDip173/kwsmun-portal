# Open items (as of 15 December 2026)

## Not yet tested

| What | Why it matters |
|---|---|
| A real iPhone and a real Android phone | The scanners were tested with a simulated camera, and offline mode in desktop Chrome. Phones differ. |
| The school server, its subdomain and certificate | Not set up yet. Follow the checks in the hosting guide, step 9. |
| 200+ people on the real Wi-Fi | The app handled 260 simultaneous sign-ins and 6 gate phones on the development Mac. The school Wi-Fi is the likelier limit. |
| Real mail delivery in bulk | Tested against a fake mail server. Send to 3–5 real addresses before sending to all. |

## Checked on 12 December

Everything below was run against a scrubbed copy of the app (made-up names, no real data, mail sent to a fake mail server only):

- Every screen at desktop, tablet and phone widths: no sideways scrolling, no console errors, odd names (emoji, Nepali, Arabic, quotes, HTML) included.
- Every feature through its screen or its API: people, roles, committees, schedule, passes, gate, meals, hostel, desk, attendance, roll call, emails (single and bulk, 91 sent), backups (create, encrypted download, restore), Excel export, offline pass.
- Event-day behaviour with the clock set to 18 Dec 09:20, 18 Dec 11:10, 19 Dec 08:00 and 21 Dec: the live day follows the calendar, meal windows open and close on time, a voucher for another day is refused, a manual meal redeem overrides the window.
- Security: cross-site requests refused on every change, edited or copied cookies refused, path tricks refused, rate limits, redacted scanner views, uploads served as downloads.
- Load: 260 delegates signed in at once, plus gate, meal and admin screens and public visitors, about 240 requests a second for 30 seconds with no errors. One idle page answers in under 10 ms.

Not covered: real Microsoft Excel, real phones and cameras, real mail delivery, the school server.

## People data

Replaced on 14 December and synced on 15 and 17 December: 178 delegates, 11 EB, 14 OC. Rules and points to check are in `data/notes/DATA_IMPORT_2026-12-14.md` and `data/notes/DATA_SYNC_2026-12-17.md` (personal data: do not forward). No welcome emails have gone out for this list yet.

Dinner (Residential), 6:00 to 7:00 PM in the Dining Hall, is on the schedule for 18 and 19 December only (no dinner on the 20th, by decision). 23 residential people have dinner passes, which open at 5:30 PM; the Day 3 dinner pass stays locked and the Meals page shows "no schedule" for it, which is expected.

Email is now optional for a person. People without one are skipped by "Send all unsent"; print their pass at the desk or add an address first.

## Decisions for you

- **Unassigned delegates.** None at the moment.
- **Committees with no delegates.** UNICEF has no delegates: keep or hide.
- **Handbook PDF.** The version in Files has text problems on several pages and calls the event "KWS MUN 2026". Fix the source and upload it again.
- **Campus Wi-Fi text, Portal URL and mail settings** under Settings still need real values.
- **Master password.** Change it on the server at first sign-in.
- **Itinerary (17 Dec).** Everyone now eats together, 12:00 to 1:00 PM. Day 3 has no closing ceremony in the itinerary, and the handbook PDF still shows the old times.

The names behind the data questions are in `data/notes/DATA_CLEANUP_REPORT.md`. That file holds personal information: do not forward it.
