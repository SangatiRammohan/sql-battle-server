import '@fontsource/baloo-2/latin-500.css'; import '@fontsource/baloo-2/latin-700.css'; import '@fontsource/baloo-2/latin-800.css';
import '@fontsource/jetbrains-mono/latin-500.css'; import '@fontsource/jetbrains-mono/latin-700.css';
import './styles.css';
import { Component, useCallback, useEffect, useState } from 'react';
import { installed, startNative } from './native.js';
import { backdrop } from './backdrop.js';
import { createRoot } from 'react-dom/client';
import { api, getToken, listeners, setToken } from './api.js';
import { Link, go, usePath } from './router.jsx';
import { AppLink, Art, Btn, Icon, Loading, Problem, num } from './ui.jsx';
import Auth, { NewPassword } from './screens/Auth.jsx';
import Home from './screens/Home.jsx';
import { World, Worlds } from './screens/Worlds.jsx';
import { Level, Practice, SkipTest } from './screens/Games.jsx';
import Guide from './screens/Guide.jsx';
import Battle from './screens/Battle.jsx';
import Profile, { Leaderboard } from './screens/Profile.jsx';

const TABS = [['/', 'Home', 'home'], ['/worlds', 'Levels', 'map'], ['/battle', 'Battle', 'battle'], ['/leaderboard', 'Week', 'trophy'], ['/profile', 'Profile', 'user']];

function App() {
  const full = usePath(), [path, search] = full.split('?'), [me, setMe] = useState(null), [error, setError] = useState(''), [logged, setLogged] = useState(!!getToken()), [guided, setGuided] = useState(false);
  const refresh = useCallback(async () => { try { setMe(await api('/me')); setError(''); } catch (e) { if (e.status !== 401) setError(e.message); throw e; } }, []);
  const quiet = useCallback(() => refresh().catch(() => {}), [refresh]);
  const logout = () => { setToken(null); setLogged(false); setMe(null); setGuided(false); go('/'); };
  const endGuide = (start) => { setGuided(true); api('/guide-done', {}).then(quiet, () => {}); go(start ? '/level/' + me.level : '/'); };
  useEffect(() => { const out = () => { setLogged(false); setMe(null); }; listeners.add(out); if (getToken()) quiet(); return () => listeners.delete(out); }, [quiet]);
  useEffect(() => { if (!logged) return; const t = setInterval(() => { if (!document.hidden) api('/ping').catch(() => {}); }, 60_000); return () => clearInterval(t); }, [logged]); // shows admins who is online
  const code = /^[A-Z0-9]{4}$/i.exec(new URLSearchParams(search).get('code') ?? '')?.[0]?.toUpperCase();
  if (!logged) return <Auth invite={path === '/battle' ? code : null} onDone={async () => { await refresh(); setLogged(true); }} />;
  if (!me) return error ? <Problem error={error} retry={quiet} /> : <Loading />;
  if (me.newPassword) return <NewPassword onDone={refresh} logout={logout} />;
  const p = path.replace(/\/$/, '') || '/', m = (re) => re.exec(p)?.[1];
  let id;
  const guide = p === '/guide' || (p === '/' && !me.guideDone && !guided); // new players see the guide first
  const page = guide ? <Guide onDone={endGuide} /> : p === '/' ? <Home me={me} refresh={quiet} /> : p === '/worlds' ? <Worlds me={me} /> : (id = m(/^\/worlds\/(\d+)$/)) ? <World w={Number(id)} me={me} /> : (id = m(/^\/level\/(\d+)$/)) ? <Level key={id} level={Number(id)} me={me} refresh={quiet} />
    : (id = m(/^\/practice\/(\w+)$/)) ? <Practice key={full} topic={id} band={new URLSearchParams(search).get('band') ?? 'mine'} me={me} refresh={quiet} /> : p === '/skip-test' ? <SkipTest me={me} refresh={quiet} /> : p === '/battle' ? <Battle me={me} code={code} refresh={quiet} /> : p === '/leaderboard' ? <Leaderboard /> : p === '/profile' ? <Profile me={me} refresh={quiet} logout={logout} />
      : <div className="center"><Art n="wave" s={150} /><h1>This page does not exist</h1><Btn to="/">Home</Btn></div>;
  const focus = guide || /^\/(level|practice|skip-test)/.test(p), on = (t) => (t === '/' ? p === '/' : p.startsWith(t) || (t === '/worlds' && /^\/(level|skip-test)/.test(p)));
  return <div className={'shell' + (focus ? ' focus' : '') + (p === '/worlds' || p.startsWith('/worlds/') ? ' green-page' : '')}>
    <nav className="menu" aria-label="Main"><Link to="/" className="logo"><Art n="wave" s={62} />SQL battle</Link>{TABS.map(([to, name, icon]) => <Link key={to} to={to} aria-current={on(to) ? 'page' : undefined}><Icon n={icon} s={24} />{name}</Link>)}{!installed && <AppLink className="menu-app wide-only" />}</nav>
    <div className="screen">{p === '/' && !guide && <div className="chips phone-only"><span className="chip"><Art n="flame" s={24} />{me.streak}</span><span className="chip"><Art n="bolt" s={24} />{num(me.xp)}</span></div>}<main>{page}</main></div>
  </div>;
}
class Guard extends Component { state = { bad: false }; static getDerivedStateFromError() { return { bad: true }; } render() { return this.state.bad ? <Problem error="Something broke on this page." retry={() => location.assign('/')} /> : this.props.children; } }
backdrop();
startNative().catch(() => {});
createRoot(document.getElementById('root')).render(<Guard><App /></Guard>);
