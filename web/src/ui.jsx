import { useEffect, useRef, useState } from 'react';
import { BASE, api } from './api.js';
import { installed, iphone, native, share } from './native.js';
import { Link } from './router.jsx';

const P = {
  home: <path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z" />, map: <><path d="M9 4L3 6.500v13.500l6-2.500 6 2.500 6-2.500V4l-6 2.500z" /><path d="M9 4v13.500M15 6.500V20" /></>,
  battle: <path d="M5 4l10 10M19 4L9 14M4 15l5 5M20 15l-5 5M6.500 17.500L4 20M17.500 17.500L20 20" />, user: <><circle cx="12" cy="8" r="4" /><path d="M4.500 20c1-4 4-5.500 7.500-5.500s6.500 1.500 7.500 5.500" /></>,
  x: <path d="M6 6l12 12M18 6L6 18" />, back: <path d="M15 5l-7 7 7 7" />, go: <path d="M9 5l7 7-7 7" />, check: <path d="M5 12.500l4.500 4.500L19 7.500" />,
  lock: <><rect x="5" y="11" width="14" height="9" rx="2.500" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>, share: <path d="M12 15V4M8 7.500L12 4l4 3.500M5 13v6h14v-6" />,
  book: <path d="M12 6.500C10 5 7 4.500 4 5v13.500c3-.5 6 0 8 1.500 2-1.500 5-2 8-1.500V5c-3-.5-6 0-8 1.500zM12 6.500V20" />, flag: <path d="M6 21V4M6 5h12l-3 4 3 4H6" />,
  help: <><circle cx="12" cy="12" r="9" /><path d="M9.300 9.300a2.800 2.800 0 1 1 4 3c-.900.500-1.300 1-1.300 1.900M12 17.300v.1" /></>,
  share: <path d="M12 15V3M7.500 7L12 2.500 16.500 7M8 10.500H6v10.500h12V10.500h-2" />, addbox: <><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M12 8.500v7M8.500 12h7" /></>, tick: <path d="M4.500 12.500l5 5 10-11" />, globe: <><circle cx="12" cy="12" r="9" /><path d="M15.500 8.500l-2 5-5 2 2-5z" /></>,
  phone: <><rect x="6.500" y="2.500" width="11" height="19" rx="2.500" /><path d="M10.500 18.500h3" /></>, pin: <><path d="M12 21.500c4.500-4.500 7-8 7-11.500a7 7 0 0 0-14 0c0 3.500 2.500 7 7 11.500z" /><circle cx="12" cy="10" r="2.500" /></>,
  sound: <path d="M4 9.500v5h4l5 4v-13l-5 4zM16.500 9a4 4 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11" />, mute: <path d="M4 9.500v5h4l5 4v-13l-5 4zM16.500 9.500l5 5M21.500 9.500l-5 5" />, trophy: <path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4c0 3 1 4.500 3.500 4.500M17 6h3c0 3-1 4.500-3.500 4.500M12 14v3M8 20h8M9.500 17h5" />,
};
export const Icon = ({ n, s = 22, w = 2.3 }) => <svg className="icon" width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{P[n]}</svg>;
export const Art = ({ n, s, alt = '', className = '' }) => <img src={`/art/${n}.webp`} alt={alt} width={s} height={s} className={className} draggable="false" />;
export const Btn = ({ kind = 'blue', to, className = '', children, ...p }) => { const c = `btn ${kind} ${className}`; return to ? <Link to={to} className={c} {...p}>{children}</Link> : <button type="button" className={c} {...p}>{children}</button>; };
export const num = (n) => Number(n ?? 0).toLocaleString('en-IN');
export const rankArt = (name) => 'r' + ['Bronze', 'Silver', 'Gold', 'Platinum', 'Emerald', 'Ruby', 'Sapphire', 'Diamond', 'Master', 'Legend'].indexOf(name);
export const TOPICS = [['cricket', 'Cricket', 'green'], ['mart', 'Mart', 'yellow'], ['hospital', 'Hospital', 'red'], ['company', 'Company', 'purple'], ['school', 'School', 'blue']];
export const LEVELS = [['mine', 'My level'], ['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']];
export const Stars = ({ n, s = 20 }) => <span className="stars" role="img" aria-label={`${n} of 3 stars`}>{[0, 1, 2].map((k) => <Art key={k} n="star" s={s} className={k < n ? '' : 'off'} />)}</span>;
export const Bar = ({ value, label, color = 'green' }) => <span className={'bar ' + color} role="progressbar" aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={label}><span style={{ width: Math.max(0, Math.min(100, value * 100)) + '%' }} /></span>;

