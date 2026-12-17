/* Auto-split from app.js – Modul: js/api.js */
import { t } from './i18n.js';
import { activity, config, goals, knowledge, programs, projects, token } from './store.js';
import { downloadJSON, toast } from './helpers.js';
import { isLoggedIn } from './auth.js';

export function loadJSON(url) {
    return fetch(url + '?t=' + Date.now()).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status + ' für ' + url);
      return r.json();
    });
  }

export function ghHeaders() {
    return {
      'Authorization': 'Bearer ' + token,
      'Accept': 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28'
    };
  }

export function ghApiUrl(path) {
    return 'https://api.github.com/repos/' + config.github.owner + '/' + config.github.repo + '/contents/' + path;
  }

export function checkToken(t) {
    var tmp = t;
    return fetch('https://api.github.com/repos/' + config.github.owner + '/' + config.github.repo, {
      headers: { 'Authorization': 'Bearer ' + tmp, 'Accept': 'application/vnd.github+json' }
    }).then(function (r) { return r.ok; }).catch(function () { return false; });
  }

export function ghGetFileSha(path) {
    return fetch(ghApiUrl(path) + '?ref=' + encodeURIComponent(config.github.branch), { headers: ghHeaders() })
      .then(function (r) {
        if (r.status === 404) return null;
        if (!r.ok) throw new Error('GitHub API Fehler: HTTP ' + r.status);
        return r.json();
      })
      .then(function (data) { return data ? data.sha : null; });
  }

export function ghPutFile(path, contentObj, message) {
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

export function persistData(message) {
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

export function persistFiles(files, fallbackName) {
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

export function persistProjects(message) {
    return persistFiles([
      { path: config.github.dataPath, data: projects, msg: message },
      { path: config.github.activityPath, data: activity, msg: 'chore: update activity log' }
    ]);
  }

export function persistGoals() {
    return persistFiles([{ path: 'data/goals.json', data: goals, msg: 'chore: update goals' }]);
  }

export function persistPrograms() {
    return persistFiles([{ path: 'data/programs.json', data: programs, msg: 'chore: update programs' }]);
  }

export function persistKnowledge() {
    return persistFiles([
      { path: 'data/knowledge.json', data: knowledge, msg: 'docs: update knowledge base' },
      { path: config.github.dataPath, data: projects, msg: 'chore: update projects (knowledge link)' },
      { path: config.github.activityPath, data: activity, msg: 'chore: update activity log' }
    ]);
  }

export function logActivity(action, projectId, projectTitle) {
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
