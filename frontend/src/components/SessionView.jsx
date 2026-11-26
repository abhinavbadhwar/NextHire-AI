import { ScoreRing } from './ui';

const tone = s => (s >= 7 ? 'bg-emerald-100 text-emerald-700' : s >= 4 ? 'bg-amber-100 text-amber-700' : 'bg-rose-100 text-rose-700');

export function Scorecard({ o }) {
  return (
    <div className="card border-indigo-200 bg-indigo-50/40 p-6">
      <div className="flex flex-wrap items-center gap-6">
        <ScoreRing percent={(o.score || 0) * 10} text={`${o.score}/10`} />
        <div className="min-w-0 flex-1"><div className="text-xs font-semibold uppercase text-indigo-600">Final scorecard</div><p className="mt-1 text-slate-700">{o.verdict}</p></div>
      </div>
      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <div><b className="text-emerald-700">Strengths</b><ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-600">{(o.strengths || []).map((x, i) => <li key={i}>{x}</li>)}</ul></div>
        <div><b className="text-amber-700">To improve</b><ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-600">{(o.improvements || []).map((x, i) => <li key={i}>{x}</li>)}</ul></div>
      </div>
    </div>
  );
}

// Read-only transcript of an interview session (questions, answers, per-answer feedback, scorecard)
export default function SessionView({ session }) {
  return (
    <div className="space-y-5">
      {session.turns.map((t, i) => (
        <div key={i} className="space-y-2">
          <div className="max-w-[85%] rounded-2xl bg-slate-100 px-4 py-3 text-sm"><b className="text-indigo-600">Q{i + 1}.</b> {t.question}</div>
          {t.answer && <div className="ml-auto max-w-[85%] whitespace-pre-wrap rounded-2xl bg-indigo-600 px-4 py-3 text-sm text-white">{t.answer}</div>}
          {t.answer && t.feedback && (
            <div className="ml-6 rounded-xl border border-slate-200 bg-white p-4 text-sm">
              <div className="flex items-center gap-2"><span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${tone(t.score)}`}>{t.score}/10</span>{t.hintUsed && <span className="text-xs text-slate-400">hint used</span>}</div>
              <p className="mt-2 text-slate-700">{t.feedback}</p>
              {t.ideal && <details className="mt-2"><summary className="cursor-pointer text-xs font-semibold text-indigo-600">Show model answer</summary><p className="mt-2 text-slate-600">{t.ideal}</p></details>}
            </div>
          )}
        </div>
      ))}
      {session.status === 'completed' && session.overall && <Scorecard o={session.overall} />}
    </div>
  );
}
