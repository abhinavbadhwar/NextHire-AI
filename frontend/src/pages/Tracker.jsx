import { useCallback, useEffect, useState } from 'react';
import { closestCorners, DndContext, DragOverlay, PointerSensor, useDroppable, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import Papa from 'papaparse';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import api, { errMsg } from '../api';
import { fmtDate, Modal, PageHeader, STATUS_STYLE, STATUSES, useToast } from '../components/ui';

const EMPTY = { company: '', role: '', status: 'Applied', location: '', salary: '', link: '', appliedDate: new Date().toISOString().slice(0, 10), notes: '' };

function CardView({ app, onEdit, onDelete }) {
  return (
    <div className="cursor-grab rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm transition hover:shadow-md active:cursor-grabbing">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0"><div className="truncate font-semibold text-slate-900">{app.company}</div><div className="truncate text-sm text-slate-500">{app.role}</div></div>
        {onEdit && (
          <div className="flex shrink-0 gap-1">
            <button className="rounded-md px-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600" title="Edit" onClick={() => onEdit(app)}>✎</button>
            <button className="rounded-md px-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600" title="Delete" onClick={() => onDelete(app)}>🗑</button>
          </div>
        )}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
        {app.salary && <span>💰 {app.salary}</span>}{app.location && <span>📍 {app.location}</span>}<span>🗓 {fmtDate(app.appliedDate)}</span>
      </div>
    </div>
  );
}

function SortableCard({ app, disabled, ...rest }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: app._id, disabled });
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.35 : 1 }} {...attributes} {...listeners}>
      <CardView app={app} {...rest} />
    </div>
  );
}

function Column({ status, items, disabled, onEdit, onDelete }) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  return (
    <div className={`flex min-h-[320px] flex-col rounded-2xl border p-3 transition ${isOver ? 'border-indigo-300 bg-indigo-50/60' : 'border-slate-200 bg-slate-100/70'}`}>
      <div className="mb-3 flex items-center justify-between px-1">
        <div className="flex items-center gap-2 text-sm font-semibold"><span className={`h-2.5 w-2.5 rounded-full ${STATUS_STYLE[status].dot}`} />{status}</div>
        <span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-slate-500">{items.length}</span>
      </div>
      <div ref={setNodeRef} className="flex-1 space-y-2.5">
        <SortableContext items={items.map(a => a._id)} strategy={verticalListSortingStrategy}>
          {items.map(a => <SortableCard key={a._id} app={a} disabled={disabled} onEdit={onEdit} onDelete={onDelete} />)}
        </SortableContext>
        {!items.length && <div className="rounded-xl border border-dashed border-slate-300 py-8 text-center text-xs text-slate-400">Drop here</div>}
      </div>
    </div>
  );
}

