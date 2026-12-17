'use strict';
/* DB-Abstraktion: Produktion = PostgreSQL (pg), Dev/Test = node:sqlite.
   Einheitliche async API: all/get/run/exec/tx. Platzhalter immer '?'. */

const MODE = process.env.PGUSER || process.env.DATABASE_URL ? 'pg' : 'sqlite';
let pgClient = null;
let sqliteDb = null;

function toPgParams(sql, params) {
  if (/\$1/.test(sql)) return { text: sql, values: params.map(p => p === undefined ? null : p) };
  let i = 0;
  return {
    text: sql.replace(/\?/g, () => '$' + (++i)),
    values: params.map(p => p === undefined ? null : p)
  };
}

async function pg() {
  if (!pgClient) {
    const { Client } = require('pg');
    pgClient = new Client({
      connectionString: process.env.DATABASE_URL,
      user: process.env.PGUSER, password: process.env.PGPASSWORD,
      host: process.env.PGHOST, port: process.env.PGPORT, database: process.env.PGDATABASE
    });
    await pgClient.connect();
  }
  return pgClient;
}

function sqlite() {
  if (!sqliteDb) {
    const { DatabaseSync } = require('node:sqlite');
    sqliteDb = new DatabaseSync(process.env.SQLITE_PATH || ':memory:');
    sqliteDb.exec('PRAGMA foreign_keys = ON;');
  }
  return sqliteDb;
}

function convertRow(row) {
  if (!row) return row;
  const out = {};
  for (const k of Object.keys(row)) {
    const v = row[k];
    if (typeof v === 'number' && /(_id$|^done$|^is_)/.test(k)) out[k] = v;
    else out[k] = v;
  }
  return out;
}

function upsertSql(table, cols, pk) {
  if (MODE === 'pg') {
    const vals = cols.map((_, i) => '$' + (i + 1)).join(', ');
    const upd = cols.filter(c => c !== pk).map(c => c + ' = EXCLUDED.' + c).join(', ');
    return 'INSERT INTO ' + table + ' (' + cols.join(', ') + ') VALUES (' + vals + ') ON CONFLICT (' + pk + ') DO UPDATE SET ' + upd;
  }
  return 'INSERT OR REPLACE INTO ' + table + ' (' + cols.join(', ') + ') VALUES (' + cols.map(() => '?').join(', ') + ')';
}

module.exports = {
  mode: MODE,
  upsertSql,
  async all(sql, params = []) {
    if (MODE === 'pg') {
      const c = await pg();
      const q = toPgParams(sql, params);
      const r = await c.query(q.text, q.values);
      return r.rows;
    }
    return sqlite().prepare(sql).all(...params);
  },
  async get(sql, params = []) {
    if (MODE === 'pg') {
      const c = await pg();
      const q = toPgParams(sql, params);
      const r = await c.query(q.text, q.values);
      return r.rows[0];
    }
    return sqlite().prepare(sql).get(...params);
  },
  async run(sql, params = []) {
    if (MODE === 'pg') {
      const c = await pg();
      const q = toPgParams(sql, params);
      const r = await c.query(q.text, q.values);
      return { changes: r.rowCount, lastId: r.rows[0] && r.rows[0].id };
    }
    const r = sqlite().prepare(sql).run(...params);
    return { changes: Number(r.changes), lastId: Number(r.lastInsertRowid) };
  },
  async exec(sql) {
    if (MODE === 'pg') { const c = await pg(); await c.query(sql); }
    else sqlite().exec(sql);
  },
  async tx(fn) {
    if (MODE === 'pg') {
      const c = await pg();
      await c.query('BEGIN');
      try { const r = await fn(); await c.query('COMMIT'); return r; }
      catch (e) { await c.query('ROLLBACK'); throw e; }
    }
    sqlite().exec('BEGIN');
    try { const r = await fn(); sqlite().exec('COMMIT'); return r; }
    catch (e) { sqlite().exec('ROLLBACK'); throw e; }
  }
};
