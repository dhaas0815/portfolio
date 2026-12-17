'use strict';
/* Alle REST-Routen des Portfolio-API. */
const crypto = require('crypto');
const db = require('./db');
const auth = require('./auth');

const J = v => JSON.stringify(v == null ? null : v);
const P = s => { try { return JSON.parse(s || 'null'); } catch { return null; } };
const now = () => new Date().toISOString();
const uid = p => p + '-' + crypto.randomUUID().slice(0, 8);

/* ---------- Serialisierung ---------- */
async function projectFromRow(r) {
  const [assignments, areas, milestones, risks, escalations, notes, reports] = await Promise.all([
    db.all('SELECT * FROM assignments WHERE project_id = ?', [r.id]),
    db.all('SELECT department_id FROM affected_areas WHERE project_id = ?', [r.id]),
    db.all('SELECT id, title, due_date, done FROM milestones WHERE project_id = ? ORDER BY due_date', [r.id]),
    db.all('SELECT id, title, probability, impact, mitigation, owner FROM risks WHERE project_id = ?', [r.id]),
    db.all('SELECT id, title, level, status, created_at, resolved_at FROM escalations WHERE project_id = ?', [r.id]),
    db.all('SELECT id, text, author, created_at FROM notes WHERE project_id = ? ORDER BY created_at DESC', [r.id]),
    db.all('SELECT ist_stand, zielstellung, ziel_termin, author, created_at FROM status_reports WHERE project_id = ? ORDER BY created_at DESC', [r.id])
  ]);
  return {
    id: r.id, title: r.title, description: r.description, type: r.type, status: r.status,
    rag: r.rag, sponsor: r.sponsor, projectLeadId: r.project_lead_id, programId: r.program_id,
    goalIds: P(r.goal_ids) || [], businessCase: P(r.business_case), score: P(r.score), decision: P(r.decision),
    budget: r.budget, costActual: r.cost_actual, budgets: P(r.budgets) || [],
    istStand: r.ist_stand, zielstellung: r.zielstellung, zielTermin: r.ziel_termin,
    techStack: P(r.tech_stack) || [], tags: P(r.tags) || [], links: P(r.links) || [], attachments: P(r.attachments) || [],
    source: r.source, requestedBy: r.requested_by,
    assignments: assignments.map(a => ({ personId: a.person_id, role: a.role, allocationPct: a.allocation_pct })),
    affectedAreas: areas.map(a => a.department_id),
    milestones: milestones.map(m => ({ title: m.title, dueDate: m.due_date, done: !!m.done })),
    risks: risks.map(x => ({ title: x.title, probability: x.probability, impact: x.impact, mitigation: x.mitigation, owner: x.owner })),
    escalations: escalations.map(e => ({ title: e.title, level: e.level, status: e.status, createdAt: e.created_at, resolvedAt: e.resolved_at })),
    notes: notes.map(n => ({ id: n.id, text: n.text, author: n.author, createdAt: n.created_at })),
    statusReports: reports.map(s => ({ istStand: s.ist_stand, zielstellung: s.zielstellung, zielTermin: s.ziel_termin, author: s.author, createdAt: s.created_at })),
    startDate: r.start_date, endDate: r.end_date,
    createdAt: r.created_at, updatedAt: r.updated_at, version: r.version
  };
}

function projectToRow(p, existing) {
  return {
    id: p.id || uid('proj'),
    title: p.title, description: p.description || '', type: p.type || 'other', status: p.status || 'idea',
    rag: p.rag || null, sponsor: p.sponsor || null, project_lead_id: p.projectLeadId || null, program_id: p.programId || null,
    goal_ids: J(p.goalIds || []), business_case: J(p.businessCase || null), score: J(p.score || null), decision: J(p.decision || null),
    budget: p.budget != null ? p.budget : null, cost_actual: p.costActual != null ? p.costActual : null, budgets: J(p.budgets || []),
    ist_stand: p.istStand || null, zielstellung: p.zielstellung || null, ziel_termin: p.zielTermin || null,
    tech_stack: J(p.techStack || []), tags: J(p.tags || []), links: J(p.links || []), attachments: J(p.attachments || []),
    source: p.source || null, requested_by: p.requestedBy || null,
    start_date: p.startDate || null, end_date: p.endDate || null,
    created_at: existing ? existing.created_at : now(), updated_at: now(),
    version: existing ? existing.version + 1 : 1
  };
}

