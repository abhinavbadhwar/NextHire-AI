import { useEffect, useState } from 'react';
import api, { errMsg } from '../api';
import { Empty, fmtDate, PageHeader, Spinner, useToast } from '../components/ui';

const SEV = { high: 'bg-rose-100 text-rose-700', medium: 'bg-amber-100 text-amber-700', low: 'bg-emerald-100 text-emerald-700' };

function ScoreRing({ value }) {
  const r = 46, c = 2 * Math.PI * r, color = value >= 75 ? '#10b981' : value >= 50 ? '#f59e0b' : '#f43f5e';
  return (
    <svg width="120" height="120" viewBox="0 0 120 120">
      <circle cx="60" cy="60" r={r} stroke="#e2e8f0" strokeWidth="10" fill="none" />
      <circle cx="60" cy="60" r={r} stroke={color} strokeWidth="10" fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c - (c * value) / 100} transform="rotate(-90 60 60)" />
      <text x="60" y="66" textAnchor="middle" fontSize="26" fontWeight="700" fill="#0f172a">{Math.round(value)}%</text>
    </svg>
  );
}

const QAList = ({ items }) => items.map((q, i) => (
  <details key={i} className="group rounded-xl border border-slate-200 bg-white p-4">
    <summary className="cursor-pointer list-none font-medium">{i + 1}. {q.question}</summary>
    {q.intention && <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-indigo-600">Why they ask</p>}
    {q.intention && <p className="text-sm text-slate-600">{q.intention}</p>}
    <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-emerald-600">Model answer</p>
    <p className="text-sm text-slate-700">{q.answer}</p>
  </details>
));

function Report({ r }) {
  return (
    <div className="space-y-6">
      <div className="card flex flex-wrap items-center gap-6 p-6">
        <ScoreRing value={r.matchScore} />
        <div className="min-w-0 flex-1"><div className="text-xs font-semibold uppercase text-slate-400">Match score</div><h2 className="text-xl font-bold">{r.title}</h2><p className="mt-2 text-sm text-slate-600">{r.summary}</p></div>
      </div>
      <section><h3 className="mb-3 font-semibold">Skill gaps</h3>
        <div className="grid gap-3 sm:grid-cols-2">{r.skillGaps.map((g, i) => (
          <div key={i} className="card p-4"><div className="flex items-center justify-between gap-2"><b>{g.skill}</b><span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${SEV[g.severity]}`}>{g.severity}</span></div>{g.tip && <p className="mt-2 text-sm text-slate-600">{g.tip}</p>}</div>
        ))}</div></section>
      <section><h3 className="mb-3 font-semibold">Technical questions</h3><div className="space-y-2"><QAList items={r.technicalQuestions} /></div></section>
      <section><h3 className="mb-3 font-semibold">Behavioural questions</h3><div className="space-y-2"><QAList items={r.behavioralQuestions} /></div></section>
      <section><h3 className="mb-3 font-semibold">Day-by-day preparation plan</h3>
        <div className="grid gap-3 md:grid-cols-2">{r.preparationPlan.map(d => (
          <div key={d.day} className="card p-4"><div className="text-xs font-bold text-indigo-600">DAY {d.day}</div><div className="font-semibold">{d.focus}</div>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-600">{d.tasks.map((t, i) => <li key={i}>{t}</li>)}</ul></div>
        ))}</div></section>
    </div>
  );
}

export default function Strategy() {
  const toast = useToast();
  const [reports, setReports] = useState(null);
  const [active, setActive] = useState(null); // report or 'new'
  const [f, setF] = useState({ title: '', jobDescription: '', selfDescription: '' });
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { api.get('/interview/reports').then(r => { setReports(r.data); setActive(r.data.length ? r.data[0] : 'new'); }); }, []);

  const submit = async e => {
    e.preventDefault(); setBusy(true);
    const fd = new FormData();
    Object.entries(f).forEach(([k, v]) => fd.append(k, v));
    if (file) fd.append('resume', file);
    try {
      const { data } = await api.post('/interview/strategy', fd);
      setReports(r => [data, ...r]); setActive(data); toast('Strategy report ready', 'success');
    } catch (err) { toast(errMsg(err), 'error'); }
    setBusy(false);
  };
  const remove = async r => {
    await api.delete(`/interview/reports/${r._id}`);
    const rest = reports.filter(x => x._id !== r._id); setReports(rest); setActive(rest[0] || 'new');
  };

  if (!reports) return <Spinner />;
  return (
    <>
      <PageHeader title="AI Interview Strategy" subtitle="Paste a job description and your resume. Our AI builds a personalised prep report.">
        <button className="btn-primary" onClick={() => setActive('new')}>+ New analysis</button>
      </PageHeader>
      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        <div className="card h-fit p-2">
          {!reports.length ? <Empty>No reports yet</Empty> : reports.map(r => (
            <div key={r._id} onClick={() => setActive(r)} className={`group flex cursor-pointer items-center gap-2 rounded-xl p-3 ${active?._id === r._id ? 'bg-indigo-50' : 'hover:bg-slate-50'}`}>
              <div className="min-w-0 flex-1"><div className="truncate text-sm font-semibold">{r.title}</div><div className="text-xs text-slate-500">{Math.round(r.matchScore)}% match · {fmtDate(r.createdAt)}</div></div>
              <button className="hidden text-slate-400 hover:text-rose-600 group-hover:block" onClick={e => { e.stopPropagation(); remove(r); }}>🗑</button>
            </div>
          ))}
        </div>
        <div>
          {active === 'new' ? (
            <form onSubmit={submit} className="card p-6">
              <h3 className="font-semibold">Analyse a job</h3>
              <label className="label">Title (optional)</label><input className="input" placeholder="e.g. SDE Intern at Google" value={f.title} onChange={e => setF({ ...f, title: e.target.value })} />
              <label className="label">Job description *</label><textarea className="input min-h-[160px]" required value={f.jobDescription} onChange={e => setF({ ...f, jobDescription: e.target.value })} />
              <label className="label">Resume (PDF)</label><input className="input" type="file" accept="application/pdf" onChange={e => setFile(e.target.files[0])} />
              <label className="label">...or describe yourself (skills, projects, education)</label><textarea className="input min-h-[100px]" value={f.selfDescription} onChange={e => setF({ ...f, selfDescription: e.target.value })} />
              <button className="btn-primary mt-5" disabled={busy}>{busy ? 'Analysing with AI...' : '✦ Generate strategy'}</button>
              {busy && <p className="mt-3 text-xs text-slate-400">This takes about 10-20 seconds.</p>}
            </form>
          ) : active ? <Report r={active} /> : null}
        </div>
      </div>
    </>
  );
}
