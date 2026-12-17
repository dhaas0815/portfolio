/* Auto-split from app.js – Modul: js/views/org.js */
import { activity, app, departments, glossary, goals, knowledge, persons, projects } from '../store.js';
import { ACTION_LABELS, KB_CATEGORIES } from '../constants.js';
import { allocationOf, deptName, downloadJSON, effectiveCapacity, esc, fmtDateTime, md, personById, statusBadge, toast, uid } from '../helpers.js';
import { t } from '../i18n.js';
import { isLoggedIn } from '../auth.js';
import { logActivity, persistProjects } from '../api.js';

export function viewActivity() {
    var items = activity.slice(0, 50).map(function (a) {
      var label = ACTION_LABELS[a.action] || a.action;
      var color = a.action === 'created' ? 'var(--color-success)' : a.action === 'deleted' ? 'var(--color-danger)' : 'var(--color-primary)';
      return '<li class="activity-item">' +
        '<span class="activity-badge" style="background:' + color + '">' + esc(label) + '</span>' +
        '<a href="#/projects/' + esc(a.projectId) + '">' + esc(a.projectTitle) + '</a>' +
        '<span class="activity-date">' + fmtDateTime(a.timestamp) + '</span>' +
      '</li>';
    }).join('');

    app.innerHTML =
      '<div class="activity-page">' +
        '<h1>Aktivitäten</h1>' +
        (items ? '<ul class="activity-list">' + items + '</ul>'
               : '<div class="empty-state">Noch keine Aktivitäten vorhanden.</div>') +
      '</div>';
  }

export function viewPersons() {
    var rows = persons.map(function (p) {
      var alloc = allocationOf(p.id);
      var cap = effectiveCapacity(p);
      var loadPct = cap ? Math.round(alloc / 100 * cap / cap * alloc) : 0;
      loadPct = Math.round(alloc);
      var color = loadPct > 100 ? 'var(--color-danger)' : loadPct > 90 ? 'var(--color-warning)' : 'var(--color-success)';
      var leadCount = projects.filter(function (pr) { return pr.projectLeadId === p.id; }).length;
      return '<tr>' +
        '<td><a href="#/persons/' + esc(p.id) + '"><strong>' + esc(p.name) + '</strong></a></td>' +
        '<td>' + esc(p.role) + '</td>' +
        '<td>' + esc(deptName(p.department)) + '</td>' +
        '<td>' + cap + ' h/Woche</td>' +
        '<td><span class="badge" style="background:' + color + ';color:#fff">' + loadPct + ' %</span></td>' +
        '<td>' + leadCount + '</td></tr>';
    }).join('');

    app.innerHTML = '<div class="persons-page"><h1>Personen</h1>' +
      '<p style="color:var(--color-text-muted);margin-bottom:16px;font-size:0.9rem">Auslastung = Σ Allokation % aktiver/planender Projekte.</p>' +
      (rows ? '<table class="data-table"><thead><tr><th>Name</th><th>Rolle</th><th>Bereich</th><th>Kapazität</th><th>Auslastung</th><th>Leitet Projekte</th></tr></thead><tbody>' + rows + '</tbody></table>'
            : '<div class="empty-state">Keine Personen erfasst.</div>') + '</div>';
  }

export function viewPersonDetail(id) {
    var p = personById(id);
    if (!p) { app.innerHTML = '<div class="empty-state">Person nicht gefunden.</div>'; return; }
    var mine = projects.filter(function (pr) {
      return pr.projectLeadId === id || (pr.assignments || []).some(function (a) { return a.personId === id; });
    });
    var rows = mine.map(function (pr) {
      var a = (pr.assignments || []).find(function (x) { return x.personId === id; });
      return '<tr><td><a href="#/projects/' + esc(pr.id) + '">' + esc(pr.title) + '</a></td>' +
        '<td>' + (pr.projectLeadId === id ? '<strong>Projektleiter</strong>' : esc(a ? a.role : '–')) + '</td>' +
        '<td>' + statusBadge(pr.status) + '</td>' +
        '<td>' + ampel(pr.rag) + '</td>' +
        '<td>' + (a ? a.allocationPct + ' %' : '–') + '</td></tr>';
    }).join('');

    app.innerHTML =
      '<div class="detail-page">' +
        '<a class="back-link" href="#/persons">← Zurück zu Personen</a>' +
        '<div class="detail-header"><h1>' + esc(p.name) + '</h1>' +
        '<div class="detail-meta"><span class="badge badge-type">' + esc(p.role) + '</span>' +
        '<span class="badge badge-tech">' + esc(deptName(p.department)) + '</span>' +
        '<span class="badge badge-tech">' + effectiveCapacity(p) + ' h/Woche effektiv</span>' +
        '<span class="badge" style="background:' + (allocationOf(id) > 100 ? 'var(--color-danger)' : allocationOf(id) > 90 ? 'var(--color-warning)' : 'var(--color-success)') + ';color:#fff">Auslastung ' + allocationOf(id) + ' %</span>' +
        '</div></div>' +
        '<div class="detail-body"><h2>Zugewiesene Projekte</h2>' +
        (rows ? '<table class="data-table"><thead><tr><th>Projekt</th><th>Rolle</th><th>Status</th><th>Ampel</th><th>Allokation</th></tr></thead><tbody>' + rows + '</tbody></table>'
              : '<p>Keine Projekte zugewiesen.</p>') + '</div></div>';
  }