async function replaceChildren(id, p) {
  await db.run('DELETE FROM assignments WHERE project_id = ?', [id]);
  await db.run('DELETE FROM affected_areas WHERE project_id = ?', [id]);
  await db.run('DELETE FROM milestones WHERE project_id = ?', [id]);
  await db.run('DELETE FROM risks WHERE project_id = ?', [id]);
  (p.assignments || []).forEach(a => db.run('INSERT INTO assignments (project_id, person_id, role, allocation_pct) VALUES (?, ?, ?, ?)', [id, a.personId, a.role || '', a.allocationPct || 0]));
  (p.affectedAreas || []).forEach(d => db.run('INSERT INTO affected_areas (project_id, department_id) VALUES (?, ?)', [id, d]));
  (p.milestones || []).forEach(m => db.run('INSERT INTO milestones (project_id, title, due_date, done) VALUES (?, ?, ?, ?)', [id, m.title, m.dueDate || null, m.done ? 1 : 0]));
  (p.risks || []).forEach(r => db.run('INSERT INTO risks (project_id, title, probability, impact, mitigation, owner) VALUES (?, ?, ?, ?, ?, ?)', [id, r.title, r.probability || 1, r.impact || 1, r.mitigation || '', r.owner || '']));
  (p.escalations || []).forEach(e => db.run('INSERT INTO escalations (project_id, title, level, status, created_at, resolved_at) VALUES (?, ?, ?, ?, ?, ?)', [id, e.title, e.level || 1, e.status || 'open', e.createdAt || now(), e.resolvedAt || null]));
  (p.notes || []).forEach(n => db.run('INSERT INTO notes (id, project_id, text, author, created_at) VALUES (?, ?, ?, ?, ?)', [n.id || uid('note'), id, n.text, n.author || '', n.createdAt || now()]));
  (p.statusReports || []).forEach(s => db.run('INSERT INTO status_reports (project_id, ist_stand, zielstellung, ziel_termin, author, created_at) VALUES (?, ?, ?, ?, ?, ?)', [id, s.istStand || '', s.zielstellung || '', s.zielTermin || null, s.author || '', s.createdAt || now()]));
}

async function logAct(action, projectId, projectTitle, author) {
  await db.run('INSERT INTO activity (id, action, project_id, project_title, author, timestamp) VALUES (?, ?, ?, ?, ?, ?)',
    [uid('act'), action, projectId || null, projectTitle || '', author || 'system', now()]);
}

function validateProject(p) {
  const errors = [];
  if (!p || typeof p !== 'object') return ['Body fehlt'];
  if (!p.title) errors.push('Pflichtfeld "title" fehlt');
  if (p.type && !['software', 'data-science', 'research', 'design', 'other'].includes(p.type)) errors.push('ungültiger type');
  if (p.status && !['idea', 'submitted', 'approved', 'deferred', 'rejected', 'planning', 'active', 'paused', 'done', 'archived'].includes(p.status)) errors.push('ungültiger status');
  return errors;
}

/* ---------- generisches CRUD für einfache Ressourcen ---------- */
const SIMPLE = {
  goals: { table: 'goals', fields: ['id', 'title', 'description', 'timeframe', 'owner', 'status'] },
  programs: { table: 'programs', fields: ['id', 'title', 'description', 'status', 'budget', 'goal_ids'] },
  departments: { table: 'departments', fields: ['id', 'name', 'lead'] },
  persons: { table: 'persons', fields: ['id', 'name', 'email', 'role', 'department_id', 'weekly_hours', 'availability_pct'], json: [], map: { departmentId: 'department_id', weeklyHours: 'weekly_hours', availabilityPct: 'availability_pct' } },
  knowledge: { table: 'knowledge', fields: ['id', 'title', 'body', 'category', 'tags', 'project_id', 'author', 'created_at', 'updated_at'], map: { projectId: 'project_id' } },
  glossary: { table: 'glossary', fields: ['id', 'term', 'definition', 'category', 'related'] },
  criteria: { table: 'criteria', fields: ['key', 'label', 'weight'] }
};

