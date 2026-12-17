/* Auto-split from app.js – Modul: js/auth.js */
import { token } from './store.js';
import { checkToken } from './api.js';
import { toast } from './helpers.js';

export function isLoggedIn() { return !!token; }

export function updateAuthUI() {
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

export function showLoginModal() {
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
          setToken(val);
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

export function canWrite() {
    if (!isLoggedIn()) {
      toast('Bitte zuerst mit GitHub anmelden, um Änderungen zu speichern.', 'error');
      return false;
    }
    return true;
  }
