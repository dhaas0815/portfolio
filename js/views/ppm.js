/* Auto-split from app.js – Modul: js/views/ppm.js */
import { app, criteria, goals, persons, programs, projects } from '../store.js';
import { allocationOf, calcScore, effectiveCapacity, esc, fmtDate, fmtDateTime, goalTitles, md, ragBadge, statusBadge, toast, typeBadge } from '../helpers.js';
import { STATUS_COLORS, STATUS_LABELS } from '../constants.js';
import { canWrite, isLoggedIn } from '../auth.js';
import { logActivity, persistProjects } from '../api.js';
import { t } from '../i18n.js';

export function viewTimeline() {
    var withDates = projects.filter(function (p) { return p.startDate; });
    var withoutDates = projects.filter(function (p) { return !p.startDate; });

    var allDates = [];
    withDates.forEach(function (p) {
      allDates.push(new Date(p.startDate));
      allDates.push(new Date(p.endDate || Date.now()));
    });
    if (!allDates.length) {
      app.innerHTML = '<div class="timeline-page"><h1>Timeline</h1>' +
        '<div class="empty-state">Keine Projekte mit Startdatum vorhanden. ' +
        '<a href="#/new">Projekt mit Datum anlegen</a></div></div>';
      return;
    }
    var minD = new Date(Math.min.apply(null, allDates.map(function (d) { return d.getTime(); })));
    var maxD = new Date(Math.max.apply(null, allDates.map(function (d) { return d.getTime(); })));
    minD.setDate(1); minD.setMonth(minD.getMonth() - 1);
    maxD.setMonth(maxD.getMonth() + 2); maxD.setDate(0);
    var totalMs = maxD - minD;

    var months = [];
    var cur = new Date(minD);
    while (cur <= maxD) {
      months.push({ label: cur.toLocaleDateString('de-DE', { month: 'short', year: '2-digit' }), start: new Date(cur) });
      cur.setMonth(cur.getMonth() + 1);
    }

    function pct(d) { return ((new Date(d) - minD) / totalMs) * 100; }

    var monthCols = months.map(function (m) {
      var w = ((new Date(m.start.getFullYear(), m.start.getMonth() + 1, 0) - m.start) / totalMs) * 100;
      return '<div class="timeline-month" style="width:' + w + '%">' + esc(m.label) + '</div>';
    }).join('');

    var rows = withDates.map(function (p) {
      var end = p.endDate || new Date().toISOString().slice(0, 10);
      var left = pct(p.startDate);
      var width = Math.max(2, pct(end) - left);
      return '<div class="timeline-row">' +
        '<div class="timeline-row-label"><a href="#/projects/' + esc(p.id) + '">' + esc(p.title) + '</a></div>' +
        '<div class="timeline-track">' +
          '<a class="timeline-bar" href="#/projects/' + esc(p.id) + '" style="left:' + left + '%;width:' + width + '%;background:' + (STATUS_COLORS[p.status] || '#999') + '">' +
            esc(STATUS_LABELS[p.status] || p.status) +
          '</a>' +
        '</div></div>';
    }).join('');

    var todayPct = pct(new Date().toISOString().slice(0, 10));

    app.innerHTML =
      '<div class="timeline-page">' +
        '<h1>Timeline</h1>' +
        '<div class="timeline-scroll"><div class="timeline-grid">' +
          '<div class="timeline-header"><div class="timeline-col-label">Projekt</div><div class="timeline-months">' + monthCols + '</div></div>' +
          rows +
          (todayPct >= 0 && todayPct <= 100 ? '<div class="timeline-today" style="left:calc(180px + (100% - 180px) * ' + (todayPct / 100) + ')"></div>' : '') +
        '</div></div>' +
        (withoutDates.length ? '<p style="margin-top:16px;color:var(--color-text-muted);font-size:0.85rem">Ohne Datum: ' +
          withoutDates.map(function (p) { return '<a href="#/projects/' + esc(p.id) + '">' + esc(p.title) + '</a>'; }).join(', ') + '</p>' : '') +
      '</div>';
  }

