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

## Technische Nicht-Ziele (Out of Scope für v1)

- Kein Backend / keine Datenbank
- Kein Login / Authentifizierung
- Kein CI/CD-Pipeline-Monitoring (Corporate Identity, nicht Continuous Integration)
- Kein Server-seitiges Rendering
