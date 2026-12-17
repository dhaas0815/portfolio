# Projektportfolio Tool – Backlog

## Übersicht

| Feld | Wert |
|---|---|
| **Projekt** | Projektportfolio Tool |
| **Repository** | `dhaas0815/portfolio` |
| **Tech-Stack** | HTML5, CSS3, Vanilla JS (kein Build-Schritt) |
| **Datenhaltung** | Statische JSON-Dateien im Repo |
| **Corporate Identity** | Flexibles Theming-System (Farben, Logo, Firmenname via `config.json`) |
| **Zielgruppe** | Ersteller + Team (kollaborativ) |

---

## Epic 1: Grundgerüst & Seitenstruktur

### US-1.1: Single-Page-App mit Navigation
**Als** Benutzer **möchte ich** zwischen Dashboard, Projektliste und Editor wechseln können, **damit** ich alle Funktionen ohne Seitenreload erreiche.

**Definition of Done:**
- `index.html` lädt `css/theme.css` und `js/app.js`
- Hash-basiertes Routing (`#/dashboard`, `#/projects`, `#/projects/:id`, `#/projects/:id/edit`, `#/new`)
- Navigationsleiste mit aktivem Menüpunkt

**Akzeptanzkriterien:**
- [ ] Klick auf Navigation wechselt die Ansicht ohne Reload
- [ ] Direkter Aufruf von `index.html#/projects` zeigt Projektliste
- [ ] Aktiver Menüpunkt ist visuell hervorgehoben

**Tests:**
- Manuell: Jeder Nav-Punkt anklicken, URL prüfen, Ansicht prüfen
- Browser-DevTools: Kein 404 bei `app.js` / `theme.css`

---

## Epic 2: Corporate Identity / Theming

### US-2.1: Konfigurierbares Firmen-Branding
**Als** Administrator **möchte ich** Firmenname, Farben und Logo in einer Config-Datei setzen, **damit** das Tool im Corporate Design einer Firma erscheint.

**Definition of Done:**
- `config.json` im Root mit Feldern: `companyName`, `logoUrl`, `colors.primary`, `colors.secondary`, `colors.accent`, `colors.background`
- CSS Custom Properties (`--color-primary` etc.) werden beim Laden aus `config.json` gesetzt
- Logo und Firmenname erscheinen in Header und Titel

**Akzeptanzkriterien:**
- [ ] Änderung von `config.json` (z. B. primary auf `#ff0000`) färbt Buttons/Accent-Elemente um
- [ ] Logo wird im Header angezeigt (Fallback: Firmenname als Text, wenn kein Logo)
- [ ] `document.title` enthält Firmenname

**Tests:**
- Manuell: `config.json` editieren, Seite neu laden, Farben prüfen
- Edge Case: `logoUrl` leer → Text-Fallback wird angezeigt

---

## Epic 3: Projekt-Datenmodell & -verwaltung

### US-3.1: Projekt-Datenschema
**Als** Benutzer **möchte ich** Projekte mit allen relevanten Informationen erfassen, **damit** ich einen vollständigen Überblick habe.

**Projekt-Felder (JSON):**
```json
{
  "id": "string (uuid)",
  "title": "string",
  "description": "string (markdown)",
  "type": "enum: software | data-science | research | design | other",
  "status": "enum: idea | planning | active | paused | done | archived",
  "techStack": ["string"],
  "team": ["string"],
  "links": [{ "label": "string", "url": "string" }],
  "startDate": "ISO date",
  "endDate": "ISO date | null",
  "createdAt": "ISO datetime",
  "updatedAt": "ISO datetime"
}
```

**Definition of Done:**
- `data/projects.json` existiert mit Beispiel-Projekten (mind. 3)
- `js/app.js` lädt und parst `projects.json`

**Akzeptanzkriterien:**
- [ ] `data/projects.json` ist valides JSON
- [ ] App rendert Projekte aus der Datei

**Tests:**
- JSON-Validierung: `jq . data/projects.json`
- Manuell: Projekt in JSON hinzufügen → erscheint in der Liste

### US-3.2: Projekt hinzufügen / bearbeiten / löschen
**Als** Benutzer **möchte ich** Projekte anlegen, bearbeiten und löschen, **damit** das Portfolio aktuell bleibt.

**Definition of Done:**
- Formular unter `#/new` und `#/projects/:id/edit`
- Alle Pflichtfelder: title, type, status
- Speichern schreibt in `data/projects.json` (im lokalen Sandbox-Dateisystem; in produktiver Nutzung: Download der aktualisierten JSON oder Git-Commit via GitHub API)

