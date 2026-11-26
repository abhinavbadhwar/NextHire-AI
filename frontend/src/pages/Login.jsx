import { useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { errMsg } from '../api';
import { homeFor, useToast } from '../components/ui';

export default function Login() {
  const { user, login, register } = useAuth();
  const toast = useToast();
  const [params] = useSearchParams();
  const [mode, setMode] = useState(params.get('mode') === 'register' ? 'register' : 'login');
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({ name: '', email: '', password: '', role: params.get('role') || 'user' });
  const set = k => e => setF({ ...f, [k]: e.target.value });
  if (user) return <Navigate to={homeFor(user.role)} replace />;

  const submit = async e => {
    e.preventDefault(); setBusy(true);
    try { mode === 'login' ? await login(f.email, f.password) : await register(f); }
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
          <h2 className="text-2xl font-bold">{reg ? 'Create your account' : 'Welcome back'}</h2>
          <p className="mb-2 mt-1 text-sm text-slate-500">{reg ? 'Start your placement journey.' : 'Log in to continue.'}</p>
          {reg && <><label className="label">Full name</label><input className="input" required value={f.name} onChange={set('name')} /></>}
          <label className="label">Email</label><input className="input" type="email" required value={f.email} onChange={set('email')} />
          <label className="label">Password</label><input className="input" type="password" minLength={6} required value={f.password} onChange={set('password')} />
          {reg && <><label className="label">I am a</label>
            <select className="input" value={f.role} onChange={set('role')}>
              <option value="user">Student (looking for jobs)</option><option value="recruiter">Recruiter (posting jobs)</option><option value="interviewer">Interviewer (taking mock interviews)</option>
            </select></>}
          <button className="btn-primary mt-6 w-full" disabled={busy}>{busy ? 'Please wait...' : reg ? 'Sign up' : 'Log in'}</button>
          <p className="mt-5 text-center text-sm text-slate-500">
            {reg ? 'Already registered?' : 'New here?'}{' '}
            <button type="button" className="font-semibold text-indigo-600" onClick={() => setMode(reg ? 'login' : 'register')}>{reg ? 'Log in' : 'Create account'}</button>
          </p>
          <p className="mt-3 text-center text-sm"><Link to="/" className="text-slate-400 hover:text-slate-600">← Back to home</Link></p>
        </form>
      </div>
    </div>
  );
}
