import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import api, { errMsg } from '../api';
import SessionView from '../components/SessionView';
import { PageHeader, useToast } from '../components/ui';

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const TYPES = ['Technical', 'HR', 'Behavioural', 'DSA', 'System Design'];
const Chip = ({ on, children, ...p }) => <button type="button" className={`rounded-full border px-4 py-2 text-sm font-medium transition ${on ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-300 bg-white hover:bg-slate-50'}`} {...p}>{children}</button>;

export default function Mock() {
  const toast = useToast();
  const loc = useLocation();
  const [cfg, setCfg] = useState({ type: 'Technical', difficulty: 'Medium', count: 5, context: loc.state?.context || '', timed: false, voice: true });
  const [session, setSession] = useState(null);
  const [unfinished, setUnfinished] = useState(null);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [hints, setHints] = useState({});
  const [left, setLeft] = useState(null);
  const [listening, setListening] = useState(false);
  const recRef = useRef(null);
  const endRef = useRef(null);

  const turns = session?.turns || [];
  const awaiting = session?.status === 'active' && turns.length > 0 && !turns[turns.length - 1].answer;
  const answered = turns.filter(t => t.answer).length;

  useEffect(() => { api.get('/interview/sessions').then(r => setUnfinished(r.data.find(s => s.status === 'active') || null)).catch(() => {}); }, []);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [turns.length, session?.status]);
  useEffect(() => () => { window.speechSynthesis?.cancel(); recRef.current?.stop(); }, []);
  useEffect(() => {
    if (!awaiting || !cfg.timed) { setLeft(null); return; }
    setLeft(120);
    const t = setInterval(() => setLeft(v => (v > 0 ? v - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, [turns.length, awaiting, cfg.timed]);

  const speak = text => {
    if (!cfg.voice || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
  };

  const start = async () => {
    setBusy(true);
    try {
      const { data } = await api.post('/interview/mock/start', { type: cfg.type, difficulty: cfg.difficulty, count: cfg.count, context: cfg.context });
      setSession(data); setHints({}); setInput(''); speak(data.turns[0].question);
    } catch (e) { toast(errMsg(e), 'error'); }
    setBusy(false);
  };

  const submit = async skip => {
    if (!skip && !input.trim()) return;
    const prev = turns.length;
    recRef.current?.stop(); window.speechSynthesis?.cancel(); setBusy(true);
    try {
      const { data } = await api.post(`/interview/mock/${session._id}/answer`, skip ? { skip: true } : { answer: input });
      setSession(data); setInput('');
      const fb = data.turns[prev - 1].feedback;
      speak(data.status === 'completed' ? `${fb} The interview is complete. ${data.overall.verdict}` : `${fb} Next question. ${data.turns[data.turns.length - 1].question}`);
    } catch (e) { toast(errMsg(e), 'error'); }
    setBusy(false);
  };

  const getHint = async () => {
    try { const { data } = await api.post(`/interview/mock/${session._id}/hint`); setHints({ ...hints, [turns.length]: data.hint }); }
    catch (e) { toast(errMsg(e), 'error'); }
  };

  const endEarly = async () => {
    if (!confirm('End the interview now and get your scorecard?')) return;
    setBusy(true);
    try { const { data } = await api.post(`/interview/mock/${session._id}/end`); setSession(data.deleted ? null : data); }
    catch (e) { toast(errMsg(e), 'error'); }
    setBusy(false);
  };

  const toggleMic = () => {
    if (!SR) return toast('Voice input needs Google Chrome (Web Speech API).', 'error');
    if (listening) return recRef.current?.stop();
    const rec = new SR(); recRef.current = rec;
    rec.lang = 'en-IN'; rec.interimResults = true; rec.continuous = true;
    const base = input;
    rec.onresult = e => setInput((base + ' ' + Array.from(e.results).map(r => r[0].transcript).join(' ')).trim());
    rec.onend = () => setListening(false); rec.onerror = () => setListening(false);
    rec.start(); setListening(true);
  };

  // ---------- setup screen ----------
  if (!session) return (
    <>
      <PageHeader title="AI Mock Interview" subtitle="Pick a round, set the difficulty and get scored on every answer." />
      {unfinished && (
        <div className="card mb-5 flex flex-wrap items-center justify-between gap-3 border-amber-200 bg-amber-50 p-4">
          <div className="text-sm"><b>You have an unfinished {unfinished.type} interview.</b> {unfinished.turns.filter(t => t.answer).length}/{unfinished.total} questions answered.</div>
          <button className="btn-primary" onClick={() => { setCfg({ ...cfg, type: unfinished.type }); setSession(unfinished); setUnfinished(null); }}>Resume</button>
        </div>
      )}
      <div className="card max-w-3xl p-6">
        <label className="label !mt-0">Interview round</label>
        <div className="flex flex-wrap gap-2">{TYPES.map(t => <Chip key={t} on={cfg.type === t} onClick={() => setCfg({ ...cfg, type: t })}>{t}</Chip>)}</div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label">Difficulty</label><div className="flex gap-2">{['Easy', 'Medium', 'Hard'].map(d => <Chip key={d} on={cfg.difficulty === d} onClick={() => setCfg({ ...cfg, difficulty: d })}>{d}</Chip>)}</div></div>
          <div><label className="label">Number of questions</label><div className="flex gap-2">{[5, 8, 10].map(n => <Chip key={n} on={cfg.count === n} onClick={() => setCfg({ ...cfg, count: n })}>{n}</Chip>)}</div></div>
        </div>
        <label className="label">Role / company / job description</label>
        <textarea className="input min-h-[110px]" placeholder="e.g. Junior MERN stack developer at a product startup" value={cfg.context} onChange={e => setCfg({ ...cfg, context: e.target.value })} />
        <div className="mt-4 flex flex-wrap gap-6 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-indigo-600" checked={cfg.timed} onChange={e => setCfg({ ...cfg, timed: e.target.checked })} />Timed answers (2 min)</label>
          <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-indigo-600" checked={cfg.voice} onChange={e => setCfg({ ...cfg, voice: e.target.checked })} />Interviewer speaks questions</label>
        </div>
        <button className="btn-primary mt-6" disabled={busy} onClick={start}>{busy ? 'Preparing your interviewer...' : '🎙 Start interview'}</button>
      </div>
    </>
  );

  // ---------- interview screen ----------
  const mm = left == null ? '' : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  return (
    <>
      <PageHeader title={`${session.type} interview`} subtitle={`${session.difficulty} · ${session.context.slice(0, 80)}`}>
        {session.status === 'active' && <button className="btn-ghost" disabled={busy} onClick={endEarly}>End & get scorecard</button>}
        <button className="btn-ghost" onClick={() => { window.speechSynthesis?.cancel(); setSession(null); }}>{session.status === 'completed' ? 'New interview' : 'Leave'}</button>
      </PageHeader>

      <div className="mb-4">
        <div className="mb-1 flex justify-between text-xs font-semibold text-slate-500"><span>Question {Math.min(turns.length, session.total)} of {session.total}</span><span>{answered} answered</span></div>
        <div className="h-2 overflow-hidden rounded-full bg-slate-200"><div className="h-full rounded-full bg-indigo-600 transition-all" style={{ width: `${(answered / session.total) * 100}%` }} /></div>
      </div>

      <div className="card p-5">
        <SessionView session={session} />
        {busy && <p className="mt-4 text-sm text-slate-400">The interviewer is evaluating...</p>}
        {awaiting && hints[turns.length] && <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">💡 {hints[turns.length]}</p>}
        <div ref={endRef} />
      </div>

      {awaiting && (
        <div className="card sticky bottom-3 mt-4 p-3 shadow-lg">
          <textarea className="input min-h-[90px]" placeholder="Type or speak your answer..." value={input} disabled={busy} onChange={e => setInput(e.target.value)} />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button onClick={toggleMic} className={`btn ${listening ? 'bg-rose-600 text-white' : 'btn-ghost'}`}>{listening ? '● Stop' : '🎤 Speak'}</button>
            <button className="btn-ghost" disabled={busy || !!hints[turns.length]} onClick={getHint}>💡 Hint</button>
            <button className="btn-ghost" disabled={busy} onClick={() => submit(true)}>Skip</button>
            {left != null && <span className={`ml-2 text-sm font-semibold ${left < 20 ? 'text-rose-600' : 'text-slate-500'}`}>⏱ {mm}</span>}
            <button className="btn-primary ml-auto" disabled={busy || !input.trim()} onClick={() => submit(false)}>Submit answer</button>
          </div>
        </div>
      )}
    </>
  );
}