export function viewReports() {
    var done = projects.filter(function (p) { return p.status === 'done' && p.startDate && p.endDate; });
    var durations = done.map(function (p) {
      return (new Date(p.endDate) - new Date(p.startDate)) / 86400000;
    });
    var avgDuration = durations.length ? Math.round(durations.reduce(function (a, b) { return a + b; }, 0) / durations.length) : 0;

    var byQuarter = {};
    projects.forEach(function (p) {
      var d = new Date(p.createdAt);
      var q = d.getFullYear() + '-Q' + (Math.floor(d.getMonth() / 3) + 1);
      byQuarter[q] = (byQuarter[q] || 0) + 1;
    });
    var quarterBars = Object.keys(byQuarter).sort().map(function (q) {
      var max = Math.max.apply(null, Object.values(byQuarter));
      return '<div class="bar-row"><span class="bar-label">' + esc(q) + '</span>' +
        '<div class="bar-track"><div class="bar-fill" style="width:' + (byQuarter[q] / max * 100) + '%;background:var(--color-primary)"></div></div>' +
        '<span class="bar-count">' + byQuarter[q] + '</span></div>';
    }).join('');

    var byStatus = {};
    projects.forEach(function (p) { byStatus[p.status] = (byStatus[p.status] || 0) + 1; });
    var statusRows = Object.keys(STATUS_LABELS).map(function (s) {
      var c = byStatus[s] || 0;
      var pctv = projects.length ? Math.round(c / projects.length * 100) : 0;
      return '<div class="bar-row"><span class="bar-label">' + esc(STATUS_LABELS[s]) + '</span>' +
        '<div class="bar-track"><div class="bar-fill" style="width:' + pctv + '%;background:' + (STATUS_COLORS[s] || '#999') + '"></div></div>' +
        '<span class="bar-count">' + c + ' (' + pctv + '%)</span></div>';
    }).join('');

    var activeProjects = projects.filter(function (p) { return p.status === 'active'; }).length;

    app.innerHTML =
      '<div class="reports-page">' +
        '<h1>Reports</h1>' +
        '<div class="report-actions" style="margin-bottom:20px"><button class="btn btn-primary" id="btn-print">🖨 Drucken / PDF exportieren</button></div>' +
        '<div class="report-grid">' +
          '<div class="report-card"><div class="report-value">' + projects.length + '</div><div class="report-label">Projekte gesamt</div></div>' +
          '<div class="report-card"><div class="report-value">' + activeProjects + '</div><div class="report-label">Aktuell aktiv</div></div>' +
          '<div class="report-card"><div class="report-value">' + done.length + '</div><div class="report-label">Abgeschlossen</div></div>' +
          '<div class="report-card"><div class="report-value">' + (avgDuration || '–') + (avgDuration ? ' Tage' : '') + '</div><div class="report-label">Ø Projektdauer</div></div>' +
        '</div>' +
        '<div class="report-section"><h2>Projekte pro Quartal (erstellt)</h2>' + (quarterBars || '<p>Keine Daten.</p>') + '</div>' +
        '<div class="report-section"><h2>Status-Verteilung</h2>' + statusRows + '</div>' +
      '</div>';

    document.getElementById('btn-print').addEventListener('click', function () { window.print(); });
  }

export function viewGoals() {
    var rows = goals.map(function (g) {
      var linked = projects.filter(function (p) { return (p.goalIds || []).indexOf(g.id) >= 0; }).length;
      return '<tr>' +
        '<td><strong>' + esc(g.title) + '</strong><br><small style="color:var(--color-text-muted)">' + esc(g.description || '') + '</small></td>' +
        '<td>' + esc(g.timeframe || '–') + '</td>' +
        '<td>' + esc(g.owner || '–') + '</td>' +
        '<td><span class="badge badge-status-' + esc(g.status) + '">' + esc(g.status) + '</span></td>' +
        '<td><a href="#/projects?goal=' + esc(g.id) + '">' + linked + ' Projekte</a></td>' +
        (isLoggedIn() ? '<td><a class="btn btn-secondary" style="padding:4px 10px;font-size:0.78rem" href="#/goals/' + esc(g.id) + '/edit">Bearbeiten</a></td>' : '<td></td>') +
      '</tr>';
    }).join('');

    app.innerHTML =
      '<div class="goals-page"><h1>Organisationsziele</h1>' +
      (isLoggedIn() ? '<div style="margin-bottom:16px"><a class="btn btn-primary" href="#/goals/new">+ Ziel</a></div>' : '') +
      (rows ? '<table class="data-table"><thead><tr><th>Ziel</th><th>Zeitraum</th><th>Owner</th><th>Status</th><th>Abdeckung</th><th></th></tr></thead><tbody>' + rows + '</tbody></table>'
            : '<div class="empty-state">Keine Ziele definiert. <a href="#/goals/new">Ziel anlegen</a></div>') +
      '</div>';
  }

export function viewPrograms() {
    var cards = programs.map(function (pr) {
      var projs = (pr.projectIds || []).map(function (pid) { return projects.find(function (p) { return p.id === pid; }); }).filter(Boolean);
      var active = projs.filter(function (p) { return p.status === 'active'; }).length;
      var budgetUsed = projs.reduce(function (s, p) { return s + (p.costActual || 0); }, 0);
      return '<a class="project-card" href="#/programs/' + esc(pr.id) + '">' +
        '<h3>' + esc(pr.title) + '</h3>' +
        '<div class="proj-desc">' + esc(pr.description || '') + '</div>' +
        '<div class="card-badges">' +
          '<span class="badge badge-type">' + projs.length + ' Projekte (' + active + ' aktiv)</span>' +
          '<span class="badge badge-tech">Budget: ' + (pr.budget || 0).toLocaleString('de-DE') + ' €</span>' +
          '<span class="badge badge-tech">Ist: ' + budgetUsed.toLocaleString('de-DE') + ' €</span>' +
          '<span class="badge badge-status-' + esc(pr.status) + '">' + esc(pr.status) + '</span>' +
        '</div></a>';
    }).join('');

    app.innerHTML =
      '<div class="programs-page"><h1>Programme</h1>' +
      (cards ? '<div class="project-grid">' + cards + '</div>' : '<div class="empty-state">Keine Programme definiert.</div>') +
      '</div>';
  }

