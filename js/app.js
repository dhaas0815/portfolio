/* Projektportfolio Tool – Vanilla JS SPA */
(function () {
  'use strict';

  var app = document.getElementById('app');
  var config = null;
  var projects = [];

  var STATUS_LABELS = {
    idea: 'Idee', planning: 'Planung', active: 'Aktiv',
    paused: 'Pausiert', done: 'Abgeschlossen', archived: 'Archiviert'
  };
  var TYPE_LABELS = {
    software: 'Software', 'data-science': 'Data Science',
    research: 'Forschung', design: 'Design', other: 'Sonstiges'
  };
  var STATUS_COLORS = {
    idea: '#4338ca', planning: '#92400e', active: '#16a34a',
    paused: '#d97706', done: '#065f46', archived: '#64748b'
  };

  /* ---------- Theming ---------- */
  function applyConfig(cfg) {
    config = cfg;
    var root = document.documentElement;
    Object.keys(cfg.colors).forEach(function (key) {
      root.style.setProperty('--color-' + key, cfg.colors[key]);
    });
    document.title = cfg.companyName + ' – Projektportfolio';
    document.getElementById('brand-name').textContent = cfg.companyName;
    document.getElementById('footer-brand').textContent = cfg.companyName;
    var logo = document.getElementById('brand-logo');
    if (cfg.logoUrl) {
      logo.src = cfg.logoUrl;
      logo.hidden = false;
    } else {
      logo.hidden = true;
    }
  }

  /* ---------- Data ---------- */
  function loadJSON(url) {
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status + ' für ' + url);
      return r.json();
    });
  }

  function saveProjects() {
    var blob = new Blob([JSON.stringify(projects, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'projects.json';
    a.click();
    URL.revokeObjectURL(a.href);
    toast('Projekte gespeichert – projects.json heruntergeladen. Bitte ins Repo legen.', 'success');
  }

  /* ---------- Helpers ---------- */
  function esc(s) {
    if (s == null) return '';
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function md(text) {
    if (!text) return '';
    var html = esc(text);
    html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');
    html = html.replace(/\n/g, '<br>');
    return html;
  }

  function fmtDate(d) {
    if (!d) return '–';
    var dt = new Date(d);
    if (isNaN(dt)) return esc(d);
    return dt.toLocaleDateString('de-DE');
  }

  function statusBadge(status) {
    return '<span class="badge badge-status-' + esc(status) + '">' + esc(STATUS_LABELS[status] || status) + '</span>';
  }

  function typeBadge(type) {
    return '<span class="badge badge-type">' + esc(TYPE_LABELS[type] || type) + '</span>';
  }

  function toast(msg, kind) {
    var t = document.createElement('div');
    t.className = 'toast ' + (kind || '');
    t.textContent = msg;
    document.body.appendChild(t);
    requestAnimationFrame(function () { t.classList.add('show'); });
    setTimeout(function () {
      t.classList.remove('show');
      setTimeout(function () { t.remove(); }, 300);
    }, 3500);
  }

  function uid() {
    return 'proj-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  /* ---------- Views ---------- */

  function viewDashboard() {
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
        '<div class="recent-section"><h2>Zuletzt aktualisiert</h2><ul class="recent-list">' + (recent || '<li>Keine Projekte vorhanden.</li>') + '</ul></div>' +
      '</div>';

    app.querySelectorAll('.stat-card.clickable').forEach(function (card) {
      card.addEventListener('click', function () {
        var st = card.getAttribute('data-status');
        var tp = card.getAttribute('data-type');
        if (st) location.hash = '#/projects?status=' + st;
        else if (tp) location.hash = '#/projects?type=' + tp;
      });
    });
  }

  function viewProjects(query) {
    var params = new URLSearchParams(query || '');
    var search = (params.get('q') || '').toLowerCase();
    var filterStatus = params.get('status') || '';
    var filterType = params.get('type') || '';
    var filterTeam = params.get('team') || '';
    var sort = params.get('sort') || 'updated';

    var allTeams = [];
    projects.forEach(function (p) {
      (p.team || []).forEach(function (m) { if (allTeams.indexOf(m) < 0) allTeams.push(m); });
    });

    var filtered = projects.filter(function (p) {
      if (filterStatus && p.status !== filterStatus) return false;
      if (filterType && p.type !== filterType) return false;
      if (filterTeam && (p.team || []).indexOf(filterTeam) < 0) return false;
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
      return '<a class="project-card" href="#/projects/' + esc(p.id) + '">' +
        '<h3>' + esc(p.title) + '</h3>' +
        '<div class="proj-desc">' + md(p.description).replace(/<[^>]+>/g, '') + '</div>' +
        '<div class="card-badges">' + typeBadge(p.type) + statusBadge(p.status) + techBadges + '</div>' +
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
    searchInput.addEventListener('input', function () {
      clearTimeout(debounce);
      debounce = setTimeout(function () {
        var p = new URLSearchParams();
        if (searchInput.value) p.set('q', searchInput.value);
        if (filterStatus) p.set('status', filterStatus);
        if (filterType) p.set('type', filterType);
        if (filterTeam) p.set('team', filterTeam);
        if (sort !== 'updated') p.set('sort', sort);
        location.hash = '#/projects' + (p.toString() ? '?' + p.toString() : '');
      }, 300);
    });
    ['f-status', 'f-type', 'f-team', 'f-sort'].forEach(function (id) {
      document.getElementById(id).addEventListener('change', function () {
        var p = new URLSearchParams();
        if (searchInput.value) p.set('q', searchInput.value);
        if (filterStatus) p.set('status', filterStatus);
        if (filterType) p.set('type', filterType);
        if (filterTeam) p.set('team', filterTeam);
        if (sort !== 'updated') p.set('sort', sort);
        var sel = document.getElementById(id);
        if (id === 'f-status' && sel.value) p.set('status', sel.value);
        if (id === 'f-type' && sel.value) p.set('type', sel.value);
        if (id === 'f-team' && sel.value) p.set('team', sel.value);
        if (id === 'f-sort' && sel.value !== 'updated') p.set('sort', sel.value);
        location.hash = '#/projects' + (p.toString() ? '?' + p.toString() : '');
      });
    });
  }

  function viewDetail(id) {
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

    app.innerHTML =
      '<div class="detail-page">' +
        '<a class="back-link" href="#/projects">&larr; Zurück zur Liste</a>' +
        '<div class="detail-header">' +
          '<h1>' + esc(p.title) + '</h1>' +
          '<div class="detail-meta">' + typeBadge(p.type) + statusBadge(p.status) + '</div>' +
        '</div>' +
        '<div class="detail-body"><h2>Beschreibung</h2><p>' + md(p.description) + '</p></div>' +
        '<div class="detail-section-grid">' +
          '<div class="detail-info-card"><div class="info-label">Tech-Stack</div><div class="info-value">' + (tech || '–') + '</div></div>' +
          '<div class="detail-info-card"><div class="info-label">Team</div><div class="info-value">' + (team || '–') + '</div></div>' +
          '<div class="detail-info-card"><div class="info-label">Start</div><div class="info-value">' + fmtDate(p.startDate) + '</div></div>' +
          '<div class="detail-info-card"><div class="info-label">Ende</div><div class="info-value">' + fmtDate(p.endDate) + '</div></div>' +
        '</div>' +
        (links ? '<div class="detail-body" style="margin-top:24px"><h2>Links</h2><ul>' + links + '</ul></div>' : '') +
        '<div class="detail-actions">' +
          '<a class="btn btn-primary" href="#/projects/' + esc(p.id) + '/edit">Bearbeiten</a>' +
          '<button class="btn btn-danger" id="btn-delete">Löschen</button>' +
        '</div>' +
      '</div>';

    document.getElementById('btn-delete').addEventListener('click', function () {
      if (confirm('Projekt "' + p.title + '" wirklich löschen?')) {
        projects = projects.filter(function (x) { return x.id !== id; });
        saveProjects();
        location.hash = '#/projects';
        toast('Projekt gelöscht.', 'success');
      }
    });
  }

  function viewEditor(id) {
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
    var linksVal = (p.links || []).map(function (l) { return l.label + ' | ' + l.url; }).join('\n');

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
          '<div class="form-row">' +
            '<div class="form-group"><label for="in-start">Startdatum</label>' +
              '<input type="date" id="in-start" value="' + esc(p.startDate || '') + '"></div>' +
            '<div class="form-group"><label for="in-end">Enddatum</label>' +
              '<input type="date" id="in-end" value="' + esc(p.endDate || '') + '"></div>' +
          '</div>' +
          '<div class="form-group"><label for="in-links">Links (eine pro Zeile: Label | URL)</label>' +
            '<textarea id="in-links" placeholder="Repository | https://github.com/…">' + esc(linksVal) + '</textarea></div>' +
          '<div class="form-actions">' +
            '<button type="submit" class="btn btn-primary">' + (id ? 'Speichern' : 'Anlegen') + '</button>' +
            '<a class="btn btn-secondary" href="' + (id ? '#/projects/' + esc(id) : '#/projects') + '">Abbrechen</a>' +
          '</div>' +
        '</form>' +
      '</div>';

    document.getElementById('proj-form').addEventListener('submit', function (e) {
      e.preventDefault();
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

      var data = {
        id: p.id,
        title: title,
        description: document.getElementById('in-desc').value.trim(),
        type: document.getElementById('in-type').value,
        status: document.getElementById('in-status').value,
        techStack: document.getElementById('in-tech').value.split(',').map(function (s) { return s.trim(); }).filter(Boolean),
        team: document.getElementById('in-team').value.split(',').map(function (s) { return s.trim(); }).filter(Boolean),
        links: links,
        startDate: document.getElementById('in-start').value || null,
        endDate: document.getElementById('in-end').value || null,
        createdAt: p.createdAt,
        updatedAt: new Date().toISOString()
      };

      var idx = projects.findIndex(function (x) { return x.id === p.id; });
      if (idx >= 0) projects[idx] = data; else projects.push(data);
      saveProjects();
      location.hash = '#/projects/' + data.id;
      toast(id ? 'Projekt aktualisiert.' : 'Projekt angelegt.', 'success');
    });
  }

  /* ---------- Router ---------- */
  function route() {
    var hash = location.hash || '#/dashboard';
    var clean = hash.replace(/^#\//, '');
    var parts = clean.split('?');
    var path = parts[0];
    var query = parts[1] || '';
    var segs = path.split('/').filter(Boolean);

    document.querySelectorAll('.app-nav a').forEach(function (a) {
      a.classList.remove('active');
    });

    if (segs.length === 0 || segs[0] === 'dashboard') {
      document.querySelector('[data-route="dashboard"]').classList.add('active');
      viewDashboard();
    } else if (segs[0] === 'projects' && segs.length === 1) {
      document.querySelector('[data-route="projects"]').classList.add('active');
      viewProjects(query);
    } else if (segs[0] === 'projects' && segs.length === 2) {
      document.querySelector('[data-route="projects"]').classList.add('active');
      viewDetail(segs[1]);
    } else if (segs[0] === 'projects' && segs.length === 3 && segs[2] === 'edit') {
      document.querySelector('[data-route="projects"]').classList.add('active');
      viewEditor(segs[1]);
    } else if (segs[0] === 'new') {
      document.querySelector('[data-route="new"]').classList.add('active');
      viewEditor(null);
    } else {
      app.innerHTML = '<div class="empty-state">Seite nicht gefunden. <a href="#/dashboard">Zum Dashboard</a></div>';
    }
  }

  /* ---------- Init ---------- */
  document.getElementById('footer-year').textContent = new Date().getFullYear();
  window.addEventListener('hashchange', route);

  Promise.all([loadJSON('config.json'), loadJSON('data/projects.json')])
    .then(function (results) {
      applyConfig(results[0]);
      projects = results[1];
      route();
    })
    .catch(function (err) {
      app.innerHTML = '<div class="empty-state">Fehler beim Laden: ' + esc(err.message) +
        '<br><small>Bitte sicherstellen, dass die Seite über einen lokalen Webserver (z. B. <code>python3 -m http.server</code>) aufgerufen wird.</small></div>';
      console.error(err);
    });
})();
