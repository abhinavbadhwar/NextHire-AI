import { createContext, useCallback, useContext, useState } from 'react';
import { Link } from 'react-router-dom';

export const STATUSES = ['Applied', 'OA', 'Interview', 'Offer', 'Rejected'];
export const STATUS_STYLE = {
  Applied: { chip: 'bg-sky-100 text-sky-700', hex: '#0ea5e9', dot: 'bg-sky-500' },
  OA: { chip: 'bg-amber-100 text-amber-700', hex: '#f59e0b', dot: 'bg-amber-500' },
  Interview: { chip: 'bg-violet-100 text-violet-700', hex: '#8b5cf6', dot: 'bg-violet-500' },
  Offer: { chip: 'bg-emerald-100 text-emerald-700', hex: '#10b981', dot: 'bg-emerald-500' },
  Rejected: { chip: 'bg-rose-100 text-rose-700', hex: '#f43f5e', dot: 'bg-rose-500' }
};

const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const push = useCallback((msg, type = 'info') => {
    const id = Math.random();
    setItems(i => [...i, { id, msg, type }]);
    setTimeout(() => setItems(i => i.filter(x => x.id !== id)), 4200);
  }, []);
  const color = { error: 'bg-rose-600', success: 'bg-emerald-600', info: 'bg-slate-800' };
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fixed bottom-5 right-5 z-[100] space-y-2">
        {items.map(t => <div key={t.id} className={`max-w-sm rounded-xl px-4 py-3 text-sm text-white shadow-lg ${color[t.type]}`}>{t.msg}</div>)}
      </div>
    </ToastCtx.Provider>
  );
}

export const Badge = ({ status }) => (
  <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_STYLE[status]?.chip || 'bg-slate-100 text-slate-600'}`}>{status}</span>
);

export const Spinner = ({ text }) => (
  <div className="flex items-center justify-center gap-3 py-10 text-sm text-slate-500">
    <span className="h-5 w-5 animate-spin rounded-full border-2 border-indigo-200 border-t-indigo-600" />{text}
  </div>
);

export const PageHeader = ({ title, subtitle, children }) => (
  <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
    <div><h1 className="text-2xl font-bold text-slate-900">{title}</h1>{subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}</div>
    <div className="flex flex-wrap gap-2">{children}</div>
  </div>
);

export const Empty = ({ children }) => <div className="py-10 text-center text-sm text-slate-400">{children}</div>;

export function Modal({ open, onClose, title, children, size }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" onMouseDown={onClose}>
      <div className={`card max-h-[90vh] w-full overflow-y-auto p-6 ${size === 'lg' ? 'max-w-3xl' : 'max-w-lg'}`} onMouseDown={e => e.stopPropagation()}>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-lg font-bold">{title}</h2>
          <button onClick={onClose} className="text-2xl leading-none text-slate-400 hover:text-slate-700">&times;</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export const fmtDate = d => (d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '-');

export const homeFor = role => (role === 'interviewer' ? '/interviewer' : role === 'recruiter' ? '/recruiter' : '/dashboard');

export function ScoreRing({ percent, text, size = 120 }) {
  const r = 46, c = 2 * Math.PI * r, color = percent >= 70 ? '#10b981' : percent >= 40 ? '#f59e0b' : '#f43f5e';
  return (
    <svg width={size} height={size} viewBox="0 0 120 120">
      <circle cx="60" cy="60" r={r} stroke="#e2e8f0" strokeWidth="10" fill="none" />
      <circle cx="60" cy="60" r={r} stroke={color} strokeWidth="10" fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c - (c * percent) / 100} transform="rotate(-90 60 60)" />
      <text x="60" y="67" textAnchor="middle" fontSize="24" fontWeight="700" fill="#0f172a">{text}</text>
    </svg>
  );
}

export const fmtDateTime = d => (d ? new Date(d).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '-');
export const inr = n => '₹' + Number(n || 0).toLocaleString('en-IN');

export function Avatar({ name = '?', size = 40 }) {
  const hue = [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
  return <div className="grid shrink-0 place-items-center rounded-full font-bold text-white" style={{ width: size, height: size, background: `hsl(${hue} 55% 46%)`, fontSize: size * 0.4 }}>{name[0]?.toUpperCase()}</div>;
}

export function Stars({ value = 0, count }) {
  return (
    <span className="inline-flex items-center gap-1 text-sm">
      <span className="text-amber-400">{[1, 2, 3, 4, 5].map(i => <span key={i}>{i <= Math.round(value) ? '★' : '☆'}</span>)}</span>
      <b>{value ? value.toFixed(1) : 'New'}</b>{count != null && <span className="text-slate-400">({count})</span>}
    </span>
  );
}

export const RatingInput = ({ value, onChange }) => (
  <div className="flex gap-1 text-3xl">{[1, 2, 3, 4, 5].map(i => <button type="button" key={i} onClick={() => onChange(i)} className={i <= value ? 'text-amber-400' : 'text-slate-300 hover:text-amber-300'}>★</button>)}</div>
);

export const Tabs = ({ tabs, value, onChange }) => (
  <div className="flex w-fit flex-wrap rounded-xl bg-slate-200/70 p-1 text-sm font-semibold">
    {tabs.map(([k, l]) => <button key={k} onClick={() => onChange(k)} className={`rounded-lg px-4 py-1.5 transition ${value === k ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}>{l}</button>)}
  </div>
);

// "Getting started" checklist: tells each role exactly what to do next
export function GettingStarted({ title, steps }) {
  const done = steps.filter(s => s.done).length;
  if (done === steps.length) return null;
  return (
    <div className="card mb-6 overflow-hidden border-indigo-200">
      <div className="flex items-center justify-between gap-4 bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-3 text-white">
        <b>{title}</b><span className="text-sm">{done}/{steps.length} done</span>
      </div>
      <div className="grid gap-px bg-slate-100 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((s, i) => (
          <Link key={i} to={s.to} className="flex gap-3 bg-white p-4 transition hover:bg-indigo-50">
            <span className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold ${s.done ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-500'}`}>{s.done ? '✓' : i + 1}</span>
            <span><span className={`block text-sm font-semibold ${s.done ? 'text-slate-400 line-through' : ''}`}>{s.label}</span><span className="text-xs text-slate-500">{s.hint}</span></span>
          </Link>
        ))}
      </div>
    </div>
  );
}

// how well a job's required skills overlap with the student's skills
export const matchPct = (jobSkills = [], mine = []) => {
  if (!mine.length || !jobSkills.length) return null;
  const set = new Set(mine.map(x => x.toLowerCase()));
  return Math.round((jobSkills.filter(s => set.has(s.toLowerCase())).length / jobSkills.length) * 100);
};
