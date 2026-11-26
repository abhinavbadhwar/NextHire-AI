import { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import api from '../api';
import SessionView from '../components/SessionView';
import { Empty, fmtDate, PageHeader, Spinner } from '../components/ui';

export default function History() {
  const [list, setList] = useState(null);
  const [open, setOpen] = useState(null);
  useEffect(() => { api.get('/interview/sessions').then(r => setList(r.data)); }, []);
  if (!list) return <Spinner />;

  const done = list.filter(s => s.status === 'completed');
  const avg = done.length ? (done.reduce((a, s) => a + s.overall.score, 0) / done.length).toFixed(1) : '-';
  const best = done.length ? Math.max(...done.map(s => s.overall.score)) : '-';
  const answers = list.reduce((a, s) => a + s.turns.filter(t => t.answer).length, 0);
  const trend = [...done].reverse().map((s, i) => ({ name: `#${i + 1}`, score: s.overall.score }));
  const byType = Object.entries(done.reduce((m, s) => ((m[s.type] ||= []).push(s.overall.score), m), {}))
    .map(([type, v]) => ({ type, score: +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(1) }));
  const remove = async s => { if (!confirm('Delete this interview?')) return; await api.delete(`/interview/sessions/${s._id}`); setList(list.filter(x => x._id !== s._id)); };

  return (
    <>
      <PageHeader title="Interview History" subtitle="Track your progress across every mock interview." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[['Completed interviews', done.length], ['Average score', avg], ['Best score', best], ['Answers given', answers]].map(([l, v]) => <div key={l} className="card p-5"><div className="text-sm text-slate-500">{l}</div><div className="mt-1 text-3xl font-bold">{v}</div></div>)}
      </div>
      {done.length > 1 && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <div className="card p-5"><h3 className="mb-2 font-semibold">Score trend</h3><div className="h-60"><ResponsiveContainer><LineChart data={trend}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" /><YAxis domain={[0, 10]} /><Tooltip /><Line type="monotone" dataKey="score" stroke="#6366f1" strokeWidth={3} dot={{ r: 4 }} /></LineChart></ResponsiveContainer></div></div>
          <div className="card p-5"><h3 className="mb-2 font-semibold">Average by round</h3><div className="h-60"><ResponsiveContainer><BarChart data={byType}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="type" /><YAxis domain={[0, 10]} /><Tooltip /><Bar dataKey="score" fill="#8b5cf6" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div></div>
        </div>
      )}
      <div className="card mt-6 p-2">
        {!list.length ? <Empty>No interviews yet. Start one from the Mock Interview page.</Empty> : list.map(s => (
          <div key={s._id} className="border-b border-slate-100 last:border-0">
            <div className="flex cursor-pointer flex-wrap items-center gap-3 p-4 hover:bg-slate-50" onClick={() => setOpen(open === s._id ? null : s._id)}>
              <div className="min-w-0 flex-1"><div className="font-semibold">{s.type} · {s.difficulty}</div><div className="truncate text-xs text-slate-500">{s.context} · {fmtDate(s.createdAt)}</div></div>
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${s.status === 'completed' ? 'bg-indigo-50 text-indigo-700' : 'bg-amber-100 text-amber-700'}`}>{s.status === 'completed' ? `${s.overall.score}/10` : 'In progress'}</span>
              <button className="text-slate-400 hover:text-rose-600" onClick={e => { e.stopPropagation(); remove(s); }}>🗑</button>
            </div>
            {open === s._id && <div className="border-t border-slate-100 bg-slate-50/60 p-5"><SessionView session={s} /></div>}
          </div>
        ))}
      </div>
    </>
  );
}
