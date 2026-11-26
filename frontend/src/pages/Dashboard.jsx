import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import api from '../api';
import { useAuth } from '../context/AuthContext';
import { fmtDateTime, GettingStarted, matchPct, PageHeader, Spinner, STATUS_STYLE, STATUSES } from '../components/ui';

const Stat = ({ label, value, hint }) => (
  <div className="card p-5"><div className="text-sm text-slate-500">{label}</div><div className="mt-1 text-3xl font-bold">{value}</div><div className="mt-1 text-xs text-slate-400">{hint}</div></div>
);

export default function Dashboard() {
  const { user } = useAuth();
  const [d, setD] = useState(null);
  const [ov, setOv] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [bookings, setBookings] = useState([]);
  useEffect(() => {
    api.get('/analytics').then(r => setD(r.data));
    api.get('/overview').then(r => setOv(r.data));
    api.get('/jobs').then(r => setJobs(r.data)).catch(() => {});
    api.get('/bookings/mine').then(r => setBookings(r.data)).catch(() => {});
  }, []);
  if (!d || !ov) return <Spinner text="Loading your dashboard..." />;

  const mySkills = user.profile?.skills || [];
  const picks = jobs.filter(j => !j.applied).map(j => ({ ...j, match: matchPct(j.skills, mySkills) })).sort((a, b) => (b.match ?? -1) - (a.match ?? -1)).slice(0, 3);
  const upcoming = bookings.filter(b => b.status === 'confirmed' && new Date(b.start) > Date.now() - 3600000).sort((a, b) => new Date(a.start) - new Date(b.start)).slice(0, 3);
  const pie = STATUSES.map(s => ({ name: s, value: d.counts[s] })).filter(x => x.value);

  return (
    <>
      <PageHeader title={`Hi, ${user.name.split(' ')[0]} 👋`} subtitle="Here is how your placement season is going." />
      <GettingStarted title="Get started in 4 steps" steps={[
        { done: ov.profilePercent >= 70, label: 'Complete your profile', hint: `${ov.profilePercent}% complete. Add skills for job matches.`, to: '/profile' },
        { done: ov.jobApps + ov.applications > 0, label: 'Apply to a job', hint: 'Browse the jobs board or add your own to the tracker.', to: '/jobs' },
        { done: ov.mocks > 0, label: 'Take an AI mock interview', hint: 'Free practice with instant scoring.', to: '/mock' },
        { done: ov.bookings > 0, label: 'Book an expert interviewer', hint: 'Real 1:1 interview with feedback.', to: '/experts' }
      ]} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Total applications" value={d.total} hint="across all stages" />
        <Stat label="In progress" value={d.counts.Interview + d.counts.OA} hint="OA + interview rounds" />
        <Stat label="Offers" value={d.counts.Offer} hint={`${d.successRate}% success rate`} />
        <Stat label="Pending reminders" value={d.pendingReminders} hint="deadlines to handle" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="card p-5">
          <div className="mb-3 flex items-center justify-between"><h3 className="font-semibold">Recommended jobs</h3><Link to="/jobs" className="text-sm font-semibold text-indigo-600">See all →</Link></div>
          {!picks.length ? <p className="py-6 text-center text-sm text-slate-400">No new jobs right now.</p> : picks.map(j => (
            <Link key={j._id} to="/jobs" className="flex items-center gap-3 border-b border-slate-100 py-3 last:border-0">
              <div className="min-w-0 flex-1"><div className="truncate font-medium">{j.title}</div><div className="text-xs text-slate-500">{j.company} · {j.type} · {j.mode}</div></div>
              {j.match != null && <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${j.match >= 60 ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{j.match}% match</span>}
            </Link>
          ))}
        </div>
        <div className="card p-5">
          <div className="mb-3 flex items-center justify-between"><h3 className="font-semibold">Upcoming expert sessions</h3><Link to="/sessions" className="text-sm font-semibold text-indigo-600">My sessions →</Link></div>
          {!upcoming.length ? <div className="py-6 text-center text-sm text-slate-400">No sessions booked. <Link to="/experts" className="font-semibold text-indigo-600">Find an expert</Link></div> : upcoming.map(b => (
            <div key={b._id} className="flex items-center gap-3 border-b border-slate-100 py-3 last:border-0">
              <div className="min-w-0 flex-1"><div className="font-medium">{b.topic} with {b.interviewer.name}</div><div className="text-xs text-slate-500">{fmtDateTime(b.start)} · {b.duration} min</div></div>
              <Link to={`/call/${b.roomId}`} className="btn-primary !py-1.5">Join</Link>
            </div>
          ))}
        </div>

        <div className="card p-5">
          <h3 className="mb-2 font-semibold">Status distribution</h3>
          {pie.length ? (
            <div className="h-64"><ResponsiveContainer><PieChart>
              <Pie data={pie} dataKey="value" nameKey="name" innerRadius={50} outerRadius={90} paddingAngle={3}>{pie.map(p => <Cell key={p.name} fill={STATUS_STYLE[p.name].hex} />)}</Pie><Tooltip /><Legend />
            </PieChart></ResponsiveContainer></div>
          ) : <p className="py-16 text-center text-sm text-slate-400">Add applications to see this chart.</p>}
        </div>
        <div className="card p-5">
          <h3 className="mb-2 font-semibold">Application funnel</h3>
          <div className="h-64"><ResponsiveContainer><BarChart data={d.funnel} layout="vertical" margin={{ left: 10 }}>
            <CartesianGrid strokeDasharray="3 3" horizontal={false} /><XAxis type="number" allowDecimals={false} /><YAxis type="category" dataKey="stage" width={80} /><Tooltip /><Bar dataKey="value" fill="#6366f1" radius={[0, 8, 8, 0]} />
          </BarChart></ResponsiveContainer></div>
        </div>
        <div className="card p-5 lg:col-span-2">
          <h3 className="mb-2 font-semibold">Monthly trend (last 6 months)</h3>
          <div className="h-64"><ResponsiveContainer><BarChart data={d.monthly}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="month" /><YAxis allowDecimals={false} /><Tooltip /><Legend />
            <Bar dataKey="applications" name="Applications" fill="#6366f1" radius={[6, 6, 0, 0]} /><Bar dataKey="offers" name="Offers" fill="#10b981" radius={[6, 6, 0, 0]} />
          </BarChart></ResponsiveContainer></div>
        </div>
      </div>
    </>
  );
}
