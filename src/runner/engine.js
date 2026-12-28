// Runs one SELECT against a throwaway in-memory SQLite database.
import initSqlJs from 'sql.js';

const MAX_ROWS = 500;
const MAX_CELL = 5000;
const SQL = await initSqlJs();
const ident = (s) => '"' + String(s).replace(/"/g, '""') + '"';

function stripComments(sql) {
  return sql.replace(/'(?:[^']|'')*'|"(?:[^"]|"")*"|--[^\n]*|\/\*[\s\S]*?\*\//g, (m) => (m[0] === '-' || m[0] === '/' ? ' ' : m));
}

export function runQuery(tables, sql, { reverse = false } = {}) {
  const clean = stripComments(String(sql)).trim().replace(/;\s*$/, '');
  if (!clean) return { error: 'Write a query first.' };
  if (clean.length > 4000) return { error: 'The query is too long.' };
  if (!/^(select|with)\b/i.test(clean)) return { error: 'Only SELECT queries are allowed.' };
  const db = new SQL.Database();
  try {
    for (const t of tables) {
      db.run(`CREATE TABLE ${ident(t.name)} (${t.columns.map((c) => ident(c.name) + ' ' + c.type).join(', ')})`);
      const ins = db.prepare(`INSERT INTO ${ident(t.name)} VALUES (${t.columns.map(() => '?').join(',')})`);
      for (const r of reverse ? [...t.rows].reverse() : t.rows) ins.run(r);
      ins.free();
    }
    if (reverse) db.run('PRAGMA reverse_unordered_selects = ON');
    db.run('PRAGMA hard_heap_limit = 33554432');
    db.run('PRAGMA query_only = ON');
    let out = null;
    for (const st of db.iterateStatements(clean)) {
      if (out) return { error: 'Send one query at a time.' };
      const columns = st.getColumnNames();
      const rows = [];
      while (st.step()) {
        if (rows.length >= MAX_ROWS) return { error: `The query returns more than ${MAX_ROWS} rows.` };
        const r = st.get();
        for (const v of r) {
          if (v instanceof Uint8Array) return { error: 'Binary values are not supported.' };
          if (typeof v === 'string' && v.length > MAX_CELL) return { error: 'A value in the result is too long.' };
        }
        rows.push(r);
      }
      out = { columns, rows };
    }
    return out ?? { error: 'Write a query first.' };
  } catch (e) {
    return { error: String(e.message || e).slice(0, 300) };
  } finally {
    try { db.close(); } catch { /* the database is thrown away */ }
  }
}
