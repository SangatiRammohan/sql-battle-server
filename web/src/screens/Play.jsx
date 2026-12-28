import { useState } from 'react';
import { api, load, save } from '../api.js';
import { Art, Bar, Btn, DataTable, Dialog, Icon, Sql, Tables, num } from '../ui.jsx';
import { ModeSwitch, SqlInput, emptyAnswer } from '../SqlInput.jsx';
import { play } from '../sound.js';
import Lesson from './Lesson.jsx';
import Guide from './Guide.jsx';

export function Report({ id, onClose }) {
  const [sent, setSent] = useState(false), [error, setError] = useState('');
  return <Dialog title="Report this question" onClose={onClose}>{sent ? <><p>Thank you. We will look at it.</p><Btn onClick={onClose}>Close</Btn></> : <form onSubmit={async (e) => { e.preventDefault(); try { await api(`/questions/${id}/report`, { reason: new FormData(e.currentTarget).get('reason') }); setSent(true); } catch (x) { setError(x.message); } }}>
    <label>What is wrong?<textarea name="reason" rows={3} required maxLength={500} /></label><p className="error" role="alert">{error}</p><div className="row"><Btn kind="white" onClick={onClose}>Cancel</Btn><Btn type="submit">Send</Btn></div></form>}</Dialog>;
}

export default function Play({ start, title, me, onDone, onQuit }) {
  const [run, setRun] = useState(start), [mode, setModeState] = useState(load('mode', 'tap')), [value, setValue] = useState(emptyAnswer);
  const [out, setOut] = useState(null), [busy, setBusy] = useState(false), [hint, setHint] = useState(null), [answer, setAnswer] = useState(null), [xp, setXp] = useState(me.xp), [report, setReport] = useState(false), [lesson, setLesson] = useState(false), [guide, setGuide] = useState(false);
  const q = run.question, right = out?.status === 'correct', skip = run.kind === 'skip';
  const setMode = (m) => { setModeState(m); save('mode', m); };
  const call = async (fn) => { setBusy(true); try { await fn(); } catch (e) { setOut({ status: 'problem', error: e.message }); } setBusy(false); };
  const send = () => {
    if (busy || right) return;
    const body = mode === 'tap' ? { picks: value.picks } : { sql: value.text };
    if (mode === 'tap' ? !value.picks.length : !value.text.trim()) return setOut({ status: 'problem', error: mode === 'tap' ? 'Tap some blocks first.' : 'Write a query first.' });
    call(async () => { const r = await api(`/runs/${run.runId}/answer`, { ...body, number: run.number }); play(r.status === 'correct' ? 'right' : 'wrong'); if (r.totalXp) setXp(r.totalXp); setOut(r); if (skip && r.done && r.status !== 'correct') onDone(r); });
  };
  const next = () => { if (out.done) return onDone(out); setRun(out.next); setOut(null); setHint(null); setAnswer(null); setValue(emptyAnswer); window.scrollTo(0, 0); };
  if (lesson) return <Lesson level={run.level} inPlay onStart={() => setLesson(false)} />;
  if (guide) return <Guide inPlay onDone={() => setGuide(false)} />;
  return <div className="play">
    <div className="play-top"><button type="button" className="square" aria-label="Close and save" onClick={onQuit}><Icon n="x" /></button><Bar value={(run.number - (right ? 0 : 1)) / run.total} label={`Question ${run.number} of ${run.total}`} color="pink" /><b className="count">{run.number} of {run.total}</b>{!skip && <span className="chip"><Art n="bolt" s={24} />{num(xp)}</span>}</div>
    <div className="play-grid">
      <section className="ask-side">
        <div className="ask"><div><p>{title ? title + ', ' : ''}{q.skill}</p><h1>{q.prompt}</h1></div><Art n={q.topic} s={112} /></div>
        <Tables tables={q.tables} />
        {q.expected && <details className="target"><summary>See what your result should look like</summary><DataTable columns={q.expected.columns} rows={q.expected.rows} /></details>}
      </section>
      <section className="answer-side">
        <ModeSwitch mode={mode} setMode={setMode} />
        <SqlInput mode={mode} tiles={q.tiles} value={value} onChange={(v) => { setValue(v); if (!right) setOut(null); }} onRun={send} disabled={right} />
        {hint && <div className="hint"><Art n="star" s={34} /><p>{hint}</p></div>}{answer && <div className="hint column"><b>The answer</b><Sql>{answer}</Sql><p>Now build it yourself to go on.</p></div>}
        <div className="actions">{mode === 'tap' && <Btn kind="white" disabled={right || !value.picks.length} onClick={() => setValue({ ...value, picks: value.picks.slice(0, -1) })}>Undo</Btn>}
          {!skip && (!hint ? <Btn kind="white" disabled={busy || right} onClick={() => call(async () => setHint((await api(`/runs/${run.runId}/hint`, {})).hint))}>Hint</Btn> : !answer && <Btn kind="white" disabled={busy || right} onClick={() => call(async () => setAnswer((await api(`/runs/${run.runId}/show-answer`, {})).answer))}>Answer</Btn>)}
          <Btn className="grow" disabled={busy || right} onClick={send}>{busy ? 'Checking...' : 'Run query'}</Btn></div>
        <div aria-live="polite" className="outcome">
          {out && out.status !== 'correct' && <div className={'result ' + (out.status === 'wrong' ? 'wrong' : 'oops')}><h2>{out.status === 'wrong' ? 'Not the right result' : out.status === 'error' ? 'The query has an error' : 'Hold on'}</h2><p>{out.note ?? (out.status === 'error' ? out.error.replace(/\.?$/, '. ') + 'This does not count as a mistake.' : out.error ?? 'Your query ran, but the result is different.')}</p>{out.result && <><b>Your result</b><DataTable columns={out.result.columns} rows={out.result.rows.slice(0, 12)} /></>}</div>}
          {right && <div className="result right"><div><h2>Correct!</h2><p>{out.xp ? `+${out.xp} XP` : skip ? 'Keep going' : 'No XP, because you saw the answer'}</p></div><Art n="cheer" s={150} className="bob" /><Btn kind="green" autoFocus onClick={next}>{out.done ? 'Finish' : 'Next question'}</Btn></div>}
        </div>
        <div className="links">{run.level && <button type="button" className="link" onClick={() => setLesson(true)}><Icon n="book" s={18} />Lesson</button>}<button type="button" className="link" onClick={() => setGuide(true)}><Icon n="help" s={18} />Guide</button><button type="button" className="link" onClick={() => setReport(true)}><Icon n="flag" s={18} />Report</button></div>
      </section>
    </div>
    {report && <Report id={q.id} onClose={() => setReport(false)} />}
  </div>;
}
