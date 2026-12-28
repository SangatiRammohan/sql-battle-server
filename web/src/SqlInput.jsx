import { useEffect, useRef } from 'react';
import { play } from './sound.js';

export const emptyAnswer = { picks: [], text: '' };
const kind = (t) => (/^(SELECT|FROM|WHERE|GROUP|ORDER|HAVING|LIMIT|OFFSET|JOIN|LEFT|ON|WITH|UNION|EXCEPT|INTERSECT|AS|AND|OR|DESC|ASC|OVER|PARTITION|ROWS)\b/.test(t) ? 'word' : /\(|^(CASE|THEN|ELSE|END|COUNT|SUM|AVG|MIN|MAX|RANK|LAG|LEAD|SUBSTR|COALESCE|ROW_NUMBER|DENSE_RANK)/.test(t) && t !== '(' ? 'func' : '');

export const ModeSwitch = ({ mode, setMode }) => <div className="switch" role="group" aria-label="How to answer">{['tap', 'type'].map((m) => <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}>{m === 'tap' ? 'Tap' : 'Type'}</button>)}</div>;

export function SqlInput({ mode, tiles, value, onChange, onRun, disabled }) {
  const box = useRef(null);
  useEffect(() => { if (mode === 'type' && matchMedia('(pointer: fine)').matches) box.current?.focus({ preventScroll: true }); }, [mode, tiles]);
  if (mode === 'type') return <label className="type">Your query<textarea ref={box} value={value.text} disabled={disabled} rows={6} spellCheck="false" autoCapitalize="off" autoCorrect="off" autoComplete="off" placeholder="SELECT ..." onChange={(e) => onChange({ ...value, text: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); onRun(); } }} /><small className="wide-only">Ctrl + Enter runs your query</small></label>;
  const { picks } = value;
  return <div className="tap"><div className="query" aria-label="Your query" role="group">{picks.length ? picks.map((i, k) => <button type="button" key={k} disabled={disabled} aria-label={`Remove ${tiles[i]}`} onClick={() => { play('tap'); onChange({ ...value, picks: picks.filter((_, x) => x !== k) }); }}>{tiles[i]}</button>) : <span>Tap the blocks to build your query</span>}</div>
    <div className="tiles">{tiles.map((t, i) => <button type="button" key={i} className={kind(t)} disabled={disabled || picks.includes(i)} onClick={() => { play('tap'); onChange({ ...value, picks: [...picks, i] }); }}>{t}</button>)}</div></div>;
}
