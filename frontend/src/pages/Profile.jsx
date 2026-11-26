import { useState } from 'react';
import api, { errMsg } from '../api';
import { useAuth } from '../context/AuthContext';
import { Avatar, inr, PageHeader, Stars, useToast } from '../components/ui';

export default function Profile() {
  const { user, updateUser } = useAuth();
  const toast = useToast();
  const p = user.profile || {};
  const join = a => (a || []).join(', ');
  const [f, setF] = useState({
    name: user.name, phone: p.phone || '', about: p.about || '', college: p.college || '', degree: p.degree || '', gradYear: p.gradYear || '', skills: join(p.skills),
    github: p.github || '', linkedin: p.linkedin || '', resumeLink: p.resumeLink || '', headline: p.headline || '', qualification: p.qualification || '',
    currentCompany: p.currentCompany || '', experienceYears: p.experienceYears ?? '', expertise: join(p.expertise), languages: join(p.languages), rate: p.rate ?? ''
  });
  const [busy, setBusy] = useState(false);
  const set = k => e => setF({ ...f, [k]: e.target.value });
  const isIv = user.role === 'interviewer', isStudent = ['user', 'admin'].includes(user.role);

  const save = async e => {
    e.preventDefault(); setBusy(true);
    try { const { data } = await api.put('/profile', f); updateUser(data.user); toast('Profile saved', 'success'); }
    catch (err) { toast(errMsg(err), 'error'); }
    setBusy(false);
  };
  const Field = ({ label, k, ph, type = 'text', span }) => <div className={span ? 'sm:col-span-2' : ''}><label className="label">{label}</label><input className="input" type={type} placeholder={ph} value={f[k]} onChange={set(k)} /></div>;

  return (
    <>
      <PageHeader title="My profile" subtitle={isIv ? 'Your profile is what students see before booking you. Make it count.' : isStudent ? 'A complete profile gives you better job matches and helps recruiters.' : 'Your account details.'} />
      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        <div className="card h-fit p-6 text-center">
          <div className="flex justify-center"><Avatar name={user.name} size={80} /></div>
          <div className="mt-3 text-lg font-bold">{user.name}</div><div className="text-sm text-slate-500">{user.email}</div>
          <span className="mt-2 inline-block rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold capitalize text-indigo-700">{user.role}</span>
          {isIv && <div className="mt-4 border-t border-slate-100 pt-4"><Stars value={p.ratingAvg} count={p.ratingCount} />{p.rate ? <div className="mt-2 text-sm text-slate-500">{inr(p.rate)} per 30 min</div> : null}</div>}
        </div>

        <form onSubmit={save} className="card p-6">
          <div className="grid gap-x-4 sm:grid-cols-2">
            <Field label="Full name" k="name" /><Field label="Phone" k="phone" ph="+91 ..." />
            {isStudent && <>
              <Field label="College / university" k="college" /><Field label="Degree / branch" k="degree" ph="B.E. Computer Science" />
              <Field label="Graduation year" k="gradYear" type="number" /><Field label="Skills (comma separated)" k="skills" ph="React, Node.js, SQL" />
              <Field label="GitHub" k="github" ph="https://github.com/..." /><Field label="LinkedIn" k="linkedin" ph="https://linkedin.com/in/..." />
              <Field label="Resume link" k="resumeLink" ph="Google Drive / portfolio link" span />
            </>}
            {isIv && <>
              <Field label="Headline *" k="headline" ph="Senior SDE at Amazon" /><Field label="Current company" k="currentCompany" />
              <Field label="Qualification" k="qualification" ph="B.Tech CSE, IIT Delhi" /><Field label="Years of experience" k="experienceYears" type="number" />
              <Field label="Expertise (comma separated) *" k="expertise" ph="DSA, System Design, HR" /><Field label="Languages" k="languages" ph="English, Hindi" />
              <div className="sm:col-span-2">
                <Field label="Your charge: ₹ per 30-minute session *" k="rate" type="number" ph="e.g. 300" />
                {Number(f.rate) > 0 && <p className="mt-2 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">30 min = {inr(f.rate)} · 45 min = {inr(Math.round(f.rate * 1.5))} · 60 min = {inr(f.rate * 2)}. The platform keeps 10%, so a 30-minute session earns you {inr(Math.round(f.rate * 0.9))}.</p>}
              </div>
            </>}
          </div>
          <label className="label">{isIv ? 'About you (students read this before booking)' : 'About'}</label>
          <textarea className="input min-h-[110px]" value={f.about} onChange={set('about')} />
          <button className="btn-primary mt-6" disabled={busy}>{busy ? 'Saving...' : 'Save profile'}</button>
        </form>
      </div>
    </>
  );
}
