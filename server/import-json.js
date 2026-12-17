'use strict';
/* Importiert die bestehenden data/*.json in die Datenbank (Migration Phase 2). */
const fs = require('fs');
const path = require('path');
const db = require('./db');
const { projectToRow, replaceChildren } = require('./routes');

const DATA_DIR = path.join(__dirname, '..', 'data');
const J = v => JSON.stringify(v == null ? null : v);

async function upsert(table, cols, pk, vals) {
  await db.run(db.upsertSql(table, cols, pk), vals);
}
async function count(table) {
  return (await db.all('SELECT COUNT(*) c FROM ' + table, []))[0].c;
}

async function run(dir) {
  const d = dir || DATA_DIR;
  const read = f => { try { return JSON.parse(fs.readFileSync(path.join(d, f), 'utf8')); } catch { return []; } };
  const stats = {};

  for (const g of read('goals.json')) await upsert('goals', ['id', 'title', 'description', 'timeframe', 'owner', 'status'], 'id', [g.id, g.title, g.description || '', g.timeframe || '', g.owner || '', g.status || 'active']);
  stats.goals = await count('goals');

  for (const p of read('programs.json')) await upsert('programs', ['id', 'title', 'description', 'status', 'budget', 'goal_ids'], 'id', [p.id, p.title, p.description || '', p.status || 'active', p.budget || 0, J(p.goalIds || [])]);
  stats.programs = await count('programs');

  for (const dep of read('departments.json')) await upsert('departments', ['id', 'name', 'lead'], 'id', [dep.id, dep.name, dep.lead || '']);
  stats.departments = await count('departments');

  for (const p of read('persons.json')) await upsert('persons', ['id', 'name', 'email', 'role', 'department_id', 'weekly_hours', 'availability_pct'], 'id', [p.id, p.name, p.email || '', p.role || '', p.department || null, p.weeklyHours || 40, p.availabilityPct || 100]);
  stats.persons = await count('persons');

  for (const g of read('glossary.json')) await upsert('glossary', ['id', 'term', 'definition', 'category', 'related'], 'id', [g.id, g.term, g.definition || '', g.category || '', J(g.relatedTerms || [])]);
  stats.glossary = await count('glossary');

  for (const c of read('criteria.json')) await upsert('criteria', ['key', 'label', 'weight'], 'key', [c.key, c.label, c.weight]);
  stats.criteria = await count('criteria');

  for (const p of read('projects.json')) {
    const row = projectToRow(p, null);
    await upsert('projects', ['id', 'title', 'description', 'type', 'status', 'rag', 'sponsor', 'project_lead_id', 'program_id', 'goal_ids', 'business_case', 'score', 'decision', 'budget', 'cost_actual', 'budgets', 'ist_stand', 'zielstellung', 'ziel_termin', 'tech_stack', 'tags', 'links', 'attachments', 'source', 'requested_by', 'start_date', 'end_date', 'created_at', 'updated_at', 'version'], 'id',
      [row.id, row.title, row.description, row.type, row.status, row.rag, row.sponsor, row.project_lead_id, row.program_id, row.goal_ids, row.business_case, row.score, row.decision, row.budget, row.cost_actual, row.budgets, row.ist_stand, row.zielstellung, row.ziel_termin, row.tech_stack, row.tags, row.links, row.attachments, row.source, row.requested_by, row.start_date, row.end_date, p.createdAt || row.created_at, p.updatedAt || row.updated_at, 1]);
    await replaceChildren(row.id, p);
  }
  stats.projects = await count('projects');

  for (const k of read('knowledge.json')) await upsert('knowledge', ['id', 'title', 'body', 'category', 'tags', 'project_id', 'author', 'created_at', 'updated_at'], 'id', [k.id, k.title, k.body || '', k.category || '', J(k.tags || []), k.projectId || null, k.author || '', k.createdAt || new Date().toISOString(), k.updatedAt || new Date().toISOString()]);
  stats.knowledge = await count('knowledge');


  for (const a of read('activity.json')) await upsert('activity', ['id', 'action', 'project_id', 'project_title', 'author', 'timestamp'], 'id', [a.id, a.action, a.projectId || null, a.projectTitle || '', a.author || '', a.timestamp || new Date().toISOString()]);
  stats.activity = await count('activity');

  return stats;
}

if (require.main === module) {
  const { migrate } = require('./migrate');
  migrate().then(() => run()).then(s => { console.log('Import fertig:', s); process.exit(0); }).catch(e => { console.error(e); process.exit(1); });
}

module.exports = { run };
