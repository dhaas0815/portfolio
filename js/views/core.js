/* Auto-split from app.js – Modul: js/views/core.js */
import { activity, app, departments, goals, knowledge, persons, programs, projects } from '../store.js';
import { ACTION_LABELS, RAG_LABELS, STATUS_COLORS, STATUS_LABELS, TYPE_LABELS } from '../constants.js';
import { deptName, esc, fmtDate, fmtDateTime, goalTitles, md, personName, riskMatrixHtml, statusBadge, toast, typeBadge, uid, validateProject } from '../helpers.js';
import { t } from '../i18n.js';
import { canWrite, isLoggedIn, updateAuthUI } from '../auth.js';
import { logActivity, persistData, persistKnowledge } from '../api.js';
import { route } from '../router.js';

export function viewDashboard() {
    var total = projects.length;
    var byStatus = {};
    var byType = {};
    projects.forEach(function (p) {
      byStatus[p.status] = (byStatus[p.status] || 0) + 1;
      byType[p.type] = (byType[p.type] || 0) + 1;
    });
    var maxStatus = Math.max(1, ...Object.values(byStatus));

    var statusBars = Object.keys(STATUS_LABELS).map(function (s) {
      var count = byStatus[s] || 0;
      var pct = (count / maxStatus) * 100;
      return '<div class="bar-row">' +
        '<span class="bar-label">' + esc(STATUS_LABELS[s]) + '</span>' +
        '<div class="bar-track"><div class="bar-fill" style="width:' + pct + '%;background:' + (STATUS_COLORS[s] || '#999') + '"></div></div>' +
        '<span class="bar-count">' + count + '</span></div>';
    }).join('');

    var recent = projects.slice()
      .sort(function (a, b) { return new Date(b.updatedAt) - new Date(a.updatedAt); })
      .slice(0, 5)
      .map(function (p) {
        return '<li><a href="#/projects/' + esc(p.id) + '">' + esc(p.title) + '</a>' +
          '<span class="recent-date">' + fmtDate(p.updatedAt) + '</span></li>';
      }).join('');

    var allTags = {};
    projects.forEach(function (p) {
      (p.tags || []).forEach(function (t) { allTags[t] = (allTags[t] || 0) + 1; });
    });
    var goalCoverage = goals.map(function (g) {
      var linked = projects.filter(function (p) { return (p.goalIds || []).indexOf(g.id) >= 0; }).length;
      return '<div class="bar-row"><span class="bar-label" style="width:160px">' + esc(g.title.length > 22 ? g.title.slice(0, 22) + '…' : g.title) + '</span>' +
        '<div class="bar-track"><div class="bar-fill" style="width:' + (total ? linked / total * 100 : 0) + '%;background:var(--color-accent)"></div></div>' +
        '<span class="bar-count">' + linked + '</span></div>';
    }).join('');

    var ragCounts = { red: 0, amber: 0, green: 0 };
    projects.forEach(function (p) { if (p.rag) ragCounts[p.rag]++; });

    var latestKb = knowledge.slice().sort(function (a, b) {
      return new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt);
    }).slice(0, 3).map(function (k) {
      return '<li><a href="#/knowledge/' + esc(k.id) + '">' + esc(k.title) + '</a><span class="recent-date">' + esc(k.category) + '</span></li>';
    }).join('');

    var tagCloud = Object.keys(allTags).sort(function (a, b) { return allTags[b] - allTags[a]; }).map(function (t) {
      var size = allTags[t] > 3 ? '1.05rem' : allTags[t] > 1 ? '0.92rem' : '0.82rem';
      return '<a class="tag-chip" style="font-size:' + size + '" href="#/projects?tag=' + encodeURIComponent(t) + '">' +
        esc(t) + ' (' + allTags[t] + ')</a>';
    }).join('');

    var recentActivity = activity.slice(0, 5).map(function (a) {
      return '<li><span class="activity-badge small" style="background:' +
        (a.action === 'created' ? 'var(--color-success)' : a.action === 'deleted' ? 'var(--color-danger)' : 'var(--color-primary)') +
        '">' + esc(ACTION_LABELS[a.action] || a.action) + '</span> ' +
        '<a href="#/projects/' + esc(a.projectId) + '">' + esc(a.projectTitle) + '</a>' +
        '<span class="recent-date">' + fmtDateTime(a.timestamp) + '</span></li>';
    }).join('');

    var typeCards = Object.keys(TYPE_LABELS).map(function (t) {
      var count = byType[t] || 0;
      if (count === 0) return '';
      return '<div class="stat-card clickable" data-type="' + esc(t) + '">' +
        '<div class="stat-value">' + count + '</div>' +
        '<div class="stat-label">' + esc(TYPE_LABELS[t]) + '</div></div>';
    }).join('');

    app.innerHTML =
      '<div class="dashboard">' +
        '<h1>Dashboard</h1>' +
        '<div class="stat-grid">' +
          '<div class="stat-card"><div class="stat-value">' + total + '</div><div class="stat-label">Projekte gesamt</div></div>' +
          '<div class="stat-card clickable" data-status="active"><div class="stat-value">' + (byStatus.active || 0) + '</div><div class="stat-label">Aktiv</div></div>' +
          '<div class="stat-card clickable" data-status="planning"><div class="stat-value">' + (byStatus.planning || 0) + '</div><div class="stat-label">In Planung</div></div>' +
          '<div class="stat-card clickable" data-status="done"><div class="stat-value">' + (byStatus.done || 0) + '</div><div class="stat-label">Abgeschlossen</div></div>' +
        '</div>' +
        '<div class="stat-grid">' + typeCards + '</div>' +
        '<div class="chart-section"><h2>Status-Verteilung</h2>' + (statusBars || '<p>Keine Projekte vorhanden.</p>') + '</div>' +
        '<div class="stat-grid" style="margin-bottom:24px">' +
          '<div class="stat-card clickable" data-nav="sponsor"><div class="stat-value" style="color:var(--color-success)">' + ragCounts.green + '</div><div class="stat-label">RAG Grün</div></div>' +
          '<div class="stat-card clickable" data-nav="sponsor"><div class="stat-value" style="color:var(--color-warning)">' + ragCounts.amber + '</div><div class="stat-label">RAG Gelb</div></div>' +
          '<div class="stat-card clickable" data-nav="sponsor"><div class="stat-value" style="color:var(--color-danger)">' + ragCounts.red + '</div><div class="stat-label">RAG Rot</div></div>' +
          '<div class="stat-card clickable" data-nav="requests"><div class="stat-value">' + projects.filter(function (p) { return p.status === 'submitted'; }).length + '</div><div class="stat-label">Offene Anträge</div></div>' +
          '<div class="stat-card clickable" data-nav="programs"><div class="stat-value">' + programs.length + '</div><div class="stat-label">Programme</div></div>' +
          '<div class="stat-card clickable" data-nav="goals"><div class="stat-value">' + goals.length + '</div><div class="stat-label">Organisationsziele</div></div>' +
        '</div>' +
        (goalCoverage ? '<div class="chart-section"><h2>Ziel-Abdeckung (Projekte pro Organisationsziel)</h2>' + goalCoverage + '</div>' : '') +
        (tagCloud ? '<div class="chart-section"><h2>Tags</h2><div class="tag-cloud">' + tagCloud + '</div></div>' : '') +
        (latestKb ? '<div class="recent-section"><h2><a href="#/knowledge" style="color:inherit;text-decoration:none">Wissensbasis – neueste Artikel</a></h2><ul class="recent-list">' + latestKb + '</ul></div>' : '') +
        '<div class="recent-section"><h2>Zuletzt aktualisiert</h2><ul class="recent-list">' + (recent || '<li>Keine Projekte vorhanden.</li>') + '</ul></div>' +
        '<div class="recent-section"><h2><a href="#/activity" style="color:inherit;text-decoration:none">Aktivitäten</a></h2><ul class="recent-list">' + (recentActivity || '<li>Keine Aktivitäten.</li>') + '</ul></div>' +
      '</div>';

    app.querySelectorAll('.stat-card.clickable').forEach(function (card) {
      card.addEventListener('click', function () {
        var st = card.getAttribute('data-status');
        var tp = card.getAttribute('data-type');
        var nav = card.getAttribute('data-nav');
        if (st) location.hash = '#/projects?status=' + st;
        else if (tp) location.hash = '#/projects?type=' + tp;
        else if (nav) location.hash = '#/' + nav;
      });
    });
  }

