import { useState } from 'react';
import { Art, Bar, Btn, DataTable, Icon, Sql } from '../ui.jsx';
import { ModeSwitch, SqlInput, emptyAnswer } from '../SqlInput.jsx';
import { play } from '../sound.js';

// A short lesson on how to answer, with one real try for Tap and one for Type.
const ROWS = [['Asha', 72], ['Kiran', 45], ['Meena', 88]], TABLE = { name: 'players', columns: ['name', 'runs'], rows: ROWS };
const TILES = ['FROM players', 'runs', 'SELECT', 'name'], WANT = ['SELECT', 'name', 'FROM players'];
const SAY = { SELECT: 'Tap SELECT. It means "show me".', name: 'Now tap name. It is the column you want to see.', 'FROM players': 'Tap FROM players. It says which table to look in.' };
const TYPED = 'SELECT name, runs FROM players';

export function coachTap(picks) {
  const words = picks.map((i) => TILES[i]), bad = words.findIndex((w, i) => w !== WANT[i]);
  if (bad >= 0) return { text: `Tap ${words[bad]} in the dark box to take it out.`, remove: bad };
  if (words.length === WANT.length) return { text: 'Your query is ready. Press Run query.', ready: true };
  return { text: SAY[WANT[words.length]], next: TILES.indexOf(WANT[words.length]) };
}
export function coachType(text) {
  const t = text.trim().replace(/;$/, '').replace(/\s+/g, ' ').replace(/ ?, ?/g, ', ').trim().toLowerCase();
  if (t === TYPED.toLowerCase() || t === 'select * from players') return { text: 'Your query is ready. Press Run query.', ready: true };
  if (!t) return { text: 'Tap the box under "Your query" and copy this query.' };
  if (!/^select\b/.test(t)) return { text: 'Start with SELECT.' };
  if (!/^select name\b/.test(t)) return { text: 'After SELECT, type the first column: name.' };
  if (/^select name runs\b/.test(t)) return { text: 'Put a comma between the two columns: name, runs' };
  if (!/^select name, runs\b/.test(t)) return { text: 'Type a comma, then the second column: runs' };
  if (!/ from\b/.test(t)) return { text: 'Now type FROM and the table name: players' };
  return { text: 'The table name is players. Check the last word.' };
}

export default function Guide({ onDone, inPlay }) {
  const [step, setStep] = useState(0), [value, setValue] = useState(emptyAnswer), [ran, setRan] = useState(false);
  const move = (n) => { setStep(n); setValue(emptyAnswer); setRan(false); window.scrollTo(0, 0); };
  const tap = step === 1, c = tap ? coachTap(value.picks) : coachType(value.text), last = step === 3;
  const run = () => { if (!c.ready || ran) return; play('right'); setRan(true); };
  return <div className="lesson guide">
    <div className="play-top"><Bar value={(step + 1) / 4} label={`Part ${step + 1} of 4`} color="pink" /><button type="button" className="link" onClick={() => onDone(false)}>{inPlay ? 'Back to the question' : 'Skip guide'}</button></div>
    {step === 0 && <article className="lesson-card" key="0"><Art n="wave" s={190} className="art bob" /><h1>How to answer</h1>
      <p>Every question shows a table and asks for something from it. You answer by writing a query.</p>
      <DataTable {...TABLE} /><p>There are two ways to write it. You can switch at any time.</p>
      <div className="ways"><div className="card"><b>Tap</b>Put ready blocks in order. Best for learning and for phones.</div><div className="card"><b>Type</b>Write the query yourself, like in a real job.</div></div></article>}
    {(tap || step === 2) && <article className="lesson-card" key={step}>
      <h1>{tap ? 'Try it with Tap' : 'Try it with Type'}</h1><p className="ask">{tap ? 'Show the name of every player.' : 'Show the name and runs of every player.'}</p>
      <DataTable {...TABLE} />
      {!ran && <p className="coach" role="status"><Art n="you" s={58} />{c.text}</p>}
      {!tap && !ran && <Sql>{TYPED}</Sql>}
      <div className={tap ? `next-${c.next ?? 'none'} remove-${c.remove ?? 'none'}${ran ? ' ran' : ''}` : ''}><SqlInput mode={tap ? 'tap' : 'type'} tiles={TILES} value={value} onChange={setValue} onRun={run} disabled={ran} /></div>
      {!ran ? <div className="actions">{tap ? <Btn kind="white" disabled={!value.picks.length} onClick={() => setValue({ ...value, picks: value.picks.slice(0, -1) })}>Undo</Btn> : <Btn kind="white" onClick={() => setValue({ ...value, text: TYPED })}>Fill it in</Btn>}<Btn className={'grow' + (c.ready ? ' glow' : '')} disabled={!c.ready} onClick={run}>Run query</Btn></div>
        : <div className="result right"><div><h2>Correct!</h2><p>This is your result.</p></div><Art n="cheer" s={110} className="bob" /><DataTable columns={tap ? ['name'] : ['name', 'runs']} rows={tap ? ROWS.map((r) => [r[0]]) : ROWS} /></div>}
    </article>}
    {last && <article className="lesson-card" key="3"><h1>Good to know</h1>
      <dl className="know"><div><dt inert><ModeSwitch mode="tap" setMode={() => {}} /></dt><dd>Switch between Tap and Type above every question.</dd></div>
        <div><dt><span className="btn white">Undo</span></dt><dd>Takes out your last block. You can also tap any block in the dark box to remove it.</dd></div>
        <div><dt><span className="btn white">Hint</span></dt><dd>Gives you a clue. Press it again to see the answer.</dd></div>
        <div><dt><Icon n="book" s={34} /></dt><dd>Lesson opens the explanation again, in the middle of a level.</dd></div></dl>
      <p>When you type, capital letters and new lines do not matter. Put text values in single quotes, like 'Asha'.</p>
      <p className="ask">An error is always free, so try things out. In battles, a wrong result costs 15 seconds.</p></article>}
    <div className="lesson-foot">{step > 0 && <Btn kind="white" onClick={() => move(step - 1)}>Back</Btn>}
      {last ? <Btn className="grow" onClick={() => onDone(!inPlay)}>{inPlay ? 'Back to the question' : 'Start playing'}</Btn> : step === 0 ? <Btn className="grow" onClick={() => move(1)}>Try it</Btn> : <Btn className="grow" kind={ran ? 'green' : 'white'} onClick={() => move(step + 1)}>{ran ? 'Next' : 'Skip this part'}</Btn>}</div>
  </div>;
}
