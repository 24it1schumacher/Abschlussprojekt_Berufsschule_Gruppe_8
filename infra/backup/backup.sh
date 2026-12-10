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
# Verschluesselte Kopie fuer den Abtransport (optional, auf dem Server aktiv):
#   Ist ENCRYPT_KEY_FILE gesetzt, wird jeder Dump zusaetzlich mit diesem
#   OEFFENTLICHEN gpg-Schluessel verschluesselt und als *.dump.gpg in EXPORT_DIR
#   abgelegt (Rechte 640, Gruppe vom Verzeichnis). Wer in der Gruppe ist, kann die
#   Dateien kopieren oder verschieben, aber nur mit dem PRIVATEN Schluessel lesen.
#   Der private Schluessel liegt nie auf dem Server.
#
# Aufruf (Standardwerte passen zum Server):   ./backup.sh
# Werte ueberschreiben, z. B. fuer einen Test:  DB_CONTAINER=bk-test-db BACKUP_DIR=/tmp/x ./backup.sh

set -euo pipefail

DB_CONTAINER="${DB_CONTAINER:-maschinenverleih-db-postgres-1}"
DB_NAME="${DB_NAME:-maschinenverleih}"
DB_USER="${DB_USER:-postgres}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/maschinenverleih/postgres}"
KEEP="${KEEP:-7}"
ENCRYPT_KEY_FILE="${ENCRYPT_KEY_FILE:-}"
EXPORT_DIR="${EXPORT_DIR:-/var/backups/maschinenverleih/export}"

log()  { printf '%s backup: %s\n' "$(date '+%F %T')" "$*"; }
fail() { printf '%s backup: FEHLER: %s\n' "$(date '+%F %T')" "$*" >&2; exit 1; }

# Loescht in Verzeichnis $1 alle Dateien zum Muster $2 bis auf die neuesten $KEEP.
# Zeitstempel im Namen sortieren lexikographisch = chronologisch.
rotate() {
    local dir="$1" pattern="$2" files old
    shopt -s nullglob
    # shellcheck disable=SC2206  # Glob-Erweiterung ist hier gewollt
    files=("$dir"/$pattern)
    shopt -u nullglob
    if (( ${#files[@]} > KEEP )); then
        for old in "${files[@]:0:${#files[@]}-KEEP}"; do
            rm -f -- "$old"
            log "Rotation: $(basename "$old") geloescht"
        done
    fi
    log "vorhanden in $dir: $(( ${#files[@]} > KEEP ? KEEP : ${#files[@]} )) Sicherung(en), Aufbewahrung: $KEEP"
}

case "$KEEP" in
    ''|*[!0-9]*|0) fail "KEEP muss eine Zahl >= 1 sein (ist: '$KEEP')" ;;
esac

# Verschluesselung vorab pruefen: lieber gar nicht anfangen als spaeter halb fertig
if [ -n "$ENCRYPT_KEY_FILE" ]; then
    command -v gpg > /dev/null || fail "gpg ist nicht installiert"
    [ -s "$ENCRYPT_KEY_FILE" ] || fail "oeffentlicher Schluessel '$ENCRYPT_KEY_FILE' fehlt"
    [ -d "$EXPORT_DIR" ] && [ -w "$EXPORT_DIR" ] \
        || fail "Export-Verzeichnis '$EXPORT_DIR' fehlt oder ist nicht beschreibbar"
fi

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
rotate "$BACKUP_DIR" "${DB_NAME}_*.dump"

[ -n "$ENCRYPT_KEY_FILE" ] || { log "Verschluesselte Kopie: aus (ENCRYPT_KEY_FILE nicht gesetzt)"; exit 0; }

# --- Verschluesselte Kopie fuer den Abtransport ------------------------------
enc="$EXPORT_DIR/$(basename "$final").gpg"
enc_tmp="$EXPORT_DIR/.$(basename "$final").gpg.part"
gnupg_home="$(mktemp -d)"   # leerer, temporaerer gpg-Schluesselbund
trap 'rm -f "$enc_tmp"; rm -rf "$gnupg_home"' EXIT

gpg --batch --no-tty --quiet --homedir "$gnupg_home" \
    --recipient-file "$ENCRYPT_KEY_FILE" --output "$enc_tmp" --encrypt "$final" \
    || fail "Verschluesselung fehlgeschlagen - unverschluesselter Dump ist gesichert, Export fehlt"
[ -s "$enc_tmp" ] || fail "verschluesselte Datei ist leer"

chmod 640 "$enc_tmp"   # Gruppe darf lesen (kopieren), Inhalt bleibt ohne privaten Schluessel unlesbar
mv -- "$enc_tmp" "$enc"
log "OK verschluesselt: $enc ($(du -h "$enc" | cut -f1))"
rotate "$EXPORT_DIR" "${DB_NAME}_*.dump.gpg"
