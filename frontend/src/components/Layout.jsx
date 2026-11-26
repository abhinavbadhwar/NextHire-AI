import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { connectSocket } from '../socket';
import { Avatar, useToast } from './ui';
import NotificationBell from './NotificationBell';

const ST = ['user', 'admin'], ALL = ['user', 'admin', 'recruiter', 'interviewer'];
const NAV = [
  { section: 'Overview', items: [{ to: '/dashboard', label: 'Dashboard', icon: '▦', roles: ST }] },
  { section: 'Career', items: [
    { to: '/jobs', label: 'Jobs Board', icon: '💼', roles: ST }, { to: '/tracker', label: 'Placement Tracker', icon: '◫', roles: ST }, { to: '/reminders', label: 'Reminders', icon: '⏰', roles: ST }] },
  { section: 'AI interview prep', items: [
    { to: '/strategy', label: 'Interview Strategy', icon: '✦', roles: ST }, { to: '/mock', label: 'Mock Interview', icon: '🎙', roles: ST }, { to: '/practice', label: 'Question Bank', icon: '❓', roles: ST },
    { to: '/history', label: 'Interview History', icon: '📈', roles: ST }, { to: '/resume', label: 'ATS Resume', icon: '📄', roles: ST }] },
  { section: 'Expert interviews', items: [
    { to: '/experts', label: 'Find an expert', icon: '⭐', roles: ST }, { to: '/sessions', label: 'My sessions', icon: '📅', roles: ST }] },
  { section: 'Workspace', items: [
    { to: '/recruiter', label: 'Recruiter Hub', icon: '🏢', roles: ['recruiter', 'admin'] }, { to: '/interviewer', label: 'Interviewer Hub', icon: '🎤', roles: ['interviewer'] }] },
  { section: 'Account', items: [{ to: '/profile', label: 'My profile', icon: '👤', roles: ALL }] }
];

function SideNav({ user, onLogout }) {
  return (
    <div className="flex h-full flex-col">
      <div className="mb-6 flex items-center gap-3 px-2 pt-1">
        <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 font-bold text-white">N</div>
        <div><div className="font-bold leading-tight">NextHire AI</div><div className="text-[11px] capitalize text-slate-400">{user.role} account</div></div>
      </div>
      <nav className="flex-1 space-y-5 overflow-y-auto pr-1">
        {NAV.map(sec => {
          const items = sec.items.filter(i => i.roles.includes(user.role));
          return items.length ? (
            <div key={sec.section}>
              <div className="mb-1.5 px-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">{sec.section}</div>
              {items.map(n => (
                <NavLink key={n.to} to={n.to} end className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition ${isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100'}`}>
                  <span className="w-5 text-center">{n.icon}</span>{n.label}
                </NavLink>
              ))}
            </div>
          ) : null;
        })}
      </nav>
      <div className="mt-4 flex items-center gap-3 rounded-xl border border-slate-200 p-3">
        <Avatar name={user.name} size={36} />
        <div className="min-w-0 flex-1"><div className="truncate text-sm font-semibold">{user.name}</div><button onClick={onLogout} className="text-xs font-semibold text-rose-600 hover:underline">Log out</button></div>
      </div>
    </div>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const loc = useLocation();
  const [drawer, setDrawer] = useState(false);
  useEffect(() => setDrawer(false), [loc.pathname]);

  useEffect(() => {
    const s = connectSocket();
    const onNotify = n => toast(n.message, 'info');
    s.on('notify', onNotify); s.on('jobs:new', onNotify);
    return () => { s.off('notify', onNotify); s.off('jobs:new', onNotify); };
  }, [toast]);

  const onLogout = async () => { await logout(); nav('/'); };

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-slate-200 bg-white p-4 lg:block"><SideNav user={user} onLogout={onLogout} /></aside>
      {drawer && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button className="absolute inset-0 bg-slate-900/40" onClick={() => setDrawer(false)} aria-label="close menu" />
          <aside className="absolute left-0 top-0 h-full w-72 bg-white p-4 shadow-2xl"><SideNav user={user} onLogout={onLogout} /></aside>
        </div>
      )}
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-slate-200 bg-white/85 px-4 py-3 backdrop-blur md:px-8">
          <button className="grid h-10 w-10 place-items-center rounded-xl border border-slate-200 text-lg lg:hidden" onClick={() => setDrawer(true)}>☰</button>
          <div className="flex-1" />
          <NotificationBell />
          <button onClick={() => nav('/profile')} className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white py-1 pl-1 pr-3 hover:bg-slate-50">
            <Avatar name={user.name} size={32} /><span className="hidden text-sm font-semibold sm:block">{user.name.split(' ')[0]}</span>
          </button>
        </header>
        <main className="mx-auto max-w-7xl p-5 md:p-8"><Outlet /></main>
      </div>
    </div>
  );
}