export function Loading({ text = 'Loading...' }) { return <div className="center" role="status"><Art n="wave" s={130} className="bob" /><p>{text}</p></div>; }
export function Problem({ error, retry }) { return <div className="center" role="alert"><Art n="wave" s={110} /><p>{error}</p>{retry && <Btn onClick={retry}>Try again</Btn>}</div>; }

// Loads data for a screen, with loading and error states
export function useLoad(fn, deps) {
  const [s, set] = useState({}), [n, again] = useState(0);
  useEffect(() => { let live = true; set({}); fn().then((data) => live && set({ data }), (e) => live && set({ error: e.message })); return () => { live = false; }; }, [...deps, n]); // eslint-disable-line react-hooks/exhaustive-deps
  return { ...s, retry: () => again((x) => x + 1), set: (data) => set({ data }) };
}

export function Week({ me }) {
  const today = new Date(me.today + 'T00:00:00Z'), day = (today.getUTCDay() + 6) % 7, done = new Set(me.activeDays);
  return <div className="week">{['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d, i) => {
    const date = new Date(today.getTime() + (i - day) * 86400000).toISOString().slice(0, 10), hit = done.has(date);
    return <span key={d}>{d}<i className={hit ? 'hit' : i === day ? 'now' : ''}>{hit && <Icon n="check" s={17} w={3.2} />}</i></span>;
  })}</div>;
}
export const Streak = ({ me, xp }) => <div className="card streak"><div className="streak-top"><Art n="flame" s={40} /><b>{me.streak}</b> day streak{xp && <span className="xp"><Art n="bolt" s={26} />{num(me.xp)}</span>}</div><Week me={me} /></div>;

export function DataTable({ name, columns, rows, className = '' }) {
  return <div className={'data ' + className}>{name && <div className="data-name">{name}</div>}<div className="data-box" tabIndex={0} role="region" aria-label={name ?? 'Result'}><table><thead><tr>{columns.map((c, i) => <th key={i} scope="col">{c.name ?? c}</th>)}</tr></thead>
    <tbody>{rows.map((r, i) => <tr key={i}>{r.map((v, j) => <td key={j} className={v === null ? 'null' : typeof v === 'number' ? 'n' : ''}>{v === null ? 'NULL' : typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 100) / 100 : v}</td>)}</tr>)}</tbody></table>{!rows.length && <p className="empty">No rows</p>}</div></div>;
}
// Several tables: buttons on a phone, all of them on a wide screen
export function Tables({ tables }) {
  const [i, set] = useState(0);
  useEffect(() => set(0), [tables]);
  return <div className="tables">{tables.length > 1 && <div className="tabs" role="group" aria-label="Tables">{tables.map((t, k) => <button key={t.name} type="button" aria-pressed={k === i} onClick={() => set(k)}>{t.name}</button>)}</div>}
    {tables.map((t, k) => <DataTable key={t.name} name={t.name} columns={t.columns} rows={t.rows} className={k === i ? '' : 'wide-only'} />)}</div>;
}
export const Sql = ({ children }) => <pre className="sql">{String(children).replace(/ (FROM|WHERE|GROUP BY|HAVING|ORDER BY|LIMIT|LEFT JOIN|(?<!LEFT )JOIN|UNION ALL|UNION(?! ALL)|INTERSECT|EXCEPT)(?= )(?![^(]*\))/g, '\n$1').replace(/\( SELECT/g, '(SELECT').replace(/ \)/g, ')')}</pre>;