export function viewProjects(query) {
    var params = new URLSearchParams(query || '');
    var search = (params.get('q') || '').toLowerCase();
    var filterStatus = params.get('status') || '';
    var filterType = params.get('type') || '';
    var filterTeam = params.get('team') || '';
    var filterTag = params.get('tag') || '';
    var sort = params.get('sort') || 'updated';

    var allTeams = [];
    var allTags = [];
    projects.forEach(function (p) {
      (p.team || []).forEach(function (m) { if (allTeams.indexOf(m) < 0) allTeams.push(m); });
      (p.tags || []).forEach(function (t) { if (allTags.indexOf(t) < 0) allTags.push(t); });
    });

    var filtered = projects.filter(function (p) {
      if (filterStatus && p.status !== filterStatus) return false;
      if (filterType && p.type !== filterType) return false;
      if (filterTeam && (p.team || []).indexOf(filterTeam) < 0) return false;
      if (filterTag && (p.tags || []).map(function (t) { return t.toLowerCase(); }).indexOf(filterTag.toLowerCase()) < 0) return false;
      if (search) {
        var hay = (p.title + ' ' + p.description + ' ' + (p.techStack || []).join(' ')).toLowerCase();
        if (hay.indexOf(search) < 0) return false;
      }
      return true;
    });

    var sortFns = {
      updated: function (a, b) { return new Date(b.updatedAt) - new Date(a.updatedAt); },
      title: function (a, b) { return a.title.localeCompare(b.title); },
      status: function (a, b) { return a.status.localeCompare(b.status); }
    };
    filtered.sort(sortFns[sort] || sortFns.updated);

    var cards = filtered.map(function (p) {
      var techBadges = (p.techStack || []).map(function (t) {
        return '<span class="badge badge-tech">' + esc(t) + '</span>';
      }).join('');
      var tagBadges = (p.tags || []).map(function (t) {
        return '<span class="badge badge-tag">' + esc(t) + '</span>';
      }).join('');
      return '<a class="project-card" href="#/projects/' + esc(p.id) + '">' +
        '<h3>' + esc(p.title) + '</h3>' +
        '<div class="proj-desc">' + md(p.description).replace(/<[^>]+>/g, '') + '</div>' +
        '<div class="card-badges">' + typeBadge(p.type) + statusBadge(p.status) + tagBadges + techBadges + '</div>' +
      '</a>';
    }).join('');

    app.innerHTML =
      '<div class="projects-page">' +
        '<h1>Projekte</h1>' +
        '<div class="filter-bar">' +
          '<input type="search" class="search-input" id="f-search" placeholder="Suchen…" value="' + esc(params.get('q') || '') + '">' +
          '<select class="filter-select" id="f-status"><option value="">Alle Status</option>' +
            Object.keys(STATUS_LABELS).map(function (s) {
              return '<option value="' + s + '"' + (filterStatus === s ? ' selected' : '') + '>' + STATUS_LABELS[s] + '</option>';
            }).join('') +
          '</select>' +
          '<select class="filter-select" id="f-type"><option value="">Alle Typen</option>' +
            Object.keys(TYPE_LABELS).map(function (t) {
              return '<option value="' + t + '"' + (filterType === t ? ' selected' : '') + '>' + TYPE_LABELS[t] + '</option>';
            }).join('') +
          '</select>' +
          '<select class="filter-select" id="f-team"><option value="">Alle Team</option>' +
            allTeams.map(function (m) {
              return '<option value="' + esc(m) + '"' + (filterTeam === m ? ' selected' : '') + '>' + esc(m) + '</option>';
            }).join('') +
          '</select>' +
          '<select class="filter-select" id="f-tag"><option value="">Alle Tags</option>' +
            allTags.map(function (t) {
              return '<option value="' + esc(t) + '"' + (filterTag.toLowerCase() === t.toLowerCase() ? ' selected' : '') + '>' + esc(t) + '</option>';
            }).join('') +
          '</select>' +
          '<select class="filter-select" id="f-sort">' +
            '<option value="updated"' + (sort === 'updated' ? ' selected' : '') + '>Zuletzt bearbeitet</option>' +
            '<option value="title"' + (sort === 'title' ? ' selected' : '') + '>Titel</option>' +
            '<option value="status"' + (sort === 'status' ? ' selected' : '') + '>Status</option>' +
          '</select>' +
        '</div>' +
        (cards ? '<div class="project-grid">' + cards + '</div>'
              : '<div class="empty-state">Keine Projekte gefunden. <a href="#/new">Neues Projekt anlegen</a></div>') +
      '</div>';

    var searchInput = document.getElementById('f-search');
    var debounce;
    function currentQuery() {
      var p = new URLSearchParams();
      if (searchInput.value) p.set('q', searchInput.value);
      ['status', 'type', 'team', 'tag', 'sort'].forEach(function (k) {
        var el = document.getElementById('f-' + k);
        if (el && el.value && (k !== 'sort' || el.value !== 'updated')) p.set(k, el.value);
      });
      return p.toString();
    }
    searchInput.addEventListener('input', function () {
      clearTimeout(debounce);
      debounce = setTimeout(function () {
        var q = currentQuery();
        location.hash = '#/projects' + (q ? '?' + q : '');
      }, 300);
    });
    ['f-status', 'f-type', 'f-team', 'f-tag', 'f-sort'].forEach(function (id) {
      document.getElementById(id).addEventListener('change', function () {
        var q = currentQuery();
        location.hash = '#/projects' + (q ? '?' + q : '');
      });
    });
  }

