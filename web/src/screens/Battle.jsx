import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { BASE, getToken, load, save } from '../api.js';
import { go } from '../router.jsx';
import { Art, Btn, Confetti, DataTable, Icon, Loading, Sql, Tables } from '../ui.jsx';
import { ModeSwitch, SqlInput, emptyAnswer } from '../SqlInput.jsx';
import { play } from '../sound.js';

const BANDS = [['easy', 'Easy', 'Worlds 1 to 15', '2 min', 'First to 3', 'green'], ['medium', 'Medium', 'Worlds 16 to 30', '3 min', 'First to 2', 'yellow'], ['hard', 'Hard', 'Worlds 31 to 50', '5 min', 'First to 2', 'red']];
const clock = (ms) => { const s = Math.ceil(Math.max(0, ms) / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

export default function Battle({ me, code: invited, refresh }) {
  const socket = useRef(null), [online, setOnline] = useState(null), [room, setRoom] = useState(null), [round, setRound] = useState(null), [end, setEnd] = useState(null), [note, setNote] = useState('');
  useEffect(() => {
    const s = io(BASE || undefined, { auth: (cb) => cb({ token: getToken() }) });
    socket.current = s;
    let joined = false;
    s.on('connect', async () => { setOnline(true); if (invited && !joined) { joined = true; const r = await s.emitWithAck('room:join', { code: invited }); if (!r.ok) setNote(r.error); go('/battle', { replace: true }); } });
    s.on('disconnect', () => setOnline(false)); s.on('connect_error', () => setOnline(false));
    s.on('room', (r) => { setRoom({ ...r, at: Date.now() }); if (r.state === 'playing') setRound(null); setEnd(null); });
    s.on('round:end', (r) => { setRound({ ...r, at: Date.now() }); play(r.winner === me.id ? 'right' : 'wrong'); });
    s.on('match:end', (m) => { setEnd(m); setRoom(null); setRound(null); if (m.winner === me.id) play('win'); refresh(); });
    s.on('room:closed', ({ message }) => { setRoom(null); setRound(null); setNote(message); });
    return () => s.disconnect();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const ask = async (event, body = {}) => { setNote(''); try { const r = await socket.current.timeout(20000).emitWithAck(event, body); if (!r.ok) setNote(r.error); return r; } catch { setNote('No answer from the server. Try again.'); return { ok: false }; } };

  if (online === null) return <Loading text="Connecting..." />;
  const lost = !online && <p className="offline" role="alert">Connection lost. Trying to reconnect. You have 30 seconds before you lose a battle in progress.</p>;
  if (end) return <Result {...{ end, me }} again={() => setEnd(null)} />;
  if (!room) return <>{lost}<Lobby {...{ ask, note }} /></>;
  if (room.state === 'waiting' || room.state === 'starting') return <>{lost}<Waiting {...{ room, me, ask, note }} /></>;
  return <>{lost}<Live {...{ room, me, ask, note, round }} /></>;
}

function Lobby({ ask, note }) {
  const [band, setBand] = useState(load('band', 'easy')), [mode, setMode] = useState(load('mode', 'tap')), [code, setCode] = useState(''), [busy, setBusy] = useState(false);
  const run = async (f) => { setBusy(true); await f(); setBusy(false); };
  return <div className="narrow lobby">
    <div className="versus"><div><Art n="you" s={180} className="bob" /></div><div><Art n="rival" s={180} className="bob late" /></div><h1>1v1 battle</h1><span>VS</span></div>
    <p className="error" role="alert">{note}</p>
    <form className="card join" onSubmit={(e) => { e.preventDefault(); run(() => ask('room:join', { code })); }}><label>Have a room code?<input value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} maxLength={4} placeholder="K7QX" autoComplete="off" autoCapitalize="characters" /></label><Btn kind="gold" type="submit" disabled={code.length !== 4 || busy}>Join</Btn></form>
    <h2>Or create a room</h2>
    <div className="bands" role="group" aria-label="Difficulty">{BANDS.map(([id, name, worlds, time, wins, c]) => <button type="button" key={id} className={'band ' + c} aria-pressed={band === id} onClick={() => { setBand(id); save('band', id); }}><b>{name}</b><strong>{time}</strong>{wins}<small>{worlds}</small></button>)}</div>
    <h2>Both players use</h2><ModeSwitch mode={mode} setMode={setMode} />
    <Btn className="big" disabled={busy} onClick={() => run(() => ask('room:create', { band, mode }))}>Create room</Btn>
    <p className="small">Both players get the same question. A wrong result costs 15 seconds. An error costs nothing.</p>
  </div>;
}

function Waiting({ room, me, ask, note }) {
  const [copied, setCopied] = useState(false), full = room.players.length === 2, mine = room.players.find((p) => p.id === me.id), rival = room.players.find((p) => p.id !== me.id), host = room.host === me.id, [, name, , time, wins] = BANDS.find((b) => b[0] === room.band);
  const link = `${location.origin}/battle?code=${room.code}`;
  const share = async () => { try { if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: 'SQL battle', text: `Battle me in SQL! Room code: ${room.code}`, url: link }); else { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2500); } } catch { /* the player closed the share box */ } };
  return <div className="narrow lobby">
    <div className="versus"><div><Art n="you" s={180} className="bob" /><b>{mine?.name}</b></div><div className={full ? '' : 'empty-seat'}><Art n="rival" s={180} className={full ? 'bob late' : 'off'} /><b>{rival?.name ?? 'Waiting...'}</b></div><h1>1v1 battle</h1><span>VS</span></div>
    <div className="card code"><div>Room code<strong>{room.code}</strong></div><Btn kind="gold" onClick={share}><Icon n="share" s={20} />{copied ? 'Link copied' : 'Invite'}</Btn></div>
    <p className="lead">{name}, {time} a round, {wins.toLowerCase()}, {room.mode === 'tap' ? 'tap' : 'typing'}</p><p className="error" role="alert">{note}</p>
    {host ? <Btn className="big" disabled={!full || room.state !== 'waiting' || !room.players.every((p) => p.online)} onClick={() => ask('battle:start')}>{full ? 'Start battle' : 'Waiting for a friend'}</Btn> : <p className="lead" role="status">Waiting for {room.players[0].name} to start.</p>}
    <Btn kind="white" onClick={() => ask('room:leave')}>Leave room</Btn>
  </div>;
}

