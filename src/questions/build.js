// Makes questions. Each one is run on two sets of data and kept only if common mistakes give a different result.
import { TOPICS, TOPIC_NAMES, rngFrom, shuffle, makeData, toTables } from './topics.js';
import { WORLDS, RANKS, LEVELS_PER_RANK, mixTemplate } from './templates.js';
import { runQuery } from '../runner/engine.js';
import { sameResult } from './compare.js';
import { makeTiles } from './tiles.js';

export { RANKS, LEVELS_PER_RANK };
export const PER_LEVEL = 15;
export const WORLD_SIZE = 10;
export const COURSE_LEVELS = WORLDS.length * WORLD_SIZE; // 500
export const worldOf = (level) => Math.floor((level - 1) / WORLD_SIZE) + 1;
export const worldTitle = (w) => WORLDS[w - 1]?.title ?? `Endless mix ${w - WORLDS.length}`;
export const patternId = (world, i) => (world > WORLDS.length ? 'mix' : `${world}.${i + 1}`);

const MISTAKES = [
  [/ > (?=\d)/, ' >= '], [/ >= (?=\d)/, ' > '], [/ < (?=\d)/, ' <= '], [/ <= (?=\d)/, ' < '], [/ > (?=\d)/, ' < '],
  [/ DESC/, ''], [/SELECT DISTINCT/, 'SELECT'], [/COUNT\(DISTINCT (\w+)\)/, 'COUNT($1)'], [/LEFT JOIN/, 'JOIN'], [/(?<!HAVING )COUNT\([ev]\.id\)/, 'COUNT(*)'],
  [/ OR /, ' AND '], [/( = '[^']*'| \)|<> '[^']*'|IN \([^)]*\)) AND /, '$1 OR '], [/COALESCE\((SUM\([^)]*\)), 0\)/, '$1'], [/ LIMIT \d+/, ''], [/ OFFSET \d+/, ''],
  [/ HAVING [^)]*?(?= ORDER BY| \)|$)/, ''], [/ WHERE (?!.*\)).*?(?= GROUP BY| ORDER BY|$)/, ''], [/PARTITION BY [\w.]+ ?/, ''], [/ AND (?=[ev]\.\w+ [<>])/, ' OR '], [/AVG\(/, 'SUM('], [/MAX\(/, 'MIN('],
  [/ ORDER BY (?!.*OVER)[^)]*$/, ''], [/ BETWEEN (\d+) AND/, ' > $1 AND 1000000 >'], [/ NOT IN /, ' IN '], [/ NOT EXISTS /, ' EXISTS '], [/UNION ALL/, 'UNION'], [/LEAD\(/, 'LAG('], [/ AND a\.id < b\.id/, ''], [/DENSE_RANK/, 'RANK'], [/ORDER BY id/, 'ORDER BY id DESC'],
];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function values(topic, d, rng) {
  const t = TOPICS[topic];
  const pick = (a) => a[Math.floor(rng() * a.length)];
  const num = (k, list = d.ents) => list.map((e) => e[k]).sort((a, b) => a - b);
  const n2 = num('n2'), n1 = num('n1'), am = num('amt', d.evs), n = n2.length;
  const sums = (list, by, k) => Object.values(list.reduce((m, r) => ({ ...m, [r[by]]: (m[r[by]] || 0) + r[k] }), {})).sort((a, b) => a - b);
  const cs = sums(d.ents, 'cat', 'n2'), vs = sums(d.evs, 'e', 'amt'), counts = Object.values(d.ents.reduce((m, r) => ({ ...m, [r.fk]: (m[r.fk] || 0) + 1 }), {}));
  const cats = shuffle(t.cats, rng), e0 = pick(d.ents), low = e0.name.toLowerCase().replace(/[^a-z]/g, '');
  const thing = topic === 'mart', dimPerson = topic === 'hospital' || topic === 'school';
  const [col, colB] = shuffle(['name', t.cat, t.n1, t.n2], rng), [colC, colD] = shuffle([t.cat, t.n1, t.n2], rng);
  const days = d.evs.map((v) => v.day).sort(), i1 = 2 + Math.floor(rng() * (days.length - 6)), mon = pick(days).slice(0, 7);
  const dTab = { key: 'D', name: t.D }, vTab = { key: 'V', name: t.V }, dc = shuffle(['name', t.attr, 'id'], rng), vc = shuffle(['id', t.vfk, t.day, t.amt], rng);
  return {
    ...t, ep: thing ? 'its' : 'their', eh: thing ? 'it has' : 'they have', dp: dimPerson ? 'their' : 'its', dh: dimPerson ? 'they have' : 'it has',
    a: n1[2 + Math.floor(rng() * (n - 4))], a0: n1[Math.floor(rng() * 2)], b: n2[2 + Math.floor(rng() * (n - 4))], lo: n2[1 + Math.floor(rng() * 2)], hi: n2[n - 2 - Math.floor(rng() * 2)], hi2: n2[n - 3], lo2: n2[2],
    mid: Math.round(n2.reduce((a, b) => a + b) / n), c: cats[0], c2: cats[1], c3: cats[2], L: e0.name[0], Z: low.at(-1), M: pick([...low]), S: low[1], e0, d: pick(d.dims)[0], city: pick(d.dims)[1],
    sb: cs[Math.min(1, cs.length - 1)], kc: pick(counts), m: am[2 + Math.floor(rng() * (am.length - 5))], mh: am[am.length - 2], sm: vs[Math.floor(vs.length / 2) - 1], vid: pick(d.evs).e,
    col, colB, colC, colD, k3: 2 + Math.floor(rng() * 3), k5: 5 * (1 + Math.floor(rng() * 10)), any: pick([{ key: 'E', name: t.E }, dTab, vTab]),
    oth: rng() < 0.4 ? { ...dTab, a: dc[0], b: dc[1] } : { ...vTab, a: vc[0], b: vc[1] }, dt: days[i1], dt2: days[i1 + 3], mon, monName: MONTHS[Number(mon.slice(5)) - 1],
  };
}

export function checkQuestion({ sql, tables, hidden, ordered, tieSql }) {
  const a = runQuery(tables, sql), h = runQuery(hidden, sql);
  if (a.error || h.error) return { bad: 'The answer does not run: ' + (a.error || h.error) };
  if (!a.rows.length || !h.rows.length || a.rows.length > 40) return { bad: 'The answer returns no rows, or too many.' };
  if (a.rows.length === 1 && a.rows[0].every((v) => v === null)) return { bad: 'The answer is empty.' };
  if (sameResult(a, h, ordered)) return { bad: 'Hidden data gives the same result.' };
  for (const [t, r] of [[tables, a], [hidden, h]]) {
    if (!sameResult(runQuery(t, sql, { reverse: true }), r, ordered)) return { bad: 'The answer depends on row order.' };
    if (tieSql) { const k = runQuery(t, tieSql); if (k.error) return { bad: 'Tie check does not run: ' + k.error }; const v = k.rows.map((x) => String(x[0])); if (new Set(v).size !== v.length) return { bad: 'Two rows tie in the sort.' }; }
  }
  for (const [re, to] of MISTAKES) {
    const m = sql.replace(re, to);
    if (m === sql) continue;
    const ma = runQuery(tables, m), mh = runQuery(hidden, m);
    if (!ma.error && !mh.error && sameResult(ma, a, ordered) && sameResult(mh, h, ordered)) return { bad: 'A common mistake would pass: ' + m };
  }
  return { result: a };
}

const tieFrom = (sql, opt, x) => {
  if (!opt?.ord) return null;
  if (opt.tieSql) return opt.tieSql;
  const m = /^#(\d)$/.exec(opt.ties);
  if (!m) return `SELECT ${opt.ties} FROM ${x.E}`;
  const body = sql.replace(/ ORDER BY (?!.*OVER)[^)]*(\([^)]*\)[^)]*)*$/, '');
  if (/^WITH/.test(body)) return null; // names are unique in these, totals are compared below
  let depth = 0, n = 1;
  for (const ch of body.slice(7, body.search(/ FROM (?![^(]*\) OVER)/))) { if (ch === '(') depth++; else if (ch === ')') depth--; else if (ch === ',' && !depth) n++; }
  return `WITH q(${Array.from({ length: n }, (_, i) => 'c' + (i + 1)).join(', ')}) AS (${body}) SELECT c${m[1]} FROM q`;
};

