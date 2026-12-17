/* Auto-split from app.js – Modul: js/router.js */
import { activity, app, departments, glossary, goals, knowledge, persons, programs, projects, setReroute } from './store.js';
import { viewDashboard, viewDetail, viewEditor, viewProjects } from './views/core.js';
import { viewActivity, viewAnfrage, viewDepartments, viewGlossary, viewKnowledge, viewKnowledgeDetail, viewPersonDetail, viewPersons, viewSearch } from './views/org.js';
import { viewBudgets, viewCapacity, viewGoals, viewMilestones, viewPairwise, viewProgramDetail, viewPrograms, viewQm, viewReports, viewRequestDetail, viewRequests, viewResources, viewRisks, viewSponsor, viewTimeline } from './views/ppm.js';
import { allRisks, riskMatrixHtml } from './helpers.js';
import { updateAuthUI } from './auth.js';

export function route() {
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

setReroute(route);
