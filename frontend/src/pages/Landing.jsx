import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { homeFor } from '../components/ui';

const FEATURES = [
  ['💼', 'Jobs board', 'Browse openings posted by recruiters and apply in one click. Every application lands on your tracker automatically.'],
  ['◫', 'Kanban tracker', 'Drag applications through Applied, OA, Interview, Offer and Rejected. Never lose track of a company again.'],
  ['📊', 'Live analytics', 'Funnel, monthly trends and success rate show exactly how your placement season is going.'],
  ['🎙', 'AI mock interviews', 'Technical, HR, DSA and system design rounds with per-answer scoring, hints and a final scorecard.'],
  ['✦', 'Interview strategy', 'Paste a job description and your resume. Get a match score, skill gaps and a 7-day prep plan.'],
  ['❓', 'Question bank', 'Generate practice questions on any topic, reveal model answers and mark what needs revision.'],
  ['📄', 'ATS resume builder', 'Tailor your resume to a specific job and download a clean, ATS-friendly PDF.'],
  ['⭐', 'Paid expert interviews', 'Browse rated industry interviewers, book a slot, pay per session and get detailed written feedback after a live video call.']
];

const STEPS = [
  ['1', 'Create your profile', 'Sign up as a student, recruiter or interviewer in under a minute.'],
  ['2', 'Apply and track', 'Find jobs, apply, and watch your pipeline update as recruiters respond.'],
  ['3', 'Practise and win', 'Rehearse with AI and rated industry experts until you are interview-ready.']
];

const COLS = [
  ['Applied', 'bg-sky-500', ['Amazon · SDE-1', 'Tieto · DevOps']],
  ['OA', 'bg-amber-500', ['Microsoft · Intern']],
  ['Interview', 'bg-violet-500', ['Google · SWE Intern', 'Flipkart · Backend']],
  ['Offer', 'bg-emerald-500', ['Infosys · Systems Eng']]
];