export default function Tracker() {
  const toast = useToast();
  const [apps, setApps] = useState([]);
  const [filters, setFilters] = useState({ q: '', status: '', from: '', to: '', sort: '' });
  const [form, setForm] = useState(null); // null = closed
  const [activeId, setActiveId] = useState(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  const filtered = Object.values(filters).some(Boolean);

  const load = useCallback(async () => {
    const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v));
    try { setApps((await api.get('/applications', { params })).data); } catch (e) { toast(errMsg(e), 'error'); }
  }, [filters, toast]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);

  const byStatus = s => apps.filter(a => a.status === s);

  const onDragEnd = async ({ active, over }) => {
    setActiveId(null);
    if (!over || filtered) return;
    const app = apps.find(a => a._id === active.id);
    const overApp = apps.find(a => a._id === over.id);
    const status = STATUSES.includes(over.id) ? over.id : overApp?.status;
    if (!app || !status) return;
    const list = byStatus(status);
    const index = STATUSES.includes(over.id) ? list.filter(a => a._id !== app._id).length : list.findIndex(a => a._id === over.id);
    if (status === app.status && index === list.findIndex(a => a._id === app._id)) return;
    try { await api.patch(`/applications/${app._id}/move`, { status, index }); }
    catch (e) { toast(errMsg(e), 'error'); }
    load();
  };

  const save = async e => {
    e.preventDefault();
    try {
      if (form._id) await api.put(`/applications/${form._id}`, form); else await api.post('/applications', form);
      toast(form._id ? 'Application updated' : 'Application added', 'success');
      setForm(null); load();
    } catch (err) { toast(errMsg(err), 'error'); }
  };

  const remove = async app => {
    if (!confirm(`Delete ${app.company} - ${app.role}?`)) return;
    await api.delete(`/applications/${app._id}`); toast('Deleted'); load();
  };

  const rows = () => apps.map(a => ({ Company: a.company, Role: a.role, Status: a.status, Location: a.location, Salary: a.salary, Applied: fmtDate(a.appliedDate), Notes: a.notes }));
  const exportCSV = () => {
    const url = URL.createObjectURL(new Blob([Papa.unparse(rows())], { type: 'text/csv' }));
    Object.assign(document.createElement('a'), { href: url, download: 'applications.csv' }).click();
    URL.revokeObjectURL(url);
  };
  const exportPDF = () => {
    const doc = new jsPDF({ orientation: 'landscape' });
    doc.setFontSize(16); doc.text('NextHire AI - My Applications', 14, 16);
    const r = rows();
    autoTable(doc, { startY: 22, head: [Object.keys(r[0] || { Company: '' })], body: r.map(Object.values), headStyles: { fillColor: [79, 70, 229] } });
    doc.save('applications.pdf');
  };

  const setFilter = k => e => setFilters({ ...filters, [k]: e.target.value });
  const setF = k => e => setForm({ ...form, [k]: e.target.value });
  const active = apps.find(a => a._id === activeId);

  return (
    <>
      <PageHeader title="Placement Tracker" subtitle="Drag cards between stages as your applications progress.">
        <button className="btn-ghost" onClick={exportCSV} disabled={!apps.length}>⬇ CSV</button>
        <button className="btn-ghost" onClick={exportPDF} disabled={!apps.length}>⬇ PDF</button>
        <button className="btn-primary" onClick={() => setForm(EMPTY)}>+ Add application</button>
      </PageHeader>

      <div className="card mb-5 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
        <input className="input" placeholder="Search company or role" value={filters.q} onChange={setFilter('q')} />
        <select className="input" value={filters.status} onChange={setFilter('status')}><option value="">All statuses</option>{STATUSES.map(s => <option key={s}>{s}</option>)}</select>
        <input className="input" type="date" title="From" value={filters.from} onChange={setFilter('from')} />
        <input className="input" type="date" title="To" value={filters.to} onChange={setFilter('to')} />
        <select className="input" value={filters.sort} onChange={setFilter('sort')}><option value="">Board order</option><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="company">Company A-Z</option></select>
      </div>
      {filtered && <p className="mb-3 text-xs text-amber-600">Filters are active, so drag-and-drop is paused. Clear the filters to reorder cards.</p>}

      <DndContext sensors={sensors} collisionDetection={closestCorners} onDragStart={e => setActiveId(e.active.id)} onDragEnd={onDragEnd} onDragCancel={() => setActiveId(null)}>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          {STATUSES.map(s => <Column key={s} status={s} items={byStatus(s)} disabled={filtered} onEdit={a => setForm({ ...a, appliedDate: a.appliedDate?.slice(0, 10) })} onDelete={remove} />)}
        </div>
        <DragOverlay>{active ? <CardView app={active} /> : null}</DragOverlay>
      </DndContext>

      <Modal open={!!form} onClose={() => setForm(null)} title={form?._id ? 'Edit application' : 'Add application'}>
        {form && (
          <form onSubmit={save}>
            <div className="grid grid-cols-2 gap-x-3">
              <div><label className="label">Company *</label><input className="input" required value={form.company} onChange={setF('company')} /></div>
              <div><label className="label">Role *</label><input className="input" required value={form.role} onChange={setF('role')} /></div>
              <div><label className="label">Status</label><select className="input" value={form.status} onChange={setF('status')}>{STATUSES.map(s => <option key={s}>{s}</option>)}</select></div>
              <div><label className="label">Applied on</label><input className="input" type="date" value={form.appliedDate || ''} onChange={setF('appliedDate')} /></div>
              <div><label className="label">Salary / package</label><input className="input" placeholder="e.g. 12 LPA" value={form.salary} onChange={setF('salary')} /></div>
              <div><label className="label">Location</label><input className="input" value={form.location} onChange={setF('location')} /></div>
            </div>
            <label className="label">Job link</label><input className="input" value={form.link} onChange={setF('link')} />
            <label className="label">Notes</label><textarea className="input min-h-[80px]" value={form.notes} onChange={setF('notes')} />
            <div className="mt-5 flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setForm(null)}>Cancel</button><button className="btn-primary">{form._id ? 'Save changes' : 'Add'}</button></div>
          </form>
        )}
      </Modal>
    </>
  );
}