**Akzeptanzkriterien:**
- [ ] Neues Projekt anlegen → erscheint in Liste und Detailansicht
- [ ] Bestehendes Projekt bearbeiten → Änderungen übernommen
- [ ] Projekt löschen → mit Bestätigungsdialog entfernt
- [ ] Pflichtfeld leer → Validierungsfehler, kein Speichern

**Tests:**
- Manuell: CRUD-Zyklus durchspielen
- Validierung: Leeren Titel versuchen → Fehlermeldung

---

## Epic 4: Dashboard & Reporting

### US-4.1: Übersichts-Dashboard
**Als** Benutzer **möchte ich** auf einen Blick sehen, wie viele Projekte in welchem Status/Typ sind, **damit** ich den Gesamtüberblick habe.

**Definition of Done:**
- Kachel-Übersicht: Gesamtanzahl Projekte, Anzahl pro Status, Anzahl pro Typ
- Einfaches Balkendiagramm (rein CSS) für Status-Verteilung
- Letzte Änderungen (zuletzt aktualisierte Projekte, Top 5)

**Akzeptanzkriterien:**
- [ ] Dashboard zeigt korrekte Summen aus `projects.json`
- [ ] Status-Balken aktualisieren sich bei Projekt-Änderung
- [ ] Klick auf Status-Kachel filtert Projektliste auf diesen Status

**Tests:**
- Manuell: Projekt-Status ändern → Dashboard-Zahlen prüfen
- Vergleich: Zahlen mit `jq` aus JSON gegenprüfen

---

## Epic 5: Projektliste & Detailansicht

### US-5.1: Filterbare Projektliste
**Als** Benutzer **möchte ich** Projekte filtern und durchsuchen können, **damit** ich schnell das richtige Projekt finde.

**Definition of Done:**
- Karten-Grid aller Projekte
- Suchfeld (Titel, Beschreibung, Tech-Stack)
- Filter: Typ, Status, Team-Mitglied
- Sortierung: nach updatedAt, title, status

**Akzeptanzkriterien:**
- [ ] Suche nach "React" zeigt nur Projekte mit React im Tech-Stack
- [ ] Filter "status=active" zeigt nur aktive Projekte
- [ ] Kombination Suche + Filter funktioniert
- [ ] Klick auf Karte öffnet Detailansicht

**Tests:**
- Manuell: Suchbegriffe eingeben, Filter kombinieren
- Edge Case: Suche ohne Treffer → "Keine Projekte gefunden"-Hinweis

### US-5.2: Projekt-Detailansicht
**Als** Benutzer **möchte ich** alle Details eines Projekts auf einer Seite sehen, **damit** ich den vollen Kontext habe.

**Definition of Done:**
- Alle Felder des Projekts werden angezeigt
- Markdown-Beschreibung wird als HTML gerendert (eingeschränktes Markdown: Fett, Kursiv, Listen, Links)
- Links sind klickbar
- Bearbeiten-Button führt zum Editor

**Akzeptanzkriterien:**
- [ ] Alle JSON-Felder werden korrekt dargestellt
- [ ] Beschreibung mit `**fett**` wird als fett gerendert
- [ ] Link-Klick öffnet URL in neuem Tab

**Tests:**
- Manuell: Detailseite jedes Beispiel-Projekts aufrufen

---

## Epic 6: Team-Kollaboration (Grundlage)

### US-6.1: Team-Mitglieder pro Projekt
**Als** Team-Mitglied **möchte ich** sehen, wer an welchem Projekt beteiligt ist, **damit** ich Ansprechpartner finde.

**Definition of Done:**
- `team`-Array wird in Detailansicht und als Filter in der Liste angezeigt
- Team-Mitglieder als Badges/Chips

**Akzeptanzkriterien:**
- [ ] Team-Mitglieder erscheinen in Detailansicht
- [ ] Filter nach Team-Mitglied in Projektliste funktioniert

**Tests:**
- Manuell: Projekt mit mehreren Team-Mitgliedern anlegen, prüfen

---

---

## Epic 7: Persistenz via GitHub API

### US-7.1: Direktes Speichern in data/projects.json im Repo
**Als** Benutzer **möchte ich** Projekt-Änderungen direkt ins GitHub-Repository committen lassen, **damit** kein manueller JSON-Download und kein manuelles Einchecken nötig ist.

**Definition of Done:**
- Nach dem Speichern wird `data/projects.json` via GitHub Contents API (PUT) aktualisiert
- Commit-Message enthält Projekt-Titel und Aktion (created/updated/deleted)
- Erfolg und Fehler werden als Toast angezeigt