export function viewProgramDetail(id) {
    var pr = programs.find(function (x) { return x.id === id; });
    if (!pr) { app.innerHTML = '<div class="empty-state">Programm nicht gefunden. <a href="#/programs">Zurück</a></div>'; return; }
    var projs = (pr.projectIds || []).map(function (pid) { return projects.find(function (p) { return p.id === pid; }); }).filter(Boolean);
    var rows = projs.map(function (p) {
      return '<tr><td><a href="#/projects/' + esc(p.id) + '">' + esc(p.title) + '</a></td>' +
        '<td>' + statusBadge(p.status) + '</td><td>' + ragBadge(p.rag) + '</td>' +
        '<td>' + (p.budget || 0).toLocaleString('de-DE') + ' €</td>' +
        '<td>' + (p.costActual || 0).toLocaleString('de-DE') + ' €</td></tr>';
    }).join('');
    var goalBadges = (pr.goalIds || []).map(function (gid) {
      var g = goals.find(function (x) { return x.id === gid; });
      return '<span class="badge badge-type">' + esc(g ? g.title : gid) + '</span>';
    }).join(' ');

    var totalBudget = projs.reduce(function (s, p) { return s + (p.budget || 0); }, 0);
    var totalActual = projs.reduce(function (s, p) { return s + (p.costActual || 0); }, 0);

    app.innerHTML =
      '<div class="detail-page">' +
        '<a class="back-link" href="#/programs">← Zurück zu Programmen</a>' +
        '<div class="detail-header"><h1>' + esc(pr.title) + '</h1>' +
        '<div class="detail-meta">' + goalBadges + '<span class="badge badge-status-' + esc(pr.status) + '">' + esc(pr.status) + '</span></div></div>' +
        '<div class="detail-body"><h2>Beschreibung</h2><p>' + md(pr.description) + '</p></div>' +
        '<div class="detail-section-grid">' +
          '<div class="detail-info-card"><div class="info-label">Programm-Budget</div><div class="info-value">' + (pr.budget || 0).toLocaleString('de-DE') + ' €</div></div>' +
          '<div class="detail-info-card"><div class="info-label">Summe Projekt-Budgets</div><div class="info-value">' + totalBudget.toLocaleString('de-DE') + ' €</div></div>' +
          '<div class="detail-info-card"><div class="info-label">Ist-Kosten gesamt</div><div class="info-value">' + totalActual.toLocaleString('de-DE') + ' €</div></div>' +
          '<div class="detail-info-card"><div class="info-label">Projekte</div><div class="info-value">' + projs.length + '</div></div>' +
        '</div>' +
        '<div class="detail-body" style="margin-top:24px"><h2>Enthaltene Projekte</h2>' +
        (rows ? '<table class="data-table"><thead><tr><th>Projekt</th><th>Status</th><th>RAG</th><th>Budget</th><th>Ist</th></tr></thead><tbody>' + rows + '</tbody></table>' : '<p>Keine Projekte zugeordnet.</p>') +
        '</div></div>';
  }

export function viewRequests() {
    var submitted = projects.filter(function (p) { return p.status === 'submitted'; })
      .sort(function (a, b) { return (b.score && b.score.total || 0) - (a.score && a.score.total || 0); });
    var deferred = projects.filter(function (p) { return p.status === 'deferred'; });
    var rejected = projects.filter(function (p) { return p.status === 'rejected'; });

    function reqCard(p) {
      return '<a class="project-card" href="#/requests/' + esc(p.id) + '">' +
        '<h3>' + esc(p.title) + '</h3>' +
        '<div class="proj-desc">' + esc((p.businessCase && p.businessCase.benefit) || p.description || '') + '</div>' +
        '<div class="card-badges">' + typeBadge(p.type) +
          (p.score && p.score.total != null ? '<span class="badge badge-status-active">Score: ' + p.score.total + ' / 5</span>' : '<span class="badge badge-status-idea">nicht bewertet</span>') +
          '<span class="badge badge-tech">~' + ((p.businessCase && p.businessCase.costEstimate) || 0).toLocaleString('de-DE') + ' €</span>' +
        '</div></a>';
    }

    app.innerHTML =
      '<div class="requests-page"><h1>Projektanträge</h1>' +
        '<h2 style="font-size:1.1rem;margin:16px 0 12px">Offen (' + submitted.length + ')</h2>' +
        (submitted.length ? '<div class="project-grid">' + submitted.map(reqCard).join('') + '</div>' : '<div class="empty-state">Keine offenen Anträge.</div>') +
        '<h2 style="font-size:1.1rem;margin:24px 0 12px">Zurückgestellt (' + deferred.length + ')</h2>' +
        (deferred.length ? '<div class="project-grid">' + deferred.map(reqCard).join('') + '</div>' : '<div class="empty-state">Keine zurückgestellten Anträge.</div>') +
        '<h2 style="font-size:1.1rem;margin:24px 0 12px">Abgelehnt (' + rejected.length + ')</h2>' +
        (rejected.length ? '<div class="project-grid">' + rejected.map(reqCard).join('') + '</div>' : '<div class="empty-state">Keine abgelehnten Anträge.</div>') +
      '</div>';
  }

