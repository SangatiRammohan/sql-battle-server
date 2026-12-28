import { useState } from 'react';
import { api, load, save } from '../api.js';
import { Link, go } from '../router.jsx';
import { Art, Btn, Icon, LEVELS, Streak, TOPICS, num, rankArt, useLoad } from '../ui.jsx';

export const Leaders = ({ scope = 'friends', count = 5 }) => {
  const { data, error } = useLoad(() => api('/leaderboard?scope=' + scope), [scope]);
  if (error) return <p className="small">{error}</p>;
  return <ol className="leaders">{data?.slice(0, count).map((p) => <li key={p.place} className={p.you ? 'me' : ''}><span>{p.place}</span><Art n={p.you ? 'you' : 'rival'} s={42} /><b>{p.you ? 'You' : p.username}</b>{num(p.xp)} XP</li>)}</ol>;
};
export const nextRank = (me) => me.ranks.find((r) => !r.earned);

export default function Home({ me }) {
  const rank = nextRank(me), best = me.ranks.findLast((r) => r.earned), [band, setBand] = useState(load('practice', 'mine'));
  return <div className="home">
    <div className="home-main">
      <section className="hello"><div><h1>Hi, {me.username}!</h1><p>{me.levelsDone ? 'Ready for your next query?' : 'Let us write your first query.'}</p></div><Art n="wave" s={158} className="bob" alt="A blue database character waving" /></section>
      <div className="phone-only"><Streak me={me} /></div>
      <Link to={'/level/' + me.level} className="continue"><span className="node now">{me.level}</span><span><b>{me.levelsDone ? 'Continue' : 'Start'}: {me.worldTitle}</b>World {me.world}, level {me.level}</span><Icon n="go" s={26} /></Link>
      <Link to="/battle" className="banner"><span><b>Battle</b>Race a friend or the computer.</span><span className="banner-art"><Art n="you" s={150} /><Art n="rival" s={150} /></span></Link>
      <section><h2>Practice a topic</h2><div className="switch four" role="group" aria-label="Practice difficulty">{LEVELS.map(([k, t]) => <button type="button" key={k} aria-pressed={band === k} onClick={() => { setBand(k); save('practice', k); }}>{t}</button>)}</div><div className="topics">{TOPICS.map(([id, name, c]) => <button type="button" key={id} className={'topic ' + c} onClick={() => go(`/practice/${id}?band=${band}`)}><Art n={id} s={84} />{name}</button>)}<button type="button" className="topic navy" onClick={() => go('/practice/mix?band=' + band)}><Art n="star" s={76} />Mix all</button></div></section>
    </div>
    <aside className="rail">
      <div className="wide-only"><Streak me={me} xp /></div>
      {rank && <Link to="/profile" className="card next-rank"><Art n={rankArt(rank.name)} s={92} /><span><b>{best ? `Next badge: ${rank.name}` : `First badge: ${rank.name}`}</b>Beat the level {rank.level} boss</span></Link>}
      <div className="card"><h2>This week</h2><Leaders /><Btn kind="white small-btn" to="/leaderboard">See everyone</Btn></div>
    </aside>
  </div>;
}
