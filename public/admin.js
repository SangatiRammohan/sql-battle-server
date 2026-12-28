const $ = (id) => document.getElementById(id);
let token = null;
try { token = sessionStorage.getItem('admin'); } catch { /* storage is off */ }
const keep = (t) => { token = t; try { t ? sessionStorage.setItem('admin', t) : sessionStorage.removeItem('admin'); } catch { /* storage is off */ } };
async function api(path, body) {
  const r = await fetch('/api' + path, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', ...(token && { authorization: 'Bearer ' + token }) }, body: body && JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'Could not reach the server.');
  return d;
}
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const table = (cols, rows, name) => el('div', { className: 'scroll' }, el('strong', { textContent: name }), el('table', {}, el('tr', {}, ...cols.map((c) => el('th', { textContent: c }))), ...rows.map((r) => el('tr', {}, ...r.map((v) => el('td', { textContent: v === null ? 'NULL' : v }))))));

const sample = (q) => [el('h3', { textContent: q.prompt }), ...(q.hint ? [el('p', { className: 'meta', textContent: 'Hint: ' + q.hint })] : []), el('pre', { textContent: q.sql }),
  el('div', { className: 'data' }, ...q.tables.map((t) => table(t.columns.map((c) => c.name), t.rows, t.name)), table(q.expected.columns, q.expected.rows, 'Correct result'))];
const button = (text, cls, path) => el('button', { className: cls, textContent: text, onclick: async (e) => { e.target.disabled = true; try { await api('/admin' + path, {}); await stats(); await load(); } catch (x) { $('msg').textContent = x.message; e.target.disabled = false; } } });
const skillCard = (s) => el('article', { className: 'card' }, el('p', { className: 'meta', textContent: `Skill ${s.id}: ${s.name}` + (s.tries ? `, ${Math.round((100 * s.right) / s.tries)}% correct from ${s.tries} answers` : '') }),
  ...(s.off ? [el('p', { className: 'report', textContent: 'Off: ' + s.off })] : []), ...sample(s.sample),
  s.off ? button('Turn on again', 'main', `/skills/${s.id}/on`) : button('Turn off', 'bad', `/skills/${s.id}/off`));
const reportCard = (r) => el('article', { className: 'card' }, el('p', { className: 'report', textContent: `${r.username ?? 'Deleted player'}: ${r.reason}` }), el('p', { className: 'meta', textContent: `Skill ${r.pattern}${r.off ? ', now off' : ''}` }),
  ...sample({ prompt: r.prompt, sql: r.answer_sql, tables: r.tables, expected: r.expected }), el('div', { className: 'bar' }, button('Close report', 'main', `/reports/${r.id}/close`), r.off ? button('Turn skill on again', '', `/skills/${r.pattern}/on`) : r.pattern === 'mix' ? '' : button('Turn skill off', 'bad', `/skills/${r.pattern}/off`)));

async function stats() { const s = await api('/admin/stats'); $('stats').textContent = `${s.players} players, ${s.battles} battles, ${s.levels_played} levels played, ${s.skills - s.off} of ${s.skills} skills on, ${s.reports} open reports`; }
let turn = 0; // only the newest request may draw the page
async function load() {
  const mine = ++turn;
  const skills = $('show').value === 'skills';
  $('worldBox').hidden = $('again').hidden = !skills;
  $('msg').textContent = 'Loading...';
  try {
    if (skills) { const d = await api('/admin/skills?world=' + $('world').value); if (mine !== turn) return; $('list').replaceChildren(...d.skills.map(skillCard)); $('msg').textContent = `World ${d.world}: ${d.title}. ${d.idea}`; }
    else { const d = await api('/admin/reports'); if (mine !== turn) return; $('list').replaceChildren(...d.map(reportCard)); $('msg').textContent = d.length ? `${d.length} open reports` : 'No open reports.'; }
  } catch (e) { if (mine !== turn) return; $('list').replaceChildren(); $('msg').textContent = e.message; }
}
async function open() {
  try { await stats(); $('login').hidden = true; $('app').hidden = false; $('out').hidden = false; load(); }
  catch (e) { keep(null); $('loginMsg').textContent = e.message === 'Admins only.' ? 'This account is not an admin yet. Run the make-admin command, then log in again.' : e.message; }
}
$('login').onsubmit = async (e) => { e.preventDefault(); $('loginMsg').textContent = ''; try { keep((await api('/auth/login', Object.fromEntries(new FormData($('login'))))).token); open(); } catch (x) { $('loginMsg').textContent = x.message; } };
$('out').onclick = () => { keep(null); location.reload(); };
$('show').onchange = $('world').onchange = $('again').onclick = load;
if (token) open();
