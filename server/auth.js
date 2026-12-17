'use strict';
/* Auth: GitHub OAuth Device Flow + Sessions + Rollen (viewer/editor/admin).
   Dev-Bypass: ALLOW_DEV_TOKEN=1 erlaubt POST /api/auth/dev (nur lokales Testen!). */
const crypto = require('crypto');
const db = require('./db');

const GITHUB_CLIENT_ID = process.env.GITHUB_CLIENT_ID || '';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 Tage

async function githubFetch(url, body, token) {
  const res = await fetch(url, {
    method: body ? 'POST' : 'GET',
    headers: {
      'Accept': 'application/json',
      'Content-Type': 'application/json',
      ...(token ? { 'Authorization': 'Bearer ' + token } : {}),
      ...(body && !token ? { 'User-Agent': 'portfolio-api' } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });
  return res.json();
}

async function startDeviceFlow() {
  if (!GITHUB_CLIENT_ID) throw httpError(500, 'GITHUB_CLIENT_ID nicht konfiguriert');
  const r = await githubFetch('https://github.com/login/device/code', {
    client_id: GITHUB_CLIENT_ID, scope: 'read:user user:email'
  });
  return r; // { device_code, user_code, verification_uri, interval, expires_in }
}

async function pollDeviceFlow(deviceCode) {
  const r = await githubFetch('https://github.com/login/oauth/access_token', {
    client_id: GITHUB_CLIENT_ID, device_code: deviceCode,
    grant_type: 'urn:ietf:params:oauth:grant-type:device_code'
  });
  if (r.error) return { pending: r.error !== 'authorization_pending', error: r.error };
  const ghUser = await githubFetch('https://api.github.com/user', null, r.access_token);
  const email = ghUser.email || '';
  let user = await db.get('SELECT * FROM users WHERE github_login = ?', [ghUser.login]);
  if (!user) {
    const count = await db.get('SELECT COUNT(*) AS c FROM users', []);
    const role = Number(count.c) === 0 ? 'admin' : 'viewer';
    await db.run('INSERT INTO users (github_login, email, role, created_at) VALUES (?, ?, ?, ?)',
      [ghUser.login, email, role, new Date().toISOString()]);
    user = await db.get('SELECT * FROM users WHERE github_login = ?', [ghUser.login]);
  }
  const token = crypto.randomUUID() + crypto.randomUUID().replace(/-/g, '');
  const now = Date.now();
  await db.run('INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)',
    [token, user.id, new Date(now).toISOString(), new Date(now + SESSION_TTL_MS).toISOString()]);
  return { token, user: publicUser(user) };
}

async function devLogin(login, role) {
  if (process.env.ALLOW_DEV_TOKEN !== '1') throw httpError(403, 'Dev-Login deaktiviert');
  let user = await db.get('SELECT * FROM users WHERE github_login = ?', [login]);
  if (!user) {
    const count = await db.get('SELECT COUNT(*) AS c FROM users', []);
    const r = role || (Number(count.c) === 0 ? 'admin' : 'viewer');
    await db.run('INSERT INTO users (github_login, email, role, created_at) VALUES (?, ?, ?, ?)',
      [login, login + '@local', r, new Date().toISOString()]);
    user = await db.get('SELECT * FROM users WHERE github_login = ?', [login]);
  }
  const token = 'dev-' + crypto.randomUUID();
  const now = Date.now();
  await db.run('INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)',
    [token, user.id, new Date(now).toISOString(), new Date(now + SESSION_TTL_MS).toISOString()]);
  return { token, user: publicUser(user) };
}

async function logout(token) {
  await db.run('DELETE FROM sessions WHERE token = ?', [token]);
}

async function userByToken(token) {
  if (!token) return null;
  const s = await db.get('SELECT * FROM sessions WHERE token = ?', [token]);
  if (!s || new Date(s.expires_at) < new Date()) return null;
  const u = await db.get('SELECT * FROM users WHERE id = ?', [s.user_id]);
  return u || null;
}

function publicUser(u) {
  return { id: u.id, githubLogin: u.github_login, email: u.email, role: u.role };
}

function httpError(status, message) {
  const e = new Error(message);
  e.status = status;
  return e;
}

const ROLE_LEVEL = { viewer: 1, editor: 2, admin: 3 };
function requireRole(user, role) {
  if (!user) throw httpError(401, 'Nicht angemeldet');
  if (ROLE_LEVEL[user.role] < ROLE_LEVEL[role]) throw httpError(403, 'Keine Berechtigung (Rolle ' + role + ' erforderlich)');
}

module.exports = { startDeviceFlow, pollDeviceFlow, devLogin, logout, userByToken, publicUser, requireRole, httpError, ROLE_LEVEL };
