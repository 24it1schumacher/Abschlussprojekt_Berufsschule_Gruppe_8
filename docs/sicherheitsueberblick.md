# Sicherheitsüberblick

Dieses Dokument fasst den Sicherheitsstand des Entwicklungsprototyps zusammen. Es ist keine Garantie gegen Angriffe und kein Ersatz für einen unabhängigen Penetrationstest oder eine Prüfung vor dem Produktivbetrieb. Geprüft wurde der Repository-Code; die Sicherheit des Strato-VPS, seiner Zugangsdaten, Firewall und installierten Software kann daraus nicht abgeleitet werden.

## Behobene Befunde aus der Repository-Prüfung

| # | Severity | File | Lines | Vulnerability | Confidence |
|---|----------|------|-------|---------------|------------|
| 1 | 🟡 MEDIUM | `app/backend/src/main/java/de/gruppe8/maschinenverleih/api/MachineController.java` | 75-78 | Der Einzelabruf einer Maschine war öffentlich und konnte auch inaktive oder nicht mietbare Maschinen samt Betriebsdaten offenlegen. Jetzt ist der Einzelabruf auf Mitarbeiter und Administratoren beschränkt; der öffentliche Katalog bleibt auf verfügbare Maschinen gefiltert. | 8/10 |
| 2 | 🟡 MEDIUM | `app/backend/src/main/java/de/gruppe8/maschinenverleih/api/AuthController.java` | 88-102 | Passwortänderungen beendeten nur die aktuelle Sitzung. Bereits angemeldete Sitzungen konnten danach bis zum Timeout gültig bleiben. Jetzt vergleicht ein Filter die authentifizierte Kontosicht vor jedem authentifizierten API-Aufruf mit dem aktuellen Datenbankstand und verwirft veraltete oder gesperrte Sitzungen. | 8/10 |

Der Vergleich pro Anfrage verursacht zusätzliche Datenbankabfragen. Fällt die Datenbank aus, können authentifizierte Anfragen nicht zuverlässig geprüft werden und schlagen fehl, statt eine veraltete Sitzung freizugeben.

## Eingebaute Schutzmaßnahmen

- **Passwörter:** Spring Security PBKDF2; gespeichert wird nur der Hash. Kontoerstellung und Zurücksetzen setzen ein temporäres Passwort, das beim nächsten Login geändert werden muss.
- **Sitzungen:** HTTP-only- und SameSite-Cookie, 30 Minuten Inaktivitätslimit und serverseitiger Abgleich des Kontostands bei authentifizierten Anfragen. Passwort-, Rollen-, E-Mail- oder Aktivitätsänderungen erhöhen `security_version` (SQL-Schritt 011) und machen bestehende Sitzungen beim nächsten Zugriff ungültig, auch wenn frühere Kontoeinstellungen wiederhergestellt werden.
- **CSRF und CORS:** Schreibzugriffe erfordern ein CSRF-Token. CORS lässt nur die konfigurierte Frontend-Origin zu und verwendet Cookies nur mit Credentials.
- **Rollen:** Geschützte Endpunkte prüfen Rollen serverseitig. Kontoänderungen liegen unter Admin-Endpunkten und erfordern `ROLE_ADMIN`; ein versteckter UI-Bereich ist kein Ersatz für diese Prüfung.
- **Admincenter:** E-Mail, Rolle und Aktiv-Status können geändert und temporäre Passwörter gesetzt werden. Selbstsperre/-herabstufung und das Sperren des letzten aktiven Administrators werden verhindert. Änderungen werden als append-only Einträge im Audit-Protokoll dokumentiert, ohne Passwörter oder E-Mail-Adressen in den Audit-Details zu speichern.
- **Datenbankzugriff:** JDBC verwendet gebundene Parameter. Das Frontend verbindet sich nicht direkt mit PostgreSQL. SQL-Migrationen starten nicht automatisch mit dem Backend.
- **Frontend:** Serverdaten werden mit `textContent` statt mit HTML-Injektion gerendert. Der Entwicklungs-Compose-Port für PostgreSQL ist an `127.0.0.1` gebunden.
- **Demo-Daten:** GitHub enthält Schema-Skripte und ausdrücklich fiktive Maschinen-Demodaten. Es enthält keinen Dump der persönlichen/laufenden Datenbank, keine Kundendatensätze, Passworthashes oder Zugangsdaten.
- **SSH-Anleitung:** Der private Schlüssel soll mit einer Passphrase geschützt werden.
- **Produktionsprofil:** Mit `SPRING_PROFILES_ACTIVE=prod` startet das Backend nur bei `COOKIE_SECURE=true`; dadurch werden Sitzungscookies nur über HTTPS übertragen. Der Reverse-Proxy muss HTTPS tatsächlich erzwingen.

## Noch offene Maßnahmen vor öffentlichem Betrieb

- **Laufzeit-Datenbankrolle:** Lokale Migrationen und Anwendung verwenden derzeit dieselbe Rolle. Ein eigener Schema-Eigentümer/Migrationszugang und eine Laufzeitrolle mit nur den nötigen Lese-/Schreibrechten müssen vor Produktion eingerichtet und getestet werden.
- **Login-Drosselung:** Das Backend enthält noch keine persistente Begrenzung fehlgeschlagener Loginversuche. Vor öffentlichem Betrieb muss eine Drosselung am Reverse-Proxy oder in einer belastbaren zentralen Anwendungskomponente eingerichtet und getestet werden.
- **Betriebsumgebung:** HTTPS, Reverse-Proxy, Firewall, SSH-Härtung, regelmäßige Sicherheitsupdates, Geheimnisverwaltung, Backup und Wiederherstellung sowie Monitoring müssen auf dem VPS eingerichtet und geprüft werden.
- **Sicherheitsprüfung:** Dependency-Scanning, Protokollprüfung, Berechtigungs- und Missbrauchstests sowie unabhängige Sicherheitsprüfung fehlen noch. Der Prototyp ist nicht für echte Zahlungs-, Rechnungs- oder besonders schützenswerte Kundendaten freigegeben.
- **Kontosperren:** Das Admincenter sperrt Anwendungskonten (`is_active`), nicht den Linux-, PostgreSQL- oder VPS-Zugang.

## PostgreSQL für das Team reproduzieren

Ein physischer Datenbank-Dump wird nicht eingecheckt: Er könnte echte Kunden-, Abrechnungs- und Kontodaten sowie angreifbare Passworthashes enthalten. Stattdessen werden die nummerierten SQL-Schema-Schritte und `app/backend/src/main/resources/db/demo_seed.sql` versioniert. Die Seed-Datei lässt sich nach den Voraussetzungen in [app/README.md](../app/README.md) laden und enthält ausschließlich fiktive, wiederholbare Demomaschinen und Wartungspläne.