const COLORS = ['#F0692B', '#2E9B45', '#8B6CF0', '#E93A8B', '#FFC22E', '#1F6FE5'];
export const Confetti = () => <div className="confetti" aria-hidden="true">{Array.from({ length: 36 }, (_, i) => <i key={i} style={{ left: (i * 37) % 100 + '%', background: COLORS[i % 6], width: 7 + (i % 3) * 3, height: 6 + (i % 4) * 4, animationDelay: (i % 9) * 0.12 + 's', '--turn': (i * 53) % 360 + 'deg' }} />)}</div>;

export function Dialog({ title, children, onClose }) {
  const ref = useRef(null);
  useEffect(() => { const d = ref.current; d.showModal(); return () => d.close(); }, []);
  return <dialog ref={ref} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => e.target === ref.current && onClose()} aria-label={title}><div className="dialog"><h2>{title}</h2>{children}</div></dialog>;
}

// Download button for the Android app. It turns on by itself when the app has been published.
let app;
export function AppLink({ className = '' }) {
  const [url, set] = useState(null);
  useEffect(() => { (app ??= api('/app').catch(() => ({}))).then((a) => set(a.url ?? null)); }, []);
  if (native) return null; // already inside the app
  return url ? <a href={url} className={'app-link ' + className} download><Icon n="phone" s={26} /><span><b>Download app</b>For Android</span></a> : <span className={'app-link soon ' + className}><Icon n="phone" s={26} /><span><b>Android app</b>Coming soon</span></span>;
}
// iPhone: Apple has no download file, so this shows how to put the game on the Home Screen
function IphoneSteps({ onClose }) {
  const [note, setNote] = useState(''), link = BASE || location.origin;
  const send = async () => { try { setNote((await share('Play SQL battle', link)) ? '' : 'Link copied.'); } catch { /* closed the share box */ } };
  const steps = [['globe', <>Open <b>{link.replace(/^https?:\/\//, '')}</b> in <b>Safari</b> on the iPhone.</>], ['share', <>Tap the <b>Share</b> button. If you do not see it, tap the three dots first.</>], ['addbox', <>Scroll down and tap <b>Add to Home Screen</b>.</>], ['tick', <>Tap <b>Add</b>. SQL battle is now with your other apps.</>]];
  return <Dialog title="Add to iPhone" onClose={onClose}><ol className="steps">{steps.map(([icon, text]) => <li key={icon}><span><Icon n={icon} s={28} /></span><p>{text}</p></li>)}</ol>
    <p className="small">Links opened inside LinkedIn, Instagram or WhatsApp may not show this option, so use Safari. You may need to log in once more.</p>
    {!iphone && <Btn kind="white" onClick={send}>Send or copy the link</Btn>}<p className="small" role="status">{note}</p><Btn onClick={onClose}>Got it</Btn></Dialog>;
}
// Both buttons together. The one for this phone comes first. Hidden when the game already runs as an app.
export function GetApp() {
  const [open, setOpen] = useState(false);
  if (installed) return null;
  const add = <button type="button" key="ios" className="app-link ios" onClick={() => setOpen(true)}><Icon n="addbox" s={26} /><span><b>Add to iPhone</b>Free, in Safari</span></button>, get = <AppLink key="android" />;
  return <section className="get-app"><h2>Get the app</h2><div>{iphone ? [add, get] : [get, add]}</div>{open && <IphoneSteps onClose={() => setOpen(false)} />}</section>;
}

// Asks the browser for the position, and saves only the name of the city
export const shareCity = () => new Promise((done, no) => {
  if (!navigator.geolocation) return no(new Error('This device cannot share a location.'));
  navigator.geolocation.getCurrentPosition(({ coords: c }) => api('/location', { lat: Math.round(c.latitude * 100) / 100, lon: Math.round(c.longitude * 100) / 100 }).then(done, no),
    (e) => no(new Error(e.code === 1 ? 'Location is blocked for this site. You can allow it in your browser settings.' : 'Your location could not be found. Try again later.')), { maximumAge: 3600_000, timeout: 15_000 });
});