**Akzeptanzkriterien:**
- [ ] Änderung speichern → Commit erscheint im Repo unter `data/projects.json`
- [ ] Bei API-Fehler (z. B. fehlendes Token) → klarer Fehler-Toast, Fallback auf JSON-Download
- [ ] Gleichzeitige Änderungen (409 Conflict) werden erkannt und gemeldet

**Tests:**
- Manuell: Projekt anlegen → GitHub-Repo prüfen, Commit vorhanden
- Fehlertest: Ungültiges Token → Fehlermeldung, kein Absturz

---

## Epic 8: Authentifizierung & Schreibschutz

### US-8.1: GitHub-OAuth / Token-basierter Schreibzugriff
**Als** Administrator **möchte ich** steuern, wer Projekte bearbeiten darf, **damit** nicht jeder Besucher Änderungen speichern kann.

**Definition of Done:**
- Login-Button mit GitHub OAuth (Device Flow oder Personal Access Token)
- Schreibaktionen (Anlegen/Bearbeiten/Löschen) nur mit gültigem Token möglich
- Lesemodus bleibt für alle offen

**Akzeptanzkriterien:**
- [ ] Nicht eingeloggter Benutzer sieht Projekte, aber Editor-Buttons sind deaktiviert/versteckt
- [ ] Login mit Token → Schreibzugriff freigeschaltet, Token wird sicher im Session-Storage gehalten (nie im Repo)
- [ ] Logout entfernt Token und sperrt Schreibzugriff

**Tests:**
- Manuell: Ohne Login bearbeiten versuchen → blockiert; mit Login → möglich
- Sicherheit: Token darf nicht in `config.json`, `projects.json` oder Commits landen

---

## Epic 9: Activity Feed / Audit Log

### US-9.1: Änderungshistorie sichtbar machen
**Als** Team-Mitglied **möchte ich** sehen, wer wann welches Projekt geändert hat, **damit** ich den Überblick behalte.

**Definition of Done:**
- `data/activity.json` protokolliert jede Änderung (Zeitstempel, Projekt-ID, Aktion, Autor)
- Eigene Feed-Ansicht unter `#/activity`
- Anzeige in der Projekt-Detailansicht (letzte 5 Änderungen)

**Akzeptanzkriterien:**
- [ ] Jede CRUD-Aktion erzeugt einen Eintrag in `activity.json`
- [ ] Feed zeigt neueste Änderungen zuerst
- [ ] Detailansicht zeigt letzte Änderungen zum Projekt

**Tests:**
- Manuell: Projekt anlegen, bearbeiten, löschen → Feed-Einträge prüfen

---

## Epic 10: JSON-Schema-Validierung

### US-10.1: Datenqualität für projects.json sicherstellen
**Als** Entwickler **möchte ich** sicherstellen, dass `projects.json` immer einem definierten Schema entspricht, **damit** die App keine kaputten Daten lädt.

**Definition of Done:**
- `schema/project.schema.json` definiert Pflichtfelder, Typen, Enums
- Validierung beim Laden der App (Fehleranzeige bei Schema-Verstoß)
- Validierung vor dem Speichern im Editor

**Akzeptanzkriterien:**
- [ ] Ungültige `projects.json` (z. B. fehlendes Pflichtfeld) → Warnung beim App-Start
- [ ] Editor verhindert Speichern bei Schema-Verstoß

**Tests:**
- Manuell: `projects.json` mit fehlendem Feld laden → Warnung
- Validierung gegen Schema mit `ajv` oder manuell prüfen

---

## Epic 11: GitHub Pages Deployment

### US-11.1: Live-Deployment auf GitHub Pages
**Als** Benutzer **möchte ich** das Tool unter einer öffentlichen URL erreichen, **damit** ich es teilen und überall nutzen kann.

**Definition of Done:**
- GitHub Pages ist für das Repo aktiviert (Branch `main`, Root-Verzeichnis)
- Seite erreichbar unter `https://dhaas0815.github.io/portfolio/`
- Dokumentation im README, wie man lokal startet und deployt

**Akzeptanzkriterien:**
- [ ] `https://dhaas0815.github.io/portfolio/` lädt die App korrekt
- [ ] Alle Routen funktionieren auf GitHub Pages (Hash-Routing, keine Server-Abhängigkeit)

**Tests:**
- Manuell: URL aufrufen, alle Ansichten durchklicken

---

## Epic 12: Timeline / Gantt-Ansicht

### US-12.1: Projekte auf einer Zeitleiste
**Als** Benutzer **möchte ich** alle Projekte mit Start- und Enddatum auf einer Zeitleiste sehen, **damit** ich Projektphasen und Überschneidungen erkenne.

