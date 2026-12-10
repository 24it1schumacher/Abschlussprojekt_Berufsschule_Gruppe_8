# Nachweis Backup & Restore der Datenbank (Issue #26), 10.12.2026

Zuerst lokal getestet mit Wegwerf-Containern (`bk-test-*`, eigenes Netz `bk-test-net`).
Seit 10.12.2026 **auf dem VPS eingerichtet**: Der Timer ist aktiv, Sicherung und Restore-Test sind dort nachgewiesen (siehe [Server (VPS)](#server-vps)).

## Ergebnis auf einen Blick

| Prüfung | Ergebnis (gemessen) |
|---|---|
| Backup (`pg_dump -Fc`) einer 12-MB-Testdatenbank (50 000 Zeilen + Prüfdatensatz) | **260 KB** Dump (265 276 Byte), **0,27 s** |
| Restore in eine getrennte Instanz (`--network none`), Prüfdatensatz lesen | **OK**, **1,9 s** inkl. Start der Testinstanz |
| Fehlerfall A: falscher Containername | Exit-Code 1, Fehlermeldung, alte Sicherung unverändert (SHA-256 OK) |
| Fehlerfall B: `pg_dump` bricht ab (falscher DB-Name) | Exit-Code 1, keine halbe Datei, alte Sicherung unverändert (SHA-256 OK) |
| Rotation (Test mit `KEEP=3`) | Nur die 3 neuesten Dumps bleiben übrig, ältere werden gelöscht |
| systemd-Units (`systemd-analyze verify`) | keine Meldungen |

## Server (VPS)

Eingerichtet am 10.12.2026 nach dem Merge von PR #59. Der Server hat die Skripte automatisch ausgerollt (Commit `07894fb`). Die Units hat ein Administrator nach den Schritten aus PR #59 installiert.

| Prüfung | Ergebnis auf dem VPS (gemessen) |
|---|---|
| Sicherung über systemd (`systemctl start maschinenverleih-backup.service`) | `Result=success`, `ExecMainStatus=0`, Dump **96 KB** (94 754 Byte) in ca. **1 s** |
| Ablage | `/var/backups/maschinenverleih/postgres`, Rechte `-rw-------`, Besitzer `maschinenverleih-deploy`, außerhalb des DB-Volumes. 2 Sicherungen vorhanden, Aufbewahrung 7 |
| Restore in getrennte Instanz (`postgres:17.11-trixie`, `--network none`) | Prüfdatensatz `Pruefdatensatz Issue 26` gelesen, **OK in 3 s**, Testinstanz entfernt |
| Timer | `enabled`, `active`, nächster Lauf 11.12.2026 02:30 UTC (= 03:30 MEZ; der Server läuft auf UTC) |
| Fehlerfall (falscher Container) | **auf dem Server noch nicht nachgewiesen**, nur lokal (siehe oben) |

Rohausgabe vom Server:

```text
$ sudo systemctl start maschinenverleih-backup.service
$ systemctl show maschinenverleih-backup.service -p Result -p ExecMainStatus -p ExecMainStartTimestamp
Result=success
ExecMainStartTimestamp=Thu 2026-12-10 07:35:53 UTC
ExecMainStatus=0
$ sudo journalctl -u maschinenverleih-backup.service -n 6 --no-pager
Dec 10 07:35:53 ubuntu systemd[1]: Starting maschinenverleih-backup.service - Maschinenverleih: Datenbanksicherung (pg_dump)...
Dec 10 07:35:53 ubuntu bash[275471]: 2026-12-10 07:35:53 backup: starte Dump von 'maschinenverleih' aus 'maschinenverleih-db-postgres-1' nach /var/backups/maschinenverleih/postgres/maschinenverleih_2026-12-10_073553.dump
Dec 10 07:35:54 ubuntu bash[275471]: 2026-12-10 07:35:54 backup: OK: /var/backups/maschinenverleih/postgres/maschinenverleih_2026-12-10_073553.dump (96K, 1 s)
Dec 10 07:35:54 ubuntu bash[275471]: 2026-12-10 07:35:54 backup: vorhanden: 2 Sicherung(en), Aufbewahrung: 7
Dec 10 07:35:54 ubuntu systemd[1]: maschinenverleih-backup.service: Deactivated successfully.
Dec 10 07:35:54 ubuntu systemd[1]: Finished maschinenverleih-backup.service - Maschinenverleih: Datenbanksicherung (pg_dump).
$ sudo ls -l /var/backups/maschinenverleih/postgres
-rw------- 1 maschinenverleih-deploy maschinenverleih-deploy 94754 Dec 10 07:34 maschinenverleih_2026-12-10_073400.dump
-rw------- 1 maschinenverleih-deploy maschinenverleih-deploy 94754 Dec 10 07:35 maschinenverleih_2026-12-10_073553.dump
$ sudo -u maschinenverleih-deploy CHECK_EXPECT='Pruefdatensatz Issue 26' bash /srv/maschinenverleih/infra/backup/restore_test.sh
2026-12-10 07:35:54 restore-test: starte Testinstanz 'bk-test-restore' (postgres:17.11-trixie), Dump: /var/backups/maschinenverleih/postgres/maschinenverleih_2026-12-10_073553.dump
2026-12-10 07:35:57 restore-test: Pruefabfrage: SELECT notiz FROM backup_pruefung ORDER BY id LIMIT 1
2026-12-10 07:35:57 restore-test: Ergebnis:     Pruefdatensatz Issue 26
2026-12-10 07:35:57 restore-test: OK: Restore erfolgreich in 3 s, Testinstanz wird entfernt
$ systemctl is-enabled maschinenverleih-backup.timer; systemctl is-active maschinenverleih-backup.timer
enabled
active
$ systemctl list-timers maschinenverleih-backup.timer --no-pager
NEXT                        LEFT LAST PASSED UNIT                          ACTIVATES
Fri 2026-12-11 02:30:00 UTC  18h -         - maschinenverleih-backup.timer maschinenverleih-backup.service
```

## Konzept

| Punkt | Festlegung |
|---|---|
| **Was wird gesichert** | Die Anwendungsdatenbank `maschinenverleih` (Schema + Daten) als `pg_dump` im Custom-Format (komprimiert, mit `pg_restore` einzeln wiederherstellbar) |
| **Intervall** | Täglich um 02:30 Serverzeit, also UTC = 03:30 MEZ (`maschinenverleih-backup.timer`, `Persistent=true`: verpasste Läufe werden nach dem Neustart nachgeholt) |
| **Aufbewahrung** | Die letzten 7 Sicherungen (`KEEP=7`), also 7 Tage. Ältere werden erst gelöscht, **nachdem** eine neue Sicherung erfolgreich war |
| **Speicherort** | Host-Verzeichnis `/var/backups/maschinenverleih/postgres`, also **außerhalb** des Docker-Volumes `maschinenverleih-postgres-data`. Dateirechte 600, nur für den Dienstbenutzer lesbar |
| **Fehlererkennung** | Exit-Code ≠ 0 und Meldung im Journal (`systemctl status`/`journalctl -u maschinenverleih-backup`). Laufzeitpunkte: `systemctl list-timers` |
| **Schutz der letzten guten Sicherung** | Der Dump wird erst in `.…dump.part` geschrieben und mit `pg_restore --list` geprüft. Erst dann wird er per `mv` umbenannt. Bei einem Abbruch wird die `.part`-Datei gelöscht |
| **Restore-Test** | `restore_test.sh` startet einen getrennten Container ohne Netzwerk, spielt den neuesten Dump ein und liest den Prüfdatensatz aus der Tabelle `backup_pruefung` |

Dateien: `infra/backup/backup.sh`, `infra/backup/restore_test.sh`,
`infra/backup/maschinenverleih-backup.service`, `infra/backup/maschinenverleih-backup.timer`.

Auf dem Server wird der Prüfdatensatz einmalig so angelegt:

```sql
CREATE TABLE backup_pruefung (id serial PRIMARY KEY, angelegt_am timestamptz NOT NULL DEFAULT now(), notiz text NOT NULL);
INSERT INTO backup_pruefung (notiz) VALUES ('Pruefdatensatz Issue 26');
```

## Verschlüsselte Kopie für den Abtransport

**Ziel:** Ein Teammitglied (`si-lasse`) soll die Sicherungen vom Server holen und dort löschen können, ohne den Inhalt lesen zu können. Auch Root auf dem Server soll die abtransportierten Kopien nicht entschlüsseln können.

**Lösung: asymmetrische Verschlüsselung mit gpg.** gpg ist auf Ubuntu bereits installiert, es kommt keine neue Software dazu.

| Ort | Inhalt | Rechte | Wer kann lesen? |
|---|---|---|---|
| `/var/backups/maschinenverleih/postgres/*.dump` | Klartext-Dump (für den Restore-Test auf dem Server) | `drwx------` / `-rw-------`, `maschinenverleih-deploy` | nur der Dienstbenutzer (und Root) |
| `/var/backups/maschinenverleih/export/*.dump.gpg` | mit dem **öffentlichen** Schlüssel verschlüsselte Kopie | `drwxrws---` (setgid) / `-rw-r-----`, Gruppe `maschinenverleih-backup` | Gruppe darf kopieren und löschen, **lesen nur mit dem privaten Schlüssel** |
| `infra/backup/backup-public-key.asc` (im Repo) | öffentlicher Schlüssel | öffentlich | darf jeder sehen, damit kann man nur verschlüsseln |
| Laptop (gpg-Schlüsselbund) + Offline-Kopie | **privater** Schlüssel mit Passphrase | nie auf dem Server, nie im Repo | nur Lasse |

Ablauf in `backup.sh`: Dump → `pg_restore --list` → Klartext ablegen → mit `gpg --recipient-file` (leerer, temporärer Schlüsselbund) in `.part` verschlüsseln → `chmod 640` → `mv` nach `export/` → Rotation (`KEEP`) in beiden Ordnern. Ist `ENCRYPT_KEY_FILE` gesetzt, aber Schlüssel oder Export-Ordner fehlen, bricht das Skript **vor** dem Dump mit Exit 1 ab. Ohne `ENCRYPT_KEY_FILE` verhält es sich wie bisher.

`restore_test.sh` nimmt jetzt auch `*.dump.gpg` an und entschlüsselt sie mit dem privaten Schlüssel in eine temporäre Datei (Rechte 600, wird am Ende gelöscht). Damit lässt sich die abtransportierte Kopie auf dem Laptop prüfen.

### Lokal getestet (10.12.2026, Wegwerf-Schlüssel und Wegwerf-Container)

| Prüfung | Ergebnis |
|---|---|
| Backup mit Verschlüsselung | ✅ Exit 0, `.dump` mit `-rw-------`, `.dump.gpg` mit `-rw-r-----` |
| `.gpg` ohne Schlüssel lesbar? | ✅ nein: `file` meldet nur `data`, `pg_restore --list` scheitert |
| Entschlüsselt = Original? | ✅ gleiche SHA-256 (`cdbcf64b1774cc72…`) |
| Restore-Test direkt aus der `.gpg`-Datei | ✅ Prüfdatensatz gelesen, OK in 2 s, temporäre Klartextdatei gelöscht |
| Fehlerfall: Schlüsseldatei fehlt | ✅ Exit 1 vor dem Dump, keine neue Datei |
| Fehlerfall: Export-Ordner fehlt | ✅ Exit 1 vor dem Dump |
| Ohne `ENCRYPT_KEY_FILE` (alte Unit) | ✅ wie bisher, Meldung „Verschluesselte Kopie: aus“ |
| Rotation im Export (`KEEP=2`, 3 Läufe) | ✅ nur die 2 neuesten `.gpg` bleiben |

Auf dem Server noch nicht getestet: Ob gpg unter der systemd-Härtung (`ProtectSystem=strict`, `ProtectHome=yes`) ohne Warnung läuft, zeigt erst der erste `systemctl start` (Schritt S5 unten).

### Einrichtung

**Laptop (einmalig, Lasse):**

```bash
# L1. Schlüsselpaar erzeugen (fragt nach einer Passphrase)
gpg --quick-generate-key "Maschinenverleih Backup" default default never
# L2. Öffentlichen Schlüssel ins Repo legen (danach committen, PR, Merge)
gpg --armor --export "Maschinenverleih Backup" > infra/backup/backup-public-key.asc
# L3. Privaten Schlüssel zusätzlich offline sichern (USB-Stick/Passwortmanager). Ohne ihn sind alle .gpg-Backups verloren.
gpg --armor --export-secret-keys "Maschinenverleih Backup" > maschinenverleih-backup-PRIVAT.asc
```

**Server (als Root, erst wenn `backup-public-key.asc` über `main` auf dem Server liegt):**

```bash
# S1. Gruppe für den Abtransport, si-lasse aufnehmen (wirkt ab dem nächsten Login)
sudo groupadd --system maschinenverleih-backup && sudo usermod -aG maschinenverleih-backup si-lasse
# S2. Elternordner für die Gruppe passierbar machen (postgres/ bleibt 700)
sudo chgrp maschinenverleih-backup /var/backups/maschinenverleih && sudo chmod 0750 /var/backups/maschinenverleih
# S3. Export-Ordner: Gruppe darf lesen und löschen, neue Dateien erben die Gruppe (setgid)
sudo install -d -o maschinenverleih-deploy -g maschinenverleih-backup -m 2770 /var/backups/maschinenverleih/export
# S4. Geänderte Unit installieren
sudo install -m 644 /srv/maschinenverleih/infra/backup/maschinenverleih-backup.service /etc/systemd/system/ && sudo systemctl daemon-reload
# S5. Testlauf
sudo systemctl start maschinenverleih-backup.service; sudo journalctl -u maschinenverleih-backup.service -n 8 --no-pager; sudo ls -l /var/backups/maschinenverleih/export
```

**Abholen und prüfen (Laptop, nach neuem SSH-Login wegen der Gruppe):**

```bash
# Verschieben: kopiert und löscht danach auf dem Server
mkdir -p ~/Backups/maschinenverleih && rsync -av --remove-source-files 'projektserver:/var/backups/maschinenverleih/export/*.gpg' ~/Backups/maschinenverleih/
# Wiederherstellbarkeit der abgeholten Kopie prüfen (fragt nach der Passphrase)
RESTORE_IMAGE=postgres:17-alpine CHECK_EXPECT='Pruefdatensatz Issue 26' bash infra/backup/restore_test.sh ~/Backups/maschinenverleih/<datei>.dump.gpg
```

## Was noch fehlt (offen)

- **Offsite-Kopie (3-2-1-Regel):** Verschlüsselte Kopien können jetzt per `rsync`/`scp` abgeholt werden, das passiert aber noch **von Hand**. Automatisch wäre z. B. `restic` auf einen zweiten Speicher.
- **Fehlerfall auf dem Server nachweisen:** `sudo -u maschinenverleih-deploy DB_CONTAINER=gibtsnicht bash /srv/maschinenverleih/infra/backup/backup.sh; echo "Exit: $?"` muss Exit-Code 1 liefern, und die vorhandenen Dumps müssen unverändert bleiben.
- **Aktive Benachrichtigung** bei einem Fehler (z. B. `OnFailure=` mit Mail). Bisher steht der Fehler nur im Journal.
- **Rollen/Globals** (`pg_dumpall --globals-only`) werden nicht gesichert. Der Restore läuft mit `--no-owner --no-acl`, die Rolle `maschinenverleih_app` muss bei einem echten Restore neu angelegt werden.
- **Anwendungsdateien:** `.env`-Dateien, die Caddy-Zertifikate (Volume `caddy-data`) und später Mailserver und Objektspeicher (letztes Akzeptanzkriterium) gehören noch nicht zum Ablauf.
- **Verschlüsselung:** Gebaut und lokal getestet (siehe oben). Auf dem Server aktiv erst nach den Schritten L1–L2 und S1–S5.
- `shellcheck` war lokal nicht installiert. Geprüft wurde nur mit `bash -n` (Syntax OK).

## Testumgebung

- Docker 29.10.1, Image `postgres:17-alpine` (lokal vorhanden; auf dem Server läuft `postgres:17.11-trixie`, ebenfalls Hauptversion 17)
- Quell-DB `bk-test-db` im Netz `bk-test-net` mit eigenem Volume `bk-test-data`. Testinstanz `bk-test-restore` mit `--network none`
- Danach entfernt: alle `bk-test-*`-Container, das Volume und das Netz. Die anderen Container auf dem Rechner wurden nicht angefasst
- `<testdir>` = Sicherungsverzeichnis im temporären Arbeitsordner (statt `/var/backups/...`)

## Rohausgabe

```text

### 0. Umgebung
$ docker --version; Image
Docker version 29.10.1, build c48360f
postgres:17-alpine sha256:f9cf3e1f0066f0
2026-12-10 08:07:16 CET

### 1. Wegwerf-Netz und Quell-Datenbank starten
$ docker network create bk-test-net; docker run -d --name bk-test-db --network bk-test-net ... postgres:17-alpine
Netz bk-test-net angelegt
bk-test-db gestartet
127.0.0.1:5432 - accepting connections

### 2. Datenbank, Testdaten und Pruefdatensatz anlegen
$ psql ...
 id |          angelegt_am          |                 notiz                  
----+-------------------------------+----------------------------------------
  1 | 2026-12-10 07:07:19.215963+00 | Pruefdatensatz Issue 26 vom 2026-12-10
(1 row)

 maschinen 
-----------
     50000
(1 row)

 db_groesse 
------------
 12 MB
(1 row)


### 3. Backup
$ DB_CONTAINER=bk-test-db ./backup.sh
2026-12-10 08:07:19 backup: starte Dump von 'maschinenverleih' aus 'bk-test-db' nach <testdir>/maschinenverleih_2026-12-10_080719.dump
2026-12-10 08:07:19 backup: OK: <testdir>/maschinenverleih_2026-12-10_080719.dump (260K, 0 s)
2026-12-10 08:07:19 backup: vorhanden: 1 Sicherung(en), Aufbewahrung: 7
Gesamtdauer (time): 0.269 s
Exit-Code: 0
total 260
-rw------- 1 lasse lasse 265276 Dec 10 08:07 maschinenverleih_2026-12-10_080719.dump
1cbbca496ba64a93b9ce52d7bf91ab5f853e27705997b6701441d533b31c2564  <testdir>/maschinenverleih_2026-12-10_080719.dump

### 4. Restore in getrennte Testinstanz
$ RESTORE_IMAGE=postgres:17-alpine CHECK_EXPECT='Pruefdatensatz Issue 26 vom 2026-12-10' ./restore_test.sh
2026-12-10 08:07:19 restore-test: starte Testinstanz 'bk-test-restore' (postgres:17-alpine), Dump: <testdir>/maschinenverleih_2026-12-10_080719.dump
2026-12-10 08:07:21 restore-test: Pruefabfrage: SELECT notiz FROM backup_pruefung ORDER BY id LIMIT 1
2026-12-10 08:07:21 restore-test: Ergebnis:     Pruefdatensatz Issue 26 vom 2026-12-10
2026-12-10 08:07:21 restore-test: OK: Restore erfolgreich in 2 s, Testinstanz wird entfernt
Gesamtdauer (time): 1.899 s
Exit-Code: 0
Testinstanz bk-test-restore wurde entfernt

### 5. Fehlerfall A: falscher Containername
$ DB_CONTAINER=bk-test-gibtsnicht ./backup.sh
2026-12-10 08:07:21 backup: FEHLER: Container 'bk-test-gibtsnicht' laeuft nicht - keine neue Sicherung, vorhandene bleiben erhalten
Exit-Code: 1
total 260
drwx------ 2 lasse lasse     80 Dec 10 08:07 .
drwx------ 3 lasse lasse     80 Dec 10 08:07 ..
-rw------- 1 lasse lasse      0 Dec 10 08:07 .lock
-rw------- 1 lasse lasse 265276 Dec 10 08:07 maschinenverleih_2026-12-10_080719.dump
<testdir>/maschinenverleih_2026-12-10_080719.dump: OK

### 6. Fehlerfall B: Abbruch mitten im Dump (falscher DB-Name, pg_dump scheitert)
$ DB_CONTAINER=bk-test-db DB_NAME=gibtsnicht ./backup.sh
2026-12-10 08:07:21 backup: starte Dump von 'gibtsnicht' aus 'bk-test-db' nach <testdir>/gibtsnicht_2026-12-10_080721.dump
pg_dump: error: connection to server on socket "/run/postgresql/.s.PGSQL.5432" failed: FATAL:  database "gibtsnicht" does not exist
2026-12-10 08:07:21 backup: FEHLER: pg_dump fehlgeschlagen - vorhandene Sicherungen bleiben erhalten
Exit-Code: 1
total 260
drwx------ 2 lasse lasse     80 Dec 10 08:07 .
drwx------ 3 lasse lasse     80 Dec 10 08:07 ..
-rw------- 1 lasse lasse      0 Dec 10 08:07 .lock
-rw------- 1 lasse lasse 265276 Dec 10 08:07 maschinenverleih_2026-12-10_080719.dump
<testdir>/maschinenverleih_2026-12-10_080719.dump: OK

### 7. Rotation (KEEP=3, vier weitere Laeufe)
$ for i in 1..4: KEEP=3 DB_CONTAINER=bk-test-db ./backup.sh
2026-12-10 08:07:22 backup: vorhanden: 2 Sicherung(en), Aufbewahrung: 3
2026-12-10 08:07:24 backup: vorhanden: 3 Sicherung(en), Aufbewahrung: 3
2026-12-10 08:07:25 backup: Rotation: maschinenverleih_2026-12-10_080719.dump geloescht
2026-12-10 08:07:25 backup: vorhanden: 3 Sicherung(en), Aufbewahrung: 3
2026-12-10 08:07:26 backup: Rotation: maschinenverleih_2026-12-10_080722.dump geloescht
2026-12-10 08:07:26 backup: vorhanden: 3 Sicherung(en), Aufbewahrung: 3
maschinenverleih_2026-12-10_080724.dump
maschinenverleih_2026-12-10_080725.dump
maschinenverleih_2026-12-10_080726.dump

### 8. Aufraeumen
$ docker rm -f bk-test-db; docker volume rm bk-test-data; docker network rm bk-test-net
Uebrige bk-test-Objekte: keine (Ausgaben oben leer)
```
