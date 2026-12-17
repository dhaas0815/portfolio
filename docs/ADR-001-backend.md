# ADR-001: Dünnes Backend + SQLite als Option B (nach Frontend-Modularisierung)

- **Status:** Vorschlag zur Diskussion (noch nicht umgesetzt)
- **Datum:** 2026-12-17
- **Kontext:** Projektportfolio-Tool, aktuell statisches HTML5-Frontend (ES-Module) mit JSON-in-Git-Persistenz über die GitHub Contents API

---

## 1. Problemstellung (warum überhaupt ein Backend?)

Das aktuelle Architektur hat bei wachsendem Team/großen Datenmengen harte Grenzen:

| Problem | Auswirkung heute |
|---|---|
| Mehrere JSON-Dateien werden einzeln via GitHub API committet | Bei Fehler halbkonsistenter Stand; kein Transaktionsbegriff |
| Kein Locking bei parallelen Edits (GET sha → PUT) | Last-write-wins; zwei Nutzer überschreiben sich gegenseitig |
| Kein Real-Time | Änderungen anderer Nutzer erscheinen erst nach Reload |
| PAT liegt im Browser (sessionStorage) | Kein echtes Rollenmodell; Token-Exposure im Client |
| Alle Filter/Suchen laufen im Browser-Speicher | Skaliert schlecht ab ~10.000 Projekten |
| Daten liegen verstreut in 10 JSON-Dateien | Querbezüge (Person↔Projekt, Ziel↔Programm) per Hand aufgelöst |

Stärken, die wir **beibehalten** wollen: Zero-Ops-Hosting, Git als Audit-Trail/Export, Offline-Fähigkeit (PWA), CI-Theming, JSON-Portabilität.

---

## 2. Ziele und Nicht-Ziele

**Ziele:** transaktionale Schreibvorgänge, echtes Auth/Rollenmodell, serverseitige Queries, Multi-User-Sicherheit, Real-Time-lite, weiterhin einfache Betriebsweise.

**Nicht-Ziele:** kein Microservice-Overkill, kein Real-Time-Collaboration wie Google Docs, kein Ersatz von Git als Review-Instanz (Export bleibt), kein Mobile-Native-Client.

---

## 3. Vorgeschlagene Architektur

```
┌────────────────────────────┐         ┌──────────────────────────────┐
│  Frontend (statisch)      │  HTTPS  │  API (Cloudflare Worker /    │
│  ES-Module, PWA, SW-Cache  │ ──────► │  Node+Express auf VPS)       │
│  js/api.js → REST-Client   │ ◄────── │  + SQLite (D1 / better-sqlite3)│
└────────────────────────────┘  JSON   └──────────────┬───────────────────┘
                                                       │ optional: write-through
                                                       ▼
                                              Git-Repo (Export/Audit-Commits)
```

- **Frontend bleibt statisch** (GitHub Pages / S3 / Cloudflare Pages) – nur `js/api.js` wird gegen einen REST-Client ausgetauscht, `store.js` bleibt zentrale State-Schicht.
- **Backend ist dünn**: REST + SQLite, kein ORM-Schwergewicht (Raw SQL bzw. leichtes Query-Building).
- **Git bleibt sekundär**: optionaler Write-Through (nach jeder Transaktion JSON-Snapshot committen) für Audit/Review – konfigurierbar, nicht kritisch für Betrieb.

### 3.1 Technologie-Optionen (Hosting)

| Option | Beschreibung | Vorteile | Nachteile |
|---|---|---|---|
| **A1 (empfohlen): Cloudflare Worker + D1** | Worker als API, D1 als serverless SQLite | kein Serverbetrieb, Free Tier großzügig, globale Edge-Nähe, SQLite nativ, wrangler CLI + CI-Deploy | D1 noch relativ jung; Cold Starts vernachlässigbar |
| **A2: Node.js + Express + better-sqlite3 auf kleinem VPS/Docker** | klassisch, volle Kontrolle | reifes Ökosystem, günstig (5 €/Monat), lokale Dev einfach | ein Server zu betreiben (Updates, Backups) |
| **A3: BaaS (Supabase)** | Postgres + Auth + Realtime out of the box | am wenigsten Eigenbau, Realtime inkl. | Vendor Lock-in, Daten nicht in Git, Kosten ab Skalierung |

**Empfehlung: A1 (Cloudflare Worker + D1)**, Fallback A2 falls D1-Features fehlen. A3 nur wenn Real-Time-Kollaboration kritisch wird.

