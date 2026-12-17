# Portfolio API (Backend)

Zero-Dependency REST-API (node:http) für das Projektportfolio-Tool. Produktion: PostgreSQL auf YunoHost; Dev/Test: `node:sqlite`.

## Lokal starten

```bash
cd server
SQLITE_PATH=./dev.db ALLOW_DEV_TOKEN=1 PORT=3000 node server.js
# Dev-Login: POST /api/auth/dev {"login":"admin","role":"admin"} → token
# Doku/Health: GET /api/health
```

## Tests

```bash
SQLITE_PATH=':memory:' ALLOW_DEV_TOKEN=1 node --test test/
```

## Import / Export (JSON ↔ DB)

```bash
node server/migrate.js        # Schema anlegen
node server/import-json.js    # data/*.json → DB
node server/export-json.js    # DB → data/*.json (Backup/Audit)
```

## Produktion (YunoHost)

Env: `PGHOST/PGUSER/PGPASSWORD/PGDATABASE`, `PORT`, `ALLOWED_ORIGIN`, `GITHUB_CLIENT_ID` (OAuth App), `ALLOW_DEV_TOKEN=0`.
Deployment siehe `yunohost/` (manifest.toml + scripts) und `docs/ADR-001-backend.md`.

## API-Übersicht

`GET /api/health` · `POST /api/auth/github/start|poll` · `POST /api/auth/dev` · `POST /api/auth/logout` · `GET /api/auth/me`
CRUD: `/api/projects` (Filter: q,status,type,tag,goal,lead,sort,page) · Subressourcen: `/notes`, `/status-reports`, `/decision`, `/score`
Listen: `/api/goals|programs|persons|departments|knowledge|glossary|criteria|activity` · `GET /api/search?q=` · `GET /api/sync?since=`
Stats: `/api/stats/dashboard|risk-matrix|capacity` · Admin: `POST /api/admin/import-json`, `GET /api/admin/export-json`
