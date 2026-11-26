import { useEffect, useState } from 'react';
import api, { errMsg } from '../api';
import { Empty, fmtDate, PageHeader, Spinner, useToast } from '../components/ui';

export default function Reminders() {
  const toast = useToast();
  const [list, setList] = useState(null);
  const [apps, setApps] = useState([]);
  const [f, setF] = useState({ title: '', dueDate: '', application: '' });

  const load = async () => setList((await api.get('/reminders')).data);
  useEffect(() => { load(); api.get('/applications').then(r => setApps(r.data)); }, []);

  const add = async e => {
    e.preventDefault();
    try { await api.post('/reminders', f); setF({ title: '', dueDate: '', application: '' }); toast('Reminder added', 'success'); load(); }
    catch (err) { toast(errMsg(err), 'error'); }
  };
  const toggle = async r => { await api.patch(`/reminders/${r._id}/toggle`); load(); };
  const remove = async r => { await api.delete(`/reminders/${r._id}`); load(); };
  const today = new Date().setHours(0, 0, 0, 0);

  return (
    <>
      <PageHeader title="Smart Reminders" subtitle="Never miss an assessment, interview or deadline." />
      <div className="grid gap-6 lg:grid-cols-3">
        <form onSubmit={add} className="card h-fit p-5">
          <h3 className="font-semibold">New reminder</h3>
          <label className="label">What do you need to do? *</label><input className="input" required value={f.title} onChange={e => setF({ ...f, title: e.target.value })} />
          <label className="label">Due date *</label><input className="input" type="date" required value={f.dueDate} onChange={e => setF({ ...f, dueDate: e.target.value })} />
          <label className="label">Linked application (optional)</label>
          <select className="input" value={f.application} onChange={e => setF({ ...f, application: e.target.value })}>
            <option value="">None</option>{apps.map(a => <option key={a._id} value={a._id}>{a.company} - {a.role}</option>)}
          </select>
          <button className="btn-primary mt-5 w-full">Add reminder</button>
        </form>

        <div className="card p-2 lg:col-span-2">
          {!list ? <Spinner /> : !list.length ? <Empty>No reminders yet.</Empty> : list.map(r => {
            const overdue = !r.completed && new Date(r.dueDate) < today;
            return (
              <div key={r._id} className="flex items-center gap-3 border-b border-slate-100 p-3 last:border-0">
                <input type="checkbox" className="h-5 w-5 accent-indigo-600" checked={r.completed} onChange={() => toggle(r)} />
                <div className="min-w-0 flex-1">
                  <div className={`font-medium ${r.completed ? 'text-slate-400 line-through' : ''}`}>{r.title}</div>
                  <div className="text-xs text-slate-500">{r.application ? `${r.application.company} - ${r.application.role}` : 'General'}</div>
                </div>
                <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${r.completed ? 'bg-slate-100 text-slate-400' : overdue ? 'bg-rose-100 text-rose-700' : 'bg-indigo-50 text-indigo-700'}`}>{overdue ? 'Overdue · ' : ''}{fmtDate(r.dueDate)}</span>
                <button className="text-slate-400 hover:text-rose-600" onClick={() => remove(r)}>🗑</button>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