---

## 4. Datenmodell (SQLite/Schema)

Übernimmt die JSON-Strukturen, löst Querbezüge über Fremdschlüssel:

```sql
users(id, github_login, email, role, created_at)          -- role: admin|editor|viewer
sessions(token, user_id, created_at, expires_at)

projects(id, title, description, type, status, rag,
         sponsor, project_lead_id REFERENCES persons(id),
         program_id REFERENCES programs(id), goal_ids_json,   -- oder junction table
         business_case_json, score_json, decision_json,
         budget, cost_actual, budgets_json, ist_stand, zielstellung, ziel_termin,
         tech_stack_json, tags_json, links_json, attachments_json,
         start_date, end_date, created_at, updated_at, version)  -- version für optimistisches Locking

persons(id, name, email, role, department_id REFERENCES departments(id), weekly_hours, availability_pct)
assignments(project_id REFERENCES projects(id), person_id REFERENCES persons(id), role, allocation_pct)
affected_areas(project_id, department_id)
milestones(id, project_id, title, due_date, done)
risks(id, project_id, title, probability, impact, mitigation, owner)
escalations(id, project_id, title, level, status, created_at, resolved_at)
notes(id, project_id, text, author, created_at)
status_reports(id, project_id, ist_stand, zielstellung, ziel_termin, author, created_at)

programs(id, title, description, status, budget, goal_ids_json)
goals(id, title, description, timeframe, owner, status)
departments(id, name, lead)
knowledge(id, title, body, category, tags_json, project_id, author, created_at, updated_at)
glossary(id, term, definition, category, related_json)
activity(id, action, project_id, project_title, author, timestamp)
criteria(key, label, weight)                                -- Konfiguration
```

Migrationen: versionierte SQL-Migrationsdateien (`migrations/001_init.sql`, …), beim Start automatisch ausgeführt.

---

## 5. API-Design (REST)

Basis: `/api/v1`, JSON, Bearer-Session oder HttpOnly-Cookie.

| Ressource | Endpunkte |
|---|---|
| Auth | `POST /api/auth/github` (OAuth Device Flow), `POST /api/auth/logout`, `GET /api/auth/me` |
| Projekte | `GET /api/projects?q=&status=&type=&tag=&goal=&lead=&sort=&page=` (serverseitige Filter+Paginierung), `POST /api/projects`, `GET/PUT/DELETE /api/projects/:id` (PUT mit `version` → 409 bei Konflikt) |
| Subressourcen | `POST /api/projects/:id/milestones`, `/risks`, `/notes`, `/escalations`, `/status-reports`, `POST /api/projects/:id/decision`, `POST /api/projects/:id/score` |
| Stammdaten | CRUD für `/goals`, `/programs`, `/persons`, `/departments`, `/knowledge`, `/glossary`, `/criteria` |
| Auswertungen | `GET /api/stats/dashboard`, `/api/stats/risks?matrix=1`, `/api/stats/budgets`, `/api/stats/capacity`, `/api/reports/summary` |
| Suche | `GET /api/search?q=` (FTS5 über Projekte+Notizen+Wissen) |
| Sync | `GET /api/sync?since=<ts>` (Deltabzug für Polling), optional SSE-Stream `/api/events` |
| Admin | `POST /api/admin/import-json` (Migration), `GET /api/admin/export-json` (Git-kompatibel) |

Sicherheit: zod-Validierung gegen `schema/project.schema.json` (generiert), Rate-Limiting, CORS nur eigene Origin, CSP-Header.

---

## 6. Auth & Rollen (ablöst PAT-im-Browser)

1. Frontend startet GitHub OAuth **Device Flow** (kein Client-Secret im Browser nötig bei Worker-Variante: Secret liegt im Worker).
2. Worker legt `users`-Eintrag + `sessions`-Token an, gibt Session-Cookie/Bearer zurück.
3. Rollen: `viewer` (lesen), `editor` (schreiben), `admin` (Stammdaten, Entscheidungen, Import/Export).
4. Schreib-Endpunkte prüfen Rolle; optional später: Projekt-spezifische ACLs.

---

## 7. Transaktions- & Konfliktmodell