**Definition of Done:**
- Neue Ansicht `#/timeline` mit horizontaler Zeitleiste (Monate/Quartale)
- Projekte als Balken zwischen startDate und endDate (bzw. "heute" bei aktiv)
- Farbcodierung nach Status

**Akzeptanzkriterien:**
- [ ] Projekte mit Datum erscheinen als Balken an richtiger Position
- [ ] Projekt ohne Datum wird separat aufgeführt
- [ ] Klick auf Balken öffnet Detailansicht
- [ ] Zoom/Stufen: Monats- und Quartalsansicht umschaltbar

**Tests:**
- Manuell: Projekte mit verschiedenen Zeiträumen anlegen, Timeline prüfen

---

## Epic 13: Erweitertes Reporting

### US-13.1: Kennzahlen & Report-Export
**Als** Benutzer **möchte ich** Kennzahlen wie durchschnittliche Projektdauer und Velocity sehen und Reports exportieren, **damit** ich Fortschritt dokumentieren kann.

**Definition of Done:**
- Reporting-Seite `#/reports` mit: Ø Projektdauer (done), Projekte pro Quartal, Status-Verteilung über Zeit
- Export als druckbares HTML / PDF (window.print)

**Akzeptanzkriterien:**
- [ ] Ø Projektdauer wird korrekt aus startDate/endDate berechnet
- [ ] Report-Ansicht ist druckoptimiert (Print-CSS)
- [ ] Export-Button öffnet Druckdialog

**Tests:**
- Manuell: Kennzahlen mit bekannten Daten gegenrechnen

---

## Epic 14: Tags

### US-14.1: Flexible Verschlagwortung
**Als** Benutzer **möchte ich** Projekten freie Tags zuweisen, **damit** ich projektübergreifend nach Themen filtern kann (z. B. „KI", „Kunde-X").

**Definition of Done:**
- `tags`-Array zusätzlich zu type/status im Datenmodell
- Tag-Eingabe im Editor (Chips/ kommagetrennt)
- Tag-Filter in Projektliste und Dashboard
- Tag-Wolke auf Dashboard

**Akzeptanzkriterien:**
- [ ] Tags werden im Editor erfasst und gespeichert
- [ ] Filter nach Tag zeigt nur passende Projekte
- [ ] Tag-Wolke zeigt Häufigkeiten

**Tests:**
- Manuell: Tags vergeben, filtern, Tag-Wolke prüfen

---

## Epic 15: Anhänge pro Projekt

### US-15.1: Bilder & Dokumente an Projekte anhängen
**Als** Benutzer **möchte ich** Screenshots oder Logos an Projekte anhängen, **damit** ich Projekte visuell darstellen kann.

**Definition of Done:**
- `attachments`-Array im Datenmodell: `{ label, url }` (externe URLs) oder Base64 für kleine Bilder
- Upload-Feld im Editor (Datei → Base64) + URL-Feld
- Galerie-Ansicht in der Detailseite

**Akzeptanzkriterien:**
- [ ] Anhang hinzufügen → erscheint in Detailansicht
- [ ] Klick auf Bild öffnet Vollbild/neuen Tab
- [ ] Anhänge werden in `projects.json` gespeichert

**Tests:**
- Manuell: Bild hochladen (kleines PNG), URL anhängen, Detailansicht prüfen

---

## Epic 16: Dark Mode

### US-16.1: Theme-Umschaltung Hell/Dunkel
**Als** Benutzer **möchte ich** zwischen hellem und dunklem Modus wechseln, **damit** die App augenfreundlich ist.

**Definition of Done:**
- Toggle-Button im Header (Sonne/Mond)
- Dunkles Farbschema als zweiter Satz CSS Custom Properties (`[data-theme="dark"]`)
- Umschaltung wird in `localStorage` persistiert
- Respektiert `prefers-color-scheme` als Standard

**Akzeptanzkriterien:**
- [ ] Toggle wechselt sofort das gesamte Farbschema
- [ ] Neuladen behält die gewählte Einstellung bei
- [ ] Erstbesuch ohne Präferenz nutzt System-Einstellung

**Tests:**
- Manuell: Toggle klicken, neu laden, Präferenz prüfen

---

## Epic 17: Kommentare / Notizen pro Projekt

### US-17.1: Chronologischer Projekt-Verlauf
**Als** Team-Mitglied **möchte ich** Notizen zu einem Projekt hinzufügen, **damit** Entscheidungen und Fortschritte dokumentiert sind.

