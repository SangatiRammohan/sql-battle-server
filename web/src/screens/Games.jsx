import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { go } from '../router.jsx';
import { Art, Btn, Confetti, LEVELS, Loading, Problem, Stars, TOPICS, rankArt } from '../ui.jsx';
import { play } from '../sound.js';
import Scene from '../Scene.jsx';
import Play from './Play.jsx';
import Lesson from './Lesson.jsx';

// Starts a run once, also when React mounts twice in development
function useRun(path, body = {}, ready = true) {
  const [s, set] = useState({}), asked = useRef(null);
  const begin = () => { set({}); return api(path, body).then((run) => set({ run }), (e) => set({ error: e.message })); };
  useEffect(() => { if (ready && asked.current !== path) { asked.current = path; begin(); } }, [path, ready]); // eslint-disable-line react-hooks/exhaustive-deps
  return { ...s, begin };
}

export function Level({ level, me, refresh }) {
  const [step, setStep] = useState('lesson'), [done, setDone] = useState(null), { run, error, begin } = useRun(`/levels/${level}/start`, {}, step === 'play');
  if (step === 'lesson') return <Lesson level={level} onStart={() => setStep('play')} />;
  if (done) return <LevelDone level={level} out={done} again={() => { setDone(null); begin(); }} />;
  if (error) return <Problem error={error} retry={begin} />;
  if (!run) return <Loading text="Making new questions for you..." />;
  return <Play key={run.runId} start={run} title={'Level ' + level} me={me} onQuit={() => { refresh(); go('/worlds/' + Math.ceil(level / 10)); }} onDone={(o) => { play('win'); refresh(); setDone(o); }} />;
}
function LevelDone({ level, out, again }) {
  const boss = level % 10 === 0;
  return <div className="finish"><h1>{out.newRank ? `${out.newRank} rank!` : boss ? 'Boss beaten!' : 'Level done!'}</h1>
    {out.newRank ? <Scene name="badge" values={{ rank: Number(rankArt(out.newRank).slice(1)) }} fallback={<><Confetti /><Art n={rankArt(out.newRank)} s={250} className="bob" alt={out.newRank + ' badge'} /></>} /> : <Scene name="win" values={{ prize: boss, few: !boss }} fallback={<><Confetti /><Art n={boss ? 'champ' : 'cheer'} s={250} className="bob" /></>} />}
    {out.newRank && <p className="lead">You beat the level {level} boss and earned the {out.newRank} badge.</p>}
    <Stars n={out.stars} s={58} /><p className="lead">{out.stars === 3 ? 'Perfect work.' : out.stars === 2 ? 'Good work. Use fewer hints for 3 stars.' : 'You made it. Play again for more stars.'}</p>
    <div className="finish-actions"><Btn to={'/level/' + (level + 1)}>Next level</Btn><Btn kind="white" onClick={again}>Play again with new questions</Btn><Btn kind="white" to={'/worlds/' + Math.ceil(level / 10)}>Back to the map</Btn></div></div>;
}
export function Practice({ topic, band, me, refresh }) {
  const { run, error, begin } = useRun('/practice/start', { topic, band }), [done, setDone] = useState(false), name = TOPICS.find((t) => t[0] === topic)?.[1] ?? 'Mixed', hard = band === 'mine' ? '' : ', ' + (LEVELS.find((l) => l[0] === band)?.[1] ?? '').toLowerCase();
  if (done) return <div className="finish"><h1>Practice done!</h1><Scene name="win" values={{ prize: false, few: true }} fallback={<><Confetti /><Art n="cheer" s={250} className="bob" /></>} /><p className="lead">10 questions finished. Every round has new ones.</p><div className="finish-actions"><Btn onClick={() => { setDone(false); begin(); }}>10 more</Btn><Btn kind="white" to="/">Home</Btn></div></div>;
  if (error) return <Problem error={error} retry={begin} />;
  if (!run) return <Loading text="Making new questions for you..." />;
  return <Play key={run.runId} start={run} title={name + ' practice' + hard} me={me} onQuit={() => { refresh(); go('/'); }} onDone={() => { play('win'); refresh(); setDone(true); }} />;
}
export function SkipTest({ me, refresh }) {
  const [started, setStarted] = useState(false), { run, error, begin } = useRun('/skip-test/start', {}, started), [done, setDone] = useState(null);
  if (!started) return <div className="finish"><Art n="you" s={220} className="bob" /><h1>Skip test</h1><p className="lead">Know some SQL already? Answer 2 questions for each rank, from Bronze to Legend. The test stops at your first wrong result, and you start from the right level.</p><p>Errors do not end the test. There are no hints. You keep everything you have already unlocked. To earn a badge, you still need to beat its boss.</p><div className="finish-actions"><Btn onClick={() => setStarted(true)}>Start the test</Btn><Btn kind="white" to="/worlds">Not now</Btn></div></div>;
  if (done) return <div className="finish">{done.passedRanks > 0 && <Confetti />}<Art n={done.passedRanks ? 'cheer' : 'wave'} s={240} className="bob" /><h1>{done.passedRanks ? `You passed ${done.passedRanks} ${done.passedRanks === 1 ? 'rank' : 'ranks'}!` : 'Good try!'}</h1><p className="lead">{done.unlockedLevel > done.startLevel ? `You had already reached level ${done.unlockedLevel}, so you stay there.` : done.startLevel === 1 ? 'Start from level 1 and learn step by step.' : `You can start from level ${done.startLevel}.`}</p><div className="finish-actions"><Btn to={'/level/' + done.unlockedLevel}>Go to level {done.unlockedLevel}</Btn><Btn kind="white" to="/worlds">See all worlds</Btn></div></div>;
  if (error) return <Problem error={error} retry={begin} />;
  if (!run) return <Loading text="Making your test..." />;
  return <Play key={run.runId} start={run} title="Skip test" me={me} onQuit={() => go('/worlds')} onDone={(o) => { if (o.passedRanks) play('win'); refresh(); setDone(o); }} />;
}
