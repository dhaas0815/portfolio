# Projektportfolio Tool

Interaktives Projektportfolio als statische HTML5 Single-Page-App – mit Corporate-Identity-Theming, Dashboard, Timeline, Reporting und GitHub-API-Persistenz.

## Lokal starten

```bash
python3 -m http.server 8000
# → http://localhost:8000
```

*(Ein Webserver ist nötig, weil die App JSON-Dateien per `fetch` lädt – `file://` funktioniert nicht.)*

## Konfiguration (Corporate Identity)

`config.json` anpassen:

```json
{
  "companyName": "Meine Firma",
  "logoUrl": "assets/logo.svg",
  "github": { "owner": "…", "repo": "…", "branch": "main", "dataPath": "data/projects.json", "activityPath": "data/activity.json" },
  "colors": { "primary": "#2563eb", "…": "…" }
}
```

Dark Mode: Toggle oben rechts im Header (wird in `localStorage` gespeichert, respektiert `prefers-color-scheme`).

## GitHub Pages Deployment

1. Repository auf **public** stellen (Pages für private Repos erfordert GitHub Pro/Team) **oder** GitHub Pro nutzen
2. Settings → Pages → Source: `Deploy from a branch` → Branch `main`, Folder `/ (root)` → Save
3. Erreichbar unter: `https://<owner>.github.io/<repo>/`

## Authentifizierung

Schreibzugriff erfordert einen GitHub Personal Access Token (classic) mit `repo`-Scope:
GitHub → Settings → Developer settings → Personal access tokens → Tokens (classic).
Das Token wird nur im Session-Storage des Browsers gehalten.

## Struktur

```
index.html              # App-Shell
css/theme.css           # Theming (CSS Custom Properties, Dark Mode, Print)
js/app.js               # SPA: Routing, Views, GitHub API, Auth, Validierung
config.json             # CI-Konfiguration (Firma, Farben, Logo, GitHub-Ziel)
data/projects.json      # Projekt-Daten
data/activity.json      # Audit-Log
schema/project.schema.json  # JSON-Schema für Projekte
BACKLOG.md              # Epics, User Stories, Akzeptanzkriterien, Tests
```
