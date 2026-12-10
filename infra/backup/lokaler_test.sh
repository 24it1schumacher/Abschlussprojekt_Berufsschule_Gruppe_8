#!/usr/bin/env bash
# Lokaler Test Backup/Restore mit Wegwerf-Containern (Praefix bk-test-)
set -u
B="$(cd "$(dirname "$0")" && pwd)"
# Aufruf: ./lokaler_test.sh /tmp/bk-test/postgres  (Verzeichnis wird geleert!)
export BACKUP_DIR="${1:?Testverzeichnis angeben}"; rm -rf "$BACKUP_DIR"
IMG=postgres:17-alpine
TIMEFORMAT='Gesamtdauer (time): %R s'
step() { printf '\n### %s\n$ %s\n' "$1" "$2"; }

step "0. Umgebung" "docker --version; Image"
docker --version; docker image inspect -f '{{index .RepoTags 0}} {{.Id}}' $IMG | cut -c1-40; date '+%F %T %Z'

step "1. Wegwerf-Netz und Quell-Datenbank starten" "docker network create bk-test-net; docker run -d --name bk-test-db --network bk-test-net ... $IMG"
docker network create bk-test-net >/dev/null && echo "Netz bk-test-net angelegt"
docker run -d --name bk-test-db --network bk-test-net -e POSTGRES_PASSWORD=nur-test-$RANDOM -v bk-test-data:/var/lib/postgresql/data $IMG >/dev/null && echo "bk-test-db gestartet"
for _ in $(seq 1 30); do docker exec bk-test-db pg_isready -q -h 127.0.0.1 -U postgres && break; sleep 1; done
docker exec bk-test-db pg_isready -h 127.0.0.1 -U postgres

step "2. Datenbank, Testdaten und Pruefdatensatz anlegen" "psql ..."
docker exec bk-test-db createdb -U postgres maschinenverleih
docker exec -i bk-test-db psql -U postgres -d maschinenverleih -v ON_ERROR_STOP=1 -q <<'SQL'
CREATE TABLE backup_pruefung (id serial PRIMARY KEY, angelegt_am timestamptz NOT NULL DEFAULT now(), notiz text NOT NULL);
INSERT INTO backup_pruefung (notiz) VALUES ('Pruefdatensatz Issue 26 vom 2026-12-10');
CREATE TABLE maschine (id serial PRIMARY KEY, bezeichnung text NOT NULL, tagespreis numeric(8,2) NOT NULL);
INSERT INTO maschine (bezeichnung, tagespreis) SELECT 'Testmaschine ' || g, (g % 200) + 19.90 FROM generate_series(1, 50000) g;
SQL
docker exec bk-test-db psql -U postgres -d maschinenverleih -c "SELECT * FROM backup_pruefung" -c "SELECT count(*) AS maschinen FROM maschine" -c "SELECT pg_size_pretty(pg_database_size('maschinenverleih')) AS db_groesse"

step "3. Backup" "DB_CONTAINER=bk-test-db ./backup.sh"
time (DB_CONTAINER=bk-test-db bash $B/backup.sh); echo "Exit-Code: $?"
ls -l "$BACKUP_DIR"; sha256sum "$BACKUP_DIR"/*.dump | tee "$BACKUP_DIR/../vorher.sha256"

step "4. Restore in getrennte Testinstanz" "RESTORE_IMAGE=$IMG CHECK_EXPECT='Pruefdatensatz Issue 26 vom 2026-12-10' ./restore_test.sh"
time (RESTORE_IMAGE=$IMG CHECK_EXPECT='Pruefdatensatz Issue 26 vom 2026-12-10' bash $B/restore_test.sh); echo "Exit-Code: $?"
docker ps -a --filter name=bk-test-restore --format '{{.Names}}' | grep -q . && echo "Testinstanz noch da!" || echo "Testinstanz bk-test-restore wurde entfernt"

step "5. Fehlerfall A: falscher Containername" "DB_CONTAINER=bk-test-gibtsnicht ./backup.sh"
DB_CONTAINER=bk-test-gibtsnicht bash $B/backup.sh; echo "Exit-Code: $?"
ls -la "$BACKUP_DIR"; sha256sum -c "$BACKUP_DIR/../vorher.sha256"

step "6. Fehlerfall B: Abbruch mitten im Dump (falscher DB-Name, pg_dump scheitert)" "DB_CONTAINER=bk-test-db DB_NAME=gibtsnicht ./backup.sh"
DB_CONTAINER=bk-test-db DB_NAME=gibtsnicht bash $B/backup.sh; echo "Exit-Code: $?"
ls -la "$BACKUP_DIR"; sha256sum -c "$BACKUP_DIR/../vorher.sha256"

step "7. Rotation (KEEP=3, vier weitere Laeufe)" "for i in 1..4: KEEP=3 DB_CONTAINER=bk-test-db ./backup.sh"
for i in 1 2 3 4; do sleep 1; KEEP=3 DB_CONTAINER=bk-test-db bash $B/backup.sh | grep -E 'Rotation|vorhanden'; done
ls -1 "$BACKUP_DIR"

step "8. Aufraeumen" "docker rm -f bk-test-db; docker volume rm bk-test-data; docker network rm bk-test-net"
docker rm -f bk-test-db >/dev/null; docker volume rm bk-test-data >/dev/null; docker network rm bk-test-net >/dev/null
docker ps -a --filter name=bk-test- --format '{{.Names}}'; docker network ls --filter name=bk-test- -q; docker volume ls --filter name=bk-test- -q
echo "Uebrige bk-test-Objekte: keine (Ausgaben oben leer)"
