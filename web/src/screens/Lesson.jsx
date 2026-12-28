import { useState } from 'react';
import { api } from '../api.js';
import { go } from '../router.jsx';
import { Art, Btn, DataTable, Icon, Loading, Problem, Sql, Tables, useLoad } from '../ui.jsx';

export default function Lesson({ level, onStart, inPlay }) {
  const { data, error, retry } = useLoad(() => api(`/levels/${level}/lesson`), [level]), [i, set] = useState(0);
  if (error) return <Problem error={error} retry={error.includes('Finish') ? undefined : retry} />;
  if (!data) return <Loading text="Opening your lesson..." />;
  const c = data.cards[i], last = i === data.cards.length - 1;
  return <div className="lesson narrow">
    <div className="play-top">{inPlay ? <button type="button" className="square" aria-label="Back to the question" onClick={onStart}><Icon n="x" /></button> : <button type="button" className="square" aria-label="Back" onClick={() => go('/worlds/' + data.world)}><Icon n="x" /></button>}
      <span className="dots" role="img" aria-label={`Card ${i + 1} of ${data.cards.length}`}>{data.cards.map((_, k) => <i key={k} className={k <= i ? 'on' : ''} />)}</span>
      {!inPlay && <Btn kind="white small-btn" onClick={onStart}>Skip lesson</Btn>}</div>
    <article className={'lesson-card'} key={i}>
      <p className="tag">Level {data.level}, {data.worldTitle}</p><h1>{c.title}</h1>
      {c.text && <p className="lead">{c.text}</p>}
      {c.type === 'idea' && <Art n="wave" s={190} className="bob art" />}
      {c.type === 'recap' && <><ul className="skills">{c.skills.map((s) => <li key={s}><Icon n="check" s={20} w={3} />{s}</li>)}</ul><Art n={data.boss ? 'you' : 'cheer'} s={180} className="bob art" /></>}
      {c.type === 'example' && <><p className="ask">Question: {c.ask}</p><Tables tables={c.tables} /><h2>The query</h2><Sql>{c.sql}</Sql><h2>The result</h2><DataTable columns={c.result.columns} rows={c.result.rows} /></>}
      {c.type === 'mistake' && <div className="fix"><div className="bad"><b>Not this</b><code>{c.bad}</code></div><div className="good"><b>This</b><code>{c.good}</code></div><p className="lead">{c.why}</p></div>}
    </article>
    <div className="lesson-foot">{i > 0 && <Btn kind="white" onClick={() => { set(i - 1); window.scrollTo(0, 0); }}>Back</Btn>}<Btn onClick={() => { if (last) onStart(); else { set(i + 1); window.scrollTo(0, 0); } }}>{!last ? 'Next' : inPlay ? 'Back to the question' : 'Start the questions'}</Btn></div>
  </div>;
}
