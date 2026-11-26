import { useEffect, useState } from 'react';
import api from '../api';
import { PageHeader, useToast } from '../components/ui';

export default function Resume() {
  const toast = useToast();
  const [f, setF] = useState({ jobDescription: '', selfDescription: '' });
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [pdfUrl, setPdfUrl] = useState(null);
  useEffect(() => () => pdfUrl && URL.revokeObjectURL(pdfUrl), [pdfUrl]);

  const submit = async e => {
    e.preventDefault(); setBusy(true);
    const fd = new FormData();
    Object.entries(f).forEach(([k, v]) => fd.append(k, v));
    if (file) fd.append('resume', file);
    try {
      const { data } = await api.post('/interview/resume', fd, { responseType: 'blob' });
      setPdfUrl(URL.createObjectURL(data)); toast('Resume generated', 'success');
    } catch (err) {
      let msg = err.message;
      try { msg = JSON.parse(await err.response.data.text()).message; } catch { /* keep default */ }
      toast(msg, 'error');
    }
    setBusy(false);
  };

  return (
    <>
      <PageHeader title="ATS Resume Generator" subtitle="Tailor your resume to a specific job and download it as a PDF." />
      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={submit} className="card h-fit p-6">
          <label className="label !mt-0">Job description *</label><textarea className="input min-h-[160px]" required value={f.jobDescription} onChange={e => setF({ ...f, jobDescription: e.target.value })} />
          <label className="label">Current resume (PDF)</label><input className="input" type="file" accept="application/pdf" onChange={e => setFile(e.target.files[0])} />
          <label className="label">...or describe your background</label><textarea className="input min-h-[100px]" value={f.selfDescription} onChange={e => setF({ ...f, selfDescription: e.target.value })} />
          <button className="btn-primary mt-5" disabled={busy}>{busy ? 'Generating PDF...' : '📄 Generate resume'}</button>
        </form>
        <div className="card flex min-h-[420px] flex-col overflow-hidden">
          {pdfUrl ? (
            <>
              <div className="flex items-center justify-between border-b border-slate-200 p-3"><b className="text-sm">Preview</b><a className="btn-primary !py-1.5" href={pdfUrl} download="ATS-Resume.pdf">⬇ Download PDF</a></div>
              <iframe title="resume" src={pdfUrl} className="min-h-[560px] flex-1" />
            </>
          ) : <div className="m-auto text-sm text-slate-400">Your tailored resume will appear here.</div>}
        </div>
      </div>
    </>
  );
}