function simpleRoutes(register) {
  for (const [name, cfg] of Object.entries(SIMPLE)) {
    const cols = cfg.fields.join(', ');
    register('GET', '/api/' + name, async (req, res) => {
      const rows = await db.all('SELECT ' + cols + ' FROM ' + cfg.table, []);
      res.json(rows.map(r => unmapRow(r, cfg)));
    });
    register('POST', '/api/' + name, async (req, res) => {
      auth.requireRole(req.user, 'editor');
      const b = req.body;
      const row = mapBody(b, cfg);
      const ph = cfg.fields.map(() => '?').join(', ');
      await db.run('INSERT INTO ' + cfg.table + ' (' + cols + ') VALUES (' + ph + ')', cfg.fields.map(f => row[f]));
      res.json(201, unmapRow(row, cfg));
    }, { write: true });
    register('PUT', '/api/' + name + '/:id', async (req, res) => {
      auth.requireRole(req.user, 'editor');
      const cfg2 = cfg;
      const row = mapBody(req.body, cfg2);
      row[cfg2.fields[0]] = req.params.id;
      const sets = cfg2.fields.map(f => f + ' = ?').join(', ');
      await db.run('UPDATE ' + cfg2.table + ' SET ' + sets + ' WHERE ' + cfg2.fields[0] + ' = ?', cfg2.fields.map(f => row[f]).concat([req.params.id]));
      res.json(unmapRow(row, cfg2));
    }, { write: true });
    register('DELETE', '/api/' + name + '/:id', async (req, res) => {
      auth.requireRole(req.user, 'admin');
      await db.run('DELETE FROM ' + cfg.table + ' WHERE ' + cfg.fields[0] + ' = ?', [req.params.id]);
      res.json(200, { ok: true });
    }, { write: true });
  }
}

function mapBody(b, cfg) {
  const row = {};
  for (const f of cfg.fields) {
    const key = Object.keys(cfg.map || {}).find(k => cfg.map[k] === f) || f;
    let v = b[key] !== undefined ? b[key] : b[f];
    if (['goal_ids', 'tags', 'related'].includes(f)) v = J(v || []);
    if (v === undefined) v = null;
    row[f] = v;
  }
  return row;
}
function unmapRow(r, cfg) {
  const out = {};
  for (const k of Object.keys(r)) {
    const key = (cfg.map && Object.keys(cfg.map).find(x => cfg.map[x] === k)) || k;
    let v = r[k];
    if (['goal_ids', 'tags', 'related'].includes(k)) v = P(v) || [];
    if (k === 'department_id') out.departmentId = v; else if (k === 'weekly_hours') out.weeklyHours = v; else if (k === 'availability_pct') out.availabilityPct = v; else if (k === 'project_id') out.projectId = v; else out[key] = v;
  }
  return out;
}

/* ---------- Projekt-Routen ---------- */
const PCOLS2 = ['id', 'title', 'description', 'type', 'status', 'rag', 'sponsor', 'project_lead_id', 'program_id', 'goal_ids', 'business_case', 'score', 'decision', 'budget', 'cost_actual', 'budgets', 'ist_stand', 'zielstellung', 'ziel_termin', 'tech_stack', 'tags', 'links', 'attachments', 'source', 'requested_by', 'start_date', 'end_date', 'created_at', 'updated_at', 'version'];

