/* Projektportfolio Tool – Vanilla JS SPA */
(function () {
  'use strict';

  var app = document.getElementById('app');
  var config = null;
  var schema = null;
  var projects = [];
  var activity = [];
  var goals = [];
  var programs = [];
  var knowledge = [];
  var criteria = [];
  var persons = [];
  var departments = [];
  var glossary = [];
  var token = sessionStorage.getItem('gh_token') || null;

  var STATUS_LABELS = {
    idea: 'Idee', submitted: 'Beantragt', approved: 'Bewilligt', deferred: 'Zurückgestellt',
    rejected: 'Abgelehnt', planning: 'Planung', active: 'Aktiv',
    paused: 'Pausiert', done: 'Abgeschlossen', archived: 'Archiviert'
  };
  var TYPE_LABELS = {
    software: 'Software', 'data-science': 'Data Science',
    research: 'Forschung', design: 'Design', other: 'Sonstiges'
  };
  var STATUS_COLORS = {
    idea: '#4338ca', submitted: '#0284c7', approved: '#15803d', deferred: '#b45309',
    rejected: '#b91c1c', planning: '#92400e', active: '#16a34a',
    paused: '#d97706', done: '#065f46', archived: '#64748b'
  };
  var RAG_LABELS = { red: 'Rot', amber: 'Gelb', green: 'Grün' };
  var RAG_COLORS = { red: '#dc2626', amber: '#d97706', green: '#16a34a' };
  var KB_CATEGORIES = ['Best Practice', 'Lesson Learned', 'How-To'];
  var ACTION_LABELS = {
    created: 'Angelegt', updated: 'Aktualisiert', deleted: 'Gelöscht'
  };

  /* ---------- Epic 19: i18n ---------- */
  var lang = localStorage.getItem('lang') || (navigator.language && navigator.language.indexOf('en') === 0 ? 'en' : 'de');
  var i18nDict = {};
  function t(key) {
    return i18nDict[key] || (i18nDict.__fallback && i18nDict.__fallback[key]) || key;
  }
  function setLang(l) {
    lang = l;
    localStorage.setItem('lang', l);
    loadI18n(l).then(function () { route(); });
  }
  function loadI18n(l) {
    return Promise.all([
      loadJSON('i18n/' + l + '.json').catch(function () { return {}; }),
      l !== 'de' ? loadJSON('i18n/de.json').catch(function () { return {}; }) : Promise.resolve({})
    ]).then(function (r) {
      i18nDict = r[0];
      i18nDict.__fallback = r[1];
      document.documentElement.setAttribute('lang', l);
      var sel = document.getElementById('lang-select');
      if (sel) sel.value = l;
      document.querySelectorAll('[data-i18n]').forEach(function (el) {
        el.textContent = t(el.getAttribute('data-i18n'));
      });
      document.querySelectorAll('.app-nav a[data-route]').forEach(function (a) {
        var r = a.getAttribute('data-route');
        if (r !== 'new') a.textContent = t('nav.' + r);
        else a.textContent = t('nav.new');
      });
      var authBtn = document.getElementById('auth-btn');
      if (authBtn) authBtn.textContent = isLoggedIn() ? t('auth.logout') : t('auth.login');
      var status = document.getElementById('auth-status');
      if (status) status.textContent = isLoggedIn() ? t('auth.writeActive') : t('auth.readonly');
    });
  }

  /* ---------- Epic 16: Dark Mode ---------- */
  function initTheme() {
    var saved = localStorage.getItem('theme');
    var theme = saved || (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    document.documentElement.setAttribute('data-theme', theme);
    updateThemeIcon(theme);
  }
  function updateThemeIcon(theme) {
    var btn = document.getElementById('theme-toggle');
    if (btn) btn.textContent = theme === 'dark' ? '☀️' : '🌙';
  }
  function toggleTheme() {
    var cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    var next = cur === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('theme', next);
    updateThemeIcon(next);
  }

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

    function close() { modal.remove(); document.removeEventListener('keydown', onKey); }
    function onKey(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', onKey);
    document.getElementById('token-cancel').addEventListener('click', close);
    modal.addEventListener('click', function (e) { if (e.target === modal) close(); });
    modal.querySelector('.modal').setAttribute('role', 'dialog');
    modal.querySelector('.modal').setAttribute('aria-modal', 'true');
    modal.querySelector('.modal').setAttribute('aria-labelledby', 'login-title');
    modal.querySelector('h2').id = 'login-title';
    setTimeout(function () { document.getElementById('token-input').focus(); }, 50);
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
    if (!navigator.onLine) {
      downloadJSON('projects.json', projects);
      toast('Offline – Speichern nicht möglich. projects.json heruntergeladen.', 'error');
      return Promise.resolve(false);
    }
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
    t.setAttribute('role', 'status');
    t.setAttribute('aria-live', 'polite');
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

  function viewProjects(query) {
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
        projects = projects.filter(function (x) { return x.id !== id; });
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
      route();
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
        else route();
      });
    });
  }

  /* ---------- Epic 12: Timeline ---------- */
  function viewTimeline() {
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

  /* ---------- Epic 13: Reports ---------- */
  function viewReports() {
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

  /* ---------- Persistenz: mehrere Dateien ---------- */
  function persistFiles(files, fallbackName) {
    if (!navigator.onLine) {
      (fallbackName ? [[fallbackName, files[0].data]] : files).forEach(function (f) { downloadJSON(f[0], f[1]); });
      toast('Offline – Speichern nicht möglich. JSON heruntergeladen.', 'error');
      return Promise.resolve(false);
    }
    if (!isLoggedIn()) {
      files.forEach(function (f) { downloadJSON(f.path.split('/').pop(), f.data); });
      toast('Nicht angemeldet – JSON heruntergeladen. Bitte manuell ins Repo legen.', 'error');
      return Promise.resolve(false);
    }
    return Promise.all(files.map(function (f) {
      return ghPutFile(f.path, f.data, f.msg || 'chore: update ' + f.path);
    })).then(function () {
      toast('Im Repository gespeichert.', 'success');
      return true;
    }).catch(function (err) {
      console.error(err);
      files.forEach(function (f) { downloadJSON(f.path.split('/').pop(), f.data); });
      toast('GitHub API Fehler: ' + err.message + ' – Fallback: JSON-Download.', 'error');
      return false;
    });
  }

  function persistProjects(message) {
    return persistFiles([
      { path: config.github.dataPath, data: projects, msg: message },
      { path: config.github.activityPath, data: activity, msg: 'chore: update activity log' }
    ]);
  }

  function persistGoals() {
    return persistFiles([{ path: 'data/goals.json', data: goals, msg: 'chore: update goals' }]);
  }
  function persistPrograms() {
    return persistFiles([{ path: 'data/programs.json', data: programs, msg: 'chore: update programs' }]);
  }
  function persistKnowledge() {
    return persistFiles([
      { path: 'data/knowledge.json', data: knowledge, msg: 'docs: update knowledge base' },
      { path: config.github.dataPath, data: projects, msg: 'chore: update projects (knowledge link)' },
      { path: config.github.activityPath, data: activity, msg: 'chore: update activity log' }
    ]);
  }

  function calcScore(ratings) {
    var totalWeight = criteria.reduce(function (s, c) { return s + c.weight; }, 0) || 1;
    var sum = criteria.reduce(function (s, c) {
      var r = (ratings && ratings[c.key]) || 0;
      var val = c.key === 'risk' || c.key === 'resources' ? (6 - r) : r;
      return s + val * c.weight;
    }, 0);
    return Math.round((sum / totalWeight) * 10) / 10;
  }

  function ragBadge(rag) {
    if (!rag) return '';
    return '<span class="badge" style="background:' + RAG_COLORS[rag] + ';color:#fff">' + esc(RAG_LABELS[rag]) + '</span>';
  }

  function goalTitles(ids) {
    return (ids || []).map(function (gid) {
      var g = goals.find(function (x) { return x.id === gid; });
      return g ? g.title : gid;
    }).join(', ');
  }

  function personName(id) {
    var p = persons.find(function (x) { return x.id === id; });
    return p ? p.name : (id || '–');
  }
  function personById(id) { return persons.find(function (x) { return x.id === id; }); }
  function deptName(id) {
    var d = departments.find(function (x) { return x.id === id; });
    return d ? d.name : id;
  }
  function effectiveCapacity(p) {
    return Math.round((p.weeklyHours || 40) * (p.availabilityPct != null ? p.availabilityPct : 100) / 100 * 10) / 10;
  }
  function allocationOf(personId) {
    var sum = 0;
    projects.forEach(function (p) {
      if (['active', 'planning'].indexOf(p.status) < 0) return;
      (p.assignments || []).forEach(function (a) { if (a.personId === personId) sum += (a.allocationPct || 0); });
    });
    return sum;
  }

  /* Epic 36: Statusampel */
  function ampel(rag, size) {
    if (!rag) return '';
    var s = size || 14;
    function lamp(color, active) {
      return '<span style="display:inline-block;width:' + s + 'px;height:' + s + 'px;border-radius:50%;' +
        'background:' + (active ? RAG_COLORS[color] : 'rgba(128,128,128,0.25)') +
        (active ? ';box-shadow:0 0 6px ' + RAG_COLORS[color] : '') + '"></span>';
    }
    return '<span class="ampel" title="' + esc(RAG_LABELS[rag]) + '" style="display:inline-flex;flex-direction:column;gap:2px;vertical-align:middle">' +
      lamp('red', rag === 'red') + lamp('amber', rag === 'amber') + lamp('green', rag === 'green') + '</span>';
  }

  function suggestRag(p) {
    var today = new Date().toISOString().slice(0, 10);
    var overdue = (p.milestones || []).some(function (m) { return !m.done && m.dueDate && m.dueDate < today; });
    var budgetOver = p.budget && p.costActual && p.costActual / p.budget > 1.1;
    var openEsc = (p.escalations || []).some(function (e) { return e.status === 'open' && e.level >= 2; });
    var riskHigh = (p.risks || []).some(function (r) { return r.probability * r.impact >= 15; });
    if (overdue || budgetOver || openEsc || riskHigh) return 'red';
    var soon = (p.milestones || []).some(function (m) { return !m.done && m.dueDate; });
    var esc = (p.escalations || []).some(function (e) { return e.status === 'open'; });
    var riskMid = (p.risks || []).some(function (r) { return r.probability * r.impact >= 8; });
    if (soon || esc || riskMid) return 'amber';
    return 'green';
  }

  /* ---------- Epic 22: Ziele & Programme ---------- */
  function viewGoals() {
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

  function viewPrograms() {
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

  function viewProgramDetail(id) {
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

  /* ---------- Epic 23+24: Anträge, Scoring, Bewilligung ---------- */
  function viewRequests() {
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

  function viewRequestDetail(id) {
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

  /* ---------- Epic 25: Sponsor-Cockpit ---------- */
  function viewSponsor() {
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

  /* ---------- Epic 26: PMO-Ansichten ---------- */
  function viewMilestones() {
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

  function viewRisks() {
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

  function viewResources() {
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

  function viewQm() {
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

  /* ---------- Epic 27: Wissensmanagement ---------- */
  function viewKnowledge(query) {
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

  function viewKnowledgeDetail(id) {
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

  /* ---------- Epic 27: Globale Suche ---------- */
  function viewSearch(query) {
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

  /* ---------- Epic 30: Personen & Projektleiter ---------- */
  function viewPersons() {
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

  function viewPersonDetail(id) {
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

  /* ---------- Epic 31: Betroffene Bereiche ---------- */
  function viewDepartments() {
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

  /* ---------- Epic 28: Glossar ---------- */
  function viewGlossary(query) {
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

  /* ---------- Epic 34: Projektanfrage (öffentlich, ohne Login) ---------- */
  function viewAnfrage() {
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

  /* ---------- Epic 29: Paarweiser Vergleich ---------- */
  function viewPairwise() {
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

  /* ---------- Epic 32: Budgets ---------- */
  function viewBudgets() {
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

  /* ---------- Epic 33: Kapazitätsplanung ---------- */
  function viewCapacity() {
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

  /* ---------- Epic 35: 5x5-Risikomatrix ---------- */
  function riskMatrixHtml(allRisks, interactive) {
    var cells = {};
    for (var p = 1; p <= 5; p++) for (var i = 1; i <= 5; i++) cells[p + '-' + i] = [];
    allRisks.forEach(function (x) { if (cells[x.r.probability + '-' + x.r.impact]) cells[x.r.probability + '-' + x.r.impact].push(x); });
    var html = '<div class="risk-matrix"><div class="risk-matrix-y">Auswirkung →</div><div class="risk-matrix-grid">';
    for (var imp = 5; imp >= 1; imp--) {
      html += '<div class="risk-row">';
      for (var prob = 1; prob <= 5; prob++) {
        var score = prob * imp;
        var color = score >= 15 ? '#dc2626' : score >= 8 ? '#d97706' : '#16a34a';
        var items = cells[prob + '-' + imp];
        html += '<div class="risk-cell" style="background:' + color + '22;border:1px solid ' + color + '" title="P=' + prob + ' I=' + imp + ' Score=' + score + '">' +
          '<span class="risk-cell-score">' + score + '</span>' +
          items.map(function (x) { return '<span class="risk-chip" title="' + esc(x.r.title) + (x.project ? ' (' + esc(x.project.title) + ')' : '') + '">' + esc(x.r.title.slice(0, 12)) + '</span>'; }).join('') +
        '</div>';
      }
      html += '<span class="risk-row-label">I=' + imp + '</span></div>';
    }
    html += '<div class="risk-x-labels">' + [1, 2, 3, 4, 5].map(function (n) { return '<span>P=' + n + '</span>'; }).join('') + '</div>';
    html += '</div><div class="risk-matrix-x">Wahrscheinlichkeit →</div></div>';
    return html;
  }

  function allRisks() {
    var all = [];
    projects.forEach(function (p) { (p.risks || []).forEach(function (r) { all.push({ project: p, r: r }); }); });
    return all;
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
    } else if (segs[0] === 'timeline') {
      viewTimeline();
    } else if (segs[0] === 'reports') {
      viewReports();
    } else if (segs[0] === 'goals') {
      viewGoals();
    } else if (segs[0] === 'programs' && segs.length === 1) {
      viewPrograms();
    } else if (segs[0] === 'programs' && segs.length === 2) {
      viewProgramDetail(segs[1]);
    } else if (segs[0] === 'requests' && segs.length === 1) {
      viewRequests();
    } else if (segs[0] === 'requests' && segs.length === 2) {
      viewRequestDetail(segs[1]);
    } else if (segs[0] === 'sponsor') {
      viewSponsor();
    } else if (segs[0] === 'milestones') {
      viewMilestones();
    } else if (segs[0] === 'risks') {
      var matrixOnly = new URLSearchParams(query || '').get('matrix') === '1';
      if (matrixOnly) {
        app.innerHTML = '<div class="risks-page"><h1>Risikomatrix (alle Projekte)</h1>' + riskMatrixHtml(allRisks()) + '</div>';
      } else {
        viewRisks();
      }
    } else if (segs[0] === 'resources') {
      viewResources();
    } else if (segs[0] === 'qm') {
      viewQm();
    } else if (segs[0] === 'knowledge' && segs.length === 1) {
      viewKnowledge(query);
    } else if (segs[0] === 'knowledge' && segs.length === 2) {
      viewKnowledgeDetail(segs[1]);
    } else if (segs[0] === 'search') {
      viewSearch(query);
    } else if (segs[0] === 'persons' && segs.length === 1) {
      viewPersons();
    } else if (segs[0] === 'persons' && segs.length === 2) {
      viewPersonDetail(segs[1]);
    } else if (segs[0] === 'departments') {
      viewDepartments();
    } else if (segs[0] === 'glossary') {
      viewGlossary(query);
    } else if (segs[0] === 'anfrage') {
      viewAnfrage();
    } else if (segs[0] === 'pairwise') {
      viewPairwise();
    } else if (segs[0] === 'budgets') {
      viewBudgets();
    } else if (segs[0] === 'capacity') {
      viewCapacity();
    } else {
      app.innerHTML = '<div class="empty-state">Seite nicht gefunden. <a href="#/dashboard">Zum Dashboard</a></div>';
    }
    updateAuthUI();
  }

  /* ---------- Init ---------- */
  document.getElementById('footer-year').textContent = new Date().getFullYear();
  window.addEventListener('hashchange', route);

  initTheme();
  document.getElementById('theme-toggle').addEventListener('click', toggleTheme);
  document.getElementById('lang-select').addEventListener('change', function (e) { setLang(e.target.value); });

  /* Epic 18: Service Worker registrieren (PWA / Offline) */
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(function (err) { console.warn('SW registration failed:', err); });
  }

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
    loadJSON('schema/project.schema.json').catch(function () { return null; }),
    loadJSON('data/goals.json').catch(function () { return []; }),
    loadJSON('data/programs.json').catch(function () { return []; }),
    loadJSON('data/knowledge.json').catch(function () { return []; }),
    loadJSON('data/criteria.json').catch(function () { return []; }),
    loadJSON('data/persons.json').catch(function () { return []; }),
    loadJSON('data/departments.json').catch(function () { return []; }),
    loadJSON('data/glossary.json').catch(function () { return []; }),
    loadI18n(lang)
  ])
    .then(function (results) {
      applyConfig(results[0]);
      projects = results[1] || [];
      activity = results[2] || [];
      schema = results[3];
      goals = results[4] || [];
      programs = results[5] || [];
      knowledge = results[6] || [];
      criteria = results[7] || [];
      persons = results[8] || [];
      departments = results[9] || [];
      glossary = results[10] || [];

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