export function viewRequestDetail(id) {
    if (!canWrite()) { app.innerHTML = '<div class="empty-state">Anmeldung erforderlich. <a href="#/dashboard">Zum Dashboard</a></div>'; return; }
    var p = projects.find(function (x) { return x.id === id; });
    if (!p) { app.innerHTML = '<div class="empty-state">Antrag nicht gefunden.</div>'; return; }
    var bc = p.businessCase || {};
    var ratings = (p.score && p.score.ratings) || {};

    var scoreRows = criteria.map(function (c) {
      var cur = ratings[c.key] || 0;
      var opts = [1, 2, 3, 4, 5].map(function (n) {
        return '<option value="' + n + '"' + (cur === n ? ' selected' : '') + '>' + n + '</option>';
      }).join('');
      return '<div class="score-row"><span class="score-label">' + esc(c.label) + ' <small>(' + c.weight + ' %)</small></span>' +
        '<select class="score-select" data-criterion="' + esc(c.key) + '">' + opts + '</select></div>';
    }).join('');

    var decision = p.decision;
    var decisionHtml = decision ?
      '<div class="decision-box decision-' + esc(decision.status) + '">' +
        '<strong>Entscheidung: ' + esc(STATUS_LABELS[decision.status] || decision.status) + '</strong>' +
        (decision.deferUntil ? ' bis ' + fmtDate(decision.deferUntil) : '') +
        '<p>' + esc(decision.reason || '') + '</p>' +
        '<small>' + esc(decision.decidedBy || '') + ' · ' + fmtDateTime(decision.decidedAt) + '</small>' +
      '</div>' : '<p style="color:var(--color-text-muted)">Noch keine Entscheidung getroffen.</p>';

    app.innerHTML =
      '<div class="detail-page">' +
        '<a class="back-link" href="#/requests">← Zurück zu Anträgen</a>' +
        '<div class="detail-header"><h1>' + esc(p.title) + '</h1>' +
        '<div class="detail-meta">' + typeBadge(p.type) + statusBadge(p.status) + '</div></div>' +
        '<div class="detail-body"><h2>Business Case</h2>' +
          '<p><strong>Nutzen:</strong> ' + esc(bc.benefit || '–') + '</p>' +
          '<p><strong>Kosten geschätzt:</strong> ' + (bc.costEstimate || 0).toLocaleString('de-DE') + ' €' +
          (bc.durationWeeks ? ' · <strong>Dauer:</strong> ' + bc.durationWeeks + ' Wochen' : '') + '</p>' +
          (bc.risks && bc.risks.length ? '<p><strong>Risiken:</strong></p><ul>' + bc.risks.map(function (r) { return '<li>' + esc(r) + '</li>'; }).join('') + '</ul>' : '') +
          (bc.alternatives && bc.alternatives.length ? '<p><strong>Alternativen:</strong></p><ul>' + bc.alternatives.map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('') + '</ul>' : '') +
          '<p><strong>Organisationsziele:</strong> ' + esc(goalTitles(p.goalIds) || '–') + '</p>' +
        '</div>' +
        '<div class="detail-body" style="margin-top:24px"><h2>Bewertung (Scoring)</h2>' +
          '<div id="score-box">' + scoreRows + '</div>' +
          '<p style="margin-top:12px">Gewichteter Gesamtscore: <strong id="score-total">' + (p.score && p.score.total != null ? p.score.total : '–') + '</strong> / 5</p>' +
          (isLoggedIn() ? '<button class="btn btn-primary" id="btn-save-score" style="margin-top:8px">Bewertung speichern</button>' : '') +
        '</div>' +
        '<div class="detail-body" style="margin-top:24px"><h2>Entscheidung</h2>' + decisionHtml +
          (isLoggedIn() && p.status === 'submitted' ? '<div class="form-actions">' +
            '<button class="btn btn-primary" id="btn-approve">Bewilligen</button>' +
            '<button class="btn btn-secondary" id="btn-defer">Zurückstellen</button>' +
            '<button class="btn btn-danger" id="btn-reject">Ablehnen</button>' +
          '</div>' +
          '<div class="form-group" id="decision-reason-box" style="margin-top:12px;display:none">' +
            '<label for="decision-reason">Begründung *</label>' +
            '<textarea id="decision-reason" placeholder="Begründung der Entscheidung…"></textarea>' +
            '<div class="form-group" id="defer-date-box" style="display:none;margin-top:8px"><label for="defer-until">Wiedervorlage am</label>' +
            '<input type="date" id="defer-until"></div>' +
          '</div>' : '') +
        '</div>' +
      '</div>';

    document.querySelectorAll('.score-select').forEach(function (sel) {
      sel.addEventListener('change', function () {
        var r = {};
        document.querySelectorAll('.score-select').forEach(function (s) { r[s.getAttribute('data-criterion')] = parseInt(s.value, 10); });
        document.getElementById('score-total').textContent = calcScore(r);
      });
    });

    var saveScore = document.getElementById('btn-save-score');
    if (saveScore) saveScore.addEventListener('click', function () {
      var r = {};
      document.querySelectorAll('.score-select').forEach(function (s) { r[s.getAttribute('data-criterion')] = parseInt(s.value, 10); });
      p.score = { ratings: r, total: calcScore(r) };
      p.updatedAt = new Date().toISOString();
      var idx = projects.findIndex(function (x) { return x.id === id; });
      if (idx >= 0) projects[idx] = p;
      logActivity('updated', id, p.title + ' (Scoring)');
      persistProjects('feat: score project "' + p.title + '"');
      toast('Bewertung gespeichert: ' + calcScore(r) + ' / 5', 'success');
    });

    function doDecision(status) {
      var reason = document.getElementById('decision-reason');
      if (!reason || !reason.value.trim()) {
        toast('Begründung ist erforderlich.', 'error');
        if (reason) reason.focus();
        return;
      }
      p.decision = {
        status: status,
        reason: reason.value.trim(),
        decidedBy: 'Bewilligungsgremium',
        decidedAt: new Date().toISOString(),
        deferUntil: status === 'deferred' ? (document.getElementById('defer-until').value || null) : null
      };
      p.status = status === 'approved' ? 'approved' : status;
      p.updatedAt = new Date().toISOString();
      var idx = projects.findIndex(function (x) { return x.id === id; });
      if (idx >= 0) projects[idx] = p;
      logActivity('updated', id, p.title + ' → ' + statusBadge(status).replace(/<[^>]+>/g, ''));
      persistProjects('feat: decision "' + status + '" for project "' + p.title + '"');
      location.hash = '#/requests';
    }

    ['approve', 'defer', 'reject'].forEach(function (action) {
      var btn = document.getElementById('btn-' + action);
      if (!btn) return;
      btn.addEventListener('click', function () {
        var box = document.getElementById('decision-reason-box');
        box.style.display = 'block';
        document.getElementById('defer-date-box').style.display = action === 'defer' ? 'block' : 'none';
        btn.style.display = 'none';
        document.getElementById('btn-approve').style.display = action === 'approve' ? 'none' : '';
        document.getElementById('btn-defer').style.display = action === 'defer' ? 'none' : '';
        document.getElementById('btn-reject').style.display = action === 'reject' ? 'none' : '';
        var confirmBtn = document.createElement('button');
        confirmBtn.className = 'btn ' + (action === 'approve' ? 'btn-primary' : action === 'reject' ? 'btn-danger' : 'btn-secondary');
        confirmBtn.textContent = 'Entscheidung bestätigen';
        confirmBtn.id = 'btn-confirm-decision';
        btn.parentNode.appendChild(confirmBtn);
        confirmBtn.addEventListener('click', function () {
          doDecision(action === 'approve' ? 'approved' : action);
        });
      });
    });
  }

