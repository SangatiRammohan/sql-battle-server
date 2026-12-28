import { useEffect, useRef } from 'react';
import { api } from '../api.js';
import { Link } from '../router.jsx';
import { Art, Bar, Btn, Icon, Loading, Problem, Stars, rankArt, useLoad } from '../ui.jsx';

const ART = ['cricket', 'mart', 'hospital', 'company', 'school'], TINT = ['green', 'yellow', 'red', 'purple', 'blue'];

export function Worlds({ me }) {
  const { data, error, retry } = useLoad(() => api('/worlds'), []), here = useRef(null);
  useEffect(() => { if (me.world > 3) here.current?.scrollIntoView({ block: 'center' }); }, [data, me.world]);
  if (error) return <Problem error={error} retry={retry} />;
  if (!data) return <Loading />;
  const groups = [];
  data.worlds.forEach((w, i) => { if (i % 5 === 0) groups.push({ rank: w.rank, from: i * 10 + 1, list: [] }); groups.at(-1).list.push(w); });
  return <div className="narrow">
    <header className="page-head"><div><h1>Worlds</h1><p>You are on level {me.level} of {me.courseLevels}</p></div><Btn kind="gold" to="/skip-test">Skip test</Btn></header>
    {groups.map((g) => { const r = me.ranks.find((x) => x.name === g.rank); return <section key={g.from} className="rank-group">
      <div className={'rank-head' + (r?.earned ? ' earned' : '')}>{g.rank && <Art n={rankArt(g.rank)} s={74} className={r?.earned ? '' : 'off'} />}<h2>{g.rank ?? 'Endless'}<small>Levels {g.from} to {g.from + g.list.length * 10 - 1}{r?.earned ? ', badge earned' : ''}</small></h2></div>
      {g.list.map((w) => { const i = (w.world - 1) % 5, now = !w.locked && w.world === me.world; return <Link key={w.world} to={w.locked ? '/worlds' : '/worlds/' + w.world} aria-disabled={w.locked || undefined} onClick={(e) => w.locked && e.preventDefault()} className={`world ${w.locked ? 'locked' : TINT[i]} ${now ? 'now' : ''}`}>
        {now && <span ref={here} className="anchor" />}<Art n={ART[i]} s={62} className={w.locked ? 'off' : ''} /><span className="world-text"><small>World {w.world}, levels {w.firstLevel} to {w.lastLevel}</small><b>{w.title}</b>{!w.locked && <span className="row"><Bar value={w.done / 10} label={`${w.done} of 10 levels done`} color={w.done === 10 ? 'green' : 'blue'} />{w.done} of 10</span>}</span>
        {w.locked ? <Icon n="lock" s={24} /> : <span className="row star-sum"><Art n="star" s={24} />{w.stars}</span>}</Link>; })}
    </section>; })}
    {me.world <= 50 && <div className="card dark"><Art n="trophy" s={70} /><span><b>After level 500</b>The mixes never end, so you can keep playing.</span></div>}
  </div>;
}

const X = Array.from({ length: 10 }, (_, i) => 195 + 92 * Math.sin(i * 1.05 + 2.6)), Y = (i) => 62 + i * 104;
const ROAD = X.map((x, i) => (i ? ` C${X[i - 1].toFixed()} ${Y(i) - 52} ${x.toFixed()} ${Y(i) - 52} ${x.toFixed()} ${Y(i)}` : `M${x.toFixed()} ${Y(0)}`)).join('');
export function World({ w, me }) {
  const { data, error, retry } = useLoad(() => api('/worlds/' + w), [w]);
  if (error) return <Problem error={error} retry={retry} />;
  if (!data) return <Loading />;
  const done = data.levels.filter((l) => l.done).length;
  return <div className="narrow">
    <header className="page-head"><Link to="/worlds" className="square" aria-label="Back to worlds"><Icon n="back" /></Link><div><p>World {data.world}</p><h1>{data.title}</h1><span className="row"><Bar value={done / 10} label={`${done} of 10 levels done`} />{done} of 10</span></div><Art n={data.rank ? rankArt(data.rank) : 'trophy'} s={74} /></header>
    <div className="road"><svg width="390" height="1060" viewBox="0 0 390 1060" fill="none" aria-hidden="true"><path d={ROAD} stroke="#fff" strokeWidth="26" strokeLinecap="round" /><path d={ROAD} stroke="#A9DBA2" strokeWidth="7" strokeLinecap="round" strokeDasharray="2 17" /></svg>
      <Art n={ART[w % 5]} s={86} className="deco a" /><Art n={ART[(w + 2) % 5]} s={80} className="deco b" /><Art n={ART[(w + 4) % 5]} s={86} className="deco c" />
      {data.levels.map((l, i) => { const now = l.level === me.level, left = X[i] > 195, size = now || l.boss ? 78 : 66;
        const label = <span className={'road-label' + (l.locked ? ' locked' : '')} style={{ top: Y(i) - 26, ...(left ? { right: 390 - X[i] + size / 2 + 12, textAlign: 'right', alignItems: 'flex-end' } : { left: X[i] + size / 2 + 12 }) }}><b>{l.title}</b>{l.done ? <Stars n={l.stars} /> : now ? 'Play now' : l.locked ? 'Locked' : 'Play'}</span>;
        const inside = <span className={`node ${l.locked ? 'lock' : now ? 'now' : l.done ? 'done' : 'now'}`} style={{ left: X[i] - size / 2, top: Y(i) - size / 2, width: size, height: size }}>{l.rank && l.locked ? <Art n={rankArt(l.rank)} s={58} className="off" /> : l.locked ? <Icon n="lock" s={26} /> : l.level}</span>;
        return l.locked ? <div key={l.level} aria-label={`Level ${l.level}, ${l.title}, locked`}>{inside}{label}</div> : <Link key={l.level} to={'/level/' + l.level} aria-label={`Level ${l.level}, ${l.title}`}>{inside}{label}</Link>; })}
    </div>
  </div>;
}
