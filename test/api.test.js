'use strict';
/* API-Tests gegen node:sqlite (in-memory), Dev-Login. */
const { test, before, after } = require('node:test');
const assert = require('node:assert');

process.env.SQLITE_PATH = ':memory:';
process.env.ALLOW_DEV_TOKEN = '1';
process.env.PORT = '0';

let server, base, adminToken;

before(async () => {
  const { createServer } = require('../server/server');
  server = await createServer();
  await new Promise(r => server.listen(0, r));
  base = 'http://127.0.0.1:' + server.address().port;
  const res = await fetch(base + '/api/auth/dev', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ login: 'admin-test', role: 'admin' })
  });
  adminToken = (await res.json()).token;
});

after(() => server && server.close());

const H = () => ({ 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + adminToken });

test('health', async () => {
  const r = await fetch(base + '/api/health');
  assert.equal(r.status, 200);
  const j = await r.json();
  assert.equal(j.ok, true);
  assert.equal(j.mode, 'sqlite');
});

test('Projekt CRUD + Version-Konflikt (409)', async () => {
  const create = await fetch(base + '/api/projects', {
    method: 'POST', headers: H(),
    body: JSON.stringify({ title: 'Testprojekt', type: 'software', status: 'active', tags: ['x'], techStack: ['Node'] })
  });
  assert.equal(create.status, 201);
  const p = await create.json();
  assert.ok(p.id);
  assert.equal(p.version, 1);
  assert.deepEqual(p.tags, ['x']);

  const get = await fetch(base + '/api/projects/' + p.id);
  assert.equal(get.status, 200);

  const put1 = await fetch(base + '/api/projects/' + p.id, {
    method: 'PUT', headers: H(), body: JSON.stringify({ ...p, title: 'Umbenannt', version: 1 })
  });
  assert.equal(put1.status, 200);
  const p2 = await put1.json();
  assert.equal(p2.title, 'Umbenannt');
  assert.equal(p2.version, 2);

  const conflict = await fetch(base + '/api/projects/' + p.id, {
    method: 'PUT', headers: H(), body: JSON.stringify({ ...p2, title: 'Nochmal', version: 1 })
  });
  assert.equal(conflict.status, 409);

  const del = await fetch(base + '/api/projects/' + p.id, { method: 'DELETE', headers: H() });
  assert.equal(del.status, 200);
  const gone = await fetch(base + '/api/projects/' + p.id);
  assert.equal(gone.status, 404);
});

test('Schreibzugriff ohne Login wird verweigert', async () => {
  const r = await fetch(base + '/api/projects', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: 'x' })
  });
  assert.equal(r.status, 401);
});

test('Validierung: fehlender Titel → 422', async () => {
  const r = await fetch(base + '/api/projects', {
    method: 'POST', headers: H(), body: JSON.stringify({ type: 'software' })
  });
  assert.equal(r.status, 422);
});

test('Filter, Suche, Sync, Stats', async () => {
  await fetch(base + '/api/projects', { method: 'POST', headers: H(), body: JSON.stringify({ title: 'Alpha Suche', status: 'active', type: 'software', tags: ['ki'] }) });
  await fetch(base + '/api/projects', { method: 'POST', headers: H(), body: JSON.stringify({ title: 'Beta', status: 'idea', type: 'design' }) });

  const f = await fetch(base + '/api/projects?status=active');
  const list = await f.json();
  assert.ok(list.every(p => p.status === 'active'));

  const s = await fetch(base + '/api/search?q=alpha');
  const sr = await s.json();
  assert.ok(sr.some(x => x.kind === 'Projekt' && x.label === 'Alpha Suche'));

  const sync = await fetch(base + '/api/sync?since=1970-01-01');
  const sj = await sync.json();
  assert.ok(sj.projects.length >= 2);
  assert.ok(sj.serverTime);

  const dash = await fetch(base + '/api/stats/dashboard');
  const dj = await dash.json();
  assert.ok(dj.total >= 2);

  const cap = await fetch(base + '/api/stats/capacity');
  assert.equal(cap.status, 200);
});

test('Notiz + Statusbericht + Aktivität', async () => {
  const create = await fetch(base + '/api/projects', { method: 'POST', headers: H(), body: JSON.stringify({ title: 'MitNotiz', status: 'active' }) });
  const p = await create.json();
  const n = await fetch(base + '/api/projects/' + p.id + '/notes', { method: 'POST', headers: H(), body: JSON.stringify({ text: 'Hallo' }) });
  assert.equal(n.status, 201);
  const sr = await fetch(base + '/api/projects/' + p.id + '/status-reports', { method: 'POST', headers: H(), body: JSON.stringify({ istStand: 'läuft', zielstellung: 'fertig' }) });
  assert.equal(sr.status, 201);
  const get = await fetch(base + '/api/projects/' + p.id);
  const g = await get.json();
  assert.equal(g.notes.length, 1);
  assert.equal(g.statusReports.length, 1);
  const act = await fetch(base + '/api/activity');
  const aj = await act.json();
  assert.ok(aj.length >= 1);
});

test('JSON-Import aus data/ und Export (Roundtrip)', async () => {
  const importer = require('../server/import-json');
  const stats = await importer.run(null);
  assert.ok(stats.projects >= 5, 'mindestens 5 Beispiel-Projekte importiert, got ' + stats.projects);
  assert.ok(stats.persons >= 4);

  const list = await fetch(base + '/api/projects?status=submitted');
  const reqs = await list.json();
  assert.ok(reqs.some(p => p.status === 'submitted' && p.businessCase));

  const exporter = require('../server/export-json');
  const ex = await exporter.run(null, true); // dry run
  assert.ok(ex['projects.json'] >= 5);
});
