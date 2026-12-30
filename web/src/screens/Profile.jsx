import { useState } from 'react';
import { BASE, api, load, save, setToken } from '../api.js';
import { GRAPHICS } from '../Scene.jsx';
import { AppLink, Art, Btn, Dialog, Icon, Streak, num, rankArt, shareCity, useLoad } from '../ui.jsx';
import { Link } from '../router.jsx';
import { setSound, soundOn } from '../sound.js';
import { Leaders, MyPlace } from './Home.jsx';

const BADGES = { first_win: ['b0', 'First win', 'Win a battle'], quick_solver: ['b1', 'Quick solver', 'Win a round in 30 seconds'], no_mistakes: ['b2', 'No mistakes', 'Finish a level with no mistakes or hints'], champion: ['b3', 'Champion', 'Win 10 battles'], sharp_aim: ['b4', 'Sharp aim', 'Get 3 stars on 10 levels'] };
// Players this person does not want to meet in random battles
function Avoided() {
  const { data } = useLoad(() => api('/avoids'), []), [gone, setGone] = useState([]), list = (data ?? []).filter((p) => !gone.includes(p.id));
  if (!list.length) return null;
  return <section><h2>Not matched with</h2><div className="card avoided">{list.map((p) => <div key={p.id}><b>{p.username}</b><Btn kind="white small-btn" onClick={async () => { try { await api('/avoids/' + p.id, undefined, 'DELETE'); setGone([...gone, p.id]); } catch { /* stays in the list */ } }}>Allow again</Btn></div>)}</div></section>;
}

export default function Profile({ me, refresh, logout }) {
  const { data: matches } = useLoad(() => api('/matches'), []), [del, setDel] = useState(false), [error, setError] = useState(''), [snd, setSnd] = useState(soundOn()), [gfx, setGfx] = useState(load('gfx', 'auto')), [note, setNote] = useState(''), [busy, setBusy] = useState(false);
  const city = async (f) => { setBusy(true); setNote(''); try { await f(); await refresh(); } catch (e) { setNote(e.message); } setBusy(false); };
  const best = me.ranks.findLast((r) => r.earned);
  return <div className="narrow">
    <header className="profile-head"><div><h1>{me.username}</h1><p>{best ? best.name + ', ' : ''}World {me.world}, level {me.level}</p></div><span className="avatar"><Art n="cheer" s={132} /></span></header>
    <Streak me={me} />
    <div className="three"><div className="card stat"><Art n="bolt" s={48} />Total XP<b>{num(me.xp)}</b></div><div className="card stat"><Art n="school" s={48} />Levels done<b>{num(me.levelsDone)}</b></div><div className="card stat"><Art n="trophy" s={48} />Battle wins<b>{num(me.wins)}</b></div></div>
    <section><h2>Rank badges <small>{me.ranks.filter((r) => r.earned).length} of {me.ranks.length}</small></h2><div className="card ranks">{me.ranks.map((r) => <div key={r.name} className={r.earned ? '' : 'missing'}><Art n={rankArt(r.name)} s={84} alt="" className={r.earned ? '' : 'off'} /><b>{r.name}</b>{r.earned ? 'Earned' : 'Level ' + r.level}</div>)}</div></section>
    <section><h2>Skill badges <small>{me.badges.filter((b) => b.earned).length} of {me.badges.length}</small></h2><div className="card badges">{me.badges.map((b) => { const [art, name, how] = BADGES[b.id]; return <div key={b.id} className={b.earned ? '' : 'missing'}><Art n={art} s={66} className={b.earned ? '' : 'off'} /><span><b>{name}</b>{how}</span></div>; })}</div></section>
    <section><h2>Latest battles</h2>{matches?.length ? matches.slice(0, 5).map((m) => <div key={m.id} className="card match"><Art n={m.solo ? 'bot' : 'rival'} s={54} /><span><b>{m.draw ? 'Draw with' : m.won ? 'You beat' : 'You lost to'} {m.solo ? 'the computer' : m.rival}</b>{m.band[0].toUpperCase() + m.band.slice(1)}{m.solo && ', solo match'}</span><strong>{m.you} : {m.them}</strong></div>) : <p>No battles yet. <Link to="/battle" className="text-link">Start one</Link></p>}</section>
    <Avoided />
    <section><h2>Graphics</h2><div className="switch four" role="group" aria-label="Graphics">{GRAPHICS.map(([k, t]) => <button type="button" key={k} aria-pressed={gfx === k} onClick={() => { setGfx(k); save('gfx', k); save('gfxAuto', undefined); }}>{t}</button>)}</div><p className="small">Auto picks what your device can run. Low uses pictures and saves battery.</p></section>
    <section><h2>My city</h2><div className="card city-line"><Icon n="pin" s={26} /><b>{me.city ?? 'Not shared'}</b><Btn kind="white small-btn" disabled={busy} onClick={() => city(me.city ? () => api('/location', undefined, 'DELETE') : shareCity)}>{busy ? 'Please wait...' : me.city ? 'Remove' : 'Share my city'}</Btn></div><p className="error" role="alert">{note}</p><p className="small">Only the game admin can see it.</p></section>
    <AppLink className="phone-only" />
    <section><h2>Settings</h2><div className="settings"><Btn kind="white" to="/guide"><Icon n="help" />How to answer</Btn><Btn kind="white" aria-pressed={snd} onClick={() => { setSound(!snd); setSnd(!snd); }}><Icon n={snd ? 'sound' : 'mute'} />Sound is {snd ? 'on' : 'off'}</Btn>{me.isAdmin && <a className="btn white" href={BASE + '/admin'}>Admin page</a>}<Btn kind="white" onClick={logout}>Log out</Btn><Btn kind="white danger" onClick={() => setDel(true)}>Delete account</Btn></div></section>
    {del && <Dialog title="Delete your account?" onClose={() => setDel(false)}><form onSubmit={async (e) => { e.preventDefault(); try { await api('/auth/account', Object.fromEntries(new FormData(e.currentTarget)), 'DELETE'); setToken(null); logout(); } catch (x) { setError(x.message); } }}><p>Your levels, XP and badges will be deleted. This cannot be undone.</p><label>Password<input type="password" name="password" autoComplete="current-password" required /></label><p className="error" role="alert">{error}</p><div className="row"><Btn kind="white" onClick={() => setDel(false)}>Keep it</Btn><Btn kind="red" type="submit">Delete forever</Btn></div></form></Dialog>}
  </div>;
}
export function Leaderboard() {
  return <div className="narrow"><header className="page-head"><div><h1>This week</h1><p>XP earned since Monday</p></div><Art n="trophy" s={84} /></header>
    <div className="card place-card"><MyPlace /></div>
    <section><h2>People you battled</h2><div className="card"><Leaders count={50} /></div><p className="small">Only people you have battled show up here, and only they can see you.</p></section></div>;
}
