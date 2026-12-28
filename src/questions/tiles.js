// Splits a query into tappable blocks. Joined with spaces, the blocks are valid SQL.
const PAIRS = [['GROUP', 'BY'], ['ORDER', 'BY'], ['PARTITION', 'BY'], ['LEFT', 'JOIN'], ['IS', 'NULL'], ['NOT', 'IN'], ['NOT', 'EXISTS'], ['NOT', 'LIKE'], ['NOT', 'BETWEEN'], ['UNION', 'ALL'], ['SELECT', 'DISTINCT']];
const AGG = /^(COUNT|SUM|AVG|MIN|MAX|UPPER|LOWER|LENGTH)$/;

export function splitTiles(sql) {
  const raw = sql.match(/'(?:[^']|'')*'|[A-Za-z_][\w.]*|\d+(?:\.\d+)?|<>|>=|<=|\|\||[^\s]/g);
  const out = [];
  for (let i = 0; i < raw.length; i++) {
    const pair = PAIRS.find(([a, b]) => raw[i] === a && raw[i + 1] === b);
    if (pair) { out.push(pair.join(' ')); i++; continue; }
    if ((raw[i] === 'FROM' || raw[i] === 'JOIN') && /^[a-z]/.test(raw[i + 1])) { out.push(raw[i] + ' ' + raw[++i]); continue; }
    if (out.at(-1) === 'LEFT JOIN' && /^[a-z]/.test(raw[i])) { out[out.length - 1] += ' ' + raw[i]; continue; }
    if (/^[a-z]$/.test(raw[i]) && /^(FROM|JOIN|LEFT JOIN) [a-z_]+$/.test(out.at(-1) ?? '')) { out[out.length - 1] += ' ' + raw[i]; continue; } // FROM players e
    if (/^[a-z]\.\w+$/.test(raw[i]) && /^(>|<|=|>=|<=|<>)$/.test(raw[i + 1] || '') && /^[a-z]\.\w+$/.test(raw[i + 2] || '')) { out.push(raw.slice(i, i + 3).join(' ')); i += 2; continue; } // d.id = e.team_id
    if (/^(THEN|ELSE)$/.test(raw[i])) { out.push(raw[i] + ' ' + raw[++i]); continue; }
    if (raw[i] === 'CASE') { out.push('CASE WHEN'); i++; continue; }
    if (raw[i] === 'ROWS') { out.push(raw.slice(i, i + 7).join(' ')); i += 6; continue; }
    if (/^(>|<|=|>=|<=|<>)$/.test(raw[i]) && /^('|\d)/.test(raw[i + 1] || '')) { out.push(raw[i] + ' ' + raw[++i]); continue; }
    if (/^(LIMIT|OFFSET)$/.test(raw[i])) { out.push(raw[i] + ' ' + raw[++i]); continue; }
    if (raw[i + 1] === '(' && /^[A-Z_]+$/.test(raw[i]) && raw[i + 2] === ')') { out.push(raw[i] + '()'); i += 2; continue; }
    if (AGG.test(raw[i]) && raw[i + 1] === '(' && raw[i + 3] === ')') { out.push(`${raw[i]}(${raw[i + 2]})`); i += 3; continue; }
    if (raw[i] === 'COUNT' && raw[i + 2] === 'DISTINCT' && raw[i + 4] === ')') { out.push(`COUNT(DISTINCT ${raw[i + 3]})`); i += 4; continue; }
    out.push(raw[i]);
  }
  return out;
}

export const joinTiles = (tiles, picks) => picks.map((i) => tiles[i]).join(' ');

export function makeTiles(sql, tables, rng) {
  const real = splitTiles(sql);
  const cols = [...new Set(tables.flatMap((t) => t.columns.map((c) => c.name)))].filter((c) => !real.some((r) => r.includes(c)));
  const extra = [];
  if (cols.length) extra.push(cols[Math.floor(rng() * cols.length)]);
  const agg = real.find((r) => /^(SUM|AVG|MIN|MAX|COUNT)\(\w/.test(r));
  if (agg) extra.push(agg.replace(/^\w+/, (f) => ({ SUM: 'AVG', AVG: 'SUM', MIN: 'MAX', MAX: 'MIN', COUNT: 'SUM' })[f]));
  else if (real.includes('COUNT(*)')) extra.push('COUNT(name)');
  if (real.includes('WHERE') && !real.includes('HAVING')) extra.push('HAVING');
  else if (real.includes('DESC')) extra.push('ASC');
  else if (!real.includes('WHERE')) extra.push('WHERE');
  const all = [...real, ...extra.filter((e) => !real.includes(e))];
  for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
  return all;
}
