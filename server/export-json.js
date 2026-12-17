'use strict';
/* Exportiert die DB zurück in data/*.json (Git-kompatibles Format, Backup/Audit). */
const fs = require('fs');
const path = require('path');
const db = require('./db');
const { projectFromRow } = require('./routes');

const OUT_DIR = path.join(__dirname, '..', 'data');
const J = v => JSON.stringify(v, null, 2);
const P = s => { try { return JSON.parse(s || 'null'); } catch { return null; } };

async function run(dir, dry) {
  const d = dir || OUT_DIR;
  const stats = {};
  const write = (f, data) => { if (!dry) fs.writeFileSync(path.join(d, f), J(data)); stats[f] = Array.isArray(data) ? data.length : 1; };

  const goals = await db.all('SELECT * FROM goals', []);
  write('goals.json', goals.map(g => ({ id: g.id, title: g.title, description: g.description, timeframe: g.timeframe, owner: g.owner, status: g.status })));

  const programs = await db.all('SELECT * FROM programs', []);
  write('programs.json', programs.map(p => ({ id: p.id, title: p.title, description: p.description, goalIds: P(p.goal_ids) || [], projectIds: [], status: p.status, budget: p.budget })));

  const deps = await db.all('SELECT * FROM departments', []);
  write('departments.json', deps.map(x => ({ id: x.id, name: x.name, lead: x.lead })));

  const persons = await db.all('SELECT * FROM persons', []);
  write('persons.json', persons.map(p => ({ id: p.id, name: p.name, email: p.email, role: p.role, department: p.department_id, weeklyHours: p.weekly_hours, availabilityPct: p.availability_pct })));

  const knowledge = await db.all('SELECT * FROM knowledge', []);
  write('knowledge.json', knowledge.map(k => ({ id: k.id, title: k.title, body: k.body, category: k.category, tags: P(k.tags) || [], projectId: k.project_id, author: k.author, createdAt: k.created_at, updatedAt: k.updated_at })));

  const glossary = await db.all('SELECT * FROM glossary', []);
  write('glossary.json', glossary.map(g => ({ id: g.id, term: g.term, definition: g.definition, category: g.category, relatedTerms: P(g.related) || [] })));

  const criteria = await db.all('SELECT * FROM criteria', []);
  write('criteria.json', criteria.map(c => ({ key: c.key, label: c.label, weight: c.weight })));

  const projects = [];
  for (const r of await db.all('SELECT * FROM projects ORDER BY updated_at DESC', [])) {
    const p = await projectFromRow(r);
    delete p.version;
    projects.push(p);
  }
  write('projects.json', projects);

  const activity = await db.all('SELECT * FROM activity ORDER BY timestamp DESC LIMIT 500', []);
  write('activity.json', activity.map(a => ({ id: a.id, action: a.action, projectId: a.project_id, projectTitle: a.project_title, author: a.author, timestamp: a.timestamp })));

  return stats;
}

if (require.main === module) {
  run(null, false).then(s => { console.log('Export fertig:', s); process.exit(0); }).catch(e => { console.error(e); process.exit(1); });
}

module.exports = { run };
