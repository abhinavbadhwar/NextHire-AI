import { useCallback, useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import api, { errMsg } from '../api';
import { connectSocket } from '../socket';
import { Avatar, Empty, fmtDate, GettingStarted, Modal, PageHeader, Spinner, useToast } from '../components/ui';

const STATUSES = ['Applied', 'Shortlisted', 'Interview', 'Offered', 'Rejected'];
const COLORS = ['#0ea5e9', '#f59e0b', '#8b5cf6', '#10b981', '#f43f5e'];
const EMPTY_JOB = { title: '', location: '', type: 'Full-time', mode: 'On-site', salary: '', skills: '', deadline: '', description: '' };
const EMPTY_CO = { name: '', industry: '', size: '', website: '', location: '', about: '' };

export default function Recruiter() {
  const toast = useToast();
  const [company, setCompany] = useState(undefined); // undefined = loading, null = not created yet
  const [coForm, setCoForm] = useState(null);
  const [jobs, setJobs] = useState(null);
  const [sel, setSel] = useState(null);
  const [apps, setApps] = useState([]);
  const [stats, setStats] = useState(null);
  const [ov, setOv] = useState(null);
  const [form, setForm] = useState(null);
  const [view, setView] = useState(null); // applicant shown in modal
  const [tick, setTick] = useState(0);
  const bump = () => setTick(t => t + 1);

  const load = useCallback(async () => {
    const [c, j, s, o] = await Promise.all([api.get('/company/mine'), api.get('/jobs/mine'), api.get('/jobs/stats'), api.get('/overview')]);
    setCompany(c.data); setJobs(j.data); setStats(s.data); setOv(o.data);
    setSel(cur => cur || j.data[0]?._id || null);
  }, []);
  useEffect(() => { load(); }, [load, tick]);
  useEffect(() => { if (sel) api.get(`/jobs/${sel}/applicants`).then(r => setApps(r.data)); else setApps([]); }, [sel, tick]);
  useEffect(() => { const s = connectSocket(); s.on('notify', bump); return () => s.off('notify', bump); }, []);

  const saveCompany = async e => {
    e.preventDefault();
    try { await api.put('/company/mine', coForm); toast('Company profile saved', 'success'); setCoForm(null); bump(); }
    catch (err) { toast(errMsg(err), 'error'); }
  };
  const saveJob = async e => {
    e.preventDefault();
    try {
      if (form._id) await api.put(`/jobs/${form._id}`, form); else await api.post('/jobs', form);
      toast(form._id ? 'Job updated' : `Job posted. Students can see it on the Jobs Board under ${company.name}.`, 'success'); setForm(null); bump();
    } catch (err) { toast(errMsg(err), 'error'); }
  };
  const toggle = async j => { await api.put(`/jobs/${j._id}`, { status: j.status === 'open' ? 'closed' : 'open' }); bump(); };
  const remove = async j => { if (!confirm(`Delete "${j.title}" and its applicants?`)) return; await api.delete(`/jobs/${j._id}`); if (sel === j._id) setSel(null); bump(); };
  const setStatus = async (a, status) => {
    try { await api.patch(`/jobs/applications/${a._id}`, { status }); setApps(apps.map(x => (x._id === a._id ? { ...x, status } : x))); setView(v => (v && v._id === a._id ? { ...v, status } : v)); toast(`Marked ${status}. The student was notified.`, 'success'); bump(); }
    catch (err) { toast(errMsg(err), 'error'); }
  };
  const setJ = k => e => setForm({ ...form, [k]: e.target.value });
  const setC = k => e => setCoForm({ ...coForm, [k]: e.target.value });

  if (company === undefined || !jobs || !stats || !ov) return <Spinner />;

  const CompanyForm = (
    <form onSubmit={saveCompany}>
      <div className="grid grid-cols-2 gap-x-3">
        <div className="col-span-2"><label className="label">Company name *</label><input className="input" required value={coForm?.name || ''} onChange={setC('name')} /></div>
        <div><label className="label">Industry</label><input className="input" placeholder="Software, Finance..." value={coForm?.industry || ''} onChange={setC('industry')} /></div>
        <div><label className="label">Company size</label><input className="input" placeholder="50-200 employees" value={coForm?.size || ''} onChange={setC('size')} /></div>
        <div><label className="label">Headquarters</label><input className="input" value={coForm?.location || ''} onChange={setC('location')} /></div>
        <div><label className="label">Website</label><input className="input" placeholder="https://" value={coForm?.website || ''} onChange={setC('website')} /></div>
      </div>
      <label className="label">About the company</label><textarea className="input min-h-[100px]" placeholder="What do you do? Why should students join you?" value={coForm?.about || ''} onChange={setC('about')} />
      <div className="mt-5 flex justify-end gap-2">{company && <button type="button" className="btn-ghost" onClick={() => setCoForm(null)}>Cancel</button>}<button className="btn-primary">Save company</button></div>
    </form>
  );

  // Step 1 of the recruiter flow: nothing can be posted until a company exists
  if (!company) return (
    <>
      <PageHeader title="Welcome to the Recruiter Hub" subtitle="Two quick steps: create your company profile, then post your first job." />
      <div className="card mx-auto max-w-2xl p-6">
        <div className="mb-2 flex items-center gap-3"><span className="grid h-8 w-8 place-items-center rounded-full bg-indigo-600 font-bold text-white">1</span><h2 className="text-lg font-bold">Create your company profile</h2></div>
        <p className="mb-2 text-sm text-slate-500">Every job you post is attached to this company and shown to students on the Jobs Board.</p>
        {!coForm ? <button className="btn-primary mt-3" onClick={() => setCoForm(EMPTY_CO)}>Get started</button> : CompanyForm}
      </div>
    </>
  );

  const open = jobs.filter(j => j.status === 'open').length;
  const total = jobs.reduce((a, j) => a + j.applicants, 0);
  const short = jobs.reduce((a, j) => a + j.shortlisted, 0);
  const current = jobs.find(j => j._id === sel);

  return (
    <>
      <PageHeader title="Recruiter Hub" subtitle="Post openings, review applicants and move them through your hiring pipeline.">
        <button className="btn-ghost" onClick={() => setCoForm(company)}>Edit company</button>
        <button className="btn-primary" onClick={() => setForm(EMPTY_JOB)}>+ Post a job</button>
      </PageHeader>

      <div className="card mb-6 flex flex-wrap items-center gap-4 p-5">
        <div className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-2xl font-bold text-white">{company.name[0]}</div>
        <div className="min-w-0 flex-1"><div className="text-lg font-bold">{company.name}</div><div className="text-sm text-slate-500">{[company.industry, company.size, company.location].filter(Boolean).join(' · ') || 'Add more details to your company profile'}</div></div>
        <div className="rounded-xl bg-emerald-50 px-4 py-2 text-sm text-emerald-800"><b>{open}</b> job{open === 1 ? '' : 's'} visible to students</div>
      </div>

      <GettingStarted title="Your hiring flow" steps={[
        { done: ov.company, label: 'Create company profile', hint: 'Done. Jobs are posted under it.', to: '/recruiter' },
        { done: ov.jobs > 0, label: 'Post your first job', hint: 'Students see it instantly on the Jobs Board.', to: '/recruiter' },
        { done: ov.applicants > 0, label: 'Receive applications', hint: 'Applicants appear below with their profiles.', to: '/recruiter' },
        { done: short > 0, label: 'Shortlist candidates', hint: 'Changing status notifies the student.', to: '/recruiter' }
      ]} />

      <div className="grid gap-4 sm:grid-cols-3">
        {[['Open jobs', open], ['Total applicants', total], ['Shortlisted', short]].map(([l, v]) => <div key={l} className="card p-5"><div className="text-sm text-slate-500">{l}</div><div className="mt-1 text-3xl font-bold">{v}</div></div>)}
      </div>

      {total > 0 && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <div className="card p-5"><h3 className="mb-2 font-semibold">Pipeline</h3><div className="h-56"><ResponsiveContainer><PieChart>
            <Pie data={stats.byStatus.filter(x => x.value)} dataKey="value" nameKey="name" innerRadius={45} outerRadius={80} paddingAngle={3}>{stats.byStatus.filter(x => x.value).map(x => <Cell key={x.name} fill={COLORS[STATUSES.indexOf(x.name)]} />)}</Pie><Tooltip /><Legend />
          </PieChart></ResponsiveContainer></div></div>
          <div className="card p-5"><h3 className="mb-2 font-semibold">Applicants per job</h3><div className="h-56"><ResponsiveContainer><BarChart data={stats.perJob}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="name" tick={{ fontSize: 11 }} /><YAxis allowDecimals={false} /><Tooltip /><Bar dataKey="applicants" fill="#6366f1" radius={[6, 6, 0, 0]} />
          </BarChart></ResponsiveContainer></div></div>
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[340px_1fr]">
        <div className="card h-fit p-2">
          {!jobs.length ? <Empty>No jobs yet. Click “Post a job”.</Empty> : jobs.map(j => (
            <div key={j._id} onClick={() => setSel(j._id)} className={`cursor-pointer rounded-xl p-3 ${sel === j._id ? 'bg-indigo-50' : 'hover:bg-slate-50'}`}>
              <div className="flex items-start justify-between gap-2"><div className="min-w-0"><div className="truncate font-semibold">{j.title}</div><div className="text-xs text-slate-500">{j.applicants} applicant{j.applicants === 1 ? '' : 's'} · {j.type}</div></div>
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${j.status === 'open' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-500'}`}>{j.status}</span></div>
              <div className="mt-2 flex gap-3 text-xs font-semibold text-indigo-600">
                <button onClick={e => { e.stopPropagation(); setForm({ ...j, skills: j.skills.join(', '), deadline: j.deadline?.slice(0, 10) || '' }); }}>Edit</button>
                <button onClick={e => { e.stopPropagation(); toggle(j); }}>{j.status === 'open' ? 'Close' : 'Reopen'}</button>
                <button className="text-rose-600" onClick={e => { e.stopPropagation(); remove(j); }}>Delete</button>
              </div>
            </div>
          ))}
        </div>

        <div className="card overflow-hidden">
          <div className="border-b border-slate-200 p-4"><h3 className="font-semibold">{current ? `Applicants · ${current.title}` : 'Applicants'}</h3></div>
          {!current ? <Empty>Select a job to see its applicants.</Empty> : !apps.length ? <Empty>No applications yet. Students will appear here as they apply.</Empty> : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500"><tr><th className="p-3">Candidate</th><th className="p-3">Education</th><th className="p-3">Applied</th><th className="p-3">Status</th></tr></thead>
                <tbody>{apps.map(a => (
                  <tr key={a._id} className="border-t border-slate-100">
                    <td className="p-3"><button className="flex items-center gap-3 text-left" onClick={() => setView(a)}><Avatar name={a.applicant.name} size={36} /><span><span className="block font-semibold text-indigo-700 hover:underline">{a.applicant.name}</span><span className="text-xs text-slate-500">{a.applicant.email}</span></span></button></td>
                    <td className="p-3 text-slate-600">{a.applicant.profile?.college || '-'}<div className="text-xs text-slate-400">{a.applicant.profile?.degree}</div></td>
                    <td className="whitespace-nowrap p-3 text-slate-500">{fmtDate(a.createdAt)}</td>
                    <td className="p-3"><select className="input !w-auto !py-1.5" value={a.status} onChange={e => setStatus(a, e.target.value)}>{STATUSES.map(s => <option key={s}>{s}</option>)}</select></td>
                  </tr>))}</tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <Modal open={!!coForm && !!company} onClose={() => setCoForm(null)} title="Edit company profile">{CompanyForm}</Modal>

      <Modal open={!!view} onClose={() => setView(null)} title="Candidate profile">
        {view && (() => { const p = view.applicant.profile || {}; return (
          <div>
            <div className="flex items-center gap-3"><Avatar name={view.applicant.name} size={52} /><div><div className="text-lg font-bold">{view.applicant.name}</div><div className="text-sm text-slate-500">{view.applicant.email}{p.phone ? ` · ${p.phone}` : ''}</div></div></div>
            <div className="mt-4 text-sm text-slate-700">{[p.degree, p.college, p.gradYear].filter(Boolean).join(' · ') || 'Education not added'}</div>
            {p.skills?.length > 0 && <div className="mt-3 flex flex-wrap gap-1.5">{p.skills.map(s => <span key={s} className="rounded-md bg-indigo-50 px-2 py-0.5 text-xs text-indigo-700">{s}</span>)}</div>}
            {p.about && <p className="mt-3 text-sm text-slate-600">{p.about}</p>}
            <div className="mt-3 flex flex-wrap gap-4 text-sm font-semibold text-indigo-600">{[['GitHub', p.github], ['LinkedIn', p.linkedin], ['Resume', view.resumeLink || p.resumeLink]].filter(([, u]) => u).map(([l, u]) => <a key={l} href={u} target="_blank" rel="noreferrer">{l} ↗</a>)}</div>
            <div className="mt-4 rounded-xl bg-slate-50 p-3 text-sm"><b>Cover note</b><p className="mt-1 text-slate-600">{view.coverNote || 'No cover note.'}</p></div>
            <label className="label">Application status</label>
            <select className="input" value={view.status} onChange={e => setStatus(view, e.target.value)}>{STATUSES.map(s => <option key={s}>{s}</option>)}</select>
          </div>
        ); })()}
      </Modal>

      <Modal open={!!form} onClose={() => setForm(null)} title={form?._id ? 'Edit job' : `Post a job at ${company.name}`}>
        {form && (
          <form onSubmit={saveJob}>
            <div className="grid grid-cols-2 gap-x-3">
              <div className="col-span-2"><label className="label">Job title *</label><input className="input" required value={form.title} onChange={setJ('title')} /></div>
              <div><label className="label">Type</label><select className="input" value={form.type} onChange={setJ('type')}>{['Full-time', 'Internship', 'Contract'].map(t => <option key={t}>{t}</option>)}</select></div>
              <div><label className="label">Work mode</label><select className="input" value={form.mode} onChange={setJ('mode')}>{['On-site', 'Remote', 'Hybrid'].map(t => <option key={t}>{t}</option>)}</select></div>
              <div><label className="label">Location</label><input className="input" placeholder={company.location} value={form.location} onChange={setJ('location')} /></div>
              <div><label className="label">Salary</label><input className="input" placeholder="e.g. 8-12 LPA" value={form.salary} onChange={setJ('salary')} /></div>
              <div><label className="label">Apply by</label><input className="input" type="date" value={form.deadline} onChange={setJ('deadline')} /></div>
              <div><label className="label">Skills (comma separated)</label><input className="input" placeholder="React, Node.js" value={form.skills} onChange={setJ('skills')} /></div>
            </div>
            <label className="label">Description *</label><textarea className="input min-h-[120px]" required value={form.description} onChange={setJ('description')} />
            <div className="mt-5 flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setForm(null)}>Cancel</button><button className="btn-primary">{form._id ? 'Save' : 'Post job'}</button></div>
          </form>
        )}
      </Modal>
    </>
  );
}
