import { useState } from 'react';
import { api, load, save } from '../api.js';
import { Link, go } from '../router.jsx';
import Scene from '../Scene.jsx';
import { Art, Btn, GetApp, Icon, LEVELS, Streak, TOPICS, num, rankArt, shareCity, useLoad } from '../ui.jsx';

export const Leaders = ({ count = 5 }) => {
  const { data, error } = useLoad(() => api('/leaderboard'), []);
  if (error) return <p className="small">{error}</p>;
  return <ol className="leaders">{data?.slice(0, count).map((p) => <li key={p.place} className={p.you ? 'me' : ''}><span>{p.place}</span><Art n={p.you ? 'you' : 'rival'} s={42} /><b>{p.you ? 'You' : p.username}</b>{num(p.xp)} XP</li>)}</ol>;
};
// The player's own place among everyone, with no names
export function MyPlace() {
  const { data } = useLoad(() => api('/my-place'), []);
  if (!data) return null;
  const n = data.place, end = n % 100 > 10 && n % 100 < 14 ? 'th' : { 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] ?? 'th';
  return <p className="my-place">{n ? <>You are <b>{num(n)}{end}</b> of {num(data.players)} {data.players === 1 ? 'player' : 'players'} this week.</> : 'Earn XP this week to get your place.'}</p>;
}
export const nextRank = (me) => me.ranks.find((r) => !r.earned);

function CityCard({ refresh }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const act = async (f) => { setBusy(true); setError(''); try { await f(); await refresh(); } catch (e) { setError(e.message); } setBusy(false); };
  return <section className="card city"><Icon n="pin" s={34} /><div><h2>Share your city?</h2><p>It shows the game admin where players are from. We save only the city name, never your exact position. Other players cannot see it.</p><p className="error" role="alert">{error}</p>
    <div className="row"><Btn className="small-btn" disabled={busy} onClick={() => act(shareCity)}>{busy ? 'Finding your city...' : 'Share my city'}</Btn><Btn kind="white small-btn" disabled={busy} onClick={() => act(() => api('/location', undefined, 'DELETE'))}>No thanks</Btn></div></div></section>;
}

export default function Home({ me, refresh }) {
  const rank = nextRank(me), best = me.ranks.findLast((r) => r.earned), [band, setBand] = useState(load('practice', 'mine'));
  return <div className="home">
    <div className="home-main">
      <section className="hello"><Scene name="home" fallback={<Art n="wave" s={158} className="bob" />}><h1 className={me.username.length > 6 ? 'long' : ''}>Hi, {me.username}!</h1><p>{me.levelsDone ? 'Ready for your next query?' : 'Let us write your first query.'}</p></Scene></section>
      <div className="phone-only"><Streak me={me} /></div>
      <Link to={'/level/' + me.level} className="continue"><span className="node now">{me.level}</span><span><b>{me.levelsDone ? 'Continue' : 'Start'}: {me.worldTitle}</b>World {me.world}, level {me.level}</span><Icon n="go" s={26} /></Link>
      <Link to="/battle" className="banner"><span><b>Battle</b>Race someone new or a friend.</span><span className="banner-art"><Art n="you" s={150} /><Art n="rival" s={150} /></span></Link>
      <GetApp />
      {!me.locationAnswer && <CityCard refresh={refresh} />}
      <section><h2>Practice a topic</h2><div className="switch four" role="group" aria-label="Practice difficulty">{LEVELS.map(([k, t]) => <button type="button" key={k} aria-pressed={band === k} onClick={() => { setBand(k); save('practice', k); }}>{t}</button>)}</div><div className="topics">{TOPICS.map(([id, name, c]) => <button type="button" key={id} className={'topic ' + c} onClick={() => go(`/practice/${id}?band=${band}`)}><Art n={id} s={84} />{name}</button>)}<button type="button" className="topic navy" onClick={() => go('/practice/mix?band=' + band)}><Art n="star" s={76} />Mix all</button></div></section>
    </div>
    <aside className="rail">
      <div className="wide-only"><Streak me={me} xp /></div>
      {rank && <Link to="/profile" className="card next-rank"><Art n={rankArt(rank.name)} s={92} /><span><b>{best ? `Next badge: ${rank.name}` : `First badge: ${rank.name}`}</b>Beat the level {rank.level} boss</span></Link>}
      <div className="card"><h2>This week</h2><MyPlace /><Leaders /><Btn kind="white small-btn" to="/leaderboard">See the full list</Btn></div>
    </aside>
  </div>;
}
