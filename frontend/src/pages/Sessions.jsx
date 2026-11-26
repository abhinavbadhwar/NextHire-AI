import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { errMsg } from '../api';
import { connectSocket } from '../socket';
import { Avatar, Empty, fmtDateTime, inr, Modal, PageHeader, RatingInput, Spinner, Stars, Tabs, useToast } from '../components/ui';

const Bar = ({ label, v }) => (
  <div className="mb-3"><div className="mb-1 flex justify-between text-sm"><span>{label}</span><b>{v}/5</b></div><div className="h-2 overflow-hidden rounded-full bg-slate-200"><div className="h-full rounded-full bg-indigo-600" style={{ width: `${v * 20}%` }} /></div></div>
);
const CHIP = { confirmed: 'bg-emerald-100 text-emerald-700', completed: 'bg-indigo-100 text-indigo-700', cancelled: 'bg-slate-200 text-slate-500' };

export default function Sessions() {
  const toast = useToast();
  const nav = useNavigate();
  const [list, setList] = useState(null);
  const [tab, setTab] = useState('upcoming');
  const [fb, setFb] = useState(null);
  const [rate, setRate] = useState(null);
  const [rv, setRv] = useState({ rating: 0, comment: '' });

  const load = useCallback(async () => setList((await api.get('/bookings/mine')).data), []);
  useEffect(() => { load(); const s = connectSocket(); s.on('notify', load); return () => s.off('notify', load); }, [load]);

  const cancel = async b => {
    if (!confirm(`Cancel this session? ${inr(b.price)} will be refunded.`)) return;
    try { await api.patch(`/bookings/${b._id}/cancel`); toast(`Cancelled. ${inr(b.price)} refunded.`, 'success'); load(); } catch (e) { toast(errMsg(e), 'error'); }
  };
  const submitReview = async () => {
    if (!rv.rating) return toast('Please choose a star rating', 'error');
    try { await api.post(`/bookings/${rate._id}/review`, rv); toast('Thanks for your review!', 'success'); setRate(null); setRv({ rating: 0, comment: '' }); load(); } catch (e) { toast(errMsg(e), 'error'); }
  };

  if (!list) return <Spinner />;
  const groups = {
    upcoming: list.filter(b => b.status === 'confirmed').sort((a, b) => new Date(a.start) - new Date(b.start)),
    completed: list.filter(b => b.status === 'completed'), cancelled: list.filter(b => b.status === 'cancelled')
  };
  const shown = groups[tab];

  return (
    <>
      <PageHeader title="My sessions" subtitle="Your booked expert interviews, feedback and receipts.">
        <button className="btn-primary" onClick={() => nav('/experts')}>+ Book an expert</button>
      </PageHeader>
      <Tabs value={tab} onChange={setTab} tabs={[['upcoming', `Upcoming (${groups.upcoming.length})`], ['completed', `Completed (${groups.completed.length})`], ['cancelled', `Cancelled (${groups.cancelled.length})`]]} />
      <div className="mt-5 space-y-3">
        {!shown.length ? <div className="card"><Empty>{tab === 'upcoming' ? 'No upcoming sessions. Book an expert to get started.' : 'Nothing here yet.'}</Empty></div> : shown.map(b => (
          <div key={b._id} className="card flex flex-wrap items-center gap-4 p-5">
            <Avatar name={b.interviewer.name} size={48} />
            <div className="min-w-0 flex-1">
              <div className="font-semibold">{b.topic} interview with {b.interviewer.name}</div>
              <div className="text-sm text-slate-500">{b.interviewer.profile?.headline}</div>
              <div className="mt-1 text-sm text-slate-600">📅 {fmtDateTime(b.start)} · {b.duration} min · {b.paymentStatus === 'refunded' ? `${inr(b.price)} refunded` : `${inr(b.price)} paid`} · <span className="text-xs text-slate-400">{b.paymentRef}</span></div>
            </div>
            <span className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${CHIP[b.status]}`}>{b.status}</span>
            {b.status === 'confirmed' && <><button className="btn-primary" onClick={() => nav(`/call/${b.roomId}`)}>📹 Join call</button><button className="btn-ghost" onClick={() => cancel(b)}>Cancel</button></>}
            {b.status === 'completed' && <>
              <button className="btn-ghost" onClick={() => setFb(b)}>View feedback</button>
              {b.review?.rating ? <Stars value={b.review.rating} /> : <button className="btn-primary" onClick={() => setRate(b)}>★ Rate</button>}
            </>}
          </div>
        ))}
      </div>

      <Modal open={!!fb} onClose={() => setFb(null)} title="Interview feedback">
        {fb && (
          <div>
            <p className="text-sm text-slate-500">{fb.topic} interview with {fb.interviewer.name}</p>
            <div className="mt-4"><Bar label="Technical knowledge" v={fb.feedback.technical} /><Bar label="Communication" v={fb.feedback.communication} /><Bar label="Problem solving" v={fb.feedback.problemSolving} /></div>
            <span className="inline-block rounded-full bg-indigo-50 px-3 py-1 text-sm font-bold text-indigo-700">Verdict: {fb.feedback.recommendation}</span>
            <div className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm"><b className="text-emerald-800">Strengths</b><p className="mt-1 text-slate-700">{fb.feedback.strengths || '-'}</p></div>
            <div className="mt-3 rounded-xl bg-amber-50 p-3 text-sm"><b className="text-amber-800">To improve</b><p className="mt-1 text-slate-700">{fb.feedback.improvements || '-'}</p></div>
          </div>
        )}
      </Modal>

      <Modal open={!!rate} onClose={() => setRate(null)} title={`Rate ${rate?.interviewer.name}`}>
        <p className="text-sm text-slate-500">Your honest review helps other students choose.</p>
        <div className="mt-3"><RatingInput value={rv.rating} onChange={r => setRv({ ...rv, rating: r })} /></div>
        <label className="label">Comment (optional)</label><textarea className="input min-h-[90px]" placeholder="What was helpful?" value={rv.comment} onChange={e => setRv({ ...rv, comment: e.target.value })} />
        <div className="mt-5 flex justify-end gap-2"><button className="btn-ghost" onClick={() => setRate(null)}>Cancel</button><button className="btn-primary" onClick={submitReview}>Submit review</button></div>
      </Modal>
    </>
  );
}
