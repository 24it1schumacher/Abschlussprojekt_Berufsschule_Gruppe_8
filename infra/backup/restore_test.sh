#!/usr/bin/env bash
# Restore-Test (Issue #26): Spielt einen Dump in eine GETRENNTE Wegwerf-Instanz ein
# und liest einen dokumentierten Pruefdatensatz. Die laufende Datenbank wird nicht beruehrt.
#
#   ./restore_test.sh                      # neuester Dump aus $BACKUP_DIR
#   ./restore_test.sh /pfad/zu/datei.dump  # bestimmter Dump
#   ./restore_test.sh datei.dump.gpg       # verschluesselte Kopie (z. B. auf dem Laptop):
#                                          # wird mit dem privaten gpg-Schluessel entschluesselt
#
# Der Test-Container hat kein Netzwerk (--network none) und keinen Port,
# sein Speicher wird am Ende mit dem Container geloescht.

set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-/var/backups/maschinenverleih/postgres}"
DB_NAME="${DB_NAME:-maschinenverleih}"
RESTORE_IMAGE="${RESTORE_IMAGE:-postgres:17.11-trixie}"
RESTORE_CONTAINER="${RESTORE_CONTAINER:-bk-test-restore}"
# Pruefdatensatz: wird einmalig in der echten DB angelegt (siehe Doku)
CHECK_SQL="${CHECK_SQL:-SELECT notiz FROM backup_pruefung ORDER BY id LIMIT 1}"
CHECK_EXPECT="${CHECK_EXPECT:-}"

log()  { printf '%s restore-test: %s\n' "$(date '+%F %T')" "$*"; }
fail() { printf '%s restore-test: FEHLER: %s\n' "$(date '+%F %T')" "$*" >&2; exit 1; }

dump="${1:-}"
if [ -z "$dump" ]; then
    shopt -s nullglob
    dumps=("$BACKUP_DIR/${DB_NAME}"_*.dump)
    (( ${#dumps[@]} > 0 )) || fail "kein Dump in $BACKUP_DIR"
    dump="${dumps[-1]}"
fi
[ -s "$dump" ] || fail "Dump '$dump' fehlt oder ist leer"

if docker inspect "$RESTORE_CONTAINER" > /dev/null 2>&1; then
    fail "Container '$RESTORE_CONTAINER' existiert bereits - Abbruch, nichts wird ueberschrieben"
fi
plain=""
trap 'docker rm -f "$RESTORE_CONTAINER" > /dev/null 2>&1 || true; [ -z "$plain" ] || rm -f "$plain"' EXIT

# Verschluesselte Kopie: in eine temporaere Datei (nur fuer den Besitzer lesbar) entschluesseln
if [[ "$dump" == *.gpg ]]; then
    command -v gpg > /dev/null || fail "gpg ist nicht installiert"
    plain="$(umask 077; mktemp)"
    log "entschluessele $dump"
    gpg --batch --quiet --yes --output "$plain" --decrypt "$dump" \
        || fail "Entschluesselung fehlgeschlagen (privater Schluessel vorhanden?)"
    dump="$plain"
fi

start=$(date +%s)
log "starte Testinstanz '$RESTORE_CONTAINER' ($RESTORE_IMAGE), Dump: $dump"
docker run -d --name "$RESTORE_CONTAINER" --network none \
    -e POSTGRES_PASSWORD="$(head -c 24 /dev/urandom | base64)" \
    "$RESTORE_IMAGE" > /dev/null

for _ in $(seq 1 30); do
    # -h 127.0.0.1: erst bereit, wenn der endgueltige Server laeuft (nicht der Init-Server)
    if docker exec "$RESTORE_CONTAINER" pg_isready -q -h 127.0.0.1 -U postgres; then break; fi
    sleep 1
done
docker exec "$RESTORE_CONTAINER" pg_isready -q -h 127.0.0.1 -U postgres || fail "Testinstanz startet nicht"

docker exec "$RESTORE_CONTAINER" createdb -U postgres "$DB_NAME"
# --no-owner/--no-acl: Rollen der echten DB existieren in der Testinstanz nicht
docker exec -i "$RESTORE_CONTAINER" pg_restore -U postgres -d "$DB_NAME" \
    --no-owner --no-acl --exit-on-error < "$dump" || fail "pg_restore fehlgeschlagen"

result=$(docker exec "$RESTORE_CONTAINER" psql -U postgres -d "$DB_NAME" -tAX -c "$CHECK_SQL") \
    || fail "Pruefabfrage fehlgeschlagen"
[ -n "$result" ] || fail "Pruefdatensatz nicht gefunden"
if [ -n "$CHECK_EXPECT" ] && [ "$result" != "$CHECK_EXPECT" ]; then
    fail "Pruefdatensatz falsch: '$result' (erwartet: '$CHECK_EXPECT')"
fi

log "Pruefabfrage: $CHECK_SQL"
log "Ergebnis:     $result"
log "OK: Restore erfolgreich in $(( $(date +%s) - start )) s, Testinstanz wird entfernt"
