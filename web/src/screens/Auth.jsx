import { useState } from 'react';
import { api, setToken } from '../api.js';
import { Art, Btn } from '../ui.jsx';

export default function Auth({ onDone, invite }) {
  const [mode, setMode] = useState('signup'), [error, setError] = useState(''), [busy, setBusy] = useState(false), [show, setShow] = useState(false);
  const signup = mode === 'signup';
  const submit = async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true); setError('');
    try { setToken((await api('/auth/' + mode, f)).token); await onDone(); } catch (x) { setError(x.message); setBusy(false); }
  };
  return <main className="auth">
    <section className="auth-hero"><div className="auth-art"><Art n="you" s={210} className="bob" /><Art n="rival" s={210} className="bob late" /></div><h1>SQL battle</h1><p>Learn SQL from zero with 500 levels, then battle your friends live.</p></section>
    <form className="card auth-form" onSubmit={submit}>
      <h2>{signup ? 'Create your account' : 'Welcome back'}</h2>
      {invite && <p className="note">You were invited to battle room <b>{invite}</b>. {signup ? 'Create an account' : 'Log in'} to join.</p>}
      <label>Username<input name="username" autoComplete="username" autoCapitalize="none" spellCheck="false" required minLength={3} maxLength={20} pattern="[A-Za-z0-9_]+" title="Letters, numbers and _ only" /></label>
      <label>Password<span className="pass"><input name="password" type={show ? 'text' : 'password'} autoComplete={signup ? 'new-password' : 'current-password'} required minLength={8} maxLength={72} /><button type="button" onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'}</button></span></label>
      {signup && <p className="small">Use 8 or more characters. Password reset by email is not ready yet, so keep it somewhere safe.</p>}
      <p className="error" role="alert">{error}</p>
      <Btn type="submit" disabled={busy}>{busy ? 'Please wait...' : signup ? 'Start playing' : 'Log in'}</Btn>
      <button type="button" className="link" onClick={() => { setMode(signup ? 'login' : 'signup'); setError(''); }}>{signup ? 'I already have an account' : 'I am new here'}</button>
    </form>
  </main>;
}