- Jeder Schreib-Endpunkt läuft in einer SQLite-Transaktion (BEGIN IMMEDIATE … COMMIT) – atomar über alle betroffenen Tabellen.
- Optimistisches Locking: `projects.version` wird bei PUT geprüft; Konflikt → `409` mit aktuellem Stand; Frontend merged oder fragt Nutzer.
- `activity`-Log wird in derselben Transaktion geschrieben → konsistenter Audit-Trail.
- Optionaler Write-Through nach Git (konfigurierbar `GIT_EXPORT=on`): JSON-Snapshot pro Commit – behält Review/Audit bei, ist aber nicht kritisch.

---

## 8. Frontend-Anpassung (gering)

- `js/api.js` wird von GitHub-Contents-API auf REST-Client umgestellt (gleiche Funktionssignaturen: `persistProjects()` etc. bleiben, interne Implementierung wechselt).
- `store.js` unverändert; Sync: initial full load, danach `GET /api/sync?since=` alle 30 s + SSE optional.
- Offline: Service Worker cached API-GETs (NetworkFirst), Schreibvorgänge offline → Queue + Retry (statt JSON-Download).
- `config.json` bleibt für CI-Theming; GitHub-Ziel + API-Base kommen aus `/api/config` (Runtime).

---

## 9. Migration & Rollout

| Phase | Inhalt | Risiko |
|---|---|---|
| 0 | ADR-Diskussion, Hosting-Entscheid | – |
| 1 | API-Skelett (Worker/Express) + Schema + Migrations + Healthcheck, CI (Tests) | gering |
| 2 | Import-Skript `data/*.json` → SQLite; Export verifizieren (Roundtrip) | mittel (Datenkonsistenz) |
| 3 | Auth (GitHub OAuth) + Session; Frontend-Login umstellen | mittel |
| 4 | `js/api.js` auf REST umstellen; store bleibt; Sync-Polling | mittel |
| 5 | Schreibpfad: Transaktionen + 409-Handling im Editor | gering |
| 6 | Optional: Git-Write-Through, SSE-Events, FTS5-Suche | gering |
| 7 | Decommission der GitHub-Contents-Persistenz (Fallback bleibt) | gering |

Rollback jederzeit möglich: JSON-Export bleibt funktionsfähig, Frontend kann per Config-Flag zwischen GitHub-API und REST wechseln.

---

## 10. Betrieb, CI, Kosten

- **A1 Cloudflare:** `wrangler deploy` aus GitHub Actions (Secret: CF_API_TOKEN), D1 Free Tier (5 GB, 5 Mio Rows/Tag) reicht lange; Kosten erst ab Skalierung.
- **CI:** API-Tests (Vitest + Hono/TestClient) gegen lokale D1-Miniflare; Frontend unverändert.
- **Backups:** `wrangler d1 export` wöchentlich als Artefakt/Commit.
- **Monitoring:** Worker-Logs (Logtail optional), Healthcheck `/api/health`.

---

## 11. Risiken

| Risiko | Mitigation |
|---|---|
| D1-Reifegrad | Fallback A2 (VPS) mit gleichem Code (Port-Adapter) |
| OAuth-Komplexität | Device Flow ist simpel; Fallback: PAT-Session serverseitig validieren |
| Zwei Datenquellen (Git + DB) Drift | Git wird reiner Export (one-way), nie wieder Schreibquelle |
| Offline-Verhalten ändert sich | SW-Queue mit Retry; JSON-Download bleibt Fallback |

---

## 12. Alternativen, die verworfen wurden

- **Reines Frontend behalten + Git härten** (eine JSON-Datei, Locking): löst Transaktions-/Auth-Problem nicht, nur Symptome.
- **Supabase/Firebase (A3)**: schneller Start, aber Lock-in und Bruch mit Git-as-Audit; Realtime-Kollaboration ist aktuell kein Muss.
- **GitHub Issues/Projects als Datenlayer**: Workflows gratis, aber Dashboard-/Reporting-UX schlecht, eigene Datenfelder eingeschränkt.

---

## 13. Offene Entscheidungen (zur Diskussion)

1. Hosting: **Cloudflare Worker + D1 (A1)** oder klassischer **VPS (A2)**?
2. Git-Write-Through: **an** (Audit/Review bleibt) oder **aus** (einfacher)?
3. Real-Time: Polling (30 s) reicht, oder SSE sofort?
4. Rollen: reichen **viewer/editor/admin**, oder projektbezogene ACLs schon jetzt?
5. Soll das JSON-in-Git als alleinige Quelle komplett abgelöst werden, oder als Export weiterlaufen?
