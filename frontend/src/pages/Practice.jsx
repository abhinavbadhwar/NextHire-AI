import { useState } from 'react';
import api, { errMsg } from '../api';
import { PageHeader, Spinner, useToast } from '../components/ui';

const TOPICS = ['DSA', 'DBMS', 'Operating Systems', 'Computer Networks', 'OOP', 'SQL', 'JavaScript', 'React', 'Node.js', 'System Design', 'Aptitude', 'HR questions'];

export default function Practice() {
  const toast = useToast();
  const [topic, setTopic] = useState('');
  const [difficulty, setDifficulty] = useState('Medium');
  const [count, setCount] = useState(5);
  const [items, setItems] = useState(null);
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState({});
  const [marks, setMarks] = useState({});

  const generate = async t => {
    const tp = (t ?? topic).trim(); if (!tp) return toast('Choose or type a topic', 'error');
    setTopic(tp); setBusy(true); setItems(null); setShown({}); setMarks({});
    try { setItems((await api.post('/interview/practice', { topic: tp, difficulty, count })).data.items); }
    catch (e) { toast(errMsg(e), 'error'); }
    setBusy(false);
  };
  const got = Object.values(marks).filter(m => m === 'got').length;
  const revise = Object.values(marks).filter(m => m === 'revise').length;

  return (
    <>
      <PageHeader title="Question Bank" subtitle="Generate fresh practice questions on any topic and test yourself." />
      <div className="card p-5">
        <div className="flex flex-wrap gap-2">{TOPICS.map(t => <button key={t} onClick={() => generate(t)} className={`rounded-full border px-3.5 py-1.5 text-sm font-medium ${topic === t ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-300 bg-white hover:bg-slate-50'}`}>{t}</button>)}</div>
        <div className="mt-4 flex flex-wrap gap-2">
          <input className="input !w-auto min-w-[220px] flex-1" placeholder="...or type your own topic (e.g. Spring Boot)" value={topic} onChange={e => setTopic(e.target.value)} onKeyDown={e => e.key === 'Enter' && generate()} />
          <select className="input !w-auto" value={difficulty} onChange={e => setDifficulty(e.target.value)}>{['Easy', 'Medium', 'Hard'].map(d => <option key={d}>{d}</option>)}</select>
          <select className="input !w-auto" value={count} onChange={e => setCount(+e.target.value)}>{[5, 8, 10].map(n => <option key={n} value={n}>{n} questions</option>)}</select>
          <button className="btn-primary" disabled={busy} onClick={() => generate()}>Generate</button>
        </div>
      </div>

      {busy && <Spinner text="Generating questions..." />}
      {items && (
        <div className="mt-6 space-y-3">
          <div className="flex gap-4 text-sm font-semibold"><span className="text-emerald-600">✓ Knew it: {got}</span><span className="text-amber-600">↻ Need revision: {revise}</span><span className="text-slate-400">{items.length - got - revise} unmarked</span></div>
          {items.map((q, i) => (
            <div key={i} className="card p-5">
              <div className="font-medium"><span className="text-indigo-600">Q{i + 1}.</span> {q.question}</div>
              {shown[i] ? (
                <>
                  <p className="mt-3 rounded-xl bg-slate-50 p-4 text-sm leading-relaxed text-slate-700">{q.answer}</p>
                  <div className="mt-3 flex gap-2">
                    <button className={`btn !py-1.5 ${marks[i] === 'got' ? 'bg-emerald-600 text-white' : 'btn-ghost'}`} onClick={() => setMarks({ ...marks, [i]: 'got' })}>✓ I knew it</button>
                    <button className={`btn !py-1.5 ${marks[i] === 'revise' ? 'bg-amber-500 text-white' : 'btn-ghost'}`} onClick={() => setMarks({ ...marks, [i]: 'revise' })}>↻ Need revision</button>
                  </div>
                </>
              ) : <button className="btn-ghost mt-3 !py-1.5" onClick={() => setShown({ ...shown, [i]: true })}>Reveal answer</button>}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
