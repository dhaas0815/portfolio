/* Auto-split from app.js – Modul: js/i18n.js */
import { i18nDict, lang, reroute, setLangState, setI18nDict } from './store.js';
import { loadJSON } from './api.js';
import { isLoggedIn } from './auth.js';

export function t(key) {
    return i18nDict[key] || (i18nDict.__fallback && i18nDict.__fallback[key]) || key;
  }

export function setLang(l) {
    setLangState(l);
    localStorage.setItem('lang', l);
    loadI18n(l).then(function () { reroute(); });
  }

export function loadI18n(l) {
    return Promise.all([
      loadJSON('i18n/' + l + '.json').catch(function () { return {}; }),
      l !== 'de' ? loadJSON('i18n/de.json').catch(function () { return {}; }) : Promise.resolve({})
    ]).then(function (r) {
      setI18nDict(r[0], r[1]);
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
