/* Auto-split from app.js – Modul: js/theme.js */


export function initTheme() {
    var saved = localStorage.getItem('theme');
    var theme = saved || (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    document.documentElement.setAttribute('data-theme', theme);
    updateThemeIcon(theme);
  }

export function updateThemeIcon(theme) {
    var btn = document.getElementById('theme-toggle');
    if (btn) btn.textContent = theme === 'dark' ? '☀️' : '🌙';
  }

export function toggleTheme() {
    var cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    var next = cur === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('theme', next);
    updateThemeIcon(next);
  }

export function applyConfig(cfg) {
    setConfig(cfg);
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