export function viewSponsor() {
    var mine = projects.filter(function (p) {
      return p.status === 'active' || p.status === 'planning' || p.status === 'paused';
    });
    var cards = mine.map(function (p) {
      var ms = p.milestones || [];
      var msDone = ms.filter(function (m) { return m.done; }).length;
      var msPct = ms.length ? Math.round(msDone / ms.length * 100) : 0;
      var budgetDev = p.budget ? Math.round((p.costActual || 0) / p.budget * 100) : null;
      var openEsc = (p.escalations || []).filter(function (e) { return e.status === 'open'; }).length;
      return '<a class="project-card" href="#/projects/' + esc(p.id) + '">' +
        '<h3>' + esc(p.title) + ' ' + ragBadge(p.rag) + '</h3>' +
        '<div class="proj-desc">' + statusBadge(p.status) + '</div>' +
        '<div style="font-size:0.82rem;color:var(--color-text-muted)">Meilensteine: ' + msDone + '/' + ms.length + ' (' + msPct + ' %)' +
        '<div class="bar-track" style="height:6px;margin-top:4px"><div class="bar-fill" style="width:' + msPct + '%;background:var(--color-primary)"></div></div></div>' +
        (budgetDev != null ? '<div style="font-size:0.82rem;color:var(--color-text-muted)">Budget: ' + budgetDev + ' % verbraucht</div>' : '') +
        (openEsc ? '<div style="font-size:0.82rem;color:var(--color-danger);font-weight:600">⚠ ' + openEsc + ' offene Eskalation(en)</div>' : '') +
      '</a>';
    }).join('');

    var ragCounts = { red: 0, amber: 0, green: 0 };
    mine.forEach(function (p) { if (p.rag) ragCounts[p.rag]++; });

    app.innerHTML =
      '<div class="sponsor-page"><h1>Auftraggeber-Cockpit</h1>' +
      '<div class="stat-grid">' +
        '<div class="stat-card"><div class="stat-value" style="color:var(--color-success)">' + ragCounts.green + '</div><div class="stat-label">Grün</div></div>' +
        '<div class="stat-card"><div class="stat-value" style="color:var(--color-warning)">' + ragCounts.amber + '</div><div class="stat-label">Gelb</div></div>' +
        '<div class="stat-card"><div class="stat-value" style="color:var(--color-danger)">' + ragCounts.red + '</div><div class="stat-label">Rot</div></div>' +
      '</div>' +
      (cards ? '<div class="project-grid">' + cards + '</div>' : '<div class="empty-state">Keine laufenden Projekte.</div>') +
      '</div>';
  }

