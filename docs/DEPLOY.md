# Deploying and backups

## Our VPS today

Trendy shares a Contabo VPS (Ubuntu 24.04, `169.58.43.112`) with munenehassan.com
and Duka Flow. The server clock is Europe/Berlin.

- Live at **https://169.58.43.112.nip.io** (a test address; move to a real domain
  before staff install the app, because an installed app and its offline data
  belong to the address it was installed from).
- Code in `/opt/apps/trendy-collections`, run with `docker compose`: the
  `trendy-app` container on `127.0.0.1:8080` and `trendy-postgres` (PostgreSQL 16,
  database and user `trendy`) on `127.0.0.1:5433`.
- Caddy on the server itself serves it, from this block in `/etc/caddy/Caddyfile`:

  ```
  169.58.43.112.nip.io {
  	encode zstd gzip
  	reverse_proxy 127.0.0.1:8080
  }
  ```

  then `caddy validate --config /etc/caddy/Caddyfile && systemctl reload caddy`.
- `.env` in `/opt/apps/trendy-collections` holds the secrets; it exists only on
  the server. `APP_URL` and `SANCTUM_STATEFUL_DOMAINS` carry the address.

## Backups

Every night the database is saved on the server and copied to Google Drive.

| What | Where |
| --- | --- |
| Nightly dump, kept 14 days | `/opt/backups/trendy-collections/trendy-YYYY-MM-DD_HHMM.sql.gz` |
| Script that makes it | `/usr/local/sbin/trendy-backup.sh` |
| Copy to Google Drive, kept 60 days | Drive folder **Backups/Trendy Collections** |
| Script that copies it (Duka Flow too) | `/usr/local/sbin/backups-to-drive.sh` |
| Schedule | `/etc/cron.d/server-backups`: dump 01:10, copy 01:30 server time (about 03:10 and 03:30 in Nairobi) |
| Log | `/var/log/server-backups.log` |

The copy uses rclone with the remote `gdrive` in `/root/.config/rclone/rclone.conf`
(root-only), scope `drive.file`: it sees only the files it created, not the rest
of the Drive.

Check: open Drive → Backups → Trendy Collections and look for yesterday's date,
or `tail /var/log/server-backups.log` on the server.

If Google ever stops accepting it (the log says the copy FAILED), link it again
from a laptop, signing in to the same Google account in the browser:

```sh
ssh -t -L 53682:127.0.0.1:53682 root@169.58.43.112 rclone config reconnect gdrive:
```

Answer `y` to "Refresh token?" and "Use auto config?", then open the
`http://127.0.0.1:53682/auth...` link it prints.

### Restore

Get the backup onto the server (skip if it is already there):

```sh
rclone copy "gdrive:Backups/Trendy Collections/trendy-2026-12-14_1204.sql.gz" /opt/backups/trendy-collections/
```

Then stop the app, load it (this replaces the database) and start it again:

```sh
cd /opt/apps/trendy-collections
docker compose stop app
gunzip -c /opt/backups/trendy-collections/trendy-2026-12-14_1204.sql.gz | \
  docker exec -i trendy-postgres psql -q -U trendy trendy
docker compose start app
```

To try a restore without touching the live data, load it into a scratch
database instead:

```sh
docker exec trendy-postgres createdb -U trendy restore_test
gunzip -c /opt/backups/trendy-collections/trendy-2026-12-14_1204.sql.gz | \
  docker exec -i trendy-postgres psql -q -U trendy restore_test
docker exec trendy-postgres dropdb -U trendy restore_test
```

A restore was tried this way on 14 Dec 2026: all 39 tables came back.
