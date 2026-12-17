# ADR-001: Dünnes Backend + SQLite als Option B (nach Frontend-Modularisierung)

- **Status:** Vorschlag – Entscheidungen in Abschnitt 13 getroffen (YunoHost + PostgreSQL), Umsetzung offen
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
| **A1: YunoHost auf eigenem Home Server (entschieden)** | Eigenes YunoHost-App-Package (Node.js + PostgreSQL-Ressourcen), installiert via `yunohost app install <git-url>` | kein Vendor-Lock-in, volle Datensouveränität, PostgreSQL statt SQLite, YunoHost übernimmt TLS/Zertifikate, Reverse Proxy (nginx), Backups, Systemd-Service, Firewall | eigener Server zu betreiben (Updates, Backups – YunoHost automatisiert vieles) |
| ~~Cloudflare Worker + D1~~ | serverless | – | **verworfen: Vendor-Lock-in** |
| ~~VPS/Docker klassisch~~ | manuelles Hosting | – | mehr Betriebsaufwand als YunoHost |
| ~~BaaS (Supabase)~~ | Postgres + Auth out of the box | – | Vendor-Lock-in, Daten nicht in Git |

**Entscheidung: A1 – YunoHost auf eigenem Home Server.**

YunoHost-Details (recherchiert gegen Doku/Katalog):
- Der offizielle Katalog (apps.yunohost.org, Repo `YunoHost/apps`) enthält fertige Apps; **unsere App ist keins davon** – stattdessen packen wir sie als eigenes YunoHost-Package (`manifest.toml` + `scripts/`) in einem Git-Repo und installieren es mit `yunohost app install https://github.com/dhaas0815/portfolio-packaging.git` (funktioniert mit beliebiger Git-URL, nicht nur Katalog).
- Packaging v2/v2.1 stellt Ressourcen bereit: **`nodejs`** (Node-Version via `n`, PATH für systemd-Service) und **`database` mit `postgresql`** (`ynh_psql_create_db`, `ynh_psql_db_shell`; DB-Name/Passwort als App-Settings).
- YunoHost verwaltet **nginx-Reverse-Proxy** (Domain/Path `__PATH__`), **Let's-Encrypt-Zertifikate**, **systemd-Service** (Start/Stop/Logs), **Firewall** und **Backups** (borg) automatisch.
- **PostgreSQL statt SQLite:** YunoHost bringt PostgreSQL als Systemdienst mit; pro App legt der Packager eine eigene DB + SQL-User an. Unser SQL-Schema (Abschnitt 4) wird auf PostgreSQL angepasst (SERIAL/IDENTITY statt AUTOINCREMENT, `jsonb` statt JSON-Text, `tsvector`/FTS über `to_tsvector` statt SQLite-FTS5, Transaktionen identisch). Der Code bleibt datenbankseitig über ein dünnes DB-Abstraktionsmodul austauschbar (SQLite für lokale Dev-Tests, PostgreSQL in Produktion).
- Das statische Frontend kann entweder als Teil derselben YunoHost-App (unter `__PATH__/` ausgeliefert) oder separat auf GitHub Pages liegen; YunoHost-Admin-UI zeigt die App dann unter der Domain an.

### 3.2 Warum PostgreSQL auf YunoHost?

- YunoHost verwaltet PostgreSQL zentral (Version, backups, Auth) – jede App bekommt isolierte DB + Credentials.
- PostgreSQL ist leistungsfähiger als SQLite bei parallelen Schreibzugriffen (MVCC) – passt zum Multi-User-Szenario.
- JSON bleibt als **Exportformat** erhalten (Abschnitt 9), die Quelle der Wahrheit ist die DB.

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

## 13. Entscheidungen (Protokoll der Diskussion)

1. **Hosting → YunoHost auf eigenem Home Server, PostgreSQL statt SQLite.** Kein Vendor-Lock-in (Cloudflare/Supabase verworfen). Eigene App-Packaging via Git-URL, DB-Ressource PostgreSQL. Siehe Abschnitt 3.1.
2. **Git-Write-Through → ERKLÄRUNG:** „Write-Through" bedeutet: nachdem eine Änderung transaktional in der Datenbank committed wurde, wird zusätzlich ein JSON-Snapshot ins Git-Repo committet. **Wozu:** Git bleibt damit Audit-Trail und Review-Instanz (Diffs, PRs, Historie) – die DB ist Quelle der Wahrheit, Git ist das Protokoll. **Entscheidung: optional an, default aus** – simplerer Betrieb; JSON-Export jederzeit manuell möglich.
3. **Real-Time → ERKLÄRUNG:** Polling = Frontend fragt alle 30 s `GET /api/sync?since=<ts>` („was hat sich geändert?“) und rendert neu. SSE (Server-Sent Events) = Server pusht Änderungen sofort an alle offenen Verbindungen. **Entscheidung: Polling (30 s) für v1**, SSE als Ausbaustufe – Polling ist einfacher und reicht für ein PM-Tool.
4. **Rollen → viewer/editor/admin für v1.** Projektbezogenes Rollen- und Rechtekonzept (ACL pro Projekt, Vererbung über Bereich/Programm) als zukünftiges Feature ins Backlog aufgenommen (**Epic 38**).
5. **JSON-in-Git → ERKLÄRUNG:** Bisher waren die JSON-Dateien im Git-Repo die alleinige Quelle der Wahrheit. Künftig ist die **PostgreSQL-Datenbank die Quelle der Wahrheit**; JSON-in-Git wird zum **reinen Export/Backup** degradiert (manuell oder optional per Write-Through). Der JSON-Import bleibt als Migrationspfad (Phase 2). Damit löst sich auch das bisherige Konfliktproblem: zwei gleichzeitige Edits landen nie mehr im selben Git-File.
