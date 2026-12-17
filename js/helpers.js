/* Auto-split from app.js – Modul: js/helpers.js */
import { RAG_COLORS, RAG_LABELS, STATUS_LABELS, TYPE_LABELS } from './constants.js';
import { criteria, departments, goals, persons, projects } from './store.js';

export function esc(s) {
    if (s == null) return '';
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

export function md(text) {
    if (!text) return '';
    var html = esc(text);
    html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');
    html = html.replace(/\n/g, '<br>');
    return html;
  }

export function fmtDate(d) {
    if (!d) return '–';
    var dt = new Date(d);
    if (isNaN(dt)) return esc(d);
    return dt.toLocaleDateString('de-DE');
  }

export function fmtDateTime(d) {
    if (!d) return '–';
    var dt = new Date(d);
    if (isNaN(dt)) return esc(d);
    return dt.toLocaleDateString('de-DE') + ' ' + dt.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  }

export function statusBadge(status) {
    return '<span class="badge badge-status-' + esc(status) + '">' + esc(STATUS_LABELS[status] || status) + '</span>';
  }

export function typeBadge(type) {
    return '<span class="badge badge-type">' + esc(TYPE_LABELS[type] || type) + '</span>';
  }

export function toast(msg, kind) {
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

export function uid() {
    return 'proj-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

export function downloadJSON(filename, data) {
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    URL.revokeObjectURL(a.href);
  }

export function calcScore(ratings) {
    var totalWeight = criteria.reduce(function (s, c) { return s + c.weight; }, 0) || 1;
    var sum = criteria.reduce(function (s, c) {
      var r = (ratings && ratings[c.key]) || 0;
      var val = c.key === 'risk' || c.key === 'resources' ? (6 - r) : r;
      return s + val * c.weight;
    }, 0);
    return Math.round((sum / totalWeight) * 10) / 10;
  }

export function ragBadge(rag) {
    if (!rag) return '';
    return '<span class="badge" style="background:' + RAG_COLORS[rag] + ';color:#fff">' + esc(RAG_LABELS[rag]) + '</span>';
  }

export function goalTitles(ids) {
    return (ids || []).map(function (gid) {
      var g = goals.find(function (x) { return x.id === gid; });
      return g ? g.title : gid;
    }).join(', ');
  }

export function personName(id) {
    var p = persons.find(function (x) { return x.id === id; });
    return p ? p.name : (id || '–');
  }

export function personById(id) { return persons.find(function (x) { return x.id === id; }); }

export function deptName(id) {
    var d = departments.find(function (x) { return x.id === id; });
    return d ? d.name : id;
  }

export function effectiveCapacity(p) {
    return Math.round((p.weeklyHours || 40) * (p.availabilityPct != null ? p.availabilityPct : 100) / 100 * 10) / 10;
  }

export function allocationOf(personId) {
    var sum = 0;
    projects.forEach(function (p) {
      if (['active', 'planning'].indexOf(p.status) < 0) return;
      (p.assignments || []).forEach(function (a) { if (a.personId === personId) sum += (a.allocationPct || 0); });
    });
    return sum;
  }

export function validateProject(p, idx) {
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

export function validateAllProjects(list) {
    var errors = [];
    (list || []).forEach(function (p, i) { errors = errors.concat(validateProject(p, i)); });
    return errors;
  }

export function riskMatrixHtml(allRisks, interactive) {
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

export function allRisks() {
    var all = [];
    projects.forEach(function (p) { (p.risks || []).forEach(function (r) { all.push({ project: p, r: r }); }); });
    return all;
  }