export function viewDetail(id) {
    var p = projects.find(function (x) { return x.id === id; });
    if (!p) {
      app.innerHTML = '<div class="empty-state">Projekt nicht gefunden. <a href="#/projects">Zurück zur Liste</a></div>';
      return;
    }
    var links = (p.links || []).map(function (l) {
      return '<li><a href="' + esc(l.url) + '" target="_blank" rel="noopener">' + esc(l.label) + '</a></li>';
    }).join('');
    var team = (p.team || []).map(function (m) {
      return '<span class="badge badge-tech">' + esc(m) + '</span>';
    }).join(' ');
    var tech = (p.techStack || []).map(function (t) {
      return '<span class="badge badge-tech">' + esc(t) + '</span>';
    }).join(' ');
    var tags = (p.tags || []).map(function (t) {
      return '<a class="badge badge-tag" href="#/projects?tag=' + encodeURIComponent(t) + '" style="text-decoration:none">' + esc(t) + '</a>';
    }).join(' ');
    var attachments = (p.attachments || []).map(function (a) {
      var isImg = /^data:image\//.test(a.url) || /\.(png|jpe?g|gif|webp|svg)$/i.test(a.url);
      if (isImg) {
        return '<a class="attachment-item" href="' + esc(a.url) + '" target="_blank" rel="noopener">' +
          '<img src="' + esc(a.url) + '" alt="' + esc(a.label) + '" loading="lazy">' +
          '<span>' + esc(a.label) + '</span></a>';
      }
      return '<a class="attachment-item" href="' + esc(a.url) + '" target="_blank" rel="noopener">' +
        '<span style="padding:24px 10px;display:block;text-align:center">📎 ' + esc(a.label) + '</span></a>';
    }).join('');
    var notes = (p.notes || []).slice().sort(function (a, b) { return new Date(b.createdAt) - new Date(a.createdAt); }).map(function (n) {
      return '<li class="note-item"><div class="note-text">' + md(n.text) + '</div>' +
        '<div class="note-meta">' + esc(n.author || '–') + ' · ' + fmtDateTime(n.createdAt) + '</div></li>';
    }).join('');

    var projActivity = activity.filter(function (a) { return a.projectId === id; }).slice(0, 5).map(function (a) {
      return '<li class="activity-item">' +
        '<span class="activity-badge small" style="background:' +
        (a.action === 'created' ? 'var(--color-success)' : a.action === 'deleted' ? 'var(--color-danger)' : 'var(--color-primary)') +
        '">' + esc(ACTION_LABELS[a.action] || a.action) + '</span>' +
        '<span class="activity-date">' + fmtDateTime(a.timestamp) + '</span></li>';
    }).join('');

    app.innerHTML =
      '<div class="detail-page">' +
        '<a class="back-link" href="#/projects">&larr; Zurück zur Liste</a>' +
        '<div class="detail-header">' +
          '<h1>' + esc(p.title) + ' ' + ampel(p.rag, 16) + '</h1>' +
          '<div class="detail-meta">' + typeBadge(p.type) + statusBadge(p.status) + tags +
            (p.goalIds && p.goalIds.length ? '<span class="badge badge-type">🎯 ' + esc(goalTitles(p.goalIds)) + '</span>' : '') +
            (p.programId && programs.find(function (pr) { return pr.id === p.programId; }) ? '<a class="badge badge-type" style="text-decoration:none" href="#/programs/' + esc(p.programId) + '">Programm: ' + esc(programs.find(function (pr) { return pr.id === p.programId; }).title) + '</a>' : '') +
          '</div>' +
        '</div>' +
        '<div class="detail-body"><h2>Beschreibung</h2><p>' + md(p.description) + '</p></div>' +
        '<div class="detail-section-grid">' +
          '<div class="detail-info-card"><div class="info-label">Tech-Stack</div><div class="info-value">' + (tech || '–') + '</div></div>' +
          '<div class="detail-info-card"><div class="info-label">Team</div><div class="info-value">' + (team || '–') + '</div></div>' +
          '<div class="detail-info-card"><div class="info-label">Start</div><div class="info-value">' + fmtDate(p.startDate) + '</div></div>' +
          '<div class="detail-info-card"><div class="info-label">Ende</div><div class="info-value">' + fmtDate(p.endDate) + '</div></div>' +
          '<div class="detail-info-card"><div class="info-label">Auftraggeber</div><div class="info-value">' + esc(p.sponsor || '–') + '</div></div>' +
          '<div class="detail-info-card"><div class="info-label">Projektleiter</div><div class="info-value">' + (p.projectLeadId ? '<a href="#/persons/' + esc(p.projectLeadId) + '">' + esc(personName(p.projectLeadId)) + '</a>' : '–') + '</div></div>' +
          '<div class="detail-info-card"><div class="info-label">Betroffene Bereiche</div><div class="info-value">' + ((p.affectedAreas || []).map(function (d) { return esc(deptName(d)); }).join(', ') || '–') + '</div></div>' +
          '<div class="detail-info-card"><div class="info-label">RAG-Vorschlag</div><div class="info-value">' + ampel(suggestRag(p), 12) + ' <small style="color:var(--color-text-muted)">' + esc(RAG_LABELS[suggestRag(p)]) + '</small></div></div>' +
          '<div class="detail-info-card"><div class="info-label">Budget</div><div class="info-value">' + (p.budget ? p.budget.toLocaleString('de-DE') + ' €' : '–') + '</div></div>' +
          '<div class="detail-info-card"><div class="info-label">Ist-Kosten</div><div class="info-value">' + (p.costActual != null ? p.costActual.toLocaleString('de-DE') + ' €' : '–') + '</div></div>' +
          '<div class="detail-info-card"><div class="info-label">Score</div><div class="info-value">' + (p.score && p.score.total != null ? p.score.total + ' / 5' : '–') + '</div></div>' +
        '</div>' +
        (p.milestones && p.milestones.length ? '<div class="detail-body" style="margin-top:24px"><h2>Meilensteine</h2><ul class="note-list">' +
          p.milestones.map(function (m) {
            return '<li class="note-item">' + (m.done ? '✅' : '⬜') + ' <strong>' + esc(m.title) + '</strong>' +
              (m.dueDate ? ' <span style="color:var(--color-text-muted);font-size:0.8rem">· ' + fmtDate(m.dueDate) + '</span>' : '') + '</li>';
          }).join('') + '</ul></div>' : '') +
        (p.risks && p.risks.length ? '<div class="detail-body" style="margin-top:24px"><h2>Risiken</h2><ul class="note-list">' +
          p.risks.map(function (r) {
            var score = r.probability * r.impact;
            var color = score >= 15 ? 'var(--color-danger)' : score >= 8 ? 'var(--color-warning)' : 'var(--color-success)';
            return '<li class="note-item"><span class="badge" style="background:' + color + ';color:#fff">' + score + '</span> <strong>' + esc(r.title) + '</strong>' +
              (r.mitigation ? '<br><small style="color:var(--color-text-muted)">Maßnahme: ' + esc(r.mitigation) + '</small>' : '') + '</li>';
          }).join('') + '</ul></div>' : '') +
        (p.escalations && p.escalations.length ? '<div class="detail-body" style="margin-top:24px"><h2>Eskalationen</h2><ul class="note-list">' +
          p.escalations.map(function (e) {
            return '<li class="note-item"><span class="badge" style="background:' + (e.status === 'open' ? 'var(--color-danger)' : 'var(--color-success)') + ';color:#fff">L' + e.level + ' ' + esc(e.status) + '</span> <strong>' + esc(e.title) + '</strong></li>';
          }).join('') + '</ul></div>' : '') +
        (p.quality ? '<div class="detail-body" style="margin-top:24px"><h2>Qualität</h2><p style="font-size:0.9rem">Testabdeckung: ' + (p.quality.testCoverage != null ? p.quality.testCoverage + ' %' : '–') +
          ' · Offene Defekte: ' + (p.quality.openDefects != null ? p.quality.openDefects : '–') +
          ' · Review-Score: ' + (p.quality.reviewScore != null ? p.quality.reviewScore + ' / 5' : '–') + '</p></div>' : '') +
        (p.istStand || p.zielstellung ? '<div class="detail-body" style="margin-top:24px"><h2>Ist-Stand & Zielstellung</h2>' +
          '<p><strong>Ist-Stand:</strong> ' + esc(p.istStand || '–') + '</p>' +
          '<p><strong>Zielstellung:</strong> ' + esc(p.zielstellung || '–') + (p.zielTermin ? ' <em>(Zieltermin: ' + fmtDate(p.zielTermin) + ')</em>' : '') + '</p>' +
          (p.statusReports && p.statusReports.length ? '<details style="margin-top:10px"><summary style="cursor:pointer;color:var(--color-text-muted);font-size:0.85rem">Verlauf (' + p.statusReports.length + ' Statusberichte)</summary><ul class="note-list" style="margin-top:8px">' +
            p.statusReports.slice().sort(function (a, b) { return new Date(b.createdAt) - new Date(a.createdAt); }).slice(0, 5).map(function (s) {
              return '<li class="note-item"><small style="color:var(--color-text-muted)">' + fmtDateTime(s.createdAt) + ' · ' + esc(s.author || '–') + '</small><br>Ist: ' + esc(s.istStand || '–') + '<br>Ziel: ' + esc(s.zielstellung || '–') + '</li>';
            }).join('') + '</ul></details>' : '') +
        '</div>' : '') +
        (p.budgets && p.budgets.length ? '<div class="detail-body" style="margin-top:24px"><h2>Budgets</h2><table class="data-table"><thead><tr><th>Jahr</th><th>Geplant</th><th>Ist</th><th>Forecast</th></tr></thead><tbody>' +
          p.budgets.map(function (b) {
            var dev = b.planned ? Math.round(((b.forecast != null ? b.forecast : b.actual || 0) / b.planned) * 100) : null;
            return '<tr><td>' + b.year + '</td><td>' + (b.planned || 0).toLocaleString('de-DE') + ' €</td><td>' + (b.actual || 0).toLocaleString('de-DE') + ' €</td><td>' + (b.forecast != null ? b.forecast.toLocaleString('de-DE') + ' €' : '–') + (dev != null ? ' <span style="color:' + (dev > 110 ? 'var(--color-danger)' : dev > 100 ? 'var(--color-warning)' : 'var(--color-success)') + '">(' + dev + ' %)</span>' : '') + '</td></tr>';
          }).join('') + '</tbody></table></div>' : '') +
        (p.risks && p.risks.length ? '<div class="detail-body" style="margin-top:24px"><h2>Risikomatrix</h2>' + riskMatrixHtml(p.risks.map(function (r) { return { project: p, r: r }; })) + '</div>' : '') +
        (p.decision ? '<div class="detail-body" style="margin-top:24px"><h2>Entscheidung</h2><div class="decision-box decision-' + esc(p.decision.status) + '">' +
          '<strong>' + esc(STATUS_LABELS[p.decision.status] || p.decision.status) + '</strong>' +
          (p.decision.deferUntil ? ' bis ' + fmtDate(p.decision.deferUntil) : '') +
          '<p>' + esc(p.decision.reason || '') + '</p>' +
          '<small>' + esc(p.decision.decidedBy || '') + ' · ' + fmtDateTime(p.decision.decidedAt) + '</small></div></div>' : '') +
        (links ? '<div class="detail-body" style="margin-top:24px"><h2>Links</h2><ul>' + links + '</ul></div>' : '') +
        (attachments ? '<div class="detail-body" style="margin-top:24px"><h2>Anhänge</h2><div class="attachment-gallery">' + attachments + '</div></div>' : '') +
        (projActivity ? '<div class="detail-body" style="margin-top:24px"><h2>Letzte Aktivitäten</h2><ul class="activity-list">' + projActivity + '</ul></div>' : '') +
        '<div class="detail-body" style="margin-top:24px"><h2>Notizen</h2>' +
          (notes ? '<ul class="note-list">' + notes + '</ul>' : '<p style="color:var(--color-text-muted)">Noch keine Notizen.</p>') +
          (isLoggedIn() ?
            '<form id="note-form" style="display:flex;gap:8px;margin-top:12px">' +
              '<input type="text" id="note-input" placeholder="Notiz hinzufügen…" aria-label="Notiz" style="flex:1;padding:8px 12px;border:1px solid rgba(0,0,0,0.12);border-radius:8px;background:var(--color-background);color:var(--color-text)">' +
              '<button type="submit" class="btn btn-primary">Hinzufügen</button>' +
            '</form>' : '') +
        '</div>' +
        '<div class="detail-actions">' +
          '<a class="btn btn-primary" data-requires-auth href="#/projects/' + esc(p.id) + '/edit">Bearbeiten</a>' +
          (isLoggedIn() ? '<button class="btn btn-secondary" id="btn-to-wiki">📚 Als Wiki-Artikel veröffentlichen</button>' : '') +
          '<button class="btn btn-danger" data-requires-auth id="btn-delete">Löschen</button>' +
        '</div>' +
      '</div>';

    var delBtn = document.getElementById('btn-delete');
    if (delBtn) delBtn.addEventListener('click', function () {
      if (!canWrite()) return;
      if (confirm('Projekt "' + p.title + '" wirklich löschen?')) {
        setProjects(projects.filter(function (x) { return x.id !== id; }));
        logActivity('deleted', id, p.title);
        persistData('feat: delete project "' + p.title + '"');
        location.hash = '#/projects';
      }
    });

    var wikiBtn = document.getElementById('btn-to-wiki');
    if (wikiBtn) wikiBtn.addEventListener('click', function () {
      var lastNote = (p.notes || []).slice().sort(function (a, b) { return new Date(b.createdAt) - new Date(a.createdAt); })[0];
      knowledge.unshift({
        id: 'kb-' + Date.now().toString(36),
        title: p.title + ' – ' + (lastNote ? lastNote.text.slice(0, 40) : 'Erkenntnis'),
        body: lastNote ? lastNote.text : (p.description || ''),
        category: 'Lesson Learned',
        tags: p.tags || [],
        projectId: p.id,
        author: 'angemeldet',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
      logActivity('updated', p.id, p.title + ' (Wiki-Artikel)');
      persistKnowledge().then(function (ok) { if (ok) toast('Als Wiki-Artikel veröffentlicht.', 'success'); });
    });

    var noteForm = document.getElementById('note-form');
    if (noteForm) noteForm.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!canWrite()) return;
      var input = document.getElementById('note-input');
      var text = input.value.trim();
      if (!text) return;
      p.notes = p.notes || [];
      p.notes.push({ id: 'note-' + Date.now().toString(36), text: text, author: 'angemeldet', createdAt: new Date().toISOString() });
      p.updatedAt = new Date().toISOString();
      var idx = projects.findIndex(function (x) { return x.id === id; });
      if (idx >= 0) projects[idx] = p;
      logActivity('updated', id, p.title);
      persistData('docs: add note to "' + p.title + '"');
      reroute();
    });
    updateAuthUI();
  }

