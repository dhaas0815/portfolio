/* Projektportfolio Tool – Vanilla JS SPA */
(function () {
  'use strict';

  var app = document.getElementById('app');
  var config = null;
  var schema = null;
  var projects = [];
  var activity = [];
  var token = sessionStorage.getItem('gh_token') || null;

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
  var ACTION_LABELS = {
    created: 'Angelegt', updated: 'Aktualisiert', deleted: 'Gelöscht'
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
    return fetch(url + '?t=' + Date.now()).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status + ' für ' + url);
      return r.json();
    });
  }

  /* ---------- Epic 10: Schema-Validierung ---------- */
  function validateProject(p, idx) {
    var errors = [];
    var label = 'Projekt #' + (idx + 1) + (p && p.title ? ' ("' + p.title + '")' : '');
    if (!p || typeof p !== 'object') return ['Eintrag ist kein Objekt'];
    ['id', 'title', 'type', 'status', 'createdAt', 'updatedAt'].forEach(function (f) {
      if (!p[f]) errors.push(label + ': Pflichtfeld "' + f + '" fehlt');
    });
    if (p.type && ['software', 'data-science', 'research', 'design', 'other'].indexOf(p.type) < 0)
      errors.push(label + ': ungültiger Typ "' + p.type + '"');
    if (p.status && Object.keys(STATUS_LABELS).indexOf(p.status) < 0)
      errors.push(label + ': ungültiger Status "' + p.status + '"');
    return errors;
  }

  function validateAllProjects(list) {
    var errors = [];
    (list || []).forEach(function (p, i) { errors = errors.concat(validateProject(p, i)); });
    return errors;
  }

  /* ---------- Epic 8: Auth ---------- */
  function isLoggedIn() { return !!token; }

  function updateAuthUI() {
    var btn = document.getElementById('auth-btn');
    var badge = document.getElementById('auth-status');
    if (isLoggedIn()) {
      btn.textContent = 'Abmelden';
      btn.classList.add('logged-in');
      if (badge) { badge.textContent = 'Schreibzugriff aktiv'; badge.className = 'auth-status active'; }
    } else {
      btn.textContent = 'Anmelden (GitHub)';
      btn.classList.remove('logged-in');
      if (badge) { badge.textContent = 'Nur Lesen'; badge.className = 'auth-status'; }
    }
    document.querySelectorAll('[data-requires-auth]').forEach(function (el) {
      el.style.display = isLoggedIn() ? '' : 'none';
    });
  }

  function showLoginModal() {
    var modal = document.createElement('div');
    modal.className = 'modal-overlay';
    modal.innerHTML =
      '<div class="modal">' +
        '<h2>Mit GitHub anmelden</h2>' +
        '<p class="form-hint">Personal Access Token (classic) mit <code>repo</code>-Scope eingeben. ' +
        'Das Token wird nur im Session-Storage gehalten und nie gespeichert.</p>' +
        '<div class="form-group"><label for="token-input">Personal Access Token</label>' +
        '<input type="password" id="token-input" placeholder="ghp_…" autocomplete="off"></div>' +
        '<div class="form-group invalid" id="token-error" style="display:none"><div class="error">Token ungültig oder kein Zugriff auf das Repo.</div></div>' +
        '<div class="form-actions">' +
          '<button class="btn btn-primary" id="token-submit">Anmelden</button>' +
          '<button class="btn btn-secondary" id="token-cancel">Abbrechen</button>' +
        '</div>' +
        '<p class="form-hint">Token erstellen: GitHub → Settings → Developer settings → Personal access tokens</p>' +
      '</div>';
    document.body.appendChild(modal);

    function close() { modal.remove(); }
    document.getElementById('token-cancel').addEventListener('click', close);
    modal.addEventListener('click', function (e) { if (e.target === modal) close(); });
    document.getElementById('token-submit').addEventListener('click', function () {
      var val = document.getElementById('token-input').value.trim();
      if (!val) return;
      checkToken(val).then(function (ok) {
        if (ok) {
          token = val;
          sessionStorage.setItem('gh_token', val);
          updateAuthUI();
          close();
          toast('Erfolgreich angemeldet. Schreibzugriff aktiv.', 'success');
        } else {
          document.getElementById('token-error').style.display = 'block';
        }
      });
    });
  }

  /* ---------- Epic 7: GitHub API ---------- */
  function ghHeaders() {
    return {
      'Authorization': 'Bearer ' + token,
      'Accept': 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28'
    };
  }

  function ghApiUrl(path) {
    return 'https://api.github.com/repos/' + config.github.owner + '/' + config.github.repo + '/contents/' + path;
  }

  function checkToken(t) {
    var tmp = t;
    return fetch('https://api.github.com/repos/' + config.github.owner + '/' + config.github.repo, {
      headers: { 'Authorization': 'Bearer ' + tmp, 'Accept': 'application/vnd.github+json' }
    }).then(function (r) { return r.ok; }).catch(function () { return false; });
  }

  function ghGetFileSha(path) {
    return fetch(ghApiUrl(path) + '?ref=' + encodeURIComponent(config.github.branch), { headers: ghHeaders() })
      .then(function (r) {
        if (r.status === 404) return null;
        if (!r.ok) throw new Error('GitHub API Fehler: HTTP ' + r.status);
        return r.json();
      })
      .then(function (data) { return data ? data.sha : null; });
  }

  function ghPutFile(path, contentObj, message) {
    var body = {
      message: message,
      content: btoa(unescape(encodeURIComponent(JSON.stringify(contentObj, null, 2)))),
      branch: config.github.branch
    };
    return ghGetFileSha(path).then(function (sha) {
      if (sha) body.sha = sha;
      return fetch(ghApiUrl(path), {
        method: 'PUT',
        headers: Object.assign({ 'Content-Type': 'application/json' }, ghHeaders()),
        body: JSON.stringify(body)
      }).then(function (r) {
        if (!r.ok) {
          return r.json().then(function (e) {
            throw new Error(e.message || 'HTTP ' + r.status);
          });
        }
        return r.json();
      });
    });
  }

  function persistData(message) {
    if (!isLoggedIn()) {
      downloadJSON('projects.json', projects);
      toast('Nicht angemeldet – projects.json heruntergeladen. Bitte manuell ins Repo legen.', 'error');
      return Promise.resolve(false);
    }
    return Promise.all([
      ghPutFile(config.github.dataPath, projects, message),
      ghPutFile(config.github.activityPath, activity, 'chore: update activity log')
    ]).then(function () {
      toast('Im Repository gespeichert.', 'success');
      return true;
    }).catch(function (err) {
      console.error(err);
      downloadJSON('projects.json', projects);
      toast('GitHub API Fehler: ' + err.message + ' – Fallback: JSON-Download.', 'error');
      return false;
    });
  }

  function downloadJSON(filename, data) {
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  /* ---------- Epic 9: Activity Feed ---------- */
  function logActivity(action, projectId, projectTitle) {
    activity.unshift({
      id: 'act-' + Date.now().toString(36),
      action: action,
      projectId: projectId,
      projectTitle: projectTitle,
      author: 'angemeldet',
      timestamp: new Date().toISOString()
    });
    if (activity.length > 200) activity.length = 200;
  }

  function viewActivity() {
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

  function fmtDateTime(d) {
    if (!d) return '–';
    var dt = new Date(d);
    if (isNaN(dt)) return esc(d);
    return dt.toLocaleDateString('de-DE') + ' ' + dt.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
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
    }, 4000);
  }

  function uid() {
    return 'proj-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function canWrite() {
    if (!isLoggedIn()) {
      toast('Bitte zuerst mit GitHub anmelden, um Änderungen zu speichern.', 'error');
      return false;
    }
    return true;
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
        '<div class="recent-section"><h2>Zuletzt aktualisiert</h2><ul class="recent-list">' + (recent || '<li>Keine Projekte vorhanden.</li>') + '</ul></div>' +
        '<div class="recent-section"><h2><a href="#/activity" style="color:inherit;text-decoration:none">Aktivitäten</a></h2><ul class="recent-list">' + (recentActivity || '<li>Keine Aktivitäten.</li>') + '</ul></div>' +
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
    function currentQuery() {
      var p = new URLSearchParams();
      if (searchInput.value) p.set('q', searchInput.value);
      ['status', 'type', 'team', 'sort'].forEach(function (k) {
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
    ['f-status', 'f-type', 'f-team', 'f-sort'].forEach(function (id) {
      document.getElementById(id).addEventListener('change', function () {
        var q = currentQuery();
        location.hash = '#/projects' + (q ? '?' + q : '');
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
        (projActivity ? '<div class="detail-body" style="margin-top:24px"><h2>Letzte Aktivitäten</h2><ul class="activity-list">' + projActivity + '</ul></div>' : '') +
        '<div class="detail-actions">' +
          '<a class="btn btn-primary" data-requires-auth href="#/projects/' + esc(p.id) + '/edit">Bearbeiten</a>' +
          '<button class="btn btn-danger" data-requires-auth id="btn-delete">Löschen</button>' +
        '</div>' +
      '</div>';

    var delBtn = document.getElementById('btn-delete');
    if (delBtn) delBtn.addEventListener('click', function () {
      if (!canWrite()) return;
      if (confirm('Projekt "' + p.title + '" wirklich löschen?')) {
        projects = projects.filter(function (x) { return x.id !== id; });
        logActivity('deleted', id, p.title);
        persistData('feat: delete project "' + p.title + '"');
        location.hash = '#/projects';
      }
    });
    updateAuthUI();
  }

  function viewEditor(id) {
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

      var errors = validateProject(data, -1);
      if (errors.length) {
        toast('Schema-Validierung fehlgeschlagen: ' + errors[0], 'error');
        return;
      }

      var isNew = !projects.find(function (x) { return x.id === p.id; });
      var idx = projects.findIndex(function (x) { return x.id === p.id; });
      if (idx >= 0) projects[idx] = data; else projects.push(data);
      logActivity(isNew ? 'created' : 'updated', data.id, data.title);

      var msg = (isNew ? 'feat: add project "' : 'feat: update project "') + data.title + '"';
      persistData(msg).then(function (saved) {
        if (saved) location.hash = '#/projects/' + data.id;
        else route();
      });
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
    document.querySelectorAll('.app-nav a[data-route]').forEach(function (a) {
      if (a.getAttribute('data-route') === segs[0] || (segs[0] === 'new' && a.getAttribute('data-route') === 'new')) {
        a.classList.add('active');
      }
    });

    if (segs.length === 0 || segs[0] === 'dashboard') {
      viewDashboard();
    } else if (segs[0] === 'projects' && segs.length === 1) {
      viewProjects(query);
    } else if (segs[0] === 'projects' && segs.length === 2) {
      viewDetail(segs[1]);
    } else if (segs[0] === 'projects' && segs.length === 3 && segs[2] === 'edit') {
      viewEditor(segs[1]);
    } else if (segs[0] === 'new') {
      viewEditor(null);
    } else if (segs[0] === 'activity') {
      viewActivity();
    } else {
      app.innerHTML = '<div class="empty-state">Seite nicht gefunden. <a href="#/dashboard">Zum Dashboard</a></div>';
    }
    updateAuthUI();
  }

  /* ---------- Init ---------- */
  document.getElementById('footer-year').textContent = new Date().getFullYear();
  window.addEventListener('hashchange', route);

  var authBtn = document.getElementById('auth-btn');
  authBtn.addEventListener('click', function () {
    if (isLoggedIn()) {
      token = null;
      sessionStorage.removeItem('gh_token');
      updateAuthUI();
      toast('Abgemeldet. Nur noch Lesezugriff.', 'success');
      route();
    } else {
      showLoginModal();
    }
  });

  Promise.all([
    loadJSON('config.json'),
    loadJSON('data/projects.json'),
    loadJSON('data/activity.json'),
    loadJSON('schema/project.schema.json').catch(function () { return null; })
  ])
    .then(function (results) {
      applyConfig(results[0]);
      projects = results[1] || [];
      activity = results[2] || [];
      schema = results[3];

      var errors = validateAllProjects(projects);
      if (errors.length) {
        console.warn('Schema-Validierung – Probleme gefunden:', errors);
        setTimeout(function () {
          toast('Achtung: ' + errors.length + ' Schema-Problem(e) in projects.json – siehe Konsole.', 'error');
        }, 500);
      }

      updateAuthUI();
      route();
    })
    .catch(function (err) {
      app.innerHTML = '<div class="empty-state">Fehler beim Laden: ' + esc(err.message) +
        '<br><small>Bitte sicherstellen, dass die Seite über einen lokalen Webserver (z. B. <code>python3 -m http.server</code>) aufgerufen wird.</small></div>';
      console.error(err);
    });
})();
