-- Initiales Schema (SQLite, Dev/Test). PG-Variante: schema.pg.sql
CREATE TABLE IF NOT EXISTS schema_migrations (version TEXT PRIMARY KEY, applied_at TEXT NOT NULL);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  github_login TEXT UNIQUE,
  email TEXT,
  role TEXT NOT NULL DEFAULT 'viewer',
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS departments (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, lead TEXT DEFAULT ''
);
CREATE TABLE IF NOT EXISTS persons (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT DEFAULT '',
  role TEXT DEFAULT '', department_id TEXT REFERENCES departments(id),
  weekly_hours REAL DEFAULT 40, availability_pct INTEGER DEFAULT 100
);
CREATE TABLE IF NOT EXISTS goals (
  id TEXT PRIMARY KEY, title TEXT NOT NULL, description TEXT DEFAULT '',
  timeframe TEXT DEFAULT '', owner TEXT DEFAULT '', status TEXT DEFAULT 'active'
);
CREATE TABLE IF NOT EXISTS programs (
  id TEXT PRIMARY KEY, title TEXT NOT NULL, description TEXT DEFAULT '',
  status TEXT DEFAULT 'active', budget REAL DEFAULT 0, goal_ids TEXT DEFAULT '[]'
);
CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL, description TEXT DEFAULT '', type TEXT NOT NULL, status TEXT NOT NULL,
  rag TEXT, sponsor TEXT, project_lead_id TEXT REFERENCES persons(id), program_id TEXT REFERENCES programs(id),
  goal_ids TEXT DEFAULT '[]', business_case TEXT, score TEXT, decision TEXT,
  budget REAL, cost_actual REAL, budgets TEXT DEFAULT '[]',
  ist_stand TEXT, zielstellung TEXT, ziel_termin TEXT,
  tech_stack TEXT DEFAULT '[]', tags TEXT DEFAULT '[]', links TEXT DEFAULT '[]', attachments TEXT DEFAULT '[]',
  source TEXT, requested_by TEXT,
  start_date TEXT, end_date TEXT,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS assignments (
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  person_id TEXT NOT NULL REFERENCES persons(id),
  role TEXT DEFAULT '', allocation_pct INTEGER DEFAULT 0,
  PRIMARY KEY (project_id, person_id)
);
CREATE TABLE IF NOT EXISTS affected_areas (
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  department_id TEXT NOT NULL REFERENCES departments(id),
  PRIMARY KEY (project_id, department_id)
);
CREATE TABLE IF NOT EXISTS milestones (
  id INTEGER PRIMARY KEY AUTOINCREMENT, project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  title TEXT NOT NULL, due_date TEXT, done INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS risks (
  id INTEGER PRIMARY KEY AUTOINCREMENT, project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  title TEXT NOT NULL, probability INTEGER NOT NULL, impact INTEGER NOT NULL,
  mitigation TEXT DEFAULT '', owner TEXT DEFAULT ''
);
CREATE TABLE IF NOT EXISTS escalations (
  id INTEGER PRIMARY KEY AUTOINCREMENT, project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  title TEXT NOT NULL, level INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'open',
  created_at TEXT NOT NULL, resolved_at TEXT
);
CREATE TABLE IF NOT EXISTS notes (
  id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  text TEXT NOT NULL, author TEXT DEFAULT '', created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS status_reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT, project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  ist_stand TEXT DEFAULT '', zielstellung TEXT DEFAULT '', ziel_termin TEXT, author TEXT DEFAULT '', created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS knowledge (
  id TEXT PRIMARY KEY, title TEXT NOT NULL, body TEXT DEFAULT '', category TEXT DEFAULT '',
  tags TEXT DEFAULT '[]', project_id TEXT REFERENCES projects(id), author TEXT DEFAULT '',
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS glossary (
  id TEXT PRIMARY KEY, term TEXT NOT NULL, definition TEXT DEFAULT '', category TEXT DEFAULT '', related TEXT DEFAULT '[]'
);
CREATE TABLE IF NOT EXISTS criteria (
  key TEXT PRIMARY KEY, label TEXT NOT NULL, weight INTEGER NOT NULL DEFAULT 10
);
CREATE TABLE IF NOT EXISTS activity (
  id TEXT PRIMARY KEY, action TEXT NOT NULL, project_id TEXT, project_title TEXT, author TEXT DEFAULT '', timestamp TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_projects_status ON projects(status);
CREATE INDEX IF NOT EXISTS idx_projects_updated ON projects(updated_at);
CREATE INDEX IF NOT EXISTS idx_activity_ts ON activity(timestamp);
