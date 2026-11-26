import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { errMsg } from '../api';
import { useAuth } from '../context/AuthContext';
import { connectSocket } from '../socket';
import { Empty, fmtDate, matchPct, Modal, PageHeader, Spinner, Tabs, useToast } from '../components/ui';

const CHIP = { Applied: 'bg-sky-100 text-sky-700', Shortlisted: 'bg-amber-100 text-amber-700', Interview: 'bg-violet-100 text-violet-700', Offered: 'bg-emerald-100 text-emerald-700', Rejected: 'bg-rose-100 text-rose-700' };
const isNew = d => Date.now() - new Date(d) < 3 * 86400000;

export default function Jobs() {
  const { user } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const mySkills = user.profile?.skills || [];
  const [tab, setTab] = useState('browse');
  const [jobs, setJobs] = useState(null);
  const [mine, setMine] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [f, setF] = useState({ q: '', type: '', mode: '', sort: 'newest' });
  const [job, setJob] = useState(null);
  const [cover, setCover] = useState({ coverNote: '', resumeLink: user.profile?.resumeLink || '' });
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const params = Object.fromEntries(Object.entries({ q: f.q, type: f.type, mode: f.mode }).filter(([, v]) => v));
    try {
      const [j, m, c] = await Promise.all([api.get('/jobs', { params }), api.get('/jobs/applications/mine'), api.get('/companies')]);
      setJobs(j.data); setMine(m.data); setCompanies(c.data);
      setJob(cur => (cur ? j.data.find(x => x._id === cur._id) || cur : cur));
    } catch (e) { toast(errMsg(e), 'error'); }
  }, [f.q, f.type, f.mode, toast]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);
  useEffect(() => { const s = connectSocket(); s.on('jobs:new', load); s.on('notify', load); return () => { s.off('jobs:new', load); s.off('notify', load); }; }, [load]); // new jobs and status changes arrive live

  const decorated = (jobs || []).map(j => ({ ...j, match: matchPct(j.skills, mySkills) }));
  if (f.sort === 'match') decorated.sort((a, b) => (b.match ?? -1) - (a.match ?? -1));
  const shown = tab === 'saved' ? decorated.filter(j => j.saved) : decorated;

  const apply = async () => {
    setBusy(true);
    try { await api.post(`/jobs/${job._id}/apply`, cover); toast('Applied! It is now on your tracker.', 'success'); setCover({ ...cover, coverNote: '' }); load(); }
    catch (e) { toast(errMsg(e), 'error'); }
    setBusy(false);
  };
  const save = async (e, j) => { e.stopPropagation(); const { data } = await api.post(`/jobs/${j._id}/save`); setJobs(jobs.map(x => (x._id === j._id ? { ...x, saved: data.saved } : x))); };
  const practice = j => nav('/mock', { state: { context: `${j.title} at ${j.company}. ${j.description.slice(0, 700)}` } });
  const sel = k => e => setF({ ...f, [k]: e.target.value });
  const mc = job && (job.match ?? matchPct(job.skills, mySkills));

  return (
    <>
      <PageHeader title="Jobs Board" subtitle="Openings posted by companies on NextHire. Apply in one click and it lands on your tracker.">
        <Tabs value={tab} onChange={setTab} tabs={[['browse', 'All jobs'], ['saved', `Saved (${decorated.filter(j => j.saved).length})`], ['applied', `Applied (${mine.length})`], ['companies', `Companies (${companies.length})`]]} />
      </PageHeader>

      {(tab === 'browse' || tab === 'saved') && (
        <>
          <div className="card mb-5 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
            <input className="input" placeholder="Search title, company, skill, city" value={f.q} onChange={sel('q')} />
            <select className="input" value={f.type} onChange={sel('type')}><option value="">All types</option>{['Full-time', 'Internship', 'Contract'].map(t => <option key={t}>{t}</option>)}</select>
            <select className="input" value={f.mode} onChange={sel('mode')}><option value="">Any work mode</option>{['On-site', 'Remote', 'Hybrid'].map(t => <option key={t}>{t}</option>)}</select>
            <select className="input" value={f.sort} onChange={sel('sort')}><option value="newest">Newest first</option><option value="match">Best skill match</option></select>
          </div>
          {!mySkills.length && <p className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">Add your skills in <button className="font-bold underline" onClick={() => nav('/profile')}>My profile</button> to see how well you match each job.</p>}
          {!jobs ? <Spinner /> : !shown.length ? <Empty>{tab === 'saved' ? 'No saved jobs yet. Tap the ☆ on a job to save it.' : 'No jobs match your search.'}</Empty> : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {shown.map(j => (
                <div key={j._id} onClick={() => setJob(j)} className="card flex cursor-pointer flex-col p-5 transition hover:-translate-y-0.5 hover:shadow-md">
                  <div className="flex items-start gap-3">
                    <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-indigo-50 text-lg font-bold text-indigo-700">{j.company[0]}</div>
                    <div className="min-w-0 flex-1"><h3 className="truncate font-semibold text-slate-900">{j.title}</h3><div className="text-sm text-slate-500">{j.company}</div></div>
                    <button className="text-xl text-amber-400" onClick={e => save(e, j)} title="Save job">{j.saved ? '★' : '☆'}</button>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2 text-xs">
                    {isNew(j.createdAt) && <span className="rounded-full bg-rose-100 px-2.5 py-1 font-bold text-rose-600">NEW</span>}
                    <span className="rounded-full bg-indigo-50 px-2.5 py-1 font-medium text-indigo-700">{j.type}</span><span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-600">{j.mode}</span>
                    {j.location && <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-600">📍 {j.location}</span>}
                  </div>
                  {j.salary && <div className="mt-3 text-sm font-medium">💰 {j.salary}</div>}
                  <p className="mt-2 line-clamp-2 flex-1 text-sm text-slate-500">{j.description}</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">{j.skills.slice(0, 4).map(s => <span key={s} className={`rounded-md px-2 py-0.5 text-[11px] ${mySkills.some(m => m.toLowerCase() === s.toLowerCase()) ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{s}</span>)}</div>
                  <div className="mt-4 flex items-center justify-between">
                    <span className="text-xs text-slate-400">{j.deadline ? `Apply by ${fmtDate(j.deadline)}` : 'Open'}</span>
                    {j.applied ? <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${CHIP[j.applied]}`}>{j.applied}</span> : j.match != null && <span className={`text-xs font-bold ${j.match >= 60 ? 'text-emerald-600' : 'text-slate-500'}`}>{j.match}% match</span>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {tab === 'applied' && (
        <div className="card p-2">
          {!mine.length ? <Empty>You have not applied to any jobs yet.</Empty> : mine.map(a => (
            <div key={a._id} className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4 last:border-0">
              <div className="min-w-0 flex-1"><div className="font-semibold">{a.job?.title || 'Job removed'}</div><div className="text-sm text-slate-500">{a.job?.company} · applied {fmtDate(a.createdAt)}</div></div>
              <span className={`rounded-full px-3 py-1 text-xs font-semibold ${CHIP[a.status]}`}>{a.status}</span>
            </div>
          ))}
        </div>
      )}

      {tab === 'companies' && (
        !companies.length ? <Empty>No companies have joined yet.</Empty> : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {companies.map(c => (
              <div key={c._id} className="card flex flex-col p-5">
                <div className="flex items-center gap-3"><div className="grid h-12 w-12 place-items-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-xl font-bold text-white">{c.name[0]}</div>
                  <div><div className="font-semibold">{c.name}</div><div className="text-xs text-slate-500">{[c.industry, c.location].filter(Boolean).join(' · ')}</div></div></div>
                <p className="mt-3 line-clamp-3 flex-1 text-sm text-slate-500">{c.about || 'No description yet.'}</p>
                <div className="mt-4 flex items-center justify-between"><span className="text-sm font-semibold text-indigo-700">{c.openJobs} open job{c.openJobs === 1 ? '' : 's'}</span>
                  <button className="btn-ghost !py-1.5" disabled={!c.openJobs} onClick={() => { setF({ ...f, q: c.name }); setTab('browse'); }}>View jobs</button></div>
              </div>
            ))}
          </div>
        )
      )}

      <Modal open={!!job} onClose={() => setJob(null)} title={job?.title} size="lg">
        {job && (
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="grid h-12 w-12 place-items-center rounded-xl bg-indigo-50 text-xl font-bold text-indigo-700">{job.company[0]}</div>
              <div className="flex-1"><div className="font-semibold">{job.company}</div><div className="text-sm text-slate-500">{[job.location, job.type, job.mode].filter(Boolean).join(' · ')}</div></div>
              {mc != null && <span className={`rounded-full px-3 py-1 text-sm font-bold ${mc >= 60 ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{mc}% skill match</span>}
            </div>
            {job.salary && <div className="mt-3 text-sm font-semibold">💰 {job.salary}</div>}
            <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{job.description}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">{job.skills.map(s => <span key={s} className={`rounded-md px-2 py-0.5 text-xs ${mySkills.some(m => m.toLowerCase() === s.toLowerCase()) ? 'bg-emerald-100 text-emerald-700' : 'bg-indigo-50 text-indigo-700'}`}>{s}</span>)}</div>
            {job.companyRef?.about && <div className="mt-4 rounded-xl bg-slate-50 p-4 text-sm"><b>About {job.company}</b><p className="mt-1 text-slate-600">{job.companyRef.about}</p>{job.companyRef.website && <a className="mt-1 inline-block text-xs text-indigo-600 hover:underline" href={job.companyRef.website} target="_blank" rel="noreferrer">Website ↗</a>}</div>}
            {job.recruiter?.name && <p className="mt-3 text-xs text-slate-400">Posted by {job.recruiter.name}{job.deadline ? ` · apply by ${fmtDate(job.deadline)}` : ''}</p>}
            {job.applied ? <p className="mt-5 rounded-xl bg-emerald-50 p-3 text-sm font-medium text-emerald-700">You applied to this job. Current status: {job.applied}. Track it on your Placement Tracker.</p> : (
              <>
                <label className="label">Cover note (optional)</label><textarea className="input min-h-[80px]" placeholder="Why are you a good fit?" value={cover.coverNote} onChange={e => setCover({ ...cover, coverNote: e.target.value })} />
                <label className="label">Resume / portfolio link</label><input className="input" placeholder="https://..." value={cover.resumeLink} onChange={e => setCover({ ...cover, resumeLink: e.target.value })} />
              </>
            )}
            <div className="mt-5 flex flex-wrap justify-between gap-2">
              <button className="btn-ghost" onClick={() => practice(job)}>🎙 Practise interview for this job</button>
              {!job.applied && <button className="btn-primary" disabled={busy} onClick={apply}>{busy ? 'Applying...' : 'Apply now'}</button>}
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
