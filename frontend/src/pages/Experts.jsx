import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { errMsg } from '../api';
import { Avatar, Empty, fmtDateTime, inr, Modal, PageHeader, Spinner, Stars, Tabs, useToast } from '../components/ui';

const SKILLS = ['DSA', 'System Design', 'HR', 'Behavioural', 'React', 'Node.js', 'Java', 'Resume review'];
const TOPICS = ['Technical', 'DSA', 'System Design', 'HR', 'Behavioural', 'Resume review'];
const sleep = ms => new Promise(r => setTimeout(r, ms));

function BookingModal({ data, onClose }) {
  const toast = useToast();
  const nav = useNavigate();
  const { interviewer: iv, reviews, slots } = data;
  const p = iv.profile || {};
  const [tab, setTab] = useState('book');
  const [slot, setSlot] = useState(null);
  const [topic, setTopic] = useState(p.expertise?.[0] && TOPICS.includes(p.expertise[0]) ? p.expertise[0] : 'Technical');
  const [note, setNote] = useState('');
  const [step, setStep] = useState('pick'); // pick -> pay -> done
  const [method, setMethod] = useState('UPI');
  const [pay, setPay] = useState({ upi: '', card: '', exp: '', cvv: '' });
  const [busy, setBusy] = useState(false);
  const [booked, setBooked] = useState(null);

  const days = slots.reduce((m, s) => { const k = new Date(s.start).toDateString(); (m[k] ||= []).push(s); return m; }, {});
  const fee = slot ? Math.round(slot.price * 0.1) : 0;

  const payNow = async () => {
    if (method === 'UPI' && !/.+@.+/.test(pay.upi)) return toast('Enter a valid UPI ID (like name@upi)', 'error');
    if (method === 'Card' && pay.card.replace(/\s/g, '').length < 12) return toast('Enter a card number', 'error');
    setBusy(true);
    try {
      await sleep(1400); // simulated payment gateway
      const { data: b } = await api.post('/bookings', { slotId: slot._id, topic, note, method });
      setBooked(b); setStep('done');
    } catch (e) { toast(errMsg(e), 'error'); setStep('pick'); }
    setBusy(false);
  };

  return (
    <Modal open onClose={onClose} title={step === 'done' ? 'Booking confirmed' : step === 'pay' ? 'Secure checkout' : iv.name} size="lg">
      {step === 'done' ? (
        <div className="py-4 text-center">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-emerald-100 text-3xl text-emerald-600">✓</div>
          <h3 className="mt-4 text-xl font-bold">You are booked with {iv.name}</h3>
          <p className="mt-1 text-slate-500">{topic} interview · {fmtDateTime(booked.start)} · {booked.duration} min</p>
          <p className="mt-3 text-sm text-slate-400">Payment ref {booked.paymentRef} · {inr(booked.price)} paid</p>
          <p className="mx-auto mt-3 max-w-md text-sm text-slate-500">Open <b>My sessions</b> at the scheduled time and click <b>Join call</b>. You will receive written feedback after the interview.</p>
          <div className="mt-6 flex justify-center gap-2"><button className="btn-primary" onClick={() => nav('/sessions')}>Go to my sessions</button><button className="btn-ghost" onClick={onClose}>Close</button></div>
        </div>
      ) : step === 'pay' ? (
        <div>
          <div className="rounded-xl bg-slate-50 p-4 text-sm">
            <div className="flex justify-between"><span>{topic} interview with {iv.name}</span><b>{inr(slot.price)}</b></div>
            <div className="mt-1 text-xs text-slate-500">{fmtDateTime(slot.start)} · {slot.duration} min · includes {inr(fee)} platform fee</div>
            <div className="mt-3 flex justify-between border-t border-slate-200 pt-3 text-base font-bold"><span>Total</span><span>{inr(slot.price)}</span></div>
          </div>
          <p className="mt-4 rounded-xl bg-amber-50 p-3 text-xs text-amber-800">Demo mode: no real money is charged. In production this step is handled by a payment gateway such as Razorpay.</p>
          <div className="mt-4 flex gap-2">{['UPI', 'Card', 'Net banking'].map(m => <button key={m} onClick={() => setMethod(m)} className={`rounded-xl border px-4 py-2 text-sm font-semibold ${method === m ? 'border-indigo-600 bg-indigo-50 text-indigo-700' : 'border-slate-300'}`}>{m}</button>)}</div>
          {method === 'UPI' && <><label className="label">UPI ID</label><input className="input" placeholder="yourname@upi" value={pay.upi} onChange={e => setPay({ ...pay, upi: e.target.value })} /></>}
          {method === 'Card' && <div className="grid grid-cols-2 gap-x-3"><div className="col-span-2"><label className="label">Card number</label><input className="input" placeholder="4242 4242 4242 4242" value={pay.card} onChange={e => setPay({ ...pay, card: e.target.value })} /></div><div><label className="label">Expiry</label><input className="input" placeholder="MM/YY" value={pay.exp} onChange={e => setPay({ ...pay, exp: e.target.value })} /></div><div><label className="label">CVV</label><input className="input" type="password" maxLength={4} value={pay.cvv} onChange={e => setPay({ ...pay, cvv: e.target.value })} /></div></div>}
          {method === 'Net banking' && <><label className="label">Choose bank</label><select className="input">{['HDFC Bank', 'SBI', 'ICICI Bank', 'Axis Bank', 'Punjab National Bank'].map(b => <option key={b}>{b}</option>)}</select></>}
          <div className="mt-6 flex justify-between"><button className="btn-ghost" disabled={busy} onClick={() => setStep('pick')}>← Back</button><button className="btn-primary" disabled={busy} onClick={payNow}>{busy ? 'Processing payment...' : `Pay ${inr(slot.price)}`}</button></div>
        </div>
      ) : (
        <div>
          <div className="flex flex-wrap items-start gap-4">
            <Avatar name={iv.name} size={64} />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-indigo-700">{p.headline}</div><div className="text-sm text-slate-500">{p.qualification}{p.experienceYears ? ` · ${p.experienceYears} yrs experience` : ''}</div>
              <div className="mt-1"><Stars value={p.ratingAvg} count={p.ratingCount} /></div>
            </div>
            <div className="text-right"><div className="text-2xl font-bold">{inr(p.rate)}</div><div className="text-xs text-slate-500">per 30 min</div></div>
          </div>
          {p.about && <p className="mt-3 text-sm text-slate-600">{p.about}</p>}
          <div className="mt-3 flex flex-wrap gap-1.5">{(p.expertise || []).map(s => <span key={s} className="rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700">{s}</span>)}{(p.languages || []).map(s => <span key={s} className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-600">🗣 {s}</span>)}</div>

          <div className="mt-5"><Tabs value={tab} onChange={setTab} tabs={[['book', `Book a slot (${slots.length})`], ['reviews', `Reviews (${reviews.length})`]]} /></div>
          {tab === 'reviews' ? (
            <div className="mt-4 space-y-3">{!reviews.length ? <Empty>No reviews yet.</Empty> : reviews.map(r => (
              <div key={r._id} className="rounded-xl border border-slate-200 p-4"><div className="flex items-center justify-between"><b className="text-sm">{r.student?.name}</b><Stars value={r.review.rating} /></div><p className="mt-1 text-sm text-slate-600">{r.review.comment || 'No comment.'}</p><div className="mt-1 text-xs text-slate-400">{r.topic} interview</div></div>
            ))}</div>
          ) : !slots.length ? <Empty>No open slots right now. Check back soon.</Empty> : (
            <div className="mt-4">
              {Object.entries(days).map(([day, list]) => (
                <div key={day} className="mb-3"><div className="mb-1.5 text-xs font-bold uppercase text-slate-400">{new Date(list[0].start).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' })}</div>
                  <div className="flex flex-wrap gap-2">{list.map(s => (
                    <button key={s._id} onClick={() => setSlot(s)} className={`rounded-xl border px-3 py-2 text-left text-sm transition ${slot?._id === s._id ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-300 hover:border-indigo-400'}`}>
                      <b>{new Date(s.start).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</b><span className="block text-xs opacity-80">{s.duration} min · {inr(s.price)}</span></button>
                  ))}</div></div>
              ))}
              {slot && (
                <div className="mt-4 rounded-xl bg-slate-50 p-4">
                  <label className="label !mt-0">What should the interview focus on?</label>
                  <select className="input" value={topic} onChange={e => setTopic(e.target.value)}>{TOPICS.map(t => <option key={t}>{t}</option>)}</select>
                  <label className="label">Note for the interviewer (optional)</label><textarea className="input min-h-[70px]" placeholder="Target company, role, topics you want to cover..." value={note} onChange={e => setNote(e.target.value)} />
                  <button className="btn-primary mt-4 w-full" onClick={() => setStep('pay')}>Continue to payment · {inr(slot.price)}</button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}

export default function Experts() {
  const toast = useToast();
  const [list, setList] = useState(null);
  const [f, setF] = useState({ q: '', skill: '', sort: 'rating' });
  const [detail, setDetail] = useState(null);

  useEffect(() => {
    const params = Object.fromEntries(Object.entries(f).filter(([, v]) => v));
    const t = setTimeout(() => api.get('/interviewers', { params }).then(r => setList(r.data)).catch(e => toast(errMsg(e), 'error')), 250);
    return () => clearTimeout(t);
  }, [f, toast]);

  const open = async id => { try { setDetail((await api.get(`/interviewers/${id}`)).data); } catch (e) { toast(errMsg(e), 'error'); } };

  return (
    <>
      <PageHeader title="Expert interviews" subtitle="Practise with real industry interviewers. Compare ratings and prices, book a slot and get detailed feedback." />
      <div className="mb-6 grid gap-3 sm:grid-cols-4">
        {[['1', 'Pick an expert', 'Compare ratings, experience and price.'], ['2', 'Book and pay', 'Choose a time slot and pay per session.'], ['3', 'Join the call', 'A live video interview at your slot.'], ['4', 'Get feedback', 'Scores, strengths and tips. Then rate them.']].map(([n, t, d]) => (
          <div key={n} className="card flex gap-3 p-4"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-indigo-600 text-sm font-bold text-white">{n}</span><div><div className="text-sm font-semibold">{t}</div><div className="text-xs text-slate-500">{d}</div></div></div>
        ))}
      </div>

      <div className="card mb-5 p-4">
        <div className="flex flex-wrap gap-2">
          <input className="input !w-auto min-w-[220px] flex-1" placeholder="Search by name, company or skill" value={f.q} onChange={e => setF({ ...f, q: e.target.value })} />
          <select className="input !w-auto" value={f.sort} onChange={e => setF({ ...f, sort: e.target.value })}><option value="rating">Top rated</option><option value="price">Lowest price</option><option value="experience">Most experienced</option></select>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">{SKILLS.map(s => <button key={s} onClick={() => setF({ ...f, skill: f.skill === s ? '' : s })} className={`rounded-full border px-3 py-1 text-xs font-medium ${f.skill === s ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-300 bg-white hover:bg-slate-50'}`}>{s}</button>)}</div>
      </div>

      {!list ? <Spinner /> : !list.length ? <Empty>No interviewers match. Try clearing the filters.</Empty> : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {list.map(u => { const p = u.profile || {}; return (
            <div key={u._id} className="card flex flex-col p-5 transition hover:shadow-md">
              <div className="flex gap-3"><Avatar name={u.name} size={52} /><div className="min-w-0"><div className="font-bold">{u.name}</div><div className="truncate text-sm text-indigo-700">{p.headline || 'Interviewer'}</div><Stars value={p.ratingAvg} count={p.ratingCount} /></div></div>
              <div className="mt-3 text-xs text-slate-500">{[p.qualification, p.experienceYears ? `${p.experienceYears} yrs exp.` : ''].filter(Boolean).join(' · ')}</div>
              <div className="mt-3 flex flex-wrap gap-1.5">{(p.expertise || []).slice(0, 4).map(s => <span key={s} className="rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700">{s}</span>)}</div>
              <div className="mt-4 flex flex-1 items-end justify-between border-t border-slate-100 pt-4">
                <div><div className="text-xl font-bold">{p.rate ? inr(p.rate) : '-'}<span className="text-xs font-normal text-slate-400"> / 30 min</span></div>
                  <div className={`text-xs font-semibold ${u.openSlots ? 'text-emerald-600' : 'text-slate-400'}`}>{u.openSlots ? `${u.openSlots} slots · next ${fmtDateTime(u.nextSlot)}` : 'No open slots'}</div></div>
                <button className="btn-primary !py-2" onClick={() => open(u._id)}>View & book</button>
              </div>
            </div>
          ); })}
        </div>
      )}
      {detail && <BookingModal key={detail.interviewer._id} data={detail} onClose={() => setDetail(null)} />}
    </>
  );
}
