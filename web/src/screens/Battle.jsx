import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { BASE, api, getToken, load, save } from '../api.js';
import { go } from '../router.jsx';
import { Art, Btn, Confetti, DataTable, Icon, Loading, Sql, TOPICS, Tables } from '../ui.jsx';
import Scene from '../Scene.jsx';
import { ModeSwitch, SqlInput, emptyAnswer } from '../SqlInput.jsx';
import { share } from '../native.js';
import { play } from '../sound.js';

const BANDS = [['easy', 'Easy', 'Worlds 1 to 15', '2 min', 'First to 3', 'green', 1, 5], ['medium', 'Medium', 'Worlds 16 to 30', '3 min', 'First to 2', 'yellow', 16, 10], ['hard', 'Hard', 'Worlds 31 to 50', '5 min', 'First to 2', 'red', 31, 15]];
const callIt = (p) => (p.bot ? 'The computer' : p.name);
const clock = (ms) => { const s = Math.ceil(Math.max(0, ms) / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

export default function Battle({ me, code: invited, refresh }) {
  const socket = useRef(null), [online, setOnline] = useState(null), [room, setRoom] = useState(null), [round, setRound] = useState(null), [end, setEnd] = useState(null), [search, setSearch] = useState(null), [note, setNote] = useState('');
  const finder = useRef(null), looking = useRef(false), want = useRef({ band: 'easy', mode: 'tap' }); // want: what the player is looking for
  useEffect(() => { looking.current = !!search; }, [search]);
  useEffect(() => {
    const find = async () => { const r = await s.timeout(20000).emitWithAck('random:find', want.current).catch(() => ({ ok: false, error: 'No answer from the server. Try again.' })); if (!r.ok) { setSearch(null); setNote(r.error); } };
    finder.current = (w = want.current) => { want.current = w; setNote(''); setEnd(null); setSearch(Date.now()); looking.current = true; return find(); };
    const s = io(BASE || undefined, { auth: (cb) => cb({ token: getToken() }) });
    socket.current = s;
    let joined = false;
    s.on('connect', async () => { setOnline(true); if (looking.current) find(); /* the search goes on after a short loss of connection */ if (invited && !joined) { joined = true; const r = await s.emitWithAck('room:join', { code: invited }); if (!r.ok) setNote(r.error); go('/battle', { replace: true }); } });
    s.on('disconnect', () => setOnline(false)); s.on('connect_error', () => setOnline(false));
    s.on('queue:closed', ({ message }) => { setSearch(null); setNote(message); });
    s.on('room', (r) => { setSearch(null); setRoom({ ...r, at: Date.now() }); if (r.state === 'playing') setRound(null); setEnd(null); });
    s.on('round:end', (r) => { setRound({ ...r, at: Date.now() }); play(r.winner === me.id ? 'right' : 'wrong'); });
    s.on('match:end', (m) => { setEnd(m); setRoom(null); setRound(null); if (m.winner === me.id) play('win'); refresh(); });
    s.on('room:closed', ({ message }) => { setRoom(null); setRound(null); setNote(message); });
    return () => s.disconnect();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const ask = async (event, body = {}) => { setNote(''); try { const r = await socket.current.timeout(20000).emitWithAck(event, body); if (!r.ok) setNote(r.error); return r; } catch { setNote('No answer from the server. Try again.'); return { ok: false }; } };

  if (online === null) return <Loading text="Connecting..." />;
  const lost = !online && <p className="offline" role="alert">Connection lost. Trying to reconnect. You have 30 seconds before you lose a battle in progress.</p>;
  if (end) return <Result {...{ end, me }} again={() => (end.random ? finder.current() : setEnd(null))} lobby={() => setEnd(null)} />;
  if (search && !room) return <>{lost}<Searching {...{ me, since: search }} {...want.current} stop={() => { setSearch(null); return ask('random:stop'); }} swap={async (event) => { setSearch(null); await ask(event, want.current); }} /></>;
  if (!room) return <>{lost}<Lobby {...{ me, ask, note }} find={(w) => finder.current(w)} /></>;
  if (room.state === 'waiting' || room.state === 'starting') return <>{lost}<Waiting {...{ room, me, ask, note }} /></>;
  if (room.state === 'intro') return <Intro {...{ room, me }} />;
  return <>{lost}<Live {...{ room, me, ask, note, round }} /></>;
}

// The two sides of a battle, in 3D or as pictures. "rival" is 'rival', 'bot' or nothing yet.
const Versus = ({ rival, title, names, big }) => <Scene name={big ? 'vs' : 'lobby'} className="versus-scene" values={{ rival }} fallback={<div className="versus"><div><Art n="you" s={180} className="bob" /></div><div className={(rival === 'bot' ? 'bot-side' : '') + (rival ? '' : ' empty-seat')}><Art n={rival === 'bot' ? 'bot' : 'rival'} s={180} className={rival ? 'bob late' : 'off'} /></div></div>}>
  <h1>{title}</h1><span className="coin">VS</span>{names && <div className="names"><b>{names[0]}</b><b>{names[1]}</b></div>}</Scene>;

// Shown for a moment before the clocks start
function Intro({ room, me }) {
  const rival = room.players.find((p) => p.id !== me.id), [, name, , time] = BANDS.find((b) => b[0] === room.band);
  useEffect(() => { document.documentElement.classList.add('in-battle'); play('start'); return () => document.documentElement.classList.remove('in-battle'); }, []);
  return <div className="intro" role="status"><Versus big rival={rival?.bot ? 'bot' : 'rival'} title="Get ready!" names={[me.username, rival?.name]} /><p>{name}, {time} a round{room.random && rival?.mode !== room.mode && `. You ${room.mode === 'tap' ? 'tap' : 'type'}, ${rival.name} ${rival.mode === 'tap' ? 'taps' : 'types'}`}</p></div>;
}

// Looking for a random player. After half a minute there are other things to do.
function Searching({ me, since, band: id, mode, stop, swap }) {
  const [now, tick] = useState(Date.now()), [from, setFrom] = useState(since), [busy, setBusy] = useState(false), band = BANDS.find((b) => b[0] === id) ?? BANDS[0];
  useEffect(() => { const t = setInterval(() => tick(Date.now()), 500); return () => clearInterval(t); }, []);
  const wait = Math.max(0, now - since), long = now - from >= 30_000, act = (f) => async () => { setBusy(true); await f(); };
  return <div className="narrow lobby">
    <Versus title="Finding a player" names={[me.username, 'Searching...']} />
    <div className="card searching"><strong>{clock(Math.floor(wait / 1000) * 1000)}</strong><p role="status">{wait < 10_000 ? `Looking for someone near your level who ${mode === 'tap' ? 'taps' : 'types'} too.` : 'Looking for anyone on the same difficulty.'}</p></div>
    <p className="lead">{band[1]}, {band[3]} a round, {band[4].toLowerCase()}, {mode === 'tap' ? 'tap' : 'typing'}</p>
    {long ? <section className="card nobody" role="status"><h2>Nobody is free yet</h2><p>You can keep waiting or play another way.</p><Btn onClick={() => setFrom(Date.now())}>Keep waiting</Btn><Btn kind="white" disabled={busy} onClick={act(() => swap('solo:start'))}>Play the computer</Btn><Btn kind="white" disabled={busy} onClick={act(() => swap('room:create'))}>Invite a friend</Btn></section> : null}
    <Btn kind="white" disabled={busy} onClick={act(stop)}>Stop looking</Btn>
  </div>;
}

function Lobby({ me, ask, note, find }) {
  const [who, setWho] = useState(load('who2', 'random')), [topic, setTopic] = useState(load('soloTopic', 'mix')), solo = who === 'computer', random = who === 'random';
  const [band, setBand] = useState(load('band', 'easy')), [mode, setModeState] = useState(load('mode', 'tap')), [code, setCode] = useState(''), [busy, setBusy] = useState(false);
  const setMode = (m) => { setModeState(m); save('mode', m); };
  const run = async (f) => { setBusy(true); await f(); setBusy(false); };
  const [, bandName, worlds, , , , from, xp] = BANDS.find((b) => b[0] === band) ?? BANDS[0];
  return <div className="narrow lobby">
    <Versus rival={solo ? 'bot' : 'rival'} title={solo ? 'Solo match' : '1v1 battle'} />
    <div className="switch trio" role="group" aria-label="Who to play">{[['random', 'Random player'], ['friend', 'Friend'], ['computer', 'Computer']].map(([k, t]) => <button type="button" key={k} aria-pressed={who === k} onClick={() => { setWho(k); save('who2', k); }}>{t}</button>)}</div>
    <p className="error" role="alert">{note}</p>
    {who === 'friend' && <form className="card join" onSubmit={(e) => { e.preventDefault(); run(() => ask('room:join', { code })); }}><label>Have a room code?<input value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} maxLength={4} placeholder="K7QX" autoComplete="off" autoCapitalize="characters" /></label><Btn kind="gold" type="submit" disabled={code.length !== 4 || busy}>Join</Btn></form>}
    <h2>{who === 'friend' ? 'Or create a room' : 'Choose the difficulty'}</h2>
    <div className="bands" role="group" aria-label="Difficulty">{BANDS.map(([id, name, range, time, wins, c]) => <button type="button" key={id} className={'band ' + c} aria-pressed={band === id} onClick={() => { setBand(id); save('band', id); }}><b>{name}</b><strong>{time}</strong>{wins}<small>{range}</small></button>)}</div>
    {me.world < from && <p className="heads-up">{bandName} uses SQL from {worlds.toLowerCase()}. You are in world {me.world}, so some of it will be new to you.</p>}
    {solo && <><h2>Topic</h2><div className="pick" role="group" aria-label="Topic">{[['mix', 'Mix all', 'star'], ...TOPICS.map(([k, t]) => [k, t, k])].map(([k, t, art]) => <button type="button" key={k} aria-pressed={topic === k} onClick={() => { setTopic(k); save('soloTopic', k); }}><Art n={art} s={34} />{t}</button>)}</div></>}
    <h2>{who === 'friend' ? 'Both players use' : 'Answer with'}</h2><ModeSwitch mode={mode} setMode={setMode} />
    {random ? <Btn className="big" disabled={busy} onClick={() => run(() => find({ band, mode }))}>Find a player</Btn> : solo ? <Btn className="big" disabled={busy} onClick={() => run(() => ask('solo:start', { band, mode, topic }))}>{busy ? 'Making your question...' : 'Start match'}</Btn> : <Btn className="big" disabled={busy} onClick={() => run(() => ask('room:create', { band, mode }))}>Create room</Btn>}
    <p className="small">{solo ? `Solve each question before the computer does. You get ${xp} XP for each round you win.` : random ? 'You meet someone who is also looking right now. They see only your username.' : 'Both players get the same question.'} A wrong result costs 15 seconds. An error costs nothing.</p>
  </div>;
}

function Waiting({ room, me, ask, note }) {
  const [copied, setCopied] = useState(false), full = room.players.length === 2, mine = room.players.find((p) => p.id === me.id), rival = room.players.find((p) => p.id !== me.id), host = room.host === me.id, [, name, , time, wins] = BANDS.find((b) => b[0] === room.band);
  const link = `${BASE || location.origin}/battle?code=${room.code}`;
  const invite = async () => { try { if (!(await share(`Battle me in SQL! Room code: ${room.code}`, link))) { setCopied(true); setTimeout(() => setCopied(false), 2500); } } catch { /* the player closed the share box */ } };
  return <div className="narrow lobby">
    <Versus rival={full ? 'rival' : undefined} title="1v1 battle" names={[mine?.name, rival?.name ?? 'Waiting...']} />
    <div className="card code"><div>Room code<strong>{room.code}</strong></div><Btn kind="gold" onClick={invite}><Icon n="share" s={20} />{copied ? 'Link copied' : 'Invite'}</Btn></div>
    <p className="lead">{name}, {time} a round, {wins.toLowerCase()}, {room.mode === 'tap' ? 'tap' : 'typing'}</p><p className="error" role="alert">{note}</p>
    {host ? <Btn className="big" disabled={!full || room.state !== 'waiting' || !room.players.every((p) => p.online)} onClick={() => ask('battle:start')}>{full ? 'Start battle' : 'Waiting for a friend'}</Btn> : <p className="lead" role="status">Waiting for {room.players[0].name} to start.</p>}
    <Btn kind="white" onClick={() => ask('room:leave')}>Leave room</Btn>
  </div>;
}

function Live({ room, me, ask, note, round }) {
  const [now, tick] = useState(Date.now()), [value, setValue] = useState(emptyAnswer), [out, setOut] = useState(null), [busy, setBusy] = useState(false), [leave, setLeave] = useState(false);
  useEffect(() => { const t = setInterval(() => tick(Date.now()), 250); return () => clearInterval(t); }, []);
  useEffect(() => { document.documentElement.classList.add('in-battle'); return () => document.documentElement.classList.remove('in-battle'); }, []);
  useEffect(() => { const f = () => { setLeave(true); setTimeout(() => document.querySelector('.live .links')?.scrollIntoView({ block: 'center' }), 50); }; window.addEventListener('app-back', f); return () => window.removeEventListener('app-back', f); }, []);
  useEffect(() => { setValue(emptyAnswer); setOut(null); window.scrollTo(0, 0); }, [room.round]);
  const mine = room.players.find((p) => p.id === me.id), rival = room.players.find((p) => p.id !== me.id), playing = room.state === 'playing' && !round, q = room.question;
  const left = (p) => (playing ? Math.max(0, p.msLeft - (now - room.at)) : p.msLeft);
  const send = async () => { if (busy || !playing || mine.out) return; setBusy(true); const r = await ask('battle:answer', room.mode === 'tap' ? { picks: value.picks } : { sql: value.text }); if (r.status === 'wrong') play('wrong'); setOut(r.ok ? r : null); setBusy(false); };
  const side = (p, c) => <div className={c + (p.bot ? ' bot' : '')}><Art n={c === 'left' ? 'you' : p.bot ? 'bot' : 'rival'} s={112} /><div><b>{p.name}</b><strong className={playing && left(p) < 15000 ? 'low' : ''}>{clock(left(p))}</strong><small>{!p.online ? 'Reconnecting...' : p.out ? 'Out of time' : p.wrong ? `-${p.wrong * 15} seconds` : 'No penalty'}</small></div></div>;
  return <div className="live">
    <div className="scoreboard">{side(mine, 'left')}{side(rival, 'right')}<span className="score" role="img" aria-label={`Score ${mine.score} to ${rival.score}`}>{mine.score} : {rival.score}</span></div>
    {round ? <div className="narrow round-end" role="status"><Art n={round.winner === me.id ? 'cheer' : 'you'} s={170} className="bob" /><h1>{round.winner === null ? 'Nobody solved it' : round.winner === me.id ? 'You won the round!' : `${callIt(rival)} was faster`}</h1><p className="lead">{round.over ? 'Counting the points...' : `Next round in ${Math.max(0, Math.ceil((round.nextInMs - (now - round.at)) / 1000))}`}</p><div className="card"><p>{round.prompt}</p><Sql>{round.answer}</Sql></div></div>
      : !q ? <Loading text="Getting the question..." /> : <div className="play"><div className="play-grid">
        <section className="ask-side"><div className="ask"><div><p>Round {room.round}, {q.skill}</p><h1>{q.prompt}</h1></div><Art n={q.topic} s={112} /></div><Tables tables={q.tables} /></section>
        <section className="answer-side"><SqlInput mode={room.mode} tiles={q.tiles} value={value} onChange={setValue} onRun={send} disabled={mine.out} />
          <div className="actions">{room.mode === 'tap' && <Btn kind="white" disabled={!value.picks.length} onClick={() => setValue({ ...value, picks: value.picks.slice(0, -1) })}>Undo</Btn>}<Btn className="grow" disabled={busy || mine.out} onClick={send}>{mine.out ? 'Out of time' : busy ? 'Checking...' : 'Run query'}</Btn></div>
          <div aria-live="polite" className="outcome">{note && <div className="result oops"><p>{note}</p></div>}{out && out.status !== 'correct' && <div className={'result ' + (out.status === 'wrong' ? 'wrong' : 'oops')}><h2>{out.status === 'wrong' ? 'Wrong result, 15 seconds lost' : out.status === 'late' ? 'Too late' : 'Error, no time lost'}</h2><p>{out.note ?? out.error}</p>{out.result && <DataTable columns={out.result.columns} rows={out.result.rows.slice(0, 8)} />}</div>}{mine.out && <p className="lead">Your time is up. {callIt(rival)} can still finish.</p>}</div>
        </section></div></div>}
    <div className="links">{leave ? <span className="row">Leave and lose the match?<Btn kind="red small-btn" onClick={() => ask('room:leave')}>Leave</Btn><Btn kind="white small-btn" onClick={() => setLeave(false)}>Stay</Btn></span> : <button type="button" className="link" onClick={() => setLeave(true)}>{room.solo ? 'Leave match' : 'Leave battle'}</button>}</div>
  </div>;
}

// Only for random battles, and it can be undone
function Avoid({ rival }) {
  const [on, set] = useState(false), [note, setNote] = useState('');
  const flip = async () => { setNote(''); try { await api('/avoids/' + rival.id, undefined, on ? 'DELETE' : 'PUT'); set(!on); } catch (e) { setNote(e.message); } };
  return <p className="avoid" aria-live="polite">{on && <>You will not be matched with {rival.name} again. </>}{note} <button type="button" className="link" onClick={flip}>{on ? 'Undo' : `Don't match me with ${rival.name} again`}</button></p>;
}

function Result({ end, me, again, lobby }) {
  const mine = end.players.find((p) => p.id === me.id), rival = end.players.find((p) => p.id !== me.id), won = end.winner === me.id, draw = end.winner === null, learn = end.rounds.filter((r) => r.winner !== me.id).slice(0, 3);
  return <div className="finish"><h1>{won ? 'You won!' : draw ? 'It is a draw' : `${callIt(rival)} won`}</h1><Scene key={won ? 'win' : 'lose'} name={won ? 'win' : 'lose'} values={won ? {} : { draw, rival: rival.bot ? 'bot' : 'rival' }} fallback={<>{won && <Confetti />}<Art n={won ? 'champ' : 'wave'} s={250} className="bob" /></>} />{end.reason === 'left' && <p className="lead">{won ? `${rival.name} left the battle.` : end.solo ? 'You left the match.' : 'You left the battle.'}</p>}
    <div className="two"><div className="card stat"><Art n="trophy" s={48} /><b>{mine.score} : {rival.score}</b></div><div className="card stat"><Art n="bolt" s={48} /><b>+{mine.xp} XP</b></div></div>
    {end.rounds.length > 0 && <DataTable columns={['Round', 'Winner', 'Time']} rows={end.rounds.map((r) => [`${r.number}. ${r.skill}`, r.winner === null ? 'Nobody' : r.winner === me.id ? 'You' : rival.name, r.seconds === null ? '-' : clock(r.seconds * 1000)])} className="plain" />}
    {learn.length > 0 && <section className="learn"><h2>Learn from the rounds you missed</h2>{learn.map((r) => <div className="card" key={r.number}><p>{r.prompt}</p><Sql>{r.answer}</Sql><p className="small">{r.hint}</p></div>)}</section>}
    <div className="finish-actions"><Btn onClick={again}>{end.random ? 'Find another player' : end.solo ? 'New match' : 'New battle'}</Btn>{end.random && <Btn kind="white" onClick={lobby}>Change battle</Btn>}<Btn kind="white" to="/">Home</Btn></div>{end.random && <Avoid rival={rival} />}</div>;
}