function registerRoutes(register) {
  register('GET', '/api/health', async (req, res) => res.json({ ok: true, mode: db.mode, time: now() }));

  register('POST', '/api/auth/github/start', async (req, res) => res.json(await auth.startDeviceFlow()));
  register('POST', '/api/auth/github/poll', async (req, res) => res.json(await auth.pollDeviceFlow(req.body.device_code)));
  register('POST', '/api/auth/dev', async (req, res) => res.json(201, await auth.devLogin(req.body.login || 'dev', req.body.role)));
  register('POST', '/api/auth/logout', async (req, res) => { await auth.logout(req.token); res.json({ ok: true }); });
  register('GET', '/api/auth/me', async (req, res) => res.json({ user: req.user ? auth.publicUser(req.user) : null }));

  register('GET', '/api/projects', async (req, res) => {
    const q = req.query;
    let sql = 'SELECT * FROM projects WHERE 1=1';
    const params = [];
    if (q.status) { sql += ' AND status = ?'; params.push(q.status); }
    if (q.type) { sql += ' AND type = ?'; params.push(q.type); }
    if (q.q) { sql += ' AND (LOWER(title) LIKE ? OR LOWER(description) LIKE ? OR LOWER(tags) LIKE ?)'; const like = '%' + q.q.toLowerCase() + '%'; params.push(like, like, like); }
    if (q.goal) { sql += ' AND goal_ids LIKE ?'; params.push('%' + q.goal + '%'); }
    if (q.lead) { sql += ' AND project_lead_id = ?'; params.push(q.lead); }
    if (q.tag) { sql += ' AND LOWER(tags) LIKE ?'; params.push('%' + q.tag.toLowerCase() + '%'); }
    const sortCols = { updated: 'updated_at DESC', title: 'title COLLATE NOCASE', status: 'status', created: 'created_at DESC' };
    sql += ' ORDER BY ' + (sortCols[q.sort] || 'updated_at DESC');
    if (q.page) { const p = parseInt(q.page, 10) || 1, ps = parseInt(q.pagesize, 10) || 50; sql += ' LIMIT ? OFFSET ?'; params.push(ps, (p - 1) * ps); }
    const rows = await db.all(sql, params);
    const out = [];
    for (const r of rows) out.push(await projectFromRow(r));
    res.json(out);
  });

  register('POST', '/api/projects', async (req, res) => {
    auth.requireRole(req.user, 'editor');
    const errors = validateProject(req.body);
    if (errors.length) return res.json(422, { error: errors.join('; ') });
    const p = req.body;
    const row = projectToRow(p, null);
    const PCOLS = ['id', 'title', 'description', 'type', 'status', 'rag', 'sponsor', 'project_lead_id', 'program_id', 'goal_ids', 'business_case', 'score', 'decision', 'budget', 'cost_actual', 'budgets', 'ist_stand', 'zielstellung', 'ziel_termin', 'tech_stack', 'tags', 'links', 'attachments', 'source', 'requested_by', 'start_date', 'end_date', 'created_at', 'updated_at', 'version'];
    await db.tx(async () => {
      await db.run('INSERT INTO projects (' + PCOLS.join(', ') + ') VALUES (' + PCOLS.map(() => '?').join(', ') + ')',
        PCOLS.map(c => row[c]));
      await replaceChildren(row.id, p);
      await logAct('created', row.id, row.title, req.user.github_login);
    });
    const saved = await db.get('SELECT * FROM projects WHERE id = ?', [row.id]);
    res.json(201, await projectFromRow(saved));
  }, { write: true });

  register('GET', '/api/projects/:id', async (req, res) => {
    const r = await db.get('SELECT * FROM projects WHERE id = ?', [req.params.id]);
    if (!r) return res.json(404, { error: 'Projekt nicht gefunden' });
    res.json(await projectFromRow(r));
  });

  register('PUT', '/api/projects/:id', async (req, res) => {
    auth.requireRole(req.user, 'editor');
    let existing = await db.get('SELECT * FROM projects WHERE id = ?', [req.params.id]);
    if (!existing) {
      /* Upsert: PUT legt an, wenn nicht vorhanden (REST-Sync aus dem Frontend) */
      const errors0 = validateProject({ ...req.body, id: req.params.id });
      if (errors0.length) return res.json(422, { error: errors0.join('; ') });
      const row0 = projectToRow({ ...req.body, id: req.params.id }, null);
      await db.tx(async () => {
        await db.run('INSERT INTO projects (id, title, description, type, status, rag, sponsor, project_lead_id, program_id, goal_ids, business_case, score, decision, budget, cost_actual, budgets, ist_stand, zielstellung, ziel_termin, tech_stack, tags, links, attachments, source, requested_by, start_date, end_date, created_at, updated_at, version) VALUES (' + PCOLS2.map(() => '?').join(', ') + ')', PCOLS2.map(c => row0[c]));
        await replaceChildren(row0.id, req.body);
        await logAct('created', row0.id, row0.title, req.user.github_login);
      });
      const saved0 = await db.get('SELECT * FROM projects WHERE id = ?', [req.params.id]);
      return res.json(201, await projectFromRow(saved0));
    }
    if (req.body.version != null && Number(req.body.version) !== Number(existing.version))
      return res.json(409, { error: 'Konflikt: Projekt wurde inzwischen geändert', current: await projectFromRow(existing) });
    const errors = validateProject({ ...req.body, title: req.body.title || existing.title });
    if (errors.length) return res.json(422, { error: errors.join('; ') });
    const row = projectToRow({ ...req.body, id: existing.id }, existing);
    const UCOLS = ['title', 'description', 'type', 'status', 'rag', 'sponsor', 'project_lead_id', 'program_id', 'goal_ids', 'business_case', 'score', 'decision', 'budget', 'cost_actual', 'budgets', 'ist_stand', 'zielstellung', 'ziel_termin', 'tech_stack', 'tags', 'links', 'attachments', 'source', 'requested_by', 'start_date', 'end_date', 'updated_at', 'version'];
    await db.tx(async () => {
      await db.run('UPDATE projects SET ' + UCOLS.map(c => c + ' = ?').join(', ') + ' WHERE id = ?',
        UCOLS.map(c => row[c]).concat([existing.id]));
      await replaceChildren(existing.id, req.body);
      await logAct('updated', existing.id, row.title, req.user.github_login);
    });
    const saved = await db.get('SELECT * FROM projects WHERE id = ?', [existing.id]);
    res.json(await projectFromRow(saved));
  }, { write: true });

  register('DELETE', '/api/projects/:id', async (req, res) => {
    auth.requireRole(req.user, 'admin');
    const existing = await db.get('SELECT * FROM projects WHERE id = ?', [req.params.id]);
    if (!existing) return res.json(404, { error: 'Projekt nicht gefunden' });
    await db.tx(async () => {
      await db.run('DELETE FROM projects WHERE id = ?', [existing.id]);
      await logAct('deleted', existing.id, existing.title, req.user.github_login);
    });
    res.json({ ok: true });
  }, { write: true });

  /* Subressourcen: Notiz, Statusbericht, Entscheidung, Score */
  register('POST', '/api/projects/:id/notes', async (req, res) => {
    auth.requireRole(req.user, 'editor');
    const id = uid('note');
    await db.run('INSERT INTO notes (id, project_id, text, author, created_at) VALUES (?, ?, ?, ?, ?)', [id, req.params.id, req.body.text || '', req.user.github_login, now()]);
    await db.run('UPDATE projects SET updated_at = ?, version = version + 1 WHERE id = ?', [now(), req.params.id]);
    await logAct('updated', req.params.id, 'Notiz', req.user.github_login);
    res.json(201, { id });
  }, { write: true });

  register('POST', '/api/projects/:id/status-reports', async (req, res) => {
    auth.requireRole(req.user, 'editor');
    await db.run('INSERT INTO status_reports (project_id, ist_stand, zielstellung, ziel_termin, author, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      [req.params.id, req.body.istStand || '', req.body.zielstellung || '', req.body.zielTermin || null, req.user.github_login, now()]);
    await db.run('UPDATE projects SET ist_stand = ?, zielstellung = ?, ziel_termin = ?, updated_at = ?, version = version + 1 WHERE id = ?',
      [req.body.istStand || null, req.body.zielstellung || null, req.body.zielTermin || null, now(), req.params.id]);
    res.json(201, { ok: true });
  }, { write: true });

  register('POST', '/api/projects/:id/decision', async (req, res) => {
    auth.requireRole(req.user, 'admin');
    const d = { status: req.body.status, reason: req.body.reason || '', decidedBy: req.user.github_login, decidedAt: now(), deferUntil: req.body.deferUntil || null };
    await db.run('UPDATE projects SET decision = ?, status = ?, updated_at = ?, version = version + 1 WHERE id = ?',
      [J(d), req.body.status, now(), req.params.id]);
    await logAct('updated', req.params.id, 'Entscheidung: ' + req.body.status, req.user.github_login);
    res.json({ ok: true });
  }, { write: true });

  register('POST', '/api/projects/:id/score', async (req, res) => {
    auth.requireRole(req.user, 'editor');
    const s = { ratings: req.body.ratings || {}, total: req.body.total != null ? req.body.total : null };
    await db.run('UPDATE projects SET score = ?, updated_at = ?, version = version + 1 WHERE id = ?', [J(s), now(), req.params.id]);
    res.json({ ok: true });
  }, { write: true });

  /* Listen-Endpunkte */
  register('GET', '/api/activity', async (req, res) => {
    res.json(await db.all('SELECT * FROM activity ORDER BY timestamp DESC LIMIT 200', []));
  });

  register('GET', '/api/search', async (req, res) => {
    const q = (req.query.q || '').toLowerCase();
    const out = [];
    if (!q) return res.json([]);
    const like = '%' + q + '%';
    for (const r of await db.all('SELECT id, title, type, status FROM projects WHERE LOWER(title) LIKE ? OR LOWER(description) LIKE ? OR LOWER(tags) LIKE ?', [like, like, like]))
      out.push({ kind: 'Projekt', label: r.title, href: r.id, status: r.status });
    for (const n of await db.all('SELECT n.text, p.title FROM notes n JOIN projects p ON p.id = n.project_id WHERE LOWER(n.text) LIKE ?', [like]))
      out.push({ kind: 'Notiz', label: n.text.slice(0, 80), project: n.title });
    for (const k of await db.all('SELECT id, title, category FROM knowledge WHERE LOWER(title) LIKE ? OR LOWER(body) LIKE ? OR LOWER(tags) LIKE ?', [like, like, like]))
      out.push({ kind: 'Wissen', label: k.title, href: k.id, category: k.category });
    for (const g of await db.all('SELECT id, title FROM goals WHERE LOWER(title) LIKE ? OR LOWER(description) LIKE ?', [like, like]))
      out.push({ kind: 'Ziel', label: g.title, href: g.id });
    res.json(out);
  });

  register('GET', '/api/sync', async (req, res) => {
    const since = req.query.since || '1970-01-01';
    const projects = [];
    for (const r of await db.all('SELECT * FROM projects WHERE updated_at > ?', [since]))
      projects.push(await projectFromRow(r));
    res.json({
      projects,
      goals: (await db.all('SELECT * FROM goals', [])).map(g => unmapRow(g, SIMPLE.goals)),
      activity: await db.all('SELECT * FROM activity WHERE timestamp > ? ORDER BY timestamp DESC LIMIT 50', [since]),
      serverTime: now()
    });
  });

  /* Stats */
  register('GET', '/api/stats/dashboard', async (req, res) => {
    const total = await db.get('SELECT COUNT(*) c FROM projects', []);
    const byStatus = await db.all('SELECT status, COUNT(*) c FROM projects GROUP BY status', []);
    const byType = await db.all('SELECT type, COUNT(*) c FROM projects GROUP BY type', []);
    const openReq = await db.get('SELECT COUNT(*) c FROM projects WHERE status = ?', ['submitted']);
    res.json({ total: total.c, byStatus, byType, openRequests: openReq.c });
  });

  register('GET', '/api/stats/risk-matrix', async (req, res) => {
    const rows = await db.all('SELECT r.title, r.probability p, r.impact i, p2.title project FROM risks r JOIN projects p2 ON p2.id = r.project_id', []);
    res.json(rows.map(r => ({ title: r.title, probability: r.p, impact: r.i, score: r.p * r.i, project: r.project })));
  });

  register('GET', '/api/stats/capacity', async (req, res) => {
    const persons = await db.all('SELECT * FROM persons', []);
    const out = [];
    for (const p of persons) {
      const rows = await db.all("SELECT a.allocation_pct FROM assignments a JOIN projects p ON p.id = a.project_id WHERE a.person_id = ? AND p.status IN ('active','planning')", [p.id]);
      const alloc = rows.reduce((s, r) => s + r.allocation_pct, 0);
      out.push({ personId: p.id, name: p.name, role: p.role, effectiveHours: p.weekly_hours * p.availability_pct / 100, allocationPct: alloc });
    }
    res.json(out);
  });

  /* Admin: Import/Export */
  register('POST', '/api/admin/import-json', async (req, res) => {
    auth.requireRole(req.user, 'admin');
    const importer = require('./import-json');
    const stats = await importer.run(req.body.dir || null);
    res.json(stats);
  }, { write: true });

  register('GET', '/api/admin/export-json', async (req, res) => {
    auth.requireRole(req.user, 'admin');
    const exporter = require('./export-json');
    res.json(await exporter.run(null, true));
  });

  simpleRoutes(register);
}

module.exports = { registerRoutes, projectFromRow, projectToRow, validateProject, logAct, replaceChildren };
