/* Einstiegspunkt: Boot, Event-Listener, initiales Laden */
import { app, lang, setState, setToken } from './store.js';
import { route } from './router.js';
import { initTheme, toggleTheme, applyConfig } from './theme.js';
import { loadJSON, restLoadAll, apiMode } from './api.js';
import { loadI18n, setLang } from './i18n.js';
import { isLoggedIn, updateAuthUI, showLoginModal } from './auth.js';
import { validateAllProjects, esc, toast } from './helpers.js';

document.getElementById('footer-year').textContent = new Date().getFullYear();
window.addEventListener('hashchange', route);

initTheme();
document.getElementById('theme-toggle').addEventListener('click', toggleTheme);
document.getElementById('lang-select').addEventListener('change', function (e) { setLang(e.target.value); });

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(function (err) { console.warn('SW registration failed:', err); });
}

document.getElementById('auth-btn').addEventListener('click', function () {
  if (isLoggedIn()) {
    setToken(null);
    sessionStorage.removeItem('gh_token');
    updateAuthUI();
    toast('Abgemeldet. Nur noch Lesezugriff.', 'success');
    route();
  } else {
    showLoginModal();
  }
});

loadJSON('config.json')
  .then(function (cfg) {
    /* REST-Modus: Daten kommen von der API, nicht aus JSON-Dateien */
    if (cfg && cfg.api && cfg.api.mode === 'rest') {
      return Promise.all([Promise.resolve(cfg), restLoadAll(), loadI18n(lang)]).then(function (r) {
        return { config: r[0], rest: r[1] };
      });
    }
    return Promise.all([
      Promise.resolve(cfg),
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
    ]);
  })
  .then(function (results) {
    if (results.rest) {
      setState({ config: results.config, ...results.rest, schema: null });
    } else {
      setState({
        config: results[0],
        projects: results[1] || [],
        activity: results[2] || [],
        schema: results[3],
        goals: results[4] || [],
        programs: results[5] || [],
        knowledge: results[6] || [],
        criteria: results[7] || [],
        persons: results[8] || [],
        departments: results[9] || [],
        glossary: results[10] || []
      });
    }
    var cfg = results.rest ? results.config : results[0];
    var projs = results.rest ? results.rest.projects : (results[1] || []);
    applyConfig(cfg);

    var errors = validateAllProjects(projs);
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
