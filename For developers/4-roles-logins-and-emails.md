# Roles, logins and emails

## Who is in the system

| Role | ID looks like | Committee or team | In the portal they get |
|---|---|---|---|
| Delegate | `KWSM7-001` | A committee, chosen from the list; portfolio is their country | Pass, meals, hostel (if residential), agenda, files |
| Executive Board | `KWSM7-EB-001` | A committee **chosen from the list**; position is Chair, Vice-Chair or Director | The same, plus a **Committee** tab: roll call and a notice to their delegates |
| Organising Committee | `KWSM7-OC-001` | Organising Committee; "job" is free text | The same as a delegate, plus their staff station if given one |
| Volunteer | `KWSM7-V-001` | Volunteers; "job" is free text | As OC |

Committees are added and renamed under **Committees**. They cannot be created by typing a name while adding a person.

Quorum and attendance percentages count **delegates only**.

## Two kinds of login

| | Portal login | Staff login |
|---|---|---|
| Where | `/portal/login` | `/login` |
| Who | Everyone | Only OC and volunteers you give a station, plus admin accounts |
| Username | Their ID | Their ID |
| Secret | 6-character PIN | Password like `abcd-efgh-jkmn` |

Both can be used on one phone at the same time.

**Staff stations:** Gate scanner, Meal scanner, Hostel scanner, or Secretariat console. Only a **Master Admin** can give or change a station. Removing the station removes the login. Each station sees only what it needs (the gate sees no medical or guardian details; catering sees dietary and allergy notes; hostel sees room and guardian).

## Admin accounts (not people attending)

| Account | Can |
|---|---|
| Master Admin | Everything, including settings, backups, accounts and the audit log |
| Secretariat | People, schedule, committees, announcements, emails, files, scanners |
| Scanner | One scanner station only |

Create them under **Settings → Team**.

## Adding people

- **One at a time:** People → Add person → choose the role.
- **Many at once:** People → Import CSV. Download the template there. Required columns: `full_name`, `email`, `package_type`. Also useful: `type` (Delegate, EB, OC, Volunteer), `committee`, `portfolio` (position for EB, job for OC and volunteers), `staff_access` (Gate, Meal, Hostel, Secretariat). Rows with problems are reported one by one; the rest are added. Importing the same file again does not create duplicates.

## Sending logins

1. Email dispatch → **SMTP**: enter the mail server, then send a test to yourself.
2. Check Settings → **Portal URL** is the real `https://` address: it is printed in every email.
3. Email dispatch → choose a role tab (or Everyone) → **Preview** one → **Send all unsent**.

Each email carries the gate pass, the ID and a **new** PIN, and for staff a new staff password. Sending again replaces the old PIN and password, so only the latest email works.

**No email?** Open the person → **Offline** copy: the PIN and password are shown once, to hand over in person.

**Lost PIN:** Check-in desk or People → New PIN. **Lost staff password:** a Master Admin opens the person → reset staff password.
