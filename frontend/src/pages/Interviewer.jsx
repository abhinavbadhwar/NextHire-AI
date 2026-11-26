import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { errMsg } from '../api';
import { useAuth } from '../context/AuthContext';
import { connectSocket } from '../socket';
import { Avatar, Empty, fmtDateTime, GettingStarted, inr, Modal, PageHeader, RatingInput, Spinner, Stars, Tabs, useToast } from '../components/ui';

const today = () => new Date().toISOString().slice(0, 10);

export default function Interviewer() {
  const { user } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const p = user.profile || {};
  const ready = !!(p.headline && p.rate);
  const [tab, setTab] = useState('sessions');
  const [bookings, setBookings] = useState(null);
  const [slots, setSlots] = useState([]);
  const [earn, setEarn] = useState(null);
  const [ov, setOv] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [done, setDone] = useState(null); // booking being completed
  const [fb, setFb] = useState({ technical: 0, communication: 0, problemSolving: 0, strengths: '', improvements: '', recommendation: 'Hire' });
  const [sl, setSl] = useState({ date: today(), time: '10:00', duration: 30, repeat: false });

  const load = useCallback(async () => {
    const [b, s, e, o, d] = await Promise.all([api.get('/bookings/mine'), api.get('/slots/mine'), api.get('/earnings'), api.get('/overview'), api.get(`/interviewers/${user.id}`).catch(() => null)]);
    setBookings(b.data); setSlots(s.data); setEarn(e.data); setOv(o.data); setReviews(d?.data.reviews || []);
  }, [user.id]);
  useEffect(() => { load(); const s = connectSocket(); s.on('notify', load); return () => s.off('notify', load); }, [load]);

  const addSlots = async e => {
    e.preventDefault();
    const starts = [];
    const d = new Date(`${sl.date}T${sl.time}`);
    while (starts.length < (sl.repeat ? 5 : 1)) { if (!sl.repeat || (d.getDay() !== 0 && d.getDay() !== 6)) starts.push(new Date(d).toISOString()); d.setDate(d.getDate() + 1); }
    try { const { data } = await api.post('/slots', { starts, duration: sl.duration }); toast(`${data.added} slot${data.added === 1 ? '' : 's'} added`, 'success'); load(); }
    catch (err) { toast(errMsg(err), 'error'); }
  };
  const delSlot = async s => { try { await api.delete(`/slots/${s._id}`); load(); } catch (e) { toast(errMsg(e), 'error'); } };
  const cancel = async b => { if (!confirm('Cancel this session? The student will be refunded.')) return; try { await api.patch(`/bookings/${b._id}/cancel`); load(); } catch (e) { toast(errMsg(e), 'error'); } };
  const complete = async () => {
    if (!fb.technical || !fb.communication || !fb.problemSolving) return toast('Please rate all three skills', 'error');
    try { await api.post(`/bookings/${done._id}/complete`, fb); toast('Feedback sent. Earnings updated.', 'success'); setDone(null); setFb({ technical: 0, communication: 0, problemSolving: 0, strengths: '', improvements: '', recommendation: 'Hire' }); load(); }
    catch (e) { toast(errMsg(e), 'error'); }
  };

  if (!bookings || !earn || !ov) return <Spinner />;
  const upcoming = bookings.filter(b => b.status === 'confirmed').sort((a, b) => new Date(a.start) - new Date(b.start));
  const past = bookings.filter(b => b.status !== 'confirmed');
  const preview = p.rate ? Math.round((p.rate * sl.duration) / 30) : 0;

  return (
    <>
      <PageHeader title="Interviewer Hub" subtitle="Conduct paid 1:1 mock interviews for students and build your rating.">
        <button className="btn-ghost" onClick={() => nav('/profile')}>Edit profile & rate</button>
      </PageHeader>

      <GettingStarted title="How you earn on NextHire" steps={[
        { done: ov.profileDone, label: 'Complete your profile & set your charge', hint: 'Students see your headline, rating and price.', to: '/profile' },
        { done: ov.slots > 0 || ov.completed > 0, label: 'Add availability slots', hint: 'Pick the dates and times you can interview.', to: '/interviewer' },
        { done: upcoming.length > 0 || ov.completed > 0, label: 'Get booked', hint: 'Students pay when they book. You get notified.', to: '/interviewer' },
        { done: ov.completed > 0, label: 'Interview, give feedback, earn', hint: 'Join the call, then submit your feedback.', to: '/interviewer' }
      ]} />

      {!ready && <div className="card mb-6 border-amber-200 bg-amber-50 p-5 text-sm text-amber-900"><b>Set your rate first.</b> Students book and pay per session, so you must set your headline and your charge (₹ per 30 minutes) in <Link to="/profile" className="font-bold underline">My profile</Link> before adding slots. The platform keeps 10% and you keep 90%.</div>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[['Total earned', inr(earn.earned), `${earn.completed} sessions completed`], ['Upcoming earnings', inr(earn.upcoming), `${earn.confirmed} booked sessions`], ['Your rating', p.ratingAvg ? p.ratingAvg.toFixed(1) + ' ★' : 'New', `${p.ratingCount || 0} reviews`], ['Your rate', p.rate ? inr(p.rate) : '-', 'per 30 minutes']].map(([l, v, h]) => (
          <div key={l} className="card p-5"><div className="text-sm text-slate-500">{l}</div><div className="mt-1 text-3xl font-bold">{v}</div><div className="mt-1 text-xs text-slate-400">{h}</div></div>
        ))}
      </div>

      <div className="mb-5 mt-6"><Tabs value={tab} onChange={setTab} tabs={[['sessions', `Sessions (${upcoming.length} upcoming)`], ['availability', `Availability (${slots.filter(s => s.status === 'open').length} open)`], ['reviews', `Reviews (${reviews.length})`]]} /></div>

      {tab === 'sessions' && (
        <div className="space-y-3">
          <h3 className="font-semibold">Upcoming</h3>
          {!upcoming.length ? <div className="card"><Empty>No bookings yet. Add availability slots so students can book you.</Empty></div> : upcoming.map(b => (
            <div key={b._id} className="card flex flex-wrap items-center gap-4 p-5">
              <Avatar name={b.student.name} size={48} />
              <div className="min-w-0 flex-1">
                <div className="font-semibold">{b.topic} interview with {b.student.name}</div>
                <div className="text-sm text-slate-500">{[b.student.profile?.degree, b.student.profile?.college].filter(Boolean).join(' · ')}</div>
                <div className="mt-1 text-sm text-slate-600">📅 {fmtDateTime(b.start)} · {b.duration} min · you earn <b>{inr(b.earning)}</b></div>
                {b.note && <div className="mt-1 text-xs italic text-slate-500">“{b.note}”</div>}
              </div>
              <button className="btn-primary" onClick={() => nav(`/call/${b.roomId}`)}>📹 Join call</button>
              <button className="btn-ghost" onClick={() => setDone(b)}>Complete & give feedback</button>
              <button className="btn-danger" onClick={() => cancel(b)}>Cancel</button>
            </div>
          ))}
          {past.length > 0 && <h3 className="pt-3 font-semibold">History</h3>}
          {past.map(b => (
            <div key={b._id} className="card flex flex-wrap items-center gap-4 p-4">
              <Avatar name={b.student.name} size={40} />
              <div className="min-w-0 flex-1"><div className="font-medium">{b.topic} · {b.student.name}</div><div className="text-xs text-slate-500">{fmtDateTime(b.start)}{b.status === 'completed' ? ` · earned ${inr(b.earning)}` : ' · refunded'}</div></div>
              {b.review?.rating ? <Stars value={b.review.rating} /> : null}
              <span className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${b.status === 'completed' ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-200 text-slate-500'}`}>{b.status}</span>
            </div>
          ))}
        </div>
      )}

      {tab === 'availability' && (
        <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
          <form onSubmit={addSlots} className="card h-fit p-5">
            <h3 className="font-semibold">Add availability</h3>
            <label className="label">Date</label><input className="input" type="date" min={today()} value={sl.date} onChange={e => setSl({ ...sl, date: e.target.value })} />
            <label className="label">Start time</label><input className="input" type="time" value={sl.time} onChange={e => setSl({ ...sl, time: e.target.value })} />
            <label className="label">Session length</label>
            <div className="flex gap-2">{[30, 45, 60].map(d => <button type="button" key={d} onClick={() => setSl({ ...sl, duration: d })} className={`flex-1 rounded-xl border py-2 text-sm font-semibold ${sl.duration === d ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-300'}`}>{d} min</button>)}</div>
            <label className="mt-4 flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-indigo-600" checked={sl.repeat} onChange={e => setSl({ ...sl, repeat: e.target.checked })} />Repeat for the next 5 weekdays</label>
            {preview > 0 && <p className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">Students pay <b>{inr(preview)}</b>. You earn <b>{inr(Math.round(preview * 0.9))}</b> after the 10% platform fee.</p>}
            <button className="btn-primary mt-4 w-full" disabled={!ready}>Add slot{sl.repeat ? 's' : ''}</button>
          </form>
          <div className="card p-2">
            {!slots.length ? <Empty>No slots yet.</Empty> : slots.map(s => (
              <div key={s._id} className="flex items-center gap-3 border-b border-slate-100 p-3 last:border-0">
                <div className="min-w-0 flex-1"><div className="font-medium">{fmtDateTime(s.start)}</div><div className="text-xs text-slate-500">{s.duration} min · {inr(s.price)}</div></div>
                <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${s.status === 'open' ? 'bg-emerald-100 text-emerald-700' : 'bg-indigo-100 text-indigo-700'}`}>{s.status === 'open' ? 'Open' : 'Booked'}</span>
                {s.status === 'open' && <button className="text-slate-400 hover:text-rose-600" onClick={() => delSlot(s)}>🗑</button>}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'reviews' && (
        <div className="space-y-3">{!reviews.length ? <div className="card"><Empty>No reviews yet. They appear after students rate your sessions.</Empty></div> : reviews.map(r => (
          <div key={r._id} className="card p-5"><div className="flex items-center justify-between"><b>{r.student?.name}</b><Stars value={r.review.rating} /></div><p className="mt-1 text-sm text-slate-600">{r.review.comment || 'No comment.'}</p><div className="mt-1 text-xs text-slate-400">{r.topic} interview</div></div>
        ))}</div>
      )}

      <Modal open={!!done} onClose={() => setDone(null)} title={`Feedback for ${done?.student.name}`}>
        <p className="text-sm text-slate-500">This is what the student will see after the interview. Be specific and constructive.</p>
        {[['technical', 'Technical knowledge'], ['communication', 'Communication'], ['problemSolving', 'Problem solving']].map(([k, l]) => <div key={k}><label className="label">{l}</label><RatingInput value={fb[k]} onChange={v => setFb({ ...fb, [k]: v })} /></div>)}
        <label className="label">Strengths</label><textarea className="input min-h-[70px]" value={fb.strengths} onChange={e => setFb({ ...fb, strengths: e.target.value })} />
        <label className="label">What to improve</label><textarea className="input min-h-[70px]" value={fb.improvements} onChange={e => setFb({ ...fb, improvements: e.target.value })} />
        <label className="label">Overall verdict</label><select className="input" value={fb.recommendation} onChange={e => setFb({ ...fb, recommendation: e.target.value })}>{['Strong hire', 'Hire', 'Needs practice'].map(r => <option key={r}>{r}</option>)}</select>
        <div className="mt-5 flex justify-end gap-2"><button className="btn-ghost" onClick={() => setDone(null)}>Cancel</button><button className="btn-primary" onClick={complete}>Submit & finish session</button></div>
      </Modal>
    </>
  );
}
