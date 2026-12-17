'use strict';
/* Zero-Dependency HTTP-Server: node:http + Router + JSON. */
const http = require('http');
const { migrate } = require('./migrate');
const { registerRoutes } = require('./routes');
const auth = require('./auth');

const routes = [];
function register(method, pattern, handler, opts) {
  const segs = pattern.split('/').filter(Boolean);
  routes.push({ method, segs, handler, write: !!(opts && opts.write) });
}
registerRoutes(register);

function match(segs, pathSegs) {
  const params = {};
  for (let i = 0; i < segs.length; i++) {
    if (segs[i].startsWith(':')) params[segs[i].slice(1)] = decodeURIComponent(pathSegs[i]);
    else if (segs[i] !== pathSegs[i]) return null;
  }
  return pathSegs.length === segs.length ? params : null;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', c => { data += c; if (data.length > 5e6) reject(new Error('Body zu groß')); });
    req.on('end', () => {
      if (!data) return resolve({});
      try { resolve(JSON.parse(data)); } catch { reject(auth.httpError(400, 'Ungültiges JSON')); }
    });
    req.on('error', reject);
  });
}

function send(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': process.env.ALLOWED_ORIGIN || '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS'
  });
  res.end(body);
}

async function createServer() {
  await migrate();
  return http.createServer(async (req, res) => {
    try {
      if (req.method === 'OPTIONS') return send(res, 204, {});
      const u = new URL(req.url, 'http://x');
      const pathSegs = u.pathname.split('/').filter(Boolean);
      const query = Object.fromEntries(u.searchParams.entries());
      req.query = query;
      req.body = await readBody(req);
      const authHeader = req.headers['authorization'] || '';
      req.token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
      req.user = await auth.userByToken(req.token);

      for (const r of routes) {
        if (r.method !== req.method) continue;
        const params = match(r.segs, pathSegs);
        if (!params) continue;
        req.params = params;
        const out = await r.handler(req, {
          json: (status, obj) => send(res, typeof status === 'number' ? status : 200, obj === undefined ? status : obj)
        });
        if (out !== undefined) send(res, 200, out);
        return;
      }
      send(res, 404, { error: 'Route nicht gefunden: ' + req.method + ' ' + u.pathname });
    } catch (e) {
      console.error(e);
      send(res, e.status || 500, { error: e.message || 'Interner Fehler' });
    }
  });
}

if (require.main === module) {
  const port = parseInt(process.env.PORT || '3000', 10);
  createServer().then(s => s.listen(port, () => console.log('portfolio-api läuft auf Port ' + port)));
}

module.exports = { createServer };