export function buildQuestion({ world, pattern = 0, topic, seed, size = 8, taken = new Set(), tries = 600 }) {
  let why = '';
  for (let tryNo = 0; tryNo < tries; tryNo++) {
    const rng = rngFrom(`${seed}|${tryNo}`);
    const base = makeData(topic, rng, { size }), x = values(topic, base, rng);
    const [prompt, sql, hint, need, opt] = world <= WORLDS.length ? WORLDS[world - 1].skills[pattern][1](x, rng) : mixTemplate(x, rng, true);
    const key = topic + ':' + prompt;
    if (taken.has(key)) { why = 'already used'; if (tryNo > 40) break; continue; }
    const tables = toTables(topic, base, need), hidden = toTables(topic, makeData(topic, rng, { size: size + 1 + Math.floor(rng() * 3), base }), need);
    const ordered = !!opt?.ord;
    const c = checkQuestion({ sql, tables, hidden, ordered, tieSql: tieFrom(sql, opt, x) });
    if (c.bad) { why = c.bad; continue; }
    if (ordered && /^WITH/.test(sql)) { const col = c.result.rows.map((r) => r.at(-1)); if (new Set(col).size !== col.length) { why = 'tie'; continue; } }
    taken.add(key);
    return { topic, world, pattern: patternId(world, pattern), skill: world <= WORLDS.length ? WORLDS[world - 1].skills[pattern][0] : 'Mixed skills', prompt, hint, tables, hidden, answer_sql: sql, ordered, fixed_cols: !!opt?.cols, tiles: makeTiles(sql, tables, rng), expected: { columns: c.result.columns, rows: c.result.rows } };
  }
  throw new Error(`No question for ${patternId(world, pattern)}, ${topic}: ${why}`);
}