export function viewMilestones() {
    var all = [];
    projects.forEach(function (p) {
      (p.milestones || []).forEach(function (m) {
        all.push({ project: p, m: m });
      });
    });
    all.sort(function (a, b) { return new Date(a.m.dueDate || '9999') - new Date(b.m.dueDate || '9999'); });
    var today = new Date().toISOString().slice(0, 10);
    var rows = all.map(function (x) {
      var overdue = !x.m.done && x.m.dueDate && x.m.dueDate < today;
      return '<tr' + (overdue ? ' style="background:rgba(220,38,38,0.07)"' : '') + '>' +
        '<td><a href="#/projects/' + esc(x.project.id) + '">' + esc(x.project.title) + '</a></td>' +
        '<td>' + esc(x.m.title) + '</td>' +
        '<td>' + fmtDate(x.m.dueDate) + (overdue ? ' <span style="color:var(--color-danger);font-weight:600">überfällig</span>' : '') + '</td>' +
        '<td>' + (x.m.done ? '✅' : '⬜') + '</td></tr>';
    }).join('');

    app.innerHTML = '<div class="milestones-page"><h1>Meilensteine (alle Projekte)</h1>' +
      (rows ? '<table class="data-table"><thead><tr><th>Projekt</th><th>Meilenstein</th><th>Fällig</th><th>Status</th></tr></thead><tbody>' + rows + '</tbody></table>'
            : '<div class="empty-state">Keine Meilensteine definiert.</div>') + '</div>';
  }

export function viewRisks() {
    var all = [];
    projects.forEach(function (p) {
      (p.risks || []).forEach(function (r) { all.push({ project: p, r: r, score: r.probability * r.impact }); });
    });
    all.sort(function (a, b) { return b.score - a.score; });
    var rows = all.map(function (x) {
      var color = x.score >= 15 ? 'var(--color-danger)' : x.score >= 8 ? 'var(--color-warning)' : 'var(--color-success)';
      return '<tr><td><a href="#/projects/' + esc(x.project.id) + '">' + esc(x.project.title) + '</a></td>' +
        '<td>' + esc(x.r.title) + '</td>' +
        '<td>' + x.r.probability + ' × ' + x.r.impact + '</td>' +
        '<td><span class="badge" style="background:' + color + ';color:#fff">' + x.score + '</span></td>' +
        '<td>' + esc(x.r.mitigation || '–') + '</td>' +
        '<td>' + esc(x.r.owner || '–') + '</td></tr>';
    }).join('');

    app.innerHTML = '<div class="risks-page"><h1>Risikoregister (alle Projekte)</h1>' +
      (rows ? '<table class="data-table"><thead><tr><th>Projekt</th><th>Risiko</th><th>P × I</th><th>Score</th><th>Maßnahme</th><th>Owner</th></tr></thead><tbody>' + rows + '</tbody></table>'
            : '<div class="empty-state">Keine Risiken erfasst.</div>') + '</div>';
  }

export function viewResources() {
    var load = {};
    projects.forEach(function (p) {
      if (['active', 'planning'].indexOf(p.status) < 0) return;
      (p.team || []).forEach(function (m) { load[m] = (load[m] || 0) + 1; });
    });
    var rows = Object.keys(load).sort(function (a, b) { return load[b] - load[a]; }).map(function (m) {
      var level = load[m] >= 4 ? 'hoch' : load[m] >= 2 ? 'mittel' : 'niedrig';
      var color = load[m] >= 4 ? 'var(--color-danger)' : load[m] >= 2 ? 'var(--color-warning)' : 'var(--color-success)';
      return '<tr><td>' + esc(m) + '</td><td>' + load[m] + '</td>' +
        '<td><span class="badge" style="background:' + color + ';color:#fff">' + level + '</span></td></tr>';
    }).join('');

    app.innerHTML = '<div class="resources-page"><h1>Ressourcenauslastung</h1>' +
      '<p style="color:var(--color-text-muted);margin-bottom:16px;font-size:0.9rem">Anzahl aktiver/planender Projekte pro Team-Mitglied.</p>' +
      (rows ? '<table class="data-table"><thead><tr><th>Team-Mitglied</th><th>Aktive Projekte</th><th>Auslastung</th></tr></thead><tbody>' + rows + '</tbody></table>'
            : '<div class="empty-state">Keine Daten.</div>') + '</div>';
  }