export function viewDepartments() {
    var rows = departments.map(function (d) {
      var affected = projects.filter(function (p) { return (p.affectedAreas || []).indexOf(d.id) >= 0; });
      return '<tr><td><strong>' + esc(d.name) + '</strong></td>' +
        '<td>' + esc(d.lead || '–') + '</td>' +
        '<td>' + affected.length + '</td>' +
        '<td>' + (affected.length ? affected.slice(0, 3).map(function (p) { return '<a href="#/projects/' + esc(p.id) + '">' + esc(p.title) + '</a>'; }).join(', ') + (affected.length > 3 ? ' …' : '') : '–') + '</td></tr>';
    }).join('');

    app.innerHTML = '<div class="departments-page"><h1>Bereiche</h1>' +
      (rows ? '<table class="data-table"><thead><tr><th>Bereich</th><th>Leitung</th><th>Betroffene Projekte</th><th>Projekte</th></tr></thead><tbody>' + rows + '</tbody></table>'
            : '<div class="empty-state">Keine Bereiche definiert.</div>') + '</div>';
  }

export function viewGlossary(query) {
    var params = new URLSearchParams(query || '');
    var q = (params.get('q') || '').toLowerCase();
    var cat = params.get('cat') || '';
    var cats = [];
    glossary.forEach(function (g) { if (g.category && cats.indexOf(g.category) < 0) cats.push(g.category); });
    var items = glossary.filter(function (g) {
      if (cat && g.category !== cat) return false;
      if (q && (g.term + ' ' + g.definition).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    var rows = items.map(function (g) {
      var rel = (g.relatedTerms || []).map(function (t) { return '<span class="badge badge-tag">' + esc(t) + '</span>'; }).join(' ');
      return '<div class="glossary-item"><h3>' + esc(g.term) + '</h3>' +
        (g.category ? '<span class="badge badge-type">' + esc(g.category) + '</span> ' : '') +
        '<p>' + esc(g.definition) + '</p>' + (rel ? '<div>' + rel + '</div>' : '') + '</div>';
    }).join('');

    app.innerHTML =
      '<div class="glossary-page"><h1>Glossar</h1>' +
      '<div class="filter-bar">' +
        '<input type="search" class="search-input" id="gl-search" placeholder="Begriff suchen…" value="' + esc(params.get('q') || '') + '">' +
        '<select class="filter-select" id="gl-cat"><option value="">Alle Kategorien</option>' +
          cats.map(function (c) { return '<option' + (cat === c ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') +
        '</select></div>' +
      (rows ? '<div class="glossary-list">' + rows + '</div>' : '<div class="empty-state">Keine Einträge gefunden.</div>') +
      '</div>';

    var si = document.getElementById('gl-search');
    var deb;
    si.addEventListener('input', function () {
      clearTimeout(deb);
      deb = setTimeout(function () {
        var p = new URLSearchParams();
        if (si.value) p.set('q', si.value);
        if (cat) p.set('cat', cat);
        location.hash = '#/glossary' + (p.toString() ? '?' + p.toString() : '');
      }, 300);
    });
    document.getElementById('gl-cat').addEventListener('change', function () {
      var p = new URLSearchParams();
      if (si.value) p.set('q', si.value);
      if (this.value) p.set('cat', this.value);
      location.hash = '#/glossary' + (p.toString() ? '?' + p.toString() : '');
    });
  }

export function viewKnowledge(query) {
    var params = new URLSearchParams(query || '');
    var q = (params.get('q') || '').toLowerCase();
    var cat = params.get('cat') || '';
    var items = knowledge.filter(function (k) {
      if (cat && k.category !== cat) return false;
      if (q && (k.title + ' ' + k.body + ' ' + (k.tags || []).join(' ')).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    var cards = items.map(function (k) {
      var proj = k.projectId ? projects.find(function (p) { return p.id === k.projectId; }) : null;
      return '<a class="project-card" href="#/knowledge/' + esc(k.id) + '">' +
        '<h3>' + esc(k.title) + '</h3>' +
        '<div class="proj-desc">' + esc(k.body || '').replace(/[*#]/g, '').slice(0, 120) + '</div>' +
        '<div class="card-badges"><span class="badge badge-type">' + esc(k.category) + '</span>' +
          (k.tags || []).map(function (t) { return '<span class="badge badge-tag">' + esc(t) + '</span>'; }).join('') +
          (proj ? '<span class="badge badge-tech">Quelle: ' + esc(proj.title) + '</span>' : '') +
        '</div></a>';
    }).join('');

    app.innerHTML =
      '<div class="knowledge-page"><h1>Wissensbasis</h1>' +
      '<div class="filter-bar">' +
        '<input type="search" class="search-input" id="kb-search" placeholder="Wissen durchsuchen…" value="' + esc(params.get('q') || '') + '">' +
        '<select class="filter-select" id="kb-cat"><option value="">Alle Kategorien</option>' +
          KB_CATEGORIES.map(function (c) { return '<option' + (cat === c ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') +
        '</select></div>' +
      (cards ? '<div class="project-grid">' + cards + '</div>' : '<div class="empty-state">Keine Artikel gefunden.</div>') +
      '</div>';

    var si = document.getElementById('kb-search');
    var deb;
    si.addEventListener('input', function () {
      clearTimeout(deb);
      deb = setTimeout(function () {
        var p = new URLSearchParams();
        if (si.value) p.set('q', si.value);
        if (cat) p.set('cat', cat);
        location.hash = '#/knowledge' + (p.toString() ? '?' + p.toString() : '');
      }, 300);
    });
    document.getElementById('kb-cat').addEventListener('change', function () {
      var p = new URLSearchParams();
      if (si.value) p.set('q', si.value);
      if (this.value) p.set('cat', this.value);
      location.hash = '#/knowledge' + (p.toString() ? '?' + p.toString() : '');
    });
  }

export function viewKnowledgeDetail(id) {
    var k = knowledge.find(function (x) { return x.id === id; });
    if (!k) { app.innerHTML = '<div class="empty-state">Artikel nicht gefunden.</div>'; return; }
    var proj = k.projectId ? projects.find(function (p) { return p.id === k.projectId; }) : null;
    app.innerHTML =
      '<div class="detail-page">' +
        '<a class="back-link" href="#/knowledge">← Zurück zur Wissensbasis</a>' +
        '<div class="detail-header"><h1>' + esc(k.title) + '</h1>' +
        '<div class="detail-meta"><span class="badge badge-type">' + esc(k.category) + '</span>' +
          (k.tags || []).map(function (t) { return '<span class="badge badge-tag">' + esc(t) + '</span>'; }).join('') +
          (proj ? '<a class="badge badge-tech" style="text-decoration:none" href="#/projects/' + esc(proj.id) + '">Quelle: ' + esc(proj.title) + '</a>' : '') +
        '</div></div>' +
        '<div class="detail-body"><p>' + md(k.body) + '</p>' +
        '<p style="color:var(--color-text-muted);font-size:0.8rem;margin-top:12px">' + esc(k.author || '–') + ' · ' + fmtDateTime(k.updatedAt || k.createdAt) + '</p></div>' +
      '</div>';
  }

export function viewSearch(query) {
    var q = (new URLSearchParams(query || '').get('q') || '').toLowerCase();
    var results = [];
    if (q) {
      projects.forEach(function (p) {
        var hay = (p.title + ' ' + (p.description || '') + ' ' + (p.tags || []).join(' ') + ' ' + (p.techStack || []).join(' ')).toLowerCase();
        if (hay.indexOf(q) >= 0) results.push({ kind: 'Projekt', label: p.title, href: '#/projects/' + p.id });
      });
      projects.forEach(function (p) {
        (p.notes || []).forEach(function (n) {
          if (n.text.toLowerCase().indexOf(q) >= 0) results.push({ kind: 'Notiz in ' + p.title, label: n.text.slice(0, 80), href: '#/projects/' + p.id });
        });
      });
      knowledge.forEach(function (k) {
        if ((k.title + ' ' + k.body + ' ' + (k.tags || []).join(' ')).toLowerCase().indexOf(q) >= 0)
          results.push({ kind: 'Wissen', label: k.title, href: '#/knowledge/' + k.id });
      });
      goals.forEach(function (g) {
        if ((g.title + ' ' + (g.description || '')).toLowerCase().indexOf(q) >= 0)
          results.push({ kind: 'Ziel', label: g.title, href: '#/goals' });
      });
    }
    var rows = results.map(function (r) {
      return '<li class="activity-item"><span class="activity-badge small" style="background:var(--color-primary)">' + esc(r.kind) + '</span>' +
        '<a href="' + r.href + '">' + esc(r.label) + '</a></li>';
    }).join('');

    app.innerHTML =
      '<div class="search-page"><h1>Globale Suche</h1>' +
      '<div class="filter-bar"><input type="search" class="search-input" id="g-search" placeholder="Projekte, Notizen, Wissen, Ziele durchsuchen…" value="' + esc(new URLSearchParams(query || '').get('q') || '') + '" autofocus></div>' +
      (q ? (rows ? '<ul class="activity-list">' + rows + '</ul>' : '<div class="empty-state">Keine Treffer für „' + esc(q) + '“.</div>')
           : '<div class="empty-state">Suchbegriff eingeben.</div>') +
      '</div>';

    var si = document.getElementById('g-search');
    var deb;
    si.addEventListener('input', function () {
      clearTimeout(deb);
      deb = setTimeout(function () {
        location.hash = '#/search' + (si.value ? '?q=' + encodeURIComponent(si.value) : '');
      }, 300);
    });
  }

export function viewAnfrage() {
    app.innerHTML =
      '<div class="editor-page"><h1>Projektanfrage stellen</h1>' +
      '<p style="color:var(--color-text-muted);margin-bottom:20px;font-size:0.9rem">Reiche eine Idee für ein neues Projekt ein. Das PMO prüft den Antrag und meldet sich.</p>' +
      '<form class="editor-form" id="anfrage-form" novalidate>' +
        '<div class="form-group" id="aq-title"><label for="aq-t">Titel *</label><input type="text" id="aq-t" required><div class="error">Titel ist ein Pflichtfeld.</div></div>' +
        '<div class="form-group"><label for="aq-d">Beschreibung / Problemstellung *</label><textarea id="aq-d" required style="min-height:100px"></textarea><div class="error">Beschreibung ist ein Pflichtfeld.</div></div>' +
        '<div class="form-group"><label for="aq-n">Erwarteter Nutzen</label><textarea id="aq-n" style="min-height:70px"></textarea></div>' +
        '<div class="form-row">' +
          '<div class="form-group"><label for="aq-w">Wunsch-Zeitraum (von)</label><input type="date" id="aq-w"></div>' +
          '<div class="form-group"><label for="aq-b">Ansprechpartner (Name/E-Mail) *</label><input type="text" id="aq-b" required><div class="error">Ansprechpartner ist ein Pflichtfeld.</div></div>' +
        '</div>' +
        '<div class="form-group"><label for="aq-bereich">Betroffener Bereich</label><select id="aq-bereich"><option value="">–</option>' +
          departments.map(function (d) { return '<option value="' + esc(d.id) + '">' + esc(d.name) + '</option>'; }).join('') +
        '</select></div>' +
        '<div class="form-actions"><button type="submit" class="btn btn-primary">Anfrage senden</button></div>' +
      '</form></div>';

    document.getElementById('anfrage-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var title = document.getElementById('aq-t').value.trim();
      var desc = document.getElementById('aq-d').value.trim();
      var contact = document.getElementById('aq-b').value.trim();
      var ok = true;
      [['aq-title', title], ['aq-d', desc], ['aq-b', contact]].forEach(function (pair) {
        var grp = document.getElementById(pair[0]);
        if (!pair[1]) { grp.classList.add('invalid'); ok = false; } else grp.classList.remove('invalid');
      });
      if (!ok) return;

      var anfrage = {
        id: uid(),
        title: title,
        description: desc,
        type: 'other',
        status: 'submitted',
        goalIds: [], programId: null,
        sponsor: null,
        projectLeadId: null,
        assignments: [],
        affectedAreas: document.getElementById('aq-bereich').value ? [document.getElementById('aq-bereich').value] : [],
        businessCase: { benefit: document.getElementById('aq-n').value.trim(), costEstimate: null, durationWeeks: null, risks: [], alternatives: [] },
        source: 'anfrage',
        requestedBy: contact,
        startDate: document.getElementById('aq-w').value || null,
        endDate: null,
        team: [contact],
        tags: ['anfrage'],
        techStack: [], links: [], attachments: [], notes: [], milestones: [], risks: [], escalations: [],
        budget: null, costActual: null, budgets: [],
        rag: null, quality: null, score: null, decision: null, pairwiseRank: null,
        istStand: null, zielstellung: null, zielTermin: null, statusReports: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      if (isLoggedIn()) {
        projects.push(anfrage);
        logActivity('created', anfrage.id, anfrage.title + ' (Anfrage)');
        persistProjects('feat: project request "' + title + '"').then(function (saved) {
          if (saved) { location.hash = '#/requests'; toast('Anfrage eingereicht und in der Antrags-Inbox.', 'success'); }
        });
      } else {
        downloadJSON('projektanfrage.json', anfrage);
        toast('Anfrage als JSON heruntergeladen – bitte an das PMO senden.', 'success');
      }
    });
  }