function Live({ room, me, ask, note, round }) {
  const [now, tick] = useState(Date.now()), [value, setValue] = useState(emptyAnswer), [out, setOut] = useState(null), [busy, setBusy] = useState(false), [leave, setLeave] = useState(false);
  useEffect(() => { const t = setInterval(() => tick(Date.now()), 250); return () => clearInterval(t); }, []);
  useEffect(() => { document.documentElement.classList.add('in-battle'); return () => document.documentElement.classList.remove('in-battle'); }, []);
  useEffect(() => { setValue(emptyAnswer); setOut(null); }, [room.round]);
  const mine = room.players.find((p) => p.id === me.id), rival = room.players.find((p) => p.id !== me.id), playing = room.state === 'playing' && !round, q = room.question;
  const left = (p) => (playing ? Math.max(0, p.msLeft - (now - room.at)) : p.msLeft);
  const send = async () => { if (busy || !playing || mine.out) return; setBusy(true); const r = await ask('battle:answer', room.mode === 'tap' ? { picks: value.picks } : { sql: value.text }); if (r.status === 'wrong') play('wrong'); setOut(r.ok ? r : null); setBusy(false); };
  const side = (p, c) => <div className={c}><Art n={c === 'left' ? 'you' : 'rival'} s={112} /><div><b>{p.name}</b><strong className={playing && left(p) < 15000 ? 'low' : ''}>{clock(left(p))}</strong><small>{!p.online ? 'Reconnecting...' : p.out ? 'Out of time' : p.wrong ? `-${p.wrong * 15} seconds` : 'No penalty'}</small></div></div>;
  return <div className="live">
    <div className="scoreboard">{side(mine, 'left')}{side(rival, 'right')}<span className="score" role="img" aria-label={`Score ${mine.score} to ${rival.score}`}>{mine.score} : {rival.score}</span></div>
    {round ? <div className="narrow round-end" role="status"><Art n={round.winner === me.id ? 'cheer' : 'you'} s={170} className="bob" /><h1>{round.winner === null ? 'Nobody solved it' : round.winner === me.id ? 'You won the round!' : `${rival.name} was faster`}</h1><p className="lead">{round.over ? 'Counting the points...' : `Next round in ${Math.max(0, Math.ceil((round.nextInMs - (now - round.at)) / 1000))}`}</p><div className="card"><p>{round.prompt}</p><Sql>{round.answer}</Sql></div></div>
      : !q ? <Loading text="Getting the question..." /> : <div className="play"><div className="play-grid">
        <section className="ask-side"><div className="ask"><div><p>Round {room.round}, {q.skill}</p><h1>{q.prompt}</h1></div><Art n={q.topic} s={112} /></div><Tables tables={q.tables} /></section>
        <section className="answer-side"><SqlInput mode={room.mode} tiles={q.tiles} value={value} onChange={setValue} onRun={send} disabled={mine.out} />
          <div className="actions">{room.mode === 'tap' && <Btn kind="white" disabled={!value.picks.length} onClick={() => setValue({ ...value, picks: value.picks.slice(0, -1) })}>Undo</Btn>}<Btn className="grow" disabled={busy || mine.out} onClick={send}>{mine.out ? 'Out of time' : busy ? 'Checking...' : 'Run query'}</Btn></div>
          <div aria-live="polite" className="outcome">{note && <div className="result oops"><p>{note}</p></div>}{out && out.status !== 'correct' && <div className={'result ' + (out.status === 'wrong' ? 'wrong' : 'oops')}><h2>{out.status === 'wrong' ? 'Wrong result, 15 seconds lost' : out.status === 'late' ? 'Too late' : 'Error, no time lost'}</h2><p>{out.note ?? out.error}</p>{out.result && <DataTable columns={out.result.columns} rows={out.result.rows.slice(0, 8)} />}</div>}{mine.out && <p className="lead">Your time is up. {rival.name} can still finish.</p>}</div>
        </section></div></div>}
    <div className="links">{leave ? <span className="row">Leave and lose the match?<Btn kind="red small-btn" onClick={() => ask('room:leave')}>Leave</Btn><Btn kind="white small-btn" onClick={() => setLeave(false)}>Stay</Btn></span> : <button type="button" className="link" onClick={() => setLeave(true)}>Leave battle</button>}</div>
  </div>;
}

