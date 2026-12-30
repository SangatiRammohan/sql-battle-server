// The admin dashboard. No build step: this file is served as it is.
const $ = (id) => document.getElementById(id);
let token = null, me = null;
try { token = sessionStorage.getItem('admin'); } catch { /* storage is off */ }
const keep = (t) => { token = t; try { t ? sessionStorage.setItem('admin', t) : sessionStorage.removeItem('admin'); } catch { /* storage is off */ } };
async function call(path, body) {
  let r;
  try { r = await fetch('/api' + path, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', ...(token && { authorization: 'Bearer ' + token }) }, body: body && JSON.stringify(body) }); } catch { throw new Error('No connection to the server. Trying again soon.'); }
  if (r.ok) return r;
  const d = await r.json().catch(() => ({}));
  if (r.status === 401 && me) { keep(null); location.reload(); }
  throw new Error(d.error || 'The server did not answer.');
}
const api = async (path, body) => (await call(path, body)).json();
const admin = (path, body) => api('/admin/' + path, body);

// Builds elements. Text is always set as text, so nothing a player writes can run here.
function el(spec, props, ...kids) {
  if (props === null || typeof props !== 'object' || props instanceof Node || Array.isArray(props)) { kids.unshift(props); props = {}; }
  const [tag, ...cls] = spec.split('.'), e = document.createElement(tag || 'div'); if (cls.length) e.className = cls.join(' ');
  for (const [k, v] of Object.entries(props)) if (k.startsWith('on')) e[k] = v; else if (v !== undefined && v !== false && v !== null) e.setAttribute(k, v === true ? '' : v);
  e.append(...kids.flat(9).filter((x) => x !== null && x !== undefined && x !== false).map((x) => (x instanceof Node ? x : String(x)))); return e;
}
const num = (n) => Number(n ?? 0).toLocaleString('en-IN'), many = (n, one, more = one === 'match' ? 'matches' : one + 's') => `${num(n)} ${n === 1 ? one : more}`, cap = (s) => s[0].toUpperCase() + s.slice(1);
const when = (d) => new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }), date = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
function ago(d) { if (!d) return 'Not recorded'; const s = (Date.now() - new Date(d)) / 1000; return s < 60 ? 'Just now' : s < 3600 ? Math.floor(s / 60) + ' min ago' : s < 86400 ? many(Math.floor(s / 3600), 'hour') + ' ago' : s < 86400 * 7 ? many(Math.floor(s / 86400), 'day') + ' ago' : date(d); }
const clock = (s) => (s === null || s === undefined ? '-' : Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'));
const link = (id, name) => (id ? el('a', { href: '#player/' + id }, name) : el('b', name ?? 'Deleted player'));
const table = (heads, rows, empty) => el('.card.table', rows.length ? el('.scroll', { tabindex: 0, role: 'region', 'aria-label': 'Table' }, el('table', el('thead', el('tr', heads.map((h) => el(h[0] === '#' ? 'th.n' : 'th', { scope: 'col' }, h.replace('#', ''))))), el('tbody', rows.map((r) => el('tr', r.map((c, i) => el(heads[i][0] === '#' ? 'td.n' : 'td', c))))))) : el('p.empty', empty));

function dialog(title, kids, buttons) {
  const d = $('dialog'), msg = el('p.error', { role: 'alert' });
  return new Promise((done) => {
    d.replaceChildren(el('form', { method: 'dialog', onsubmit: (e) => e.preventDefault() }, el('h2', title), kids, msg, el('.row', buttons.map(([text, cls, fn]) => el('button.btn' + cls, { type: 'button', onclick: async (e) => { e.target.disabled = true; try { const r = await fn?.(e.target); if (r !== 'stay') d.close(); } catch (x) { msg.textContent = x.message; } e.target.disabled = false; } }, text)))));
    d.onclose = () => done(); d.showModal();
  });
}

// ---- What admins did
const SAY = { block: (d) => `blocked ${d.name}`, unblock: (d) => `unblocked ${d.name}`, reset: (d) => `gave ${d.name} a temporary password`, csv: (d) => `downloaded the player list (${many(d.count, 'player')})`, skill_off: (d) => `turned off skill ${d.skill} (${d.skillName})`, skill_on: (d) => `turned on skill ${d.skill} (${d.skillName})`, report_closed: () => 'closed a report' };
const place = (p) => (p.city ? [p.city, p.region !== p.city && p.region, p.country].filter(Boolean).join(', ') : null);

// ---- Pages. Each returns { nodes, every, tick } and "tick" keeps it fresh.
const head = (title, ...extra) => el('.head', el('h1', title), extra);
const stat = (value, name, note, href) => el(href ? 'a.card.stat' : '.card.stat', href ? { href } : {}, el('strong', num(value)), name, note ? el('br') : null, note ? el('small', note) : null);
const shortDay = (d) => new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
function chart(title, key, days, word) {
  const max = Math.max(...days.map((d) => d[key])), top = Math.max(max, 4), sum = days.reduce((n, d) => n + d[key], 0), tip = $('tip');
  const show = (e, d) => { const r = e.currentTarget.getBoundingClientRect(); tip.textContent = `${shortDay(d.day)}: ${many(d[key], word)}`; tip.hidden = false; const w = tip.offsetWidth / 2 + 6; tip.style.left = Math.min(innerWidth - w, Math.max(w, r.left + r.width / 2)) + 'px'; tip.style.top = r.bottom - (r.height * d[key]) / top - 8 + 'px'; }, hide = () => { tip.hidden = true; };
  return el('section.card', el('.chart-top', el('h2', title), key === 'active' ? null : el('b', num(sum) + ' in 30 days')),
    el('.plot', el('em', top), days.map((d) => { const bar = el('span'); bar.style.height = (100 * d[key]) / top + '%'; return el('button', { type: 'button', 'aria-label': `${shortDay(d.day)}: ${many(d[key], word)}`, onmouseenter: (e) => show(e, d), onfocus: (e) => show(e, d), onmouseleave: hide, onblur: hide }, bar); })),
    el('.axis', el('span', shortDay(days[0].day)), el('span', shortDay(days[15].day)), el('span', 'Today')));
}
const PAGES = {
  async overview() {
    const draw = (o) => [head('Overview', el('span.live', el('span.dot.on'), many(o.online, 'player') + ' online now')),
      el('.stats', stat(o.players, 'Players', num(o.new_today) + ' new today', '#players'), stat(o.active_today, 'Active today', num(o.active_week) + ' in the last 7 days'), stat(o.playing, 'Matches being played', 'Right now', '#battles'), stat(o.queries_today, 'Queries today', 'All players'),
        stat(o.levels, 'Levels finished', 'All time'), stat(o.battles, '1v1 battles', 'All time', '#battles?kind=battle'), stat(o.solos, 'Solo matches', 'All time', '#battles?kind=solo'), stat(o.reports, 'Open reports', o.off ? many(o.off, 'skill') + ' turned off' : 'All skills are on', '#reports')),
      el('.charts', chart('Active players each day', 'active', o.days, 'player'), chart('New players', 'signups', o.days, 'player'), chart('Levels finished', 'levels', o.days, 'level'), chart('Matches played', 'matches', o.days, 'match')),
      el('.cols', el('section', el('h2', 'Players by city'), el('p.soft', `${num(o.located)} of ${many(o.players, 'player')} shared their city.`), table(['City', '', '#Players'], o.cities.map((c) => { const bar = el('i'); bar.style.width = (100 * c.players) / o.cities[0].players + '%'; return [el('a', { href: '#players?q=' + encodeURIComponent(c.city) }, place(c)), el('.meter', el('span', bar)), num(c.players)]; }), 'Nobody has shared a city yet.')),
        el('section', el('h2', 'Admin actions'), el('p.soft', 'Passwords, blocks, downloads and question changes.'), table(['Who', 'What', 'When'], o.log.map((a) => [el('b', a.admin), SAY[a.type]?.(a.data) ?? a.type, el('span.nowrap', when(a.created_at))]), 'No admin actions yet.'))),
      el('details.card', el('summary', 'See the numbers'), table(['Day', '#Active players', '#New players', '#Levels finished', '#Matches'], [...o.days].reverse().map((d) => [shortDay(d.day), num(d.active), num(d.signups), num(d.levels), num(d.matches)]))), el('p.soft', `The database uses ${(o.db_size / 1048576).toFixed(1)} MB. Player queries are deleted after 31 days.`)];
    const o = await admin('overview'); badge(o.reports);
    return { nodes: draw(o), every: 30, tick: async () => { const n = await admin('overview'); badge(n.reports); return document.querySelector('#page details[open], .plot button:focus') ? null : draw(n); } };
  },

  async players(_a, q) {
    const f = { q: q.get('q') ?? '', sort: q.get('sort') ?? 'seen', show: q.get('show') ?? '', page: q.get('page') ?? '' }, set = (k) => ({ onchange: (e) => { f[k] = e.target.value; f.page = ''; go('players', f); } });
    const load = () => admin('players?' + new URLSearchParams(f)), body = (d) => table(['Player', '#Level', '#XP', '#Streak', '#Battle wins', 'Location', 'Last seen', 'Joined', ''], d.rows.map((p) => [el('span.nowrap', link(p.id, p.username), ' ', p.is_admin && el('span.pill.info', 'Admin'), p.blocked && el('span.pill.bad', 'Blocked')), num(p.level), num(p.xp), num(p.streak), num(p.wins), place(p) ?? el('span.soft', 'Not shared'), seen(p), el('span.nowrap', date(p.created_at)), el('a', { href: '#player/' + p.id, 'aria-label': 'Open ' + p.username }, 'Open')]), 'No players match this search.');
    const d = await load(); let list = body(d);
    const csv = el('button.btn', { onclick: async () => { csv.disabled = true; try { const url = URL.createObjectURL(await (await call('/admin/players.csv')).blob()); el('a', { href: url, download: 'sql-battle-players.csv' }).click(); setTimeout(() => URL.revokeObjectURL(url), 5000); } catch (e) { alertBar(e.message); } csv.disabled = false; } }, 'Download CSV');
    return { nodes: [head('Players', el('span.soft', many(d.total, 'player')), csv),
      el('.filters', el('label', 'Search', el('input', { type: 'search', value: f.q, placeholder: 'Username or city', maxlength: 40, ...set('q') })), el('label', 'Show', select([['', 'Everyone'], ['online', 'Online now'], ['blocked', 'Blocked']], f.show, set('show'))), el('label', 'Sort by', select([['seen', 'Last seen'], ['newest', 'Newest'], ['level', 'Highest level'], ['xp', 'Most XP'], ['streak', 'Longest streak'], ['name', 'Name'], ['place', 'Location']], f.sort, set('sort')))),
      list, d.pages > 1 && el('.pages', el('button.btn', { disabled: d.page === 0, onclick: () => go('players', { ...f, page: d.page - 1 }) }, 'Back'), `Page ${d.page + 1} of ${d.pages}`, el('button.btn', { disabled: d.page + 1 >= d.pages, onclick: () => go('players', { ...f, page: d.page + 1 }) }, 'Next'))],
      every: 20, tick: async () => { const n = body(await load()); if (!list.contains(document.activeElement)) { list.replaceWith(n); list = n; } } };
  },

  async player(id) {
    const p = await admin('players/' + encodeURIComponent(id)), t = p.totals;
    const reset = () => dialog(`Reset the password of ${p.username}?`, el('p', 'They will be logged out everywhere and need the temporary password to come back. It works for 48 hours.'), [['Cancel', ''], ['Reset password', '.main', async () => {
      const { password } = await admin(`players/${p.id}/reset-password`, {});
      setTimeout(() => dialog('Temporary password', [el('p', `Give this to ${p.username} in private. You will not see it again.`), el('p.secret', password), el('p.soft', 'The game asks them to choose a new password after login.')], [['Copy', '', async (b) => { await navigator.clipboard.writeText(password); b.textContent = 'Copied'; return 'stay'; }], ['Done', '.main']]).then(show));
    }]]);
    const block = () => dialog(p.blocked ? `Unblock ${p.username}?` : `Block ${p.username}?`, el('p', p.blocked ? 'They can log in and play again.' : 'They will be logged out now and cannot log in until you unblock them. Their progress is kept.'), [['Cancel', ''], [p.blocked ? 'Unblock' : 'Block', p.blocked ? '.main' : '.bad', async () => { await admin(`players/${p.id}/${p.blocked ? 'unblock' : 'block'}`, {}); show(); }]]);
    return { nodes: [el('a', { href: '#players' }, 'All players'), head(p.username, p.is_admin ? el('span.pill.info', 'Admin') : [el('button.btn', { onclick: reset }, 'Reset password'), el('button.btn' + (p.blocked ? '' : '.bad'), { onclick: block }, p.blocked ? 'Unblock' : 'Block')]),
      el('.row', seen(p), el('span.soft', 'Joined ' + date(p.created_at)), el('span.soft', place(p) ? 'From ' + place(p) : 'Location not shared'), p.blocked && el('span.pill.bad', 'Blocked'), p.temp_until && el('span.pill', 'Has a temporary password')),
      el('.stats', stat(p.level, 'Current level', p.worldTitle), stat(p.levels_done, 'Levels finished'), stat(p.xp, 'XP', num(p.streak) + ' day streak'), stat(p.match_count, 'Matches', many(p.wins, 'battle win')), stat(t.tries, 'Queries, last 31 days', t.tries ? `${Math.round((100 * t.correct) / t.tries)}% correct, ${num(t.errors)} errors` : 'None yet')),
      el('section.stack', el('h2', 'Rank badges'), el('.card.badges', p.badges.length ? p.badges.map((b) => el('span', el('img', { src: `/art/r${RANKS.indexOf(b)}.webp`, width: 48, height: 48, alt: '' }), b)) : el('span.soft', 'No badges yet. The first one is for beating the level 50 boss.'))),
      el('section.stack', el('h2', 'Latest levels'), table(['Level', '#Stars', 'Finished'], p.progress.map((x) => [num(x.level), `${x.stars} of 3`, when(x.updated_at)]), 'No levels finished yet.')),
      el('section.stack', el('h2', 'Latest matches'), matches(p.matches)),
      el('section.stack', el('h2', 'Latest queries'), el('.card.table', p.queries.length ? p.queries.map((x) => el('.query', el('p', el('span.pill.' + ({ correct: 'ok', wrong: 'bad' }[x.result] ?? 'x'), cap(x.result)), el('b', x.skill), el('span.soft', `${cap(x.place)}, ${when(x.created_at)}`)), el('pre', x.sql))) : el('p.empty', 'No queries in the last 31 days.')))] };
  },

  async battles(_a, q) {
    const kind = q.get('kind') ?? '', load = (before) => admin('battles?' + new URLSearchParams({ kind, ...(before && { before }) })), d = await load();
    const STATE = { intro: 'Getting ready', waiting: 'Waiting for a player', starting: 'Starting', playing: 'Playing', break: 'Between rounds' };
    const rooms = (l) => el('.rooms', l.length ? l.map((r) => el('.card.room', el('b', r.players.map((p) => p.name).join(' vs ')), el('p', `${r.players.map((p) => p.score).join(' : ')}, round ${r.round}`), el('p.soft', `${STATE[r.state] ?? r.state}. ${cap(r.band)}, ${r.solo ? 'solo' : r.random ? 'random players' : 'room ' + r.code}, ${r.mode}`), r.players.some((p) => !p.online) && el('span.pill.bad', 'A player lost connection'))) : el('p.soft', 'Nobody is playing a match right now.'));
    const search = (l) => el('p.soft', l.length ? ['Looking for a random player: ', l.map((x, i) => [i ? ', ' : '', link(x.id, x.name), ` (${x.band}, ${clock(x.seconds)})`])] : 'Nobody is looking for a random player.');
    let look = search(d.looking), now = rooms(d.live), rows = d.rows, list = matches(rows);
    const more = el('button.btn.more', { hidden: !d.more, onclick: async () => { more.disabled = true; try { const n = await load(rows.at(-1).id); rows = [...rows, ...n.rows]; const x = matches(rows); list.replaceWith(x); list = x; more.hidden = !n.more; } catch (e) { alertBar(e.message); } more.disabled = false; } }, 'Show older');
    return { nodes: [head('Battles'), el('h2', 'Being played now'), look, now, el('.head', el('h2', 'Finished matches'), el('.tabs', [['', 'All'], ['battle', '1v1'], ['solo', 'Solo']].map(([k, n]) => el('a', { href: '#battles' + (k && '?kind=' + k), 'aria-current': k === kind ? 'page' : null }, n)))), list, more],
      every: 6, tick: async () => { const n = await load(), x = rooms(n.live); now.replaceWith(x); now = x; const y2 = search(n.looking); look.replaceWith(y2); look = y2; const fresh = n.rows.filter((m) => m.id > (rows[0]?.id ?? 0)); if (fresh.length) { rows = [...fresh, ...rows]; const y = matches(rows); list.replaceWith(y); list = y; } } };
  },

  async learning() {
    const d = await admin('learning'), pct = (s) => Math.round((100 * s.wrong) / s.tries);
    return { nodes: [head('Learning'),
      el('section.stack', el('h2', 'Hardest skills'), el('p.soft', 'Answers from the last 31 days. A skill with a lot of wrong results may need a clearer lesson or an easier question. Shown after 5 answers.'),
        table(['Skill', 'World', 'Wrong results', '#Answers', '#Errors', '#Players'], d.skills.map((s) => { const bar = el('i'); bar.style.width = pct(s) + '%'; return [el('b', s.name), s.world ? el('a', { href: '#questions?world=' + s.world }, el('span.nowrap', 'World ' + s.world)) : 'Mixed', el('.meter', el('span', bar), el('b', pct(s) + '%')), num(s.tries), num(s.errors), num(s.players)]; }), 'Not enough answers yet. Come back after players finish a few levels.')),
      el('section.stack', el('h2', 'Where players stop'), el('p.soft', 'Players who left a level unfinished and have not played for a day.'),
        table(['Level', 'Topic', '#Stopped', '#Finished', 'Usually stop at'], d.stops.map((s) => [num(s.level), s.title, num(s.stopped), num(s.finished), 'Question ' + Math.round(s.question)]), 'Nobody has stopped in the middle of a level.'))] };
  },

  async questions(_a, q) {
    const world = q.get('world') ?? '1', d = await admin('skills?world=' + encodeURIComponent(world));
    return { nodes: [head('Questions'), tabs('questions'), el('.filters', el('label', 'World (1 to 50)', el('input', { type: 'number', min: 1, max: 50, value: world, onchange: (e) => go('questions', { world: e.target.value }) })), el('button.btn', { onclick: show }, 'New samples')), el('p', el('b', `World ${d.world}: ${d.title}. `), d.idea),
      d.skills.map((s) => el('article.card.sample', el('p.soft', `Skill ${s.id}: ${s.name}` + (s.tries ? `, ${Math.round((100 * s.right) / s.tries)}% correct from ${many(s.tries, 'answer')}` : '')), s.off && el('p.report', 'Off: ' + s.off), sample(s.sample), el('.row', s.off ? act('Turn on again', '.main', `skills/${s.id}/on`) : act('Turn off', '.bad', `skills/${s.id}/off`))))] };
  },
  async reports() {
    const d = await admin('reports'); badge(d.length);
    return { nodes: [head('Questions'), tabs('reports'), d.length ? d.map((r) => el('article.card.sample', el('p.report', `${r.username ?? 'Deleted player'}: ${r.reason}`), el('p.soft', `Skill ${r.pattern}, ${when(r.created_at)}${r.off ? ', now off' : ''}`), sample({ prompt: r.prompt, sql: r.answer_sql, tables: r.tables, expected: r.expected }),
      el('.row', act('Close report', '.main', `reports/${r.id}/close`), r.off ? act('Turn skill on again', '', `skills/${r.pattern}/on`) : r.pattern !== 'mix' && act('Turn skill off', '.bad', `skills/${r.pattern}/off`)))) : el('.card.empty', 'No open reports.')] };
  },
};
const RANKS = ['Bronze', 'Silver', 'Gold', 'Platinum', 'Emerald', 'Ruby', 'Sapphire', 'Diamond', 'Master', 'Legend'];
const seen = (p) => el('span.live', el('span.dot' + (p.online ? '.on' : '')), p.online ? 'Online now' : ago(p.last_seen));
const select = (options, value, props) => el('select', props, options.map(([v, t]) => el('option', { value: v, selected: v === value }, t)));
const tabs = (on) => el('.tabs', el('a', { href: '#questions', 'aria-current': on === 'questions' ? 'page' : null }, 'Skills'), el('a', { href: '#reports', 'aria-current': on === 'reports' ? 'page' : null }, 'Player reports'));
const act = (text, cls, path) => el('button.btn' + cls, { onclick: async (e) => { e.target.disabled = true; try { await admin(path, {}); await show(); } catch (x) { alertBar(x.message); e.target.disabled = false; } } }, text);
const small = (cols, rows, name) => el('.scroll', el('b', name), el('table', el('tbody', el('tr', cols.map((c) => el('th', c))), rows.map((r) => el('tr', r.map((v) => el('td', v === null ? 'NULL' : v)))))));
const sample = (q) => [el('h3', q.prompt), q.hint && el('p.soft', 'Hint: ' + q.hint), el('pre', q.sql), el('details', el('summary', 'See the tables and the correct result'), el('.data', q.tables.map((t) => small(t.columns.map((c) => c.name), t.rows, t.name)), small(q.expected.columns, q.expected.rows, 'Correct result')))];
const matches = (rows) => table(['Players', 'Score', 'Type', 'Rounds', 'Finished'], rows.map((m) => { const win = (one) => (one ? m.winner !== null && m.winner === m.player1 : m.solo ? m.winner === null && m.reason !== 'draw' : m.winner !== null && m.winner === m.player2), who = (id, name, w) => [m.solo && !id ? el('span', name) : link(id, name), w ? ' (won)' : ''];
  return [el('span', who(m.player1, m.name1, win(true)), ' vs ', who(m.player2, m.name2, win(false))), el('b.nowrap', `${m.score1} : ${m.score2}`), `${m.solo ? 'Solo' : m.random ? 'Random' : '1v1'}, ${m.band}${m.reason === 'left' ? ', left early' : m.reason === 'draw' ? ', draw' : ''}`,
    m.rounds.length ? el('details', el('summary.nowrap', many(m.rounds.length, 'round')), m.rounds.map((r, i) => el('p.soft', `${i + 1}. ${r.skill}: ${r.winner === null ? 'nobody' : r.winner === m.player1 ? m.name1 : m.name2}, ${clock(r.seconds)}`))) : '-', el('span.nowrap', when(m.finished_at))]; }), 'No matches yet.');

// ---- Moving between pages
const ICON = { phone: 'M9 2.500h6a2.500 2.500 0 0 1 2.500 2.500v14a2.500 2.500 0 0 1-2.500 2.500H9A2.500 2.500 0 0 1 6.500 19V5A2.500 2.500 0 0 1 9 2.500zM10.500 18.500h3', overview: 'M4 20V10M10 20V4M16 20v-7M22 20H2', players: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 20c.5-4 3-6 7-6s6.500 2 7 6M16 3.500a4 4 0 0 1 0 7M18 14.500c2.500.700 3.700 2.500 4 5.500', battles: 'M5 4l10 10M19 4L9 14M4 15l5 5M20 15l-5 5', learning: 'M12 6.500C10 5 7 4.500 4 5v13.500c3-.5 6 0 8 1.500 2-1.500 5-2 8-1.500V5c-3-.5-6 0-8 1.500zM12 6.500V20', questions: 'M6 21V4M6 5h12l-3 4 3 4H6' };
const NAV = [['overview', 'Overview'], ['players', 'Players'], ['battles', 'Battles'], ['learning', 'Learning'], ['questions', 'Questions']];
const icon = (d) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); for (const [k, v] of Object.entries({ width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) s.setAttribute(k, v); const p = document.createElementNS(s.namespaceURI, 'path'); p.setAttribute('d', d); s.append(p); return s; };
const count = el('i', { hidden: true }), badge = (n) => { count.textContent = n; count.hidden = !n; count.title = n + ' open reports'; };
$('menu').append(...NAV.map(([id, name]) => el('a', { href: '#' + id, 'data-id': id }, icon(ICON[id]), name, id === 'questions' && count)));
const go = (page, f = {}) => { const q = new URLSearchParams(Object.entries(f).filter(([, v]) => v !== '')).toString(); location.hash = page + (q ? '?' + q : ''); };
const alertBar = (text) => { document.querySelector('.problem')?.remove(); if (text) $('page').prepend(el('p.error.problem', { role: 'alert' }, text)); };
let turn = 0, timer, last;
async function show() {
  const mine = ++turn, [path, search] = location.hash.slice(1).split('?'), [name, arg] = (path || 'overview').split('/'), page = Object.hasOwn(PAGES, name) ? name : 'overview', on = { player: 'players', reports: 'questions' }[page] ?? page;
  clearTimeout(timer); $('tip').hidden = true;
  for (const a of $('menu').children) a.dataset.id === on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  const moved = last !== path; last = path;
  if (moved) $('page').replaceChildren(el('p.soft', 'Loading...'));
  try {
    const p = await PAGES[page](arg, new URLSearchParams(search)); if (mine !== turn) return;
    $('page').replaceChildren(...p.nodes.flat(9).filter(Boolean)); if (moved) { scrollTo(0, 0); $('page').focus({ preventScroll: true }); $('menu').querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); }
    const again = () => { timer = setTimeout(async () => { if (mine !== turn) return; if (!document.hidden) { try { const n = await p.tick(); if (mine !== turn) return; alertBar(''); if (n) $('page').replaceChildren(...n.flat(9).filter(Boolean)); } catch (e) { if (mine === turn) alertBar(e.message); } } again(); }, p.every * 1000); };
    if (p.tick) again();
  } catch (e) { if (mine === turn) $('page').replaceChildren(el('.card', el('p.error', { role: 'alert' }, e.message), el('button.btn', { onclick: show }, 'Try again'))); }
}
async function open() {
  try { badge((await admin('stats')).reports); me = true; $('loginPage').hidden = true; $('app').hidden = false; show(); }
  catch (e) { keep(null); $('loginMsg').textContent = e.message === 'Admins only.' ? 'This account is not an admin yet. Run the make-admin command, then log in again.' : e.message; }
}
$('login').onsubmit = async (e) => { e.preventDefault(); $('loginMsg').textContent = ''; const b = e.target.querySelector('button'); b.disabled = true; try { keep((await api('/auth/login', Object.fromEntries(new FormData(e.target)))).token); await open(); } catch (x) { $('loginMsg').textContent = x.message; } b.disabled = false; };
$('out').onclick = () => { keep(null); location.reload(); };
addEventListener('hashchange', show);
// The Android app: the button turns on by itself once the app is published
fetch('/api/app').then((r) => r.json()).then(({ url }) => { const box = $('appLink'); box.replaceChildren(icon(ICON.phone), url ? el('span', el('b', 'Download app'), 'For Android') : el('span', el('b', 'Android app'), 'Coming soon')); if (url) box.href = url; else box.classList.add('soon'); }).catch(() => {});
if (token) open();
