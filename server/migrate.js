'use strict';
/* Migrationen ausführen: wählt schema.<mode>.sql anhand DB-Modus (pg vs sqlite). */
const fs = require('fs');
const path = require('path');
const db = require('./db');

async function migrate() {
  const file = path.join(__dirname, 'schema.' + db.mode + '.sql');
  const sql = fs.readFileSync(file, 'utf8');
  await db.exec(sql);
  const now = new Date().toISOString();
  const ins = db.mode === 'pg'
    ? 'INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?) ON CONFLICT DO NOTHING'
    : 'INSERT OR IGNORE INTO schema_migrations (version, applied_at) VALUES (?, ?)';
  await db.run(ins, ['001_init', now]);
  console.log('Migration 001_init angewendet (mode=' + db.mode + ')');
}

if (require.main === module) {
  migrate().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });
}

module.exports = { migrate };