export function viewQm() {
    var withQ = projects.filter(function (p) { return p.quality; });
    var avgCov = withQ.length ? Math.round(withQ.reduce(function (s, p) { return s + (p.quality.testCoverage || 0); }, 0) / withQ.length) : 0;
    var openDef = projects.reduce(function (s, p) { return s + ((p.quality && p.quality.openDefects) || 0); }, 0);
    var avgReview = withQ.length ? Math.round(withQ.reduce(function (s, p) { return s + (p.quality.reviewScore || 0); }, 0) / withQ.length * 10) / 10 : 0;

    var rows = withQ.map(function (p) {
      return '<tr><td><a href="#/projects/' + esc(p.id) + '">' + esc(p.title) + '</a></td>' +
        '<td>' + (p.quality.testCoverage != null ? p.quality.testCoverage + ' %' : '–') + '</td>' +
        '<td>' + (p.quality.openDefects != null ? p.quality.openDefects : '–') + '</td>' +
        '<td>' + (p.quality.reviewScore != null ? p.quality.reviewScore + ' / 5' : '–') + '</td></tr>';
    }).join('');

    app.innerHTML = '<div class="qm-page"><h1>Qualitätsmanagement</h1>' +
      '<div class="stat-grid">' +
        '<div class="stat-card"><div class="stat-value">' + avgCov + ' %</div><div class="stat-label">Ø Testabdeckung</div></div>' +
        '<div class="stat-card"><div class="stat-value">' + openDef + '</div><div class="stat-label">Offene Defekte gesamt</div></div>' +
        '<div class="stat-card"><div class="stat-value">' + avgReview + ' / 5</div><div class="stat-label">Ø Review-Score</div></div>' +
      '</div>' +
      (rows ? '<table class="data-table"><thead><tr><th>Projekt</th><th>Testabdeckung</th><th>Offene Defekte</th><th>Review-Score</th></tr></thead><tbody>' + rows + '</tbody></table>'
            : '<div class="empty-state">Keine Qualitätsdaten erfasst.</div>') +
      '</div>';
  }

export function viewBudgets() {
    var rows = projects.filter(function (p) { return (p.budgets && p.budgets.length) || p.budget; }).map(function (p) {
      var by = {};
      (p.budgets || []).forEach(function (b) { by[b.year] = b; });
      if (p.budget && !by[new Date().getFullYear()]) by[new Date().getFullYear()] = { year: new Date().getFullYear(), planned: p.budget, actual: p.costActual, forecast: p.costActual };
      var cells = Object.keys(by).sort().map(function (y) {
        var b = by[y];
        var dev = b.planned ? Math.round(((b.forecast != null ? b.forecast : b.actual || 0) / b.planned) * 100) : null;
        var color = dev != null && dev > 110 ? 'var(--color-danger)' : dev != null && dev > 100 ? 'var(--color-warning)' : 'var(--color-success)';
        return '<td>' + y + ': ' + (b.planned || 0).toLocaleString('de-DE') + ' €<br><small style="color:' + color + '">Ist/Forecast: ' + (b.forecast != null ? b.forecast : (b.actual || 0)).toLocaleString('de-DE') + ' € (' + (dev != null ? dev : '–') + ' %)</small></td>';
      }).join('');
      return '<tr><td><a href="#/projects/' + esc(p.id) + '">' + esc(p.title) + '</a></td><td>' + statusBadge(p.status) + '</td>' + cells + '</tr>';
    }).join('');

    app.innerHTML = '<div class="budgets-page"><h1>Budgets</h1>' +
      '<p style="color:var(--color-text-muted);margin-bottom:16px;font-size:0.9rem">Pro Projekt und Jahr: geplant vs. Ist/Forecast. Rot ab &gt;110 %, Gelb ab &gt;100 %.</p>' +
      (rows ? '<table class="data-table"><thead><tr><th>Projekt</th><th>Status</th><th>2026</th><th>2027</th></tr></thead><tbody>' + rows + '</tbody></table>'
            : '<div class="empty-state">Keine Budgets erfasst.</div>') + '</div>';
  }

