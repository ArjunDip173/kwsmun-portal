# Hosting on the school server

Assumes Ubuntu 22.04 or 24.04, `sudo` access and one subdomain. Replace `mun.example.edu.np` with the real subdomain everywhere.

```
phone --HTTPS 443--> Caddy or nginx --HTTP, same machine--> app on 127.0.0.1:3000 --> data/ (SQLite)
```

Run exactly **one** copy of the app: the database and the sign-in limits live inside it.

## Quick way: a rented server (decided 16 Dec 2026)

The school is not providing a server, so the plan is a rented Ubuntu server on DigitalOcean. (Google Cloud's trial asked for a $30 prepayment first.) `scripts/server-setup.sh` does steps 2 to 8 below by itself.

1. Create the server: **Bangalore** if offered, 2 CPUs and at least 2 GB memory, **Ubuntu 24.04 LTS x64**, and the SSH key. Its IP address stays the same until the server is destroyed. Powering it off does not stop the charges; destroying it does.
2. Point the web address (for example a free duckdns.org name) at that IP address.
3. On the laptop, run one command. It packs the app and the data, uploads both over SSH, installs them, and removes the uploaded data copy. Stop editing on the laptop from here on:

```bash
bash scripts/deploy.sh <ip> <web address> --with-data
```

4. Sign in, type the mail app password again under Settings (it is locked to the old computer), then do the checks in step 9.

To update the app later, run the same command without `--with-data`. The installer never replaces an existing database.

## Hosting from the Git copy, without any data

Use this when someone else sets up the server. They never need the delegates' data.

1. Create the server and point the web address at it (steps 1 and 2 above). Open ports 22, 80 and 443.
2. Sign in to the server, download the project with `git clone`, and go into its folder.
3. Run:

```bash
sudo bash scripts/server-setup.sh <web address>
```

4. It ends with `READY` and shows how to read the first master password. Give the web address and that password to the owner privately.
5. The owner signs in, opens **Data & backups**, chooses **Import a database**, picks **replace**, and uploads the `.sqlite` file.
6. Everyone is signed out. Sign in again with the master password **from the uploaded database**.
7. Under Settings, check the Portal URL and type the mail app password. Upload the handbook PDF under Resources.

To update the app later: `git pull`, then the same command. It never touches the database.

Vercel, Netlify and similar hosts do not work: the portal needs one server that is always on and keeps its files.

## 1. Point the subdomain at the server

IT adds a DNS record: `mun.example.edu.np` → the server's IP address. Check from a phone on school Wi-Fi that the name resolves before going on.

## 2. Install the basics

Node.js 22 LTS from <https://nodejs.org> or NodeSource, then:

```bash
sudo apt install -y build-essential python3 fonts-liberation fonts-noto-core
```

The fonts matter: gate passes are drawn on the server. Then install [Caddy](https://caddyserver.com/docs/install), unless the server already runs nginx.

## 3. Put the app on the server

On the laptop that has the project:

```bash
sh scripts/make-release.sh
```

Copy `kwsmun-release.tar.gz` to the server, then on the server:

```bash
sudo useradd --system --home /opt/kwsmun --shell /usr/sbin/nologin kwsmun
sudo mkdir -p /opt/kwsmun/data
sudo tar -xzf kwsmun-release.tar.gz -C /opt/kwsmun
sudo cp "/opt/kwsmun/For developers/server-config/env.production.example" /opt/kwsmun/.env
sudo nano /opt/kwsmun/.env
```

Fill in `SESSION_SECRET` (make one with `openssl rand -hex 48`), `PORTAL_URL` (`https://` and the subdomain) and `MASTER_ADMIN_PASS` (10 characters or more).

## 4. Bring the conference data across

The release file contains **no** personal data. Stop the portal on the laptop first, so the database is complete. Then copy these folders from the laptop into `/opt/kwsmun/data/` over `scp` or a USB drive, never email or chat:

```
data/database   data/passes   data/resources   data/seed
```

This keeps IDs, PINs, QR codes and "email sent" marks. Do **not** copy `data/certs` (laptop-only certificates).

## 5. Build and start

```bash
cd /opt/kwsmun
sudo chown -R kwsmun:kwsmun /opt/kwsmun
sudo -u kwsmun env HOME=/opt/kwsmun npm ci
sudo -u kwsmun env HOME=/opt/kwsmun npm run build
sudo chmod 600 .env
sudo cp "For developers/server-config/kwsmun.service" /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now kwsmun
sudo journalctl -u kwsmun -n 30
```

The database upgrades itself on first start; nothing to run by hand.

## 6. HTTPS

**Caddy** (simplest). Edit the name in `server-config/Caddyfile`, then:

```bash
sudo cp "/opt/kwsmun/For developers/server-config/Caddyfile" /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

If the server **cannot be reached from the internet**, free certificates will not work: use the school's certificate (the Caddyfile shows the one line to add).

**nginx**: use `server-config/nginx.conf`, set the name and certificate paths, then `sudo nginx -t && sudo systemctl reload nginx`. Keep the `Host` and `X-Forwarded-*` lines: sign-in depends on them.

## 7. Firewall

Allow 80 and 443 only. Port 3000 must **not** be reachable from outside.

```bash
sudo ufw allow OpenSSH
sudo ufw allow 80,443/tcp
sudo ufw enable
```

## 8. Backups

The app snapshots its database every 6 hours into `data/backups` and keeps the last 30. Also copy everything off the disk each night:

```bash
sudo install -d -o kwsmun -g kwsmun -m 700 /var/backups/kwsmun
sudo crontab -u kwsmun -e
```

Add this line, then have the school's backup system copy that folder to another machine:

```
30 1 * * * sh /opt/kwsmun/scripts/backup.sh /var/backups/kwsmun
```

## 9. Check it works

1. `https://mun.example.edu.np` opens with a padlock on **every** Wi-Fi zone (and on mobile data, if it is meant to).
2. `http://mun.example.edu.np:3000` does **not** open.
3. Open `/admin` while signed out: you land on the sign-in page **on the same subdomain**.
4. Sign in; under Settings check the Portal URL; send yourself one test email and open its link.
5. On a real phone, open each scanner and scan a test pass.
6. Sign in to the portal on a phone, wait ten seconds, switch on airplane mode and reload: the gate pass still shows.
7. Reboot the server and check the site comes back by itself.

## Updating later

Copy a new release over `/opt/kwsmun` (it never touches `data/` or `.env`), then:

```bash
cd /opt/kwsmun
sudo chown -R kwsmun:kwsmun /opt/kwsmun
sudo -u kwsmun env HOME=/opt/kwsmun npm ci
sudo -u kwsmun env HOME=/opt/kwsmun npm run build
sudo systemctl restart kwsmun
```

## If there is no server in time

The laptop launcher serves HTTPS on port 3443 with its own certificate. Phones show a warning until the certificate from `https://<laptop-ip>:3443/api/ca-certificate` is installed (Android: install as a CA certificate. iPhone: install the profile, then Settings → General → About → Certificate Trust Settings). Install it on **staff** phones; scanners need it. Keep the laptop plugged in, awake, and allow ports 3000 and 3443 in its firewall. Wi-Fi zones that cannot reach the laptop will not work, which is why the server is the better choice.