export default function Landing() {
  const { user } = useAuth();
  const cta = user
    ? <Link to={homeFor(user.role)} className="btn-primary !px-6 !py-3">Go to dashboard →</Link>
    : <Link to="/login?mode=register" className="btn-primary !px-6 !py-3">Get started free →</Link>;

  return (
    <div className="bg-white">
      {/* nav */}
      <header className="sticky top-0 z-40 border-b border-slate-100 bg-white/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3.5">
          <div className="flex items-center gap-2.5 font-bold">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white">N</span>NextHire AI
          </div>
          <nav className="hidden gap-8 text-sm font-medium text-slate-600 md:flex">
            <a href="#features" className="hover:text-indigo-600">Features</a><a href="#how" className="hover:text-indigo-600">How it works</a><a href="#roles" className="hover:text-indigo-600">Who it is for</a>
          </nav>
          <div className="flex items-center gap-2">
            {user ? <Link to={homeFor(user.role)} className="btn-primary">Dashboard</Link> : <>
              <Link to="/login" className="btn-ghost">Log in</Link><Link to="/login?mode=register" className="btn-primary">Sign up</Link></>}
          </div>
        </div>
      </header>

      {/* hero */}
      <section className="relative overflow-hidden bg-gradient-to-b from-indigo-50 via-white to-white">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-16 lg:grid-cols-2 lg:py-24">
          <div>
            <span className="inline-block rounded-full bg-indigo-100 px-3.5 py-1 text-xs font-semibold text-indigo-700">✦ Powered by a private local AI</span>
            <h1 className="mt-5 text-4xl font-extrabold leading-tight tracking-tight text-slate-900 sm:text-5xl">Land your dream job with <span className="bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">smart tracking</span> and AI interview prep.</h1>
            <p className="mt-5 max-w-xl text-lg text-slate-600">Discover jobs, apply in one click, manage every application on a Kanban board and practise interviews with an AI coach and real interviewers.</p>
            <div className="mt-8 flex flex-wrap gap-3">{cta}<a href="#features" className="btn-ghost !px-6 !py-3">See features</a></div>
            <div className="mt-8 flex gap-8 text-sm text-slate-500">
              <div><b className="block text-2xl text-slate-900">5</b>pipeline stages</div><div><b className="block text-2xl text-slate-900">5</b>interview modes</div><div><b className="block text-2xl text-slate-900">3</b>user roles</div>
            </div>
          </div>
          {/* product preview */}
          <div className="relative">
            <div className="absolute -inset-4 rounded-[2rem] bg-gradient-to-tr from-indigo-200 to-violet-200 opacity-50 blur-2xl" />
            <div className="relative rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl">
              <div className="mb-3 flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-rose-400" /><i className="h-2.5 w-2.5 rounded-full bg-amber-400" /><i className="h-2.5 w-2.5 rounded-full bg-emerald-400" /><span className="ml-3 text-xs text-slate-400">Placement Tracker</span></div>
              <div className="grid grid-cols-4 gap-2">
                {COLS.map(([name, dot, cards]) => (
                  <div key={name} className="rounded-xl bg-slate-100 p-2">
                    <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold"><i className={`h-2 w-2 rounded-full ${dot}`} />{name}</div>
                    {cards.map(c => <div key={c} className="mb-1.5 rounded-lg bg-white p-2 text-[10px] font-medium shadow-sm">{c}</div>)}
                  </div>
                ))}
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                {[['12', 'Applications'], ['2', 'Offers'], ['8.4', 'Interview score']].map(([n, l]) => <div key={l} className="rounded-xl border border-slate-200 p-2.5"><b className="text-lg text-indigo-600">{n}</b><div className="text-[10px] text-slate-500">{l}</div></div>)}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* features */}
      <section id="features" className="mx-auto max-w-6xl px-5 py-20">
        <div className="mx-auto max-w-2xl text-center"><h2 className="text-3xl font-bold text-slate-900">Everything for placement season</h2><p className="mt-3 text-slate-500">One platform to find opportunities, stay organised and get interview-ready.</p></div>
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map(([icon, title, text]) => (
            <div key={title} className="card p-6 transition hover:-translate-y-1 hover:shadow-lg">
              <div className="grid h-11 w-11 place-items-center rounded-xl bg-indigo-50 text-xl">{icon}</div>
              <h3 className="mt-4 font-semibold text-slate-900">{title}</h3><p className="mt-2 text-sm leading-relaxed text-slate-500">{text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* how it works */}
      <section id="how" className="bg-slate-50 py-20">
        <div className="mx-auto max-w-6xl px-5">
          <h2 className="text-center text-3xl font-bold text-slate-900">How it works</h2>
          <div className="mt-12 grid gap-8 md:grid-cols-3">
            {STEPS.map(([n, t, d]) => (
              <div key={n} className="text-center"><div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-gradient-to-br from-indigo-600 to-violet-600 text-xl font-bold text-white">{n}</div><h3 className="mt-4 font-semibold">{t}</h3><p className="mt-2 text-sm text-slate-500">{d}</p></div>
            ))}
          </div>
        </div>
      </section>

      {/* roles */}
      <section id="roles" className="mx-auto max-w-6xl px-5 py-20">
        <h2 className="text-center text-3xl font-bold text-slate-900">Built for everyone in the hiring loop</h2>
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {[['🎓', 'Students', 'Browse jobs, apply, track progress and practise with AI.', 'user', ['Jobs board and one-click apply', 'Kanban tracker and reminders', 'AI mock interviews and resume builder']],
            ['🏢', 'Recruiters', 'Create a company page, post jobs and hire.', 'recruiter', ['Company profile shown to students', 'Review applicant profiles and cover notes', 'Shortlist and notify candidates instantly']],
            ['🎤', 'Interviewers', 'Earn by taking paid 1:1 mock interviews.', 'interviewer', ['Set your own charge and availability', 'Live video calls with students', 'Build a rating and earn per session']]].map(([icon, t, d, role, pts]) => (
            <div key={t} className="card flex flex-col p-7">
              <div className="text-3xl">{icon}</div><h3 className="mt-3 text-xl font-bold">{t}</h3><p className="mt-1 text-sm text-slate-500">{d}</p>
              <ul className="mt-4 flex-1 space-y-2 text-sm text-slate-600">{pts.map(p => <li key={p} className="flex gap-2"><span className="text-emerald-500">✓</span>{p}</li>)}</ul>
              <Link to={`/login?mode=register&role=${role}`} className="btn-ghost mt-6">Join as {t.slice(0, -1).toLowerCase()}</Link>
            </div>
          ))}
        </div>
      </section>

      {/* cta */}
      <section className="px-5 pb-20">
        <div className="mx-auto max-w-5xl rounded-3xl bg-gradient-to-br from-indigo-600 to-violet-700 px-6 py-14 text-center text-white">
          <h2 className="text-3xl font-bold">Ready to get hired?</h2>
          <p className="mx-auto mt-3 max-w-lg text-indigo-100">Join NextHire AI and turn placement season into a plan.</p>
          <div className="mt-7 flex justify-center">{user ? <Link to={homeFor(user.role)} className="btn bg-white !px-6 !py-3 text-indigo-700 hover:bg-indigo-50">Go to dashboard</Link> : <Link to="/login?mode=register" className="btn bg-white !px-6 !py-3 text-indigo-700 hover:bg-indigo-50">Create free account</Link>}</div>
        </div>
      </section>

      <footer className="border-t border-slate-100 py-8 text-center text-sm text-slate-400">© {new Date().getFullYear()} NextHire AI · Placement Tracker with AI Interview Assistant</footer>
    </div>
  );
}