export function viewEditor(id) {
    if (!canWrite()) {
      app.innerHTML = '<div class="empty-state">Schreibzugriff erfordert Anmeldung. <a href="#/dashboard">Zum Dashboard</a></div>';
      return;
    }
    var p = id ? projects.find(function (x) { return x.id === id; }) : null;
    if (id && !p) {
      app.innerHTML = '<div class="empty-state">Projekt nicht gefunden.</div>';
      return;
    }
    p = p || { id: uid(), title: '', description: '', type: 'software', status: 'idea',
      techStack: [], team: [], links: [], startDate: '', endDate: '',
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };

    var teamVal = (p.team || []).join(', ');
    var techVal = (p.techStack || []).join(', ');
    var tagsVal = (p.tags || []).join(', ');
    var linksVal = (p.links || []).map(function (l) { return l.label + ' | ' + l.url; }).join('\n');
    var attVal = (p.attachments || []).filter(function (a) { return a.url.indexOf('data:') !== 0; })
      .map(function (a) { return a.label + ' | ' + a.url; }).join('\n');

    app.innerHTML =
      '<div class="editor-page">' +
        '<h1>' + (id ? 'Projekt bearbeiten' : 'Neues Projekt') + '</h1>' +
        '<form class="editor-form" id="proj-form" novalidate>' +
          '<div class="form-group" id="g-title"><label for="in-title">Titel *</label>' +
            '<input type="text" id="in-title" value="' + esc(p.title) + '" required>' +
            '<div class="error">Titel ist ein Pflichtfeld.</div></div>' +
          '<div class="form-group"><label for="in-desc">Beschreibung (Markdown)</label>' +
            '<textarea id="in-desc">' + esc(p.description) + '</textarea></div>' +
          '<div class="form-row">' +
            '<div class="form-group"><label for="in-type">Typ *</label><select id="in-type">' +
              Object.keys(TYPE_LABELS).map(function (t) {
                return '<option value="' + t + '"' + (p.type === t ? ' selected' : '') + '>' + TYPE_LABELS[t] + '</option>';
              }).join('') + '</select></div>' +
            '<div class="form-group"><label for="in-status">Status *</label><select id="in-status">' +
              Object.keys(STATUS_LABELS).map(function (s) {
                return '<option value="' + s + '"' + (p.status === s ? ' selected' : '') + '>' + STATUS_LABELS[s] + '</option>';
              }).join('') + '</select></div>' +
          '</div>' +
          '<div class="form-group"><label for="in-tech">Tech-Stack (kommagetrennt)</label>' +
            '<input type="text" id="in-tech" value="' + esc(techVal) + '" placeholder="z. B. React, TypeScript, Node.js"></div>' +
          '<div class="form-group"><label for="in-team">Team (kommagetrennt)</label>' +
            '<input type="text" id="in-team" value="' + esc(teamVal) + '" placeholder="z. B. Daniel, Anna"></div>' +
          '<div class="form-group"><label for="in-tags">Tags (kommagetrennt)</label>' +
            '<input type="text" id="in-tags" value="' + esc(tagsVal) + '" placeholder="z. B. ki, kunde-x, open-source"></div>' +
          '<div class="form-group"><label for="in-goals">Organisationsziele</label>' +
            '<select id="in-goals" multiple size="3" style="height:auto">' +
              goals.map(function (g) {
                return '<option value="' + esc(g.id) + '"' + ((p.goalIds || []).indexOf(g.id) >= 0 ? ' selected' : '') + '>' + esc(g.title) + '</option>';
              }).join('') + '</select></div>' +
          '<div class="form-row">' +
            '<div class="form-group"><label for="in-sponsor">Auftraggeber</label>' +
              '<input type="text" id="in-sponsor" value="' + esc(p.sponsor || '') + '"></div>' +
            '<div class="form-group"><label for="in-lead">Projektleiter</label><select id="in-lead"><option value="">–</option>' +
              persons.map(function (ps) {
                return '<option value="' + esc(ps.id) + '"' + (p.projectLeadId === ps.id ? ' selected' : '') + '>' + esc(ps.name) + ' (' + esc(ps.role) + ')</option>';
              }).join('') + '</select></div>' +
          '</div>' +
          '<div class="form-group"><label for="in-areas">Betroffene Bereiche (Mehrfachauswahl)</label>' +
            '<select id="in-areas" multiple size="3" style="height:auto">' +
              departments.map(function (d) {
                return '<option value="' + esc(d.id) + '"' + ((p.affectedAreas || []).indexOf(d.id) >= 0 ? ' selected' : '') + '>' + esc(d.name) + '</option>';
              }).join('') + '</select></div>' +
          '<div class="form-group"><label for="in-assign">Zuordnungen (eine pro Zeile: Person | Rolle | Allokation %)</label>' +
            '<textarea id="in-assign" style="min-height:60px" placeholder="pers-001 | Projektleiter | 40">' +
            esc((p.assignments || []).map(function (a) { return a.personId + ' | ' + a.role + ' | ' + (a.allocationPct || 0); }).join('\n')) + '</textarea></div>' +
          '<div class="form-group"><label for="in-budgets">Budgets (eine pro Zeile: Jahr | geplant | ist | forecast)</label>' +
            '<textarea id="in-budgets" style="min-height:60px" placeholder="2027 | 30000 | 0 | 32000">' +
            esc((p.budgets || []).map(function (b) { return b.year + ' | ' + (b.planned || '') + ' | ' + (b.actual != null ? b.actual : '') + ' | ' + (b.forecast != null ? b.forecast : ''); }).join('\n')) + '</textarea></div>' +
          '<div class="form-group"><label for="in-ist">Ist-Stand (textlich)</label>' +
            '<textarea id="in-ist" style="min-height:60px">' + esc(p.istStand || '') + '</textarea></div>' +
          '<div class="form-row">' +
            '<div class="form-group"><label for="in-ziel">Zielstellung (textlich)</label>' +
              '<textarea id="in-ziel" style="min-height:60px">' + esc(p.zielstellung || '') + '</textarea></div>' +
            '<div class="form-group"><label for="in-zieltermin">Zieltermin</label>' +
              '<input type="date" id="in-zieltermin" value="' + esc(p.zielTermin || '') + '"></div>' +
          '</div>' +
            '<div class="form-group"><label for="in-rag">RAG-Ampel</label><select id="in-rag">' +
              '<option value="">–</option>' +
              ['green', 'amber', 'red'].map(function (r) {
                return '<option value="' + r + '"' + (p.rag === r ? ' selected' : '') + '>' + RAG_LABELS[r] + '</option>';
              }).join('') + '</select></div>' +
          '</div>' +
          '<div class="form-row">' +
            '<div class="form-group"><label for="in-budget">Budget (€)</label>' +
              '<input type="number" id="in-budget" min="0" value="' + (p.budget != null ? p.budget : '') + '"></div>' +
            '<div class="form-group"><label for="in-cost">Ist-Kosten (€)</label>' +
              '<input type="number" id="in-cost" min="0" value="' + (p.costActual != null ? p.costActual : '') + '"></div>' +
          '</div>' +
          '<div class="form-group"><label for="in-bc-benefit">Business Case – Nutzen</label>' +
            '<textarea id="in-bc-benefit" style="min-height:60px">' + esc((p.businessCase && p.businessCase.benefit) || '') + '</textarea></div>' +
          '<div class="form-row">' +
            '<div class="form-group"><label for="in-bc-cost">Business Case – Kostenschätzung (€)</label>' +
              '<input type="number" id="in-bc-cost" min="0" value="' + ((p.businessCase && p.businessCase.costEstimate) || '') + '"></div>' +
            '<div class="form-group"><label for="in-bc-weeks">Business Case – Dauer (Wochen)</label>' +
              '<input type="number" id="in-bc-weeks" min="1" value="' + ((p.businessCase && p.businessCase.durationWeeks) || '') + '"></div>' +
          '</div>' +
          '<div class="form-group"><label for="in-bc-risks">Business Case – Risiken (eine pro Zeile)</label>' +
            '<textarea id="in-bc-risks" style="min-height:60px">' + esc(((p.businessCase && p.businessCase.risks) || []).join('\n')) + '</textarea></div>' +
          '<div class="form-group"><label for="in-milestones">Meilensteine (eine pro Zeile: Titel | Fälligkeitsdatum | done)</label>' +
            '<textarea id="in-milestones" placeholder="Release 1.0 | 2027-01-31 | " style="min-height:70px">' +
            esc((p.milestones || []).map(function (m) { return m.title + ' | ' + (m.dueDate || '') + ' | ' + (m.done ? 'done' : ''); }).join('\n')) + '</textarea></div>' +
          '<div class="form-group"><label for="in-risks">Risiken (eine pro Zeile: Titel | P(1-5) | I(1-5) | Maßnahme | Owner)</label>' +
            '<textarea id="in-risks" style="min-height:70px">' +
            esc((p.risks || []).map(function (r) { return [r.title, r.probability, r.impact, r.mitigation || '', r.owner || ''].join(' | '); }).join('\n')) + '</textarea></div>' +
          '<div class="form-row">' +
            '<div class="form-group"><label for="in-q-cov">Testabdeckung (%)</label>' +
              '<input type="number" id="in-q-cov" min="0" max="100" value="' + ((p.quality && p.quality.testCoverage) != null ? p.quality.testCoverage : '') + '"></div>' +
            '<div class="form-group"><label for="in-q-def">Offene Defekte</label>' +
              '<input type="number" id="in-q-def" min="0" value="' + ((p.quality && p.quality.openDefects) != null ? p.quality.openDefects : '') + '"></div>' +
            '<div class="form-group"><label for="in-q-rev">Review-Score (1-5)</label>' +
              '<input type="number" id="in-q-rev" min="1" max="5" value="' + ((p.quality && p.quality.reviewScore) != null ? p.quality.reviewScore : '') + '"></div>' +
          '</div>' +
          '<div class="form-row">' +
            '<div class="form-group"><label for="in-start">Startdatum</label>' +
              '<input type="date" id="in-start" value="' + esc(p.startDate || '') + '"></div>' +
            '<div class="form-group"><label for="in-end">Enddatum</label>' +
              '<input type="date" id="in-end" value="' + esc(p.endDate || '') + '"></div>' +
          '</div>' +
          '<div class="form-group"><label for="in-links">Links (eine pro Zeile: Label | URL)</label>' +
            '<textarea id="in-links" placeholder="Repository | https://github.com/…">' + esc(linksVal) + '</textarea></div>' +
          '<div class="form-group"><label for="in-att-urls">Anhänge – URLs (eine pro Zeile: Label | URL)</label>' +
            '<textarea id="in-att-urls" placeholder="Screenshot | https://…">' + esc(attVal) + '</textarea></div>' +
          '<div class="form-group"><label for="in-att-files">Anhänge – Bilder hochladen</label>' +
            '<input type="file" id="in-att-files" accept="image/*" multiple>' +
            '<div class="form-hint">Bilder werden als Base64 in projects.json gespeichert (max. ca. 500 KB empfohlen). Bereits vorhandene Base64-Anhänge bleiben erhalten.</div>' +
            '<div id="att-preview" class="attachment-gallery" style="margin-top:10px"></div></div>' +
          '<div class="form-actions">' +
            '<button type="submit" class="btn btn-primary">' + (id ? 'Speichern' : 'Anlegen') + '</button>' +
            '<a class="btn btn-secondary" href="' + (id ? '#/projects/' + esc(id) : '#/projects') + '">Abbrechen</a>' +
          '</div>' +
        '</form>' +
      '</div>';

    var pendingUploads = [];
    var fileInput = document.getElementById('in-att-files');
    fileInput.addEventListener('change', function () {
      Array.prototype.forEach.call(fileInput.files, function (file) {
        if (file.size > 700000) {
          toast('Bild "' + file.name + '" ist zu groß (max. ~700 KB).', 'error');
          return;
        }
        var reader = new FileReader();
        reader.onload = function () {
          pendingUploads.push({ label: file.name, url: reader.result });
          renderUploadPreview();
        };
        reader.readAsDataURL(file);
      });
    });
    function renderUploadPreview() {
      var el = document.getElementById('att-preview');
      if (!el) return;
      el.innerHTML = pendingUploads.map(function (a, i) {
        return '<div class="attachment-item"><img src="' + esc(a.url) + '" alt=""><span>' + esc(a.label) +
          ' <a href="#" data-del-att="' + i + '" style="color:var(--color-danger)">✕</a></span></div>';
      }).join('');
      el.querySelectorAll('[data-del-att]').forEach(function (link) {
        link.addEventListener('click', function (e) {
          e.preventDefault();
          pendingUploads.splice(parseInt(link.getAttribute('data-del-att'), 10), 1);
          renderUploadPreview();
        });
      });
    }

    document.getElementById('proj-form').addEventListener('submit', function (e) {
      e.preventDefault();
      if (!canWrite()) return;
      var title = document.getElementById('in-title').value.trim();
      var gTitle = document.getElementById('g-title');
      if (!title) {
        gTitle.classList.add('invalid');
        return;
      }
      gTitle.classList.remove('invalid');

      var links = document.getElementById('in-links').value.split('\n')
        .map(function (l) { return l.trim(); })
        .filter(Boolean)
        .map(function (l) {
          var parts = l.split('|').map(function (s) { return s.trim(); });
          return { label: parts[0] || parts[1] || '', url: parts[1] || parts[0] || '' };
        });

      var keptAttachments = (p.attachments || []).filter(function (a) { return a.url.indexOf('data:') === 0; });
      var attUrls = document.getElementById('in-att-urls').value.split('\n')
        .map(function (l) { return l.trim(); })
        .filter(Boolean)
        .map(function (l) {
          var parts = l.split('|').map(function (s) { return s.trim(); });
          return { label: parts[0] || parts[1] || '', url: parts[1] || parts[0] || '' };
        });

      var goalSel = Array.prototype.map.call(document.getElementById('in-goals').selectedOptions, function (o) { return o.value; });
      var msText = document.getElementById('in-milestones').value.split('\n')
        .map(function (l) { return l.trim(); }).filter(Boolean)
        .map(function (l) {
          var parts = l.split('|').map(function (s) { return s.trim(); });
          return { title: parts[0] || '', dueDate: parts[1] || null, done: (parts[2] || '').toLowerCase() === 'done' };
        });
      var riskText = document.getElementById('in-risks').value.split('\n')
        .map(function (l) { return l.trim(); }).filter(Boolean)
        .map(function (l) {
          var parts = l.split('|').map(function (s) { return s.trim(); });
          return { title: parts[0] || '', probability: parseInt(parts[1], 10) || 1, impact: parseInt(parts[2], 10) || 1, mitigation: parts[3] || '', owner: parts[4] || '' };
        });
      var qCov = document.getElementById('in-q-cov').value;
      var qDef = document.getElementById('in-q-def').value;
      var qRev = document.getElementById('in-q-rev').value;

      var areaSel = Array.prototype.map.call(document.getElementById('in-areas').selectedOptions, function (o) { return o.value; });
      var assignments = document.getElementById('in-assign').value.split('\n')
        .map(function (l) { return l.trim(); }).filter(Boolean)
        .map(function (l) {
          var parts = l.split('|').map(function (s) { return s.trim(); });
          return { personId: parts[0] || '', role: parts[1] || '', allocationPct: parseInt(parts[2], 10) || 0 };
        });
      var budgets = document.getElementById('in-budgets').value.split('\n')
        .map(function (l) { return l.trim(); }).filter(Boolean)
        .map(function (l) {
          var parts = l.split('|').map(function (s) { return s.trim(); });
          return { year: parseInt(parts[0], 10), planned: parts[1] ? parseInt(parts[1], 10) : null, actual: parts[2] ? parseInt(parts[2], 10) : null, forecast: parts[3] ? parseInt(parts[3], 10) : null };
        });
      var istStand = document.getElementById('in-ist').value.trim();
      var zielstellung = document.getElementById('in-ziel').value.trim();
      var zielTermin = document.getElementById('in-zieltermin').value || null;

      var data = {
        id: p.id,
        title: title,
        description: document.getElementById('in-desc').value.trim(),
        type: document.getElementById('in-type').value,
        status: document.getElementById('in-status').value,
        goalIds: goalSel,
        programId: p.programId || null,
        sponsor: document.getElementById('in-sponsor').value.trim() || null,
        projectLeadId: document.getElementById('in-lead').value || null,
        assignments: assignments,
        affectedAreas: areaSel,
        budgets: budgets,
        istStand: istStand || null,
        zielstellung: zielstellung || null,
        zielTermin: zielTermin,
        statusReports: p.statusReports || [],
        rag: document.getElementById('in-rag').value || null,
        budget: document.getElementById('in-budget').value ? parseInt(document.getElementById('in-budget').value, 10) : null,
        costActual: document.getElementById('in-cost').value ? parseInt(document.getElementById('in-cost').value, 10) : null,
        businessCase: {
          benefit: document.getElementById('in-bc-benefit').value.trim(),
          costEstimate: document.getElementById('in-bc-cost').value ? parseInt(document.getElementById('in-bc-cost').value, 10) : null,
          durationWeeks: document.getElementById('in-bc-weeks').value ? parseInt(document.getElementById('in-bc-weeks').value, 10) : null,
          risks: document.getElementById('in-bc-risks').value.split('\n').map(function (l) { return l.trim(); }).filter(Boolean),
          alternatives: ((p.businessCase && p.businessCase.alternatives) || [])
        },
        score: p.score || null,
        decision: p.decision || null,
        milestones: msText,
        risks: riskText,
        escalations: p.escalations || [],
        quality: (qCov || qDef || qRev) ? {
          testCoverage: qCov ? parseInt(qCov, 10) : null,
          openDefects: qDef ? parseInt(qDef, 10) : null,
          reviewScore: qRev ? parseInt(qRev, 10) : null
        } : null,
        techStack: document.getElementById('in-tech').value.split(',').map(function (s) { return s.trim(); }).filter(Boolean),
        team: document.getElementById('in-team').value.split(',').map(function (s) { return s.trim(); }).filter(Boolean),
        tags: document.getElementById('in-tags').value.split(',').map(function (s) { return s.trim(); }).filter(Boolean),
        attachments: keptAttachments.concat(attUrls).concat(pendingUploads),
        links: links,
        startDate: document.getElementById('in-start').value || null,
        endDate: document.getElementById('in-end').value || null,
        createdAt: p.createdAt,
        updatedAt: new Date().toISOString()
      };

      var errors = validateProject(data, -1);
      if (errors.length) {
        toast('Schema-Validierung fehlgeschlagen: ' + errors[0], 'error');
        return;
      }

      /* Epic 21: Duplikat-Erkennung */
      var dup = projects.find(function (x) {
        if (x.id === data.id) return false;
        if (x.title.toLowerCase() === data.title.toLowerCase()) return true;
        return (x.links || []).some(function (l) {
          return (data.links || []).some(function (dl) { return dl.url && dl.url === l.url; });
        });
      });
      if (dup && !confirm('Hinweis: Ein Projekt mit gleichem Titel oder Link existiert bereits: "' + dup.title + '". Trotzdem speichern?')) {
        return;
      }

      var isNew = !projects.find(function (x) { return x.id === p.id; });
      if (!isNew && (istStand !== (p.istStand || '') || zielstellung !== (p.zielstellung || '') || zielTermin !== (p.zielTermin || null))) {
        data.statusReports = (p.statusReports || []).concat([{
          istStand: p.istStand || '', zielstellung: p.zielstellung || '', zielTermin: p.zielTermin || null,
          createdAt: new Date().toISOString(), author: 'angemeldet'
        }]);
      }

      var idx = projects.findIndex(function (x) { return x.id === p.id; });
      if (idx >= 0) projects[idx] = data; else projects.push(data);
      logActivity(isNew ? 'created' : 'updated', data.id, data.title);

      var msg = (isNew ? 'feat: add project "' : 'feat: update project "') + data.title + '"';
      persistData(msg).then(function (saved) {
        if (saved) location.hash = '#/projects/' + data.id;
        else reroute();
      });
    });
  }