// Which skills a level asks for. Levels 1 to 5 of a world each add one skill, 6 to 9 mix them, and level 10 is the boss.
export function planLevel(level, rng, off = new Set()) {
  const world = worldOf(level), n = (level - 1) % WORLD_SIZE;
  if (world > WORLDS.length) return Array.from({ length: PER_LEVEL }, (_, i) => (i % 3 === 2 ? { world: 26 + Math.floor(rng() * 24), pattern: Math.floor(rng() * 5) } : { world, pattern: 0 }));
  const ok = (w, p) => !off.has(patternId(w, p));
  const here = [0, 1, 2, 3, 4].filter((p) => ok(world, p)).map((pattern) => ({ world, pattern }));
  const older = (count, back) => {
    const from = [];
    for (let w = Math.max(1, world - back); w < world; w++) for (let p = 0; p < 5; p++) if (ok(w, p)) from.push({ world: w, pattern: p });
    return from.length ? Array.from({ length: count }, () => from[Math.floor(rng() * from.length)]) : [];
  };
  const fill = (list) => { const base = here.length ? here : older(5, 5); for (let i = 0; list.length < PER_LEVEL && base.length; i++) list.push(base[i % (n < 5 ? Math.min(n + 1, base.length) : base.length)]); return list.slice(0, PER_LEVEL); };
  const repeat = (s, k) => Array(k).fill(s);
  if (n < 5) {
    const fresh = ok(world, n) ? { world, pattern: n } : here[0] ?? older(1, 5)[0], before = here.filter((s) => s.pattern < n);
    const mixed = shuffle([...repeat(fresh, 3), ...Array.from({ length: before.length ? 5 : 0 }, (_, i) => before[before.length - 1 - (i % before.length)]), ...older(before.length ? 1 : 3, 3)], rng);
    return fill([...repeat(fresh, 4), ...mixed, ...repeat(fresh, 2)]);
  }
  if (n < 9) return fill([...shuffle([...here, ...here, ...older(3, 5)], rng), ...shuffle(here, rng).slice(0, 2)]);
  return fill([...shuffle([...older(6, 10), ...here], rng), ...shuffle(here, rng)]);
}

export function buildSet(plan, seed, { size = 8 } = {}) {
  const taken = new Set(), rng = rngFrom(seed + 'topics');
  let order = [];
  return plan.map((s, i) => {
    if (!order.length) order = shuffle(TOPIC_NAMES, rng);
    const first = order.shift();
    for (const topic of s.only ? [s.only] : [first, ...TOPIC_NAMES]) { try { return buildQuestion({ ...s, topic, seed: `${seed}-${i}-${topic}`, size, taken, tries: 200 }); } catch { /* try another topic */ } }
    return buildQuestion({ ...s, topic: s.only ?? first, seed: `${seed}-${i}-again`, size, tries: 900 }); // new data for a sentence already used
  });
}

// Lesson cards for a level: the idea, the new skill with a worked example, and a common mistake.
const lessons = new Map();
export function buildLesson(level) {
  const world = worldOf(level), n = (level - 1) % WORLD_SIZE, w = WORLDS[world - 1];
  if (!lessons.has(level)) {
    const example = (pattern, i = 0) => { const q = buildQuestion({ world, pattern, topic: TOPIC_NAMES[(level + i) % 5], seed: `lesson-${level}-${i}`, size: 6 }); return { type: 'example', title: q.skill, text: q.hint, ask: q.prompt, tables: q.tables, sql: q.answer_sql, result: q.expected }; };
    let cards;
    if (!w) cards = [{ type: 'idea', title: 'Endless mix', text: 'You finished the course. From here, every level mixes joins, groups, subqueries and window functions. There is no last level.' }, example(0)];
    else if (n < 5) cards = [{ type: 'idea', title: w.title, text: w.idea }, example(n), { type: 'mistake', title: 'Watch out', ...w.mistake }];
    else if (n < 9) cards = [{ type: 'recap', title: `${w.title}: practice`, text: 'You know all five skills of this world. Now they come in any order.', skills: w.skills.map((s) => s[0]) }, example(n - 5), { type: 'mistake', title: 'Remember', ...w.mistake }];
    else cards = [{ type: 'recap', title: `Boss level: ${w.title}`, text: level % LEVELS_PER_RANK === 0 ? `Beat this boss to earn the ${RANKS[level / LEVELS_PER_RANK - 1]} badge. It also asks about older worlds.` : 'The boss asks about this whole world and older ones too.', skills: w.skills.map((s) => s[0]) }, example(4)];
    lessons.set(level, { level, world, worldTitle: worldTitle(world), boss: n === 9, cards });
    if (lessons.size > 600) lessons.delete(lessons.keys().next().value);
  }
  return lessons.get(level);
}
