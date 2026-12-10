#!/usr/bin/env bash
# Sicherung der Maschinenverleih-Datenbank (User Story / Issue #26)
#
# Erstellt mit pg_dump (Custom-Format, komprimiert) einen Dump aus dem laufenden
# Datenbank-Container und legt ihn AUSSERHALB des Datenbank-Volumes auf dem Host ab.
#
#   - Dateiname mit Zeitstempel:  maschinenverleih_2026-12-10_023000.dump
#   - Erst in eine temporaere Datei schreiben, pruefen, dann per mv umbenennen.
#     Bricht etwas ab, bleibt die letzte gute Sicherung unveraendert liegen.
#   - Rotation: nur nach erfolgreicher Sicherung, die neuesten $KEEP bleiben.
#   - Fehler: Meldung auf stderr (landet im systemd-Journal) und Exit-Code != 0.
#
# Aufruf (Standardwerte passen zum Server):   ./backup.sh
# Werte ueberschreiben, z. B. fuer einen Test:  DB_CONTAINER=bk-test-db BACKUP_DIR=/tmp/x ./backup.sh

set -euo pipefail

DB_CONTAINER="${DB_CONTAINER:-maschinenverleih-db-postgres-1}"
DB_NAME="${DB_NAME:-maschinenverleih}"
DB_USER="${DB_USER:-postgres}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/maschinenverleih/postgres}"
KEEP="${KEEP:-7}"

log()  { printf '%s backup: %s\n' "$(date '+%F %T')" "$*"; }
fail() { printf '%s backup: FEHLER: %s\n' "$(date '+%F %T')" "$*" >&2; exit 1; }

case "$KEEP" in
    ''|*[!0-9]*|0) fail "KEEP muss eine Zahl >= 1 sein (ist: '$KEEP')" ;;
esac

umask 077   # Dumps enthalten personenbezogene Daten: nur der Besitzer darf lesen
mkdir -p "$BACKUP_DIR" || fail "Sicherungsverzeichnis $BACKUP_DIR nicht anlegbar"

# Nie zwei Sicherungen gleichzeitig
exec 9>"$BACKUP_DIR/.lock"
flock -n 9 || fail "eine andere Sicherung laeuft noch"

stamp="$(date '+%F_%H%M%S')"
final="$BACKUP_DIR/${DB_NAME}_${stamp}.dump"
tmp="$BACKUP_DIR/.${DB_NAME}_${stamp}.dump.part"
# Bei jedem Abbruch die halbfertige Datei entfernen
trap 'rm -f "$tmp"' EXIT

docker inspect -f '{{.State.Running}}' "$DB_CONTAINER" 2>/dev/null | grep -qx true \
    || fail "Container '$DB_CONTAINER' laeuft nicht - keine neue Sicherung, vorhandene bleiben erhalten"

start=$(date +%s)
log "starte Dump von '$DB_NAME' aus '$DB_CONTAINER' nach $final"

docker exec "$DB_CONTAINER" pg_dump -U "$DB_USER" -Fc "$DB_NAME" > "$tmp" \
    || fail "pg_dump fehlgeschlagen - vorhandene Sicherungen bleiben erhalten"

[ -s "$tmp" ] || fail "Dump ist leer"

# Plausibilitaetspruefung: Ist der Dump als Archiv lesbar? (liest nur das Inhaltsverzeichnis)
docker exec -i "$DB_CONTAINER" pg_restore --list > /dev/null < "$tmp" \
    || fail "Dump ist nicht lesbar (pg_restore --list)"

mv -- "$tmp" "$final"
trap - EXIT

size=$(du -h "$final" | cut -f1)
log "OK: $final ($size, $(( $(date +%s) - start )) s)"

# Rotation: Zeitstempel im Namen sortieren lexikographisch = chronologisch
shopt -s nullglob
dumps=("$BACKUP_DIR/${DB_NAME}"_*.dump)
if (( ${#dumps[@]} > KEEP )); then
    for old in "${dumps[@]:0:${#dumps[@]}-KEEP}"; do
        rm -f -- "$old"
        log "Rotation: $(basename "$old") geloescht"
    done
fi
log "vorhanden: $(( ${#dumps[@]} > KEEP ? KEEP : ${#dumps[@]} )) Sicherung(en), Aufbewahrung: $KEEP"
