import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api, { errMsg } from '../api';
import { homeFor, useToast } from '../components/ui';

export default function Login() {
  const { user, accept } = useAuth();
  const toast = useToast();
  const [params] = useSearchParams();
  const [mode, setMode] = useState(params.get('mode') === 'register' ? 'register' : 'login');
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({ name: '', email: '', password: '', role: params.get('role') || 'user', code: '' });
  const [show, setShow] = useState(false);
  const gRef = useRef(null);
  const role = useRef(f.role); role.current = f.role;
  const G = import.meta.env.VITE_GOOGLE_CLIENT_ID, A = import.meta.env.VITE_APPLE_CLIENT_ID;
  const social = async (kind, body) => {
    try { accept((await api.post(`/auth/${kind}`, { ...body, role: role.current })).data); }
    catch (err) { toast(errMsg(err), 'error'); }
  };
  const load = (src, done) => { const el = document.createElement('script'); el.src = src; el.onload = done; document.body.appendChild(el); };
  useEffect(() => {
    if (!G || !['login', 'register'].includes(mode)) return;
    const draw = () => { if (!gRef.current) return; window.google.accounts.id.initialize({ client_id: G, callback: r => social('google', { token: r.credential }) }); window.google.accounts.id.renderButton(gRef.current, { width: 360 }); };
    window.google ? draw() : load('https://accounts.google.com/gsi/client', draw);
  }, [mode]);
  useEffect(() => { if (A && !window.AppleID) load('https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js'); }, []);
  const apple = async () => {
    try {
      window.AppleID.auth.init({ clientId: A, scope: 'name email', redirectURI: location.origin + '/login', usePopup: true });
      const r = await window.AppleID.auth.signIn();
      const n = r.user?.name;
      await social('apple', { token: r.authorization.id_token, name: n && `${n.firstName} ${n.lastName}` });
    } catch { toast('Apple login cancelled or failed', 'error'); }
  };
  const set = k => e => setF({ ...f, [k]: e.target.value });
  if (user) return <Navigate to={homeFor(user.role)} replace />;

  const submit = async e => {
    e.preventDefault(); setBusy(true);
    try {
      if (mode === 'otp') accept((await api.post('/auth/verify', f)).data);
      else if (mode === 'forgot') { toast((await api.post('/auth/forgot', f)).data.message); setMode('reset'); }
      else if (mode === 'reset') { toast((await api.post('/auth/reset', f)).data.message); setMode('login'); }
      else { await api.post(`/auth/${mode}`, f); setMode('otp'); }
    }
    catch (err) { toast(errMsg(err), 'error'); }
    setBusy(false);
  };
  const reg = mode === 'register';

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="hidden flex-col justify-center bg-gradient-to-br from-indigo-600 via-indigo-700 to-violet-700 p-16 text-white lg:flex">
        <Link to="/" className="mb-6 grid h-12 w-12 place-items-center rounded-2xl bg-white/15 text-xl font-bold">N</Link>
        <h1 className="text-5xl font-bold leading-tight">NextHire AI</h1>
        <p className="mt-4 max-w-md text-lg text-indigo-100">Find jobs, track every application and practise interviews with an AI coach, all in one place.</p>
        <ul className="mt-10 space-y-3 text-indigo-50">
          {['Jobs board with one-click apply', 'Kanban placement tracker with analytics', 'AI mock interviews with scoring', 'ATS-optimised resume generator', 'Live peer-to-peer video interviews'].map(t => <li key={t} className="flex gap-3"><span>✓</span>{t}</li>)}
        </ul>
      </div>
      <div className="flex items-center justify-center p-6">
        <form onSubmit={submit} className="w-full max-w-sm">
          <h2 className="text-2xl font-bold">{{ login: 'Welcome back', register: 'Create your account', otp: 'Enter the code', forgot: 'Forgot password', reset: 'Set a new password' }[mode]}</h2>
          {['otp', 'reset'].includes(mode) && <p className="mt-1 text-sm text-slate-500">Check {f.email} (and spam).</p>}
          {reg && <><label className="label">Full name</label><input className="input" required value={f.name} onChange={set('name')} /></>}
          {['login', 'register', 'forgot'].includes(mode) && <><label className="label">Email</label><input className="input" type="email" required value={f.email} onChange={set('email')} /></>}
          {['otp', 'reset'].includes(mode) && <><label className="label">6-digit code</label><input className="input" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required value={f.code} onChange={set('code')} /></>}
          {['login', 'register', 'reset'].includes(mode) && <><label className="label">{mode === 'reset' ? 'New password' : 'Password'}</label>
            <input className="input" type={show ? 'text' : 'password'} minLength={mode === 'login' ? 6 : 8} required value={f.password} onChange={set('password')} />
            <button type="button" className="text-xs text-slate-500" onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'} password</button></>}
          {mode === 'login' && <button type="button" className="float-right text-xs text-indigo-600" onClick={() => setMode('forgot')}>Forgot password?</button>}
          {reg && <><label className="label">I am a</label>
            <select className="input" value={f.role} onChange={set('role')}>
              <option value="user">Student (looking for jobs)</option><option value="recruiter">Recruiter (posting jobs)</option><option value="interviewer">Interviewer (taking mock interviews)</option>
            </select></>}
          <button className="btn-primary mt-6 w-full" disabled={busy}>{busy ? 'Please wait...' : { login: 'Log in', register: 'Sign up', otp: 'Verify', forgot: 'Send code', reset: 'Change password' }[mode]}</button>
          {['login', 'register'].includes(mode) && <div className="mt-4 space-y-3">
            {G && <div ref={gRef} />}
            {A && <button type="button" onClick={apple} className="w-full rounded-lg bg-black py-2 text-white">Sign in with Apple</button>}
          </div>}
          <p className="mt-5 text-center text-sm">
            <button type="button" className="font-semibold text-indigo-600" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>{mode === 'login' ? 'Create account' : 'Back to log in'}</button>
          </p>
          <p className="mt-3 text-center text-sm"><Link to="/" className="text-slate-400 hover:text-slate-600">← Back to home</Link></p>
        </form>
      </div>
    </div>
  );
}