export function viewCapacity() {
    var rows = persons.map(function (p) {
      var cap = effectiveCapacity(p);
      var alloc = allocationOf(p.id);
      var color = alloc > 100 ? 'var(--color-danger)' : alloc > 90 ? 'var(--color-warning)' : 'var(--color-success)';
      var planned = 0;
      projects.forEach(function (pr) {
        if (pr.status !== 'planning') return;
        (pr.assignments || []).forEach(function (a) { if (a.personId === p.id) planned += (a.allocationPct || 0); });
      });
      return '<tr><td><a href="#/persons/' + esc(p.id) + '">' + esc(p.name) + '</a></td>' +
        '<td>' + esc(p.role) + '</td>' +
        '<td>' + cap + ' h</td>' +
        '<td><div class="bar-track" style="height:18px"><div class="bar-fill" style="width:' + Math.min(100, alloc) + '%;background:' + color + '"></div></div></td>' +
        '<td><span class="badge" style="background:' + color + ';color:#fff">' + alloc + ' %</span></td>' +
        '<td>' + (planned ? '+' + planned + ' %' : '–') + '</td></tr>';
    }).join('');

    app.innerHTML = '<div class="capacity-page"><h1>Kapazitätsplanung</h1>' +
      '<p style="color:var(--color-text-muted);margin-bottom:16px;font-size:0.9rem">Auslastung = Σ Allokation aktiver/planender Projekte. Rot &gt;100 % (überbucht), Gelb &gt;90 %.</p>' +
      (rows ? '<table class="data-table"><thead><tr><th>Person</th><th>Rolle</th><th>Kapazität</th><th>Auslastung</th><th>%</th><th>Prognose (Planung)</th></tr></thead><tbody>' + rows + '</tbody></table>'
            : '<div class="empty-state">Keine Personen erfasst.</div>') + '</div>';
  }

export function viewPairwise() {
    var candidates = projects.filter(function (p) { return ['submitted', 'planning', 'active'].indexOf(p.status) >= 0; });
    var prefs = {};
    function key(a, b) { return a < b ? a + '|' + b : b + '|' + a; }

    function render() {
      var wins = {};
      Object.keys(prefs).forEach(function (k) {
        if (prefs[k] === 'a') { var p = k.split('|'); wins[p[0]] = (wins[p[0]] || 0) + 1; wins[p[1]] = wins[p[1]] || 0; }
        else if (prefs[k] === 'b') { var q = k.split('|'); wins[q[1]] = (wins[q[1]] || 0) + 1; wins[q[0]] = wins[q[0]] || 0; }
      });
      var ranked = candidates.slice().sort(function (a, b) { return (wins[b.id] || 0) - (wins[a.id] || 0); });

      var pairs = [];
      for (var i = 0; i < candidates.length; i++)
        for (var j = i + 1; j < candidates.length; j++)
          pairs.push([candidates[i], candidates[j]]);

      var pairHtml = pairs.map(function (pr) {
        var k = key(pr[0].id, pr[1].id);
        var cur = prefs[k];
        return '<div class="pair-row">' +
          '<button class="btn btn-secondary pair-btn' + (cur === 'a' ? ' selected' : '') + '" data-k="' + k + '" data-v="a">' + esc(pr[0].title) + '</button>' +
          '<span style="color:var(--color-text-muted);font-size:0.8rem">vs.</span>' +
          '<button class="btn btn-secondary pair-btn' + (cur === 'b' ? ' selected' : '') + '" data-k="' + k + '" data-v="b">' + esc(pr[1].title) + '</button>' +
          (cur === 'equal' ? '<span class="badge badge-tech">gleich</span>' : '') +
        '</div>';
      }).join('');

      var rankHtml = ranked.map(function (p, i) {
        return '<tr><td>' + (i + 1) + '.</td><td><a href="#/projects/' + esc(p.id) + '">' + esc(p.title) + '</a></td>' +
          '<td>' + (wins[p.id] || 0) + ' Siege</td></tr>';
      }).join('');

      /* Zyklus-Erkennung */
      var cycle = false;
      for (var a = 0; a < candidates.length && !cycle; a++)
        for (var b = 0; b < candidates.length && !cycle; b++)
          for (var c = 0; c < candidates.length && !cycle; c++) {
            if (a === b || b === c || a === c) continue;
            var A = candidates[a].id, B = candidates[b].id, C = candidates[c].id;
            if (prefs[key(A, B)] === 'a' && prefs[key(B, C)] === 'b' && prefs[key(A, C)] === 'b') cycle = true;
          }

      app.innerHTML =
        '<div class="pairwise-page"><h1>Paarweiser Vergleich</h1>' +
        (cycle ? '<div class="empty-state" style="background:rgba(220,38,38,0.1);color:var(--color-danger);font-weight:600">⚠ Inkonsistenz erkannt: zyklische Präferenz (A>B>C>A). Bitte Präferenzen prüfen.</div>' : '') +
        '<div class="detail-section-grid" style="margin-bottom:24px"><div class="detail-body"><h2>Rangfolge (aggregiert)</h2>' +
          (rankHtml ? '<table class="data-table"><thead><tr><th>Rang</th><th>Projekt</th><th>Siege</th></tr></thead><tbody>' + rankHtml + '</tbody></table>' : '<p>Keine Projekte zum Vergleichen.</p>') +
        '</div></div>' +
        '<div class="detail-body"><h2>Vergleiche (' + pairs.length + ' Paare)</h2>' + (pairHtml || '<p>Keine Paare.</p>') + '</div></div>';

      app.querySelectorAll('.pair-btn').forEach(function (btn) {
        btn.addEventListener('click', function () {
          prefs[btn.getAttribute('data-k')] = btn.getAttribute('data-v');
          render();
        });
      });
    }
    render();
  }
