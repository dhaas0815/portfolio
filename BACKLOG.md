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

## Teil 2: Projektportfolio-Management (PPM) – Lückenanalyse & Erweiterung

### Evaluate: Abdeckung der sechs PPM-Bereiche durch den aktuellen Stand (Epics 1–21)

| PPM-Bereich | Gedeckt durch | Lücke |
|---|---|---|
| 1. Definition von Projekten/Programmen zur Umsetzung von Organisationszielen | – (nur Projektliste) | Keine Organisationsziele, keine Programm-Ebene, kein Strategy-Alignment |
| 2. Beurteilung von beantragten Projekten | – (Status „Idee") | Kein Antragsformular, kein Business Case, kein Scoring/Priorisierung |
| 3. Bewilligung, Zurückstellung, Ablehnung von Anträgen | – (Status-Feld) | Kein Entscheidungs-Workflow, keine Gremien, keine Entscheidungshistorie |
| 4. Laufende Überwachung aus Auftraggeber-Sicht | Epic 4 (Dashboard), Epic 12 (Timeline) | Kein RAG-Cockpit, keine Meilensteine, kein Budget-Ist, keine Eskalation |
| 5. Übergreifendes Projekt- & Qualitätsmanagement | Epic 10 (Schema), Epic 9 (Audit) | Keine Meilensteine, keine Risiken, keine QM-Metriken, kein Ressourcenmanagement, keine Templates |
| 6. Projektübergreifendes Informations- & Wissensmanagement | Epic 17 (Notizen pro Projekt) | Kein zentrales Wiki, keine Lessons Learned, keine Best Practices, keine globale Suche |

### Neue Epics (22–27)

---

## Epic 22: Strategische Ziele & Programm-Management

### US-22.1: Organisationsziele verwalten
**Als** Portfolio-Manager **möchte ich** übergeordnete Organisationsziele (z. B. OKRs) erfassen, **damit** Projekte und Programme daran ausgerichtet werden können.

**Definition of Done:**
- `data/goals.json` mit Zielen: `{ id, title, description, timeframe, owner, status }`
- CRUD-Ansicht unter `#/goals`
- Verknüpfung: Projekte/Programme referenzieren Ziel-IDs (`goalIds`)

**Akzeptanzkriterien:**
- [ ] Ziel anlegen/bearbeiten/löschen unter `#/goals`
- [ ] Projekt kann einem oder mehreren Zielen zugeordnet werden
- [ ] Dashboard zeigt Abdeckung: Anteil Projekte pro Ziel

**Tests:**
- Manuell: Ziel anlegen, Projekt verknüpfen, Dashboard-Abdeckung prüfen

### US-22.2: Programm-Ebene über Projekten
**Als** Portfolio-Manager **möchte ich** mehrere Projekte zu Programmen gruppieren, **damit** ich strategische Initiativen als Ganzes steuern kann.

**Definition of Done:**
- `program`-Feld oder separate `data/programs.json` mit `{ id, title, goalIds, projectIds, status, budget }`
- Programm-Detailansicht mit aggregierten Kennzahlen (Status-Mix, Gesamtbudget, Timeline-Spanne)
- Dashboard-Kachel „Programme"

**Akzeptanzkriterien:**
- [ ] Programm anlegen und Projekte zuordnen
- [ ] Programm-Detail zeigt aggregierte Werte aller enthaltenen Projekte
- [ ] Strategy-Alignment-Score: Anteil der Programm-Budgets pro Organisationsziel

**Tests:**
- Manuell: Programm mit 3 Projekten anlegen, Aggregation gegenrechnen

---

## Epic 23: Projektantrag & Business Case (Beurteilung)

### US-23.1: Erweiterter Antrags-Workflow
**Als** Antragsteller **möchte ich** einen Projektantrag mit Business Case stellen, **damit** das Projekt fundiert beurteilt werden kann.

**Definition of Done:**
- Antragsformular (erweitert um): erwarteter Nutzen (qualitativ/quantitativ), geschätzte Kosten, Laufzeit, Risiken, Alternativen, Ziel-Bezug
- Neuer Status `submitted` („beantragt") vor der Beurteilung
- Anträge landen in einer Antrags-Inbox (`#/requests`)

**Akzeptanzkriterien:**
- [ ] Antrag mit Business-Case-Feldern absenden → Status `submitted`, erscheint in Antrags-Inbox
- [ ] Pflichtfelder: Titel, Nutzen, Ziel-Bezug, geschätzte Kosten

**Tests:**
- Manuell: Antrag absenden, Inbox prüfen; Pflichtfeld-Validierung testen

### US-23.2: Gewichtetes Scoring-Modell
**Als** Beurteiler **möchte ich** Anträge anhand gewichteter Kriterien bewerten, **damit** die Priorisierung nachvollziehbar ist.

**Definition of Done:**
- Kriterienkatalog in `config.json` oder `data/criteria.json`: z. B. Strategischer Nutzen (40 %), ROI (30 %), Risiko (20 %), Ressourcen (10 %)
- Scoring-UI in der Antrags-Detailansicht: Bewertung 1–5 pro Kriterium, gewichteter Gesamtscore automatisch berechnet
- Sortierung der Antrags-Inbox nach Score

**Akzeptanzkriterien:**
- [ ] Score wird korrekt gewichtet berechnet (manuell nachrechenbar)
- [ ] Inbox sortierbar nach Score, Nutzen, Datum
- [ ] Gewichtungen änderbar ohne Code-Änderung

**Tests:**
- Manuell: Beispiel-Scoring mit bekannten Gewichten gegenrechnen

---

## Epic 24: Bewilligungs-Workflow (Entscheidungen)

### US-24.1: Entscheidungs-Workflow mit Gremium
**Als** Mitglied des Bewilligungsgremiums **möchte ich** Anträge bewilligen, zurückstellen oder ablehnen, **damit** der Prozess dokumentiert und transparent ist.

**Definition of Done:**
- Aktionen in der Antrags-Detailansicht: „Bewilligen", „Zurückstellen", „Ablehnen" (mit Pflicht-Begründung)
- Neuer Status: `approved`, `deferred`, `rejected` (+ Zeitstempel, Gremium, Begründung)
- Entscheidungshistorie pro Projekt in der Detailansicht und im Activity Feed
- Zurückgestellte Anträge erscheinen in eigener Inbox-Reiter mit Wiedervorlage-Datum

**Akzeptanzkriterien:**
- [ ] Bewilligen → Status `approved`, Projekt erscheint in Projektliste als `planning`
- [ ] Zurückstellen mit Datum → Reiter „Zurückgestellt"
- [ ] Ablehnen mit Begründung → Status `rejected`, Historie sichtbar
- [ ] Jede Entscheidung erzeugt Activity-Eintrag

**Tests:**
- Manuell: Antrag durch alle drei Entscheidungen spielen; Historie und Feed prüfen

---

## Epic 25: Auftraggeber-Cockpit (laufende Überwachung)

### US-25.1: RAG-Ampel & Meilensteine pro Projekt
**Als** Auftraggeber **möchte ich** meine Projekte per Ampel (Rot/Gelb/Grün) und Meilenstein-Fortschritt überwachen, **damit** ich früh eingreifen kann.

**Definition of Done:**
- Felder im Projekt: `rag` (red/amber/green), `milestones`: `[{ title, dueDate, done }]`, `budget` & `costActual`
- Cockpit-Ansicht `#/sponsor` (gefiltert auf eigene Projekte als Sponsor)
- Ampel-Übersicht auf dem Dashboard

**Akzeptanzkriterien:**
- [ ] RAG-Status wird in Liste, Detail und Cockpit konsistent angezeigt
- [ ] Meilenstein-Fortschritt als Fortschrittsbalken
- [ ] Budget vs. Ist als Kennzahl mit Abweichungsanzeige

**Tests:**
- Manuell: Meilensteine abhaken, Fortschritt prüfen; Budget-Abweichung gegenrechnen

### US-25.2: Eskalationen & Statusbericht
**Als** Auftraggeber **möchte ich** Eskalationen erfassen und regelmäßige Statusberichte dokumentieren, **damit** Probleme nachvollziehbar eskaliert werden.

**Definition of Done:**
- `escalations`-Array: `{ title, level (1-3), status (open/resolved), createdAt, resolvedAt }`
- Statusbericht-Notizen mit Typ „Statusbericht" (Unterscheidung zu normalen Notizen)
- Cockpit zeigt offene Eskalationen hervorgehoben

**Akzeptanzkriterien:**
- [ ] Eskalation anlegen/lösen; Level wird visuell kodiert
- [ ] Offene Eskalationen erscheinen oben im Cockpit

**Tests:**
- Manuell: Eskalation Level 3 anlegen, Cockpit-Anzeige prüfen

---

## Epic 26: Übergreifendes Projekt- & Qualitätsmanagement

### US-26.1: Meilenstein- & Risikoregister projektübergreifend
**Als** PMO **möchte ich** alle Meilensteine und Risiken über alle Projekte zentral sehen, **damit** ich steuernd eingreifen kann.

**Definition of Done:**
- Zentrale Ansichten: `#/milestones` (alle Meilensteine, filterbar nach Projekt/Datum), `#/risks` (Risikoregister mit Eintrittswahrscheinlichkeit × Auswirkung = Score)
- Risikofelder im Projekt: `risks`: `[{ title, probability (1-5), impact (1-5), mitigation, owner }]`

**Akzeptanzkriterien:**
- [ ] Risikoscore = probability × impact wird berechnet und farblich kodiert
- [ ] Überfällige Meilensteine werden hervorgehoben

**Tests:**
- Manuell: Risiko 4×5=20 anlegen, Score/Farbe prüfen

### US-26.2: Ressourcen- & Qualitätsmanagement
**Als** PMO **möchte ich** Team-Auslastung und Qualitätsmetriken projektübergreifend bewerten, **damit** Überlastung und Qualitätsprobleme früh sichtbar sind.

**Definition of Done:**
- Ressource-View: Auslastung pro Team-Mitglied (Anzahl aktiver Projekte, optional mit Anteil %)
- Qualitätsfelder pro Projekt: `quality`: `{ testCoverage, openDefects, reviewScore }`
- QM-Dashboard mit Aggregation über alle Projekte

**Akzeptanzkriterien:**
- [ ] Team-Mitglied mit 5 aktiven Projekten wird als „hoch ausgelastet" markiert
- [ ] QM-Dashboard zeigt Ø Testabdeckung und offene Defekte gesamt

**Tests:**
- Manuell: Auslastung gegen Projektliste gegenprüfen

### US-26.3: Projekt-Templates & Standards
**Als** PMO **möchte ich** Standard-Templates für Projekttypen pflegen, **damit** neue Projekte konsistent aufgesetzt werden.

**Definition of Done:**
- `data/templates.json`: pro Typ (software, research, …) vorbefüllte Felder (Meilenstein-Set, Standard-Risiken, Tech-Stack-Vorschläge)
- „Aus Template erstellen" im Antrags-/Projektformular

**Akzeptanzkriterien:**
- [ ] Neues Projekt aus Template übernimmt vorbefüllte Meilensteine/Risiken
- [ ] Template änderbar ohne Code-Änderung

**Tests:**
- Manuell: Template software anwenden, Felder prüfen

---

## Epic 27: Projektübergreifendes Wissensmanagement

### US-27.1: Zentrales Wissens-Wiki
**Als** Team-Mitglied **möchte ich** projektübergreifend Artikel (Best Practices, Lessons Learned, How-Tos) pflegen und durchsuchen, **damit** Wissen nicht in einzelnen Projekten versickert.

**Definition of Done:**
- `data/knowledge.json`: `{ id, title, body (Markdown), category, tags, projectId (optional, Quelle), author, createdAt, updatedAt }`
- Ansichten: `#/knowledge` (Liste mit Suche/Filter nach Kategorie/Tag), `#/knowledge/:id` (Artikel)
- Verknüpfung: Artikel können aus Projekt-Notizen heraus erstellt werden („Als Wiki-Artikel veröffentlichen")

**Akzeptanzkriterien:**
- [ ] Artikel anlegen/bearbeiten mit Kategorie (Best Practice / Lesson Learned / How-To)
- [ ] Volltextsuche über Titel + Body + Tags
- [ ] Verknüpfung zum Ursprungsprojekt optional

**Tests:**
- Manuell: Artikel anlegen, suchen, verknüpfen

### US-27.2: Lessons Learned & projektübergreifende Suche
**Als** Portfolio-Manager **möchte ich** Lessons Learned markieren und über Projekte hinweg nach Wissen suchen können, **damit** Erkenntnisse wiederverwendet werden.

**Definition of Done:**
- Kategorie „Lesson Learned" mit Pflichtfeld „Ursprüngliches Projekt"
- Globale Suche (in Knowledge + Projekten + Notizen) unter `#/search?q=…`
- Dashboard-Kachel „Wissensbasis" mit Anzahl Artikel und neuesten Einträgen

**Akzeptanzkriterien:**
- [ ] Globale Suche findet Treffer in Projekten, Notizen und Wiki
- [ ] Dashboard zeigt neueste 3 Wiki-Artikel

**Tests:**
- Manuell: Suchbegriff eingeben, der in Notiz und Wiki vorkommt → beide Treffer

---

## Teil 3: Erweiterungen – Glossar, Priorisierung, Personen/Rollen, Bereiche, Budgets, Kapazitäten, Projektanfrage

### Neue Epics (28–34)

---

## Epic 28: Glossar

### US-28.1: Zentrale Begriffsdefinitionen
**Als** Team-Mitglied **möchte ich** ein zentrales Glossar pflegen und durchsuchen können, **damit** Fachbegriffe einheitlich verstanden werden.

**Definition of Done:**
- `data/glossary.json`: `{ id, term, definition, category, relatedTerms[] }`
- Ansicht `#/glossary` mit alphabetischer Liste, Suche und Kategoriefilter
- Verknüpfung: Begriffe, die in Projektbeschreibungen/Wiki vorkommen, sind auf das Glossar verlinkt
- CRUD für Begriffe (mit Auth)

**Akzeptanzkriterien:**
- [ ] Begriff anlegen/bearbeiten/löschen unter `#/glossary`
- [ ] Suche filtert live nach Begriff und Definition
- [ ] Kategorie-Filter funktioniert

**Tests:**
- Manuell: Begriff anlegen, suchen, filtern

---

## Epic 29: Priorisierung – Nutzwertanalyse & Paarweiser Vergleich

### US-29.1: Nutzwertanalyse (NWA) pro Antrag
**Als** Beurteiler **möchte ich** Anträge per Nutzwertanalyse bewerten, **damit** die Priorisierung mathematisch nachvollziehbar ist.

**Definition of Done:**
- Erweiterung des bestehenden Scorings (Epic 23): gewichtete Kriterien mit Nutzwertfunktion (linear oder gestuft), Nutzwert = Σ (Gewicht × Teilnutzen) in Punkten (z. B. 0–100)
- Nutzwertkurven konfigurierbar in `data/criteria.json` (linear / degressiv / progressiv)
- Rangliste aller Anträge nach Nutzwert unter `#/requests`

**Akzeptanzkriterien:**
- [ ] Nutzwert wird korrekt berechnet und angezeigt (manuell nachrechenbar)
- [ ] Rangliste sortiert absteigend nach Nutzwert
- [ ] Sensitivität: Änderung einer Gewichtung aktualisiert Rangfolge sofort

**Tests:**
- Manuell: 3 Anträge mit bekannten Werten gegenrechnen

### US-29.2: Paarweiser Vergleich (Pairwise Comparison)
**Als** Gremium **möchte ich** Projekte paarweise vergleichen, **damit** die Priorisierung auch ohne absolute Skalen konsistent ist.

**Definition of Done:**
- Vergleichs-UI: zwei Projekte nebeneinander, Bevorzugung A > B oder gleich
- Konsistenzprüfung: bei zyklischen Präferenzen (A>B, B>C, C>A) Warnung
- Rangfolge wird aus den Paarvergleichen aggregiert (z. B. Anzahl Siege)
- Ergebnis wird als `pairwiseRank` im Projekt gespeichert

**Akzeptanzkriterien:**
- [ ] Paarvergleich A>B speichern → Sieg für A gezählt
- [ ] Zyklus A>B>C>A wird erkannt und gemeldet
- [ ] Aggregierte Rangfolge wird angezeigt

**Tests:**
- Manuell: 3 Projekte paarweise vergleichen, Rangfolge und Zyklus-Warnung prüfen

---

## Epic 30: Personen, Rollen & Projektleiter

### US-30.1: Personen-Stammdaten
**Als** PMO **möchte ich** alle beteiligten Personen zentral verwalten, **damit** Zuordnungen und Verantwortlichkeiten klar sind.

**Definition of Done:**
- `data/persons.json`: `{ id, name, email, role, department, weeklyHours, availabilityPct }`
- CRUD-Ansicht `#/persons`
- Verknüpfung im Projekt: `team` bleibt, neu `assignments`: `[{ personId, role, allocationPct }]` und explizit `projectLeadId`

**Akzeptanzkriterien:**
- [ ] Person anlegen mit Kapazität (Wochenstunden, Verfügbarkeit %)
- [ ] Projektleiter explizit zuweisbar (`projectLeadId`)
- [ ] Detailansicht zeigt Projektleiter hervorgehoben

**Tests:**
- Manuell: Person anlegen, Projekt zuweisen, Projektleiter setzen

### US-30.2: Rollenmodell
**Als** Administrator **möchte ich** Rollen definieren (Projektleiter, Entwickler, Tester, Sponsor…), **damit** Berechtigungen und Anzeigen rollenspezifisch funktionieren.

**Definition of Done:**
- Rollen als eigenes Feld an Person und Assignment
- Filter: Projekte nach Rolle/Person
- Projektleiter-Übersicht: alle Projekte eines Projektleiters unter `#/persons/:id`

**Akzeptanzkriterien:**
- [ ] Person mit Rolle „Projektleiter" hat Übersicht seiner Projekte
- [ ] Filter nach Person zeigt alle Zuordnungen

**Tests:**
- Manuell: Projektleiter-Detail aufrufen

---

## Epic 31: Betroffene Bereiche

### US-31.1: Bereichszuordnung von Projekten
**Als** Bereichsleiter **möchte ich** sehen, welche Projekte meinen Bereich betreffen, **damit** ich frühzeitig involviert bin.

**Definition of Done:**
- `affectedAreas`-Array am Projekt (Freitext oder `data/departments.json`)
- Bereichs-Übersicht `#/departments` mit allen betroffenen Projekten pro Bereich
- Filter in Projektliste nach Bereich

**Akzeptanzkriterien:**
- [ ] Projekt mehreren Bereichen zuordnen
- [ ] Bereichsseite listet alle betroffenen Projekte
- [ ] Filter nach Bereich in Projektliste funktioniert

**Tests:**
- Manuell: Bereich anlegen, Projekte zuordnen, Übersicht prüfen

---

## Epic 32: Budget-Management

### US-32.1: Erweiterte Budget-Planung
**Als** Portfolio-Manager **möchte ich** Budgets strukturiert planen und überwachen, **damit** die finanzielle Steuerung über Projekt-, Programm- und Jahresebene konsistent ist.

**Definition of Done:**
- Erweiterung Projekt-Budget: `budgets`: `[{ year, planned, actual, forecast }]` (statt nur Einmal-Budget)
- Programm- und Jahresbudget in `programs.json`/`goals.json`
- Budget-Übersicht `#/budgets`: Ist/Soll/Forecast pro Projekt, Programm, Jahr; Ampel bei Abweichung > 10 %
- Budget-Warnung im Cockpit bei Überschreitung

**Akzeptanzkriterien:**
- [ ] Mehr-year-Budget pro Projekt pflegbar
- [ ] Abweichung > 10 % wird rot markiert
- [ ] Aggregation auf Programm- und Jahresebene korrekt

**Tests:**
- Manuell: Budget 100k, Ist 115k → rote Ampel; Aggregation gegenrechnen

---

## Epic 33: Kapazitätsplanung

### US-33.1: Kapazität vs. Auslastung
**Als** Ressourcenmanager **möchte ich** die Kapazität pro Person mit der Auslastung vergleichen, **damit** Engpässe früh erkannt werden.

**Definition of Done:**
- Erweiterung Person: `weeklyHours`, `availabilityPct` → effektive Kapazität
- Projekt-Zuordnung mit `allocationPct` → Bedarf pro Person
- Ansicht `#/capacity`: Heatmap/Monat oder Tabelle Person × Auslastung %, Engpass ab > 100 %, Warnung ab > 90 %
- Prognose: kommende Projekte (planning) erhöhen prognostizierte Auslastung

**Akzeptanzkriterien:**
- [ ] Auslastung % = Σ allocationPct der aktiven Projekte (gewichtet mit Verfügbarkeit)
- [ ] > 100 % = rot (überbucht), > 90 % = gelb
- [ ] Geplante Projekte werden als Prognose ausgewiesen

**Tests:**
- Manuell: Person mit 40 h, zwei Projekte je 60 % → 120 % → rot

---

## Epic 34: Projektanfrage (Request-Intake)

### US-34.1: Öffentliches Anfrage-Formular
**Als** Antragsteller (auch ohne GitHub-Login) **möchte ich** eine Projektanfrage einreichen, **damit** niederschwellig Ideen erfasst werden können.

**Definition of Done:**
- Öffentliche Seite `#/anfrage` (ohne Auth erreichbar): Formular mit Titel, Beschreibung, Nutzen, gewünschtem Zeitraum, Ansprechpartner, betroffener Bereich
- Absenden erzeugt Projekt mit Status `submitted` und `source: 'anfrage'` (wenn Schreibrecht vorhanden) oder als JSON-Download / E-Mail-Text zum Weiterleiten
- Benachrichtigung im Activity Feed

**Akzeptanzkriterien:**
- [ ] Formular ohne Login erreichbar und absendbar
- [ ] Mit Auth: Antrag landet direkt in `#/requests`
- [ ] Ohne Auth: strukturierter Text/JSON zum Kopieren

**Tests:**
- Manuell: Anfrage ohne Login absenden, mit Login absenden

---

## Teil 4: Risikomatrix, Statusampel, Ist-Stand & Zielstellung

### Neue Epics (35–37)

---

## Epic 35: Risikobewertungsmatrix je Projekt & übergreifend

### US-35.1: 5×5-Risikomatrix pro Projekt
**Als** Projektleiter **möchte ich** Risiken in einer 5×5-Matrix (Eintrittswahrscheinlichkeit × Auswirkung) platzieren, **damit** das Risikoprofil meines Projekts auf einen Blick erkennbar ist.

**Definition of Done:**
- Matrix-Ansicht in der Projekt-Detailansicht (`#/projects/:id` → Reiter „Risikomatrix")
- 5×5-Raster, Zellen farbcodiert (grün < 8, gelb 8–14, rot ≥ 15) nach Score = P × I
- Risiken per Klik auf Zelle anlegen oder bestehende per Drag & Drop zwischen Zellen verschieben
- Zelle zeigt Anzahl und Titel der Risiken

**Akzeptanzkriterien:**
- [ ] Risiko in Zelle (P=4, I=5) erscheint rot mit Score 20
- [ ] Verschieben ändert P/I und damit die Zelle
- [ ] Klick auf Zelle listet enthaltene Risiken mit Lösch-Option

**Tests:**
- Manuell: Risiko anlegen, in Matrix platzieren, verschieben, Score/Farbe prüfen

### US-35.2: Übergreifende Risikoauswertung
**Als** PMO **möchte ich** alle Risiken aller Projekte aggregiert in einer Gesamtmatrix sehen, **damit** ich portfolioweite Risikoschwerpunkte erkenne.

**Definition of Done:**
- `#/risks` um Gesamtmatrix erweitert: alle Risiken aller Projekte in einer 5×5-Matrix, Zellen zeigen Anzahl und betroffene Projekte
- Top-Risiken-Liste: höchste Scores zuerst mit Projekt-Verweis
- Filter nach Programm, Bereich, Projektleiter

**Akzeptanzkriterien:**
- [ ] Gesamtmatrix summiert Risiken korrekt über alle Projekte
- [ ] Klick auf Zelle zeigt betroffene Projekte
- [ ] Top-Risiken nach Score sortiert

**Tests:**
- Manuell: 2 Projekte mit Risiken anlegen, Gesamtmatrix gegenrechnen

---

## Epic 36: Statusampel

### US-36.1: Ampel-Darstellung des Projektstatus
**Als** Auftraggeber **möchte ich** den Projektstatus als klassische Ampel (rot/gelb/grün) sehen, **damit** der Status ohne Vorwissen verständlich ist.

**Definition of Done:**
- Ampel-Komponente (drei Kreise, aktiver leuchtet) überall wo RAG angezeigt wird: Dashboard, Projektliste, Detail, Cockpit
- Ampel wird manuell gesetzt (bestehendes `rag`-Feld) oder automatisch vorgeschlagen aus Kennzahlen (überfällige Meilensteine, Budgetabweichung > 10 %, offene Eskalationen → rot)
- Automatik-Vorschlag ist überschreibbar

**Akzeptanzkriterien:**
- [ ] Ampel zeigt gesetzten RAG-Status korrekt
- [ ] Automatik: überfälliger Meilenstein + Budget > 10 % → Vorschlag „rot"
- [ ] Manuelles Setzen überschreibt Automatik

**Tests:**
- Manuell: Meilenstein überfällig machen, Automatik-Vorschlag prüfen

---

## Epic 37: Textlicher Ist-Stand & Zielstellung

### US-37.1: Ist-Stand und Zielstellung pro Projekt
**Als** Projektleiter **möchte ich** textlich festhalten, wo das Projekt gerade steht (Ist-Stand) und was als nächstes erreicht werden soll (Zielstellung), **damit** Auftraggeber und Team den Fortschritt verbal nachvollziehen können.

**Definition of Done:**
- Felder am Projekt: `istStand` (Text), `zielstellung` (Text), `zielTermin` (Datum)
- Anzeige in Detailansicht und im Cockpit
- Verlauf: `statusReports`: `[{ istStand, zielstellung, zielTermin, createdAt, author }]` – jeder Eintrag bleibt als Historie erhalten

**Akzeptanzkriterien:**
- [ ] Ist-Stand/Zielstellung editierbar im Editor
- [ ] Speichern legt Eintrag in `statusReports` an (alte Version bleibt erhalten)
- [ ] Detail zeigt aktuellen Stand + Historie der letzten 5 Statusberichte

**Tests:**
- Manuell: Stand zweimal aktualisieren, Historie prüfen

---

## Teil 6: Backend (ADR-001, YunoHost + PostgreSQL)

## Epic 39: API-Kern, Schema & Migration
**Als** Entwickler **möchte ich** ein lauffähiges REST-API mit versioniertem Schema, **damit** das Frontend Daten transaktional speichern kann.
**Umgesetzt in:** `server/` (zero-dependency node:http, `node:sqlite` lokal / `pg` Produktion), `schema.sqlite.sql`/`schema.pg.sql`, `migrate.js`, Tests in `test/api.test.js` (7/7 grün).

## Epic 40: Auth (GitHub OAuth Device Flow) & Rollen
**Als** Nutzer **möchte ich** mich per GitHub OAuth anmelden, **damit** kein PAT mehr im Browser liegt.
Rollen viewer/editor/admin serverseitig geprüft; Dev-Login nur mit `ALLOW_DEV_TOKEN=1`. Umgesetzt in `server/auth.js`.

## Epic 41: Frontend-REST-Modus
**Als** Nutzer **möchte ich** per `config.json → api.mode = "rest"` zwischen GitHub-API- und REST-Backend wechseln können.
Umgesetzt in `js/api.js` (`restLoadAll`, REST-Persist via PUT-Upsert) + `js/main.js`.

## Epic 42: YunoHost-Packaging
**Als** Admin **möchte ich** die App per `yunohost app install <git-url>` auf meinem Home Server deployen.
Umgesetzt (best effort, auf echtem YunoHost ungetestet): `yunohost/manifest.toml` + `scripts/{install,remove,upgrade,backup_restore}` + `conf/{systemd.service,nginx.conf}`; PostgreSQL-Ressource, Node 22, nginx-Reverse-Proxy, TLS/Backups durch YunoHost.

## Epic 43: JSON-Import/Export & Sync
**Als** Admin **möchte ich** bestehende `data/*.json` importieren und jederzeit als JSON exportieren (Backup/Audit).
Umgesetzt: `server/import-json.js`, `server/export-json.js`, `GET /api/sync?since=`, Polling alle 30 s (ADR-Entscheidung).

## Epic 38: Projektbezogenes Rollen- und Rechtekonzept (ACL)

### US-38.1: Projekt-spezifische Berechtigungen
**Als** Administrator **möchte ich** pro Projekt festlegen, wer es sehen/bearbeiten darf, **damit** sensible Projekte (z. B. Kundenprojekte) nur für berechtigte Personen sichtbar sind.

**Definition of Done:**
- Rechte-Matrix: global (viewer/editor/admin) + pro Projekt optional ACL: `projectAcls`: `[{ projectId, userId/personId, permission: read|write|admin }]`
- API prüft ACL serverseitig bei jedem Projekt-Endpunkt; Listen filtern unsichtbare Projekte
- UI: ACL-Editor in der Projekt-Detailansicht (nur Projekt-Admin/global admin)
- Vererbung: Bereichsleiter sieht alle Projekte seines Bereichs (read), Projektleiter read/write am eigenen Projekt

**Akzeptanzkriterien:**
- [ ] Nutzer ohne ACL sieht Projekt nicht in Liste, Detail, Suche, Dashboard-Zahlen
- [ ] Projekt-Admin kann weitere Personen freigeben
- [ ] Globale Admins behalten immer Vollzugriff

**Tests:**
- Manuell: Projekt mit ACL anlegen, zweiter Nutzer testet Zugriff (403/unsichtbar)

### US-38.2: Rollen erben über Bereich/Programm
**Als** PMO **möchte ich** Rollen über Bereichs- und Programmzugehörigkeit vererben lassen, **damit** ich nicht jedes Projekt einzeln freigeben muss.

**Definition of Done:**
- Berechtigungsauflösung: global → Bereich (Department-Mitglied) → Programm (Programm-Mitglied) → Projekt-ACL; spezifischste Regel gewinnt
- Debug-Ansicht „Warum sehe ich Projekt X?“ (`GET /api/projects/:id/permissions/debug`)

**Akzeptanzkriterien:**
- [ ] Bereichsmitglied sieht alle Projekte des Bereichs automatisch
- [ ] Projekt-ACL überschreibt Bereichsrecht

**Tests:**
- Manuell: Debug-Endpunkt für verschiedene Nutzer/Projekte aufrufen

---

## Technische Nicht-Ziele (Out of Scope für v1)

- Kein Backend-Server / keine Datenbank (statische JSON-Dateien + GitHub API)
- Kein CI/CD-Pipeline-Monitoring (Corporate Identity, nicht Continuous Integration)
- Kein Auto-Import von GitHub-Repositories als Projekte
- Kein server-seitiges Rendering
