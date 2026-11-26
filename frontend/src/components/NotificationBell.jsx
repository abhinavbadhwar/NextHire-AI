import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';
import { connectSocket } from '../socket';

const ago = d => {
  const m = Math.round((Date.now() - new Date(d)) / 60000);
  return m < 1 ? 'just now' : m < 60 ? `${m}m ago` : m < 1440 ? `${Math.round(m / 60)}h ago` : `${Math.round(m / 1440)}d ago`;
};

export default function NotificationBell() {
  const nav = useNavigate();
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);

  const load = useCallback(async () => { try { const { data } = await api.get('/notifications'); setItems(data.items); setUnread(data.unread); } catch { /* ignore */ } }, []);
  useEffect(() => { load(); const s = connectSocket(); s.on('notify', load); return () => s.off('notify', load); }, [load]);

  const toggle = async () => {
    setOpen(!open);
    if (!open && unread) { await api.post('/notifications/read'); setUnread(0); }
  };

  return (
    <div className="relative">
      <button onClick={toggle} className="relative grid h-10 w-10 place-items-center rounded-xl border border-slate-200 bg-white text-lg hover:bg-slate-50" title="Notifications">
        🔔{unread > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-[20px] place-items-center rounded-full bg-rose-500 px-1 text-[11px] font-bold text-white">{unread}</span>}
      </button>
      {open && (
        <>
          <button className="fixed inset-0 z-40 cursor-default" onClick={() => setOpen(false)} aria-label="close" />
          <div className="card absolute right-0 z-50 mt-2 max-h-96 w-80 overflow-y-auto shadow-xl">
            <div className="border-b border-slate-100 px-4 py-3 text-sm font-bold">Notifications</div>
            {!items.length ? <div className="p-6 text-center text-sm text-slate-400">You are all caught up.</div> : items.map(n => (
              <button key={n._id} onClick={() => { setOpen(false); n.link && nav(n.link); }} className={`block w-full border-b border-slate-50 px-4 py-3 text-left hover:bg-slate-50 ${n.read ? '' : 'bg-indigo-50/50'}`}>
                <div className="text-sm text-slate-700">{n.message}</div><div className="mt-0.5 text-xs text-slate-400">{ago(n.createdAt)}</div>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