**Definition of Done:**
- `notes`-Array im Projekt: `{ text, author, createdAt }`
- Notiz-Feld in der Detailansicht (Hinzufügen + Liste)
- Autor aus Authentifizierung (Epic 8) oder manuell

**Akzeptanzkriterien:**
- [ ] Notiz hinzufügen → erscheint sofort in der Liste
- [ ] Notizen sind chronologisch sortiert (neueste zuerst)
- [ ] Autor und Zeitstempel werden angezeigt

**Tests:**
- Manuell: Mehrere Notizen hinzufügen, Reihenfolge prüfen

---

## Epic 18: PWA / Offline-Fähigkeit

### US-18.1: Installierbare App mit Offline-Nutzung
**Als** Benutzer **möchte ich** das Tool als App installieren und offline nutzen, **damit** ich auch ohne Netzwerk arbeiten kann.

**Definition of Done:**
- `manifest.json` mit Name, Icons, Theme-Color
- Service Worker cached `index.html`, `css/theme.css`, `js/app.js`, `config.json`, `data/projects.json`
- App ist installierbar (Add to Home Screen)
- Offline: Gelesene Daten verfügbar, Schreiben erfordert Netzwerk (mit entsprechendem Hinweis)

**Akzeptanzkriterien:**
- [ ] Chrome/Edge zeigt „Installieren" an
- [ ] Flugmodus: App lädt und zeigt Daten
- [ ] Schreibversuch offline → klarer Hinweis „Offline – Speichern nicht möglich"

**Tests:**
- Manuell: DevTools → Application → Service Workers prüfen; Offline-Modus testen

---

## Epic 19: Mehrsprachigkeit (i18n)

### US-19.1: Deutsch & Englisch
**Als** Benutzer **möchte ich** die Sprache der Oberfläche umschalten können, **damit** internationale Team-Mitglieder die App auf Englisch nutzen können.

**Definition of Done:**
- `i18n/de.json` und `i18n/en.json` mit allen UI-Strings
- Sprachumschalter im Header (DE/EN)
- Auswahl wird in `localStorage` persistiert, Default aus `navigator.language`

**Akzeptanzkriterien:**
- [ ] Umschalten auf EN ändert alle sichtbaren Texte sofort
- [ ] Neuladen behält Sprachwahl
- [ ] Fehlende Übersetzung fällt auf Deutsch zurück

**Tests:**
- Manuell: Zwischen DE/EN wechseln, alle Ansichten prüfen

---

## Epic 20: Barrierefreiheit (a11y)

### US-20.1: WCAG-konforme Bedienung
**Als** Benutzer mit Einschränkungen **möchte ich** das Tool vollständig per Tastatur und Screenreader bedienen können, **damit** es für alle zugänglich ist.

**Definition of Done:**
- Alle interaktiven Elemente per Tab erreichbar, Fokus sichtbar
- ARIA-Labels für Navigation, Formulare, Toasts
- Farbkontraste entsprechen WCAG AA (4.5:1)
- Skip-Link zum Hauptinhalt

**Akzeptanzkriterien:**
- [ ] Komplette Bedienung nur mit Tastatur möglich
- [ ] Lighthouse Accessibility Score ≥ 90
- [ ] Screenreader liest alle wichtigen Inhalte korrekt

**Tests:**
- Manuell: Tab-Navigation durch alle Ansichten; Lighthouse-Audit; axe DevTools

---

## Epic 21: Duplikat-Erkennung

### US-21.1: Doppelte Projekte vermeiden
**Als** Benutzer **möchte ich** gewarnt werden, wenn ich ein Projekt mit gleichem Titel oder Link anlege, **damit** keine Duplikate entstehen.

**Definition of Done:**
- Beim Speichern im Editor: Prüfung auf gleichen Titel (case-insensitive) oder gleiche Link-URL
- Warnhinweis mit Verweis auf bestehendes Projekt, aber Speichern trotzdem möglich

**Akzeptanzkriterien:**
- [ ] Gleicher Titel → Warnung vor dem Speichern
- [ ] Gleiche Link-URL → Warnung vor dem Speichern
- [ ] Trotz Warnung kann gespeichert werden (kein harte Blockade)

**Tests:**
- Manuell: Projekt mit bekanntem Titel anlegen → Warnung erscheint

---

## Technische Nicht-Ziele (Out of Scope für v1)

- Kein Backend-Server / keine Datenbank (statische JSON-Dateien + GitHub API)
- Kein CI/CD-Pipeline-Monitoring (Corporate Identity, nicht Continuous Integration)
- Kein Auto-Import von GitHub-Repositories als Projekte
- Kein server-seitiges Rendering