function Result({ end, me, again }) {
  const mine = end.players.find((p) => p.id === me.id), rival = end.players.find((p) => p.id !== me.id), won = end.winner === me.id, draw = end.winner === null, learn = end.rounds.filter((r) => r.winner !== me.id).slice(0, 3);
  return <div className="finish">{won && <Confetti />}<h1>{won ? 'You won!' : draw ? 'It is a draw' : `${rival.name} won`}</h1><Art n={won ? 'champ' : 'wave'} s={280} className="bob" />{end.reason === 'left' && <p className="lead">{won ? `${rival.name} left the battle.` : 'You left the battle.'}</p>}
    <div className="two"><div className="card stat"><Art n="trophy" s={48} /><b>{mine.score} : {rival.score}</b></div><div className="card stat"><Art n="bolt" s={48} /><b>+{mine.xp} XP</b></div></div>
    {end.rounds.length > 0 && <DataTable columns={['Round', 'Winner', 'Time']} rows={end.rounds.map((r) => [`${r.number}. ${r.skill}`, r.winner === null ? 'Nobody' : r.winner === me.id ? 'You' : rival.name, r.seconds === null ? '-' : clock(r.seconds * 1000)])} className="plain" />}
    {learn.length > 0 && <section className="learn"><h2>Learn from the rounds you missed</h2>{learn.map((r) => <div className="card" key={r.number}><p>{r.prompt}</p><Sql>{r.answer}</Sql><p className="small">{r.hint}</p></div>)}</section>}
    <div className="finish-actions"><Btn onClick={again}>New battle</Btn><Btn kind="white" to="/">Home</Btn></div></div>;
}
