const Job = require('../models/Job');
const JobApplication = require('../models/JobApplication');
const Application = require('../models/Application');
const Company = require('../models/Company');
const User = require('../models/User');
const notify = require('../utils/notify');
const { httpError } = require('../utils/status');

const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const io = req => req.app.get('io');
// recruiter-side status -> student's Kanban column
const TRACKER = { Applied: 'Applied', Shortlisted: 'OA', Interview: 'Interview', Offered: 'Offer', Rejected: 'Rejected' };
const skillsOf = v => (Array.isArray(v) ? v : String(v || '').split(',')).map(x => String(x).trim()).filter(Boolean);
const stillOpen = d => !d || new Date(d).getTime() + 86400000 > Date.now(); // deadline day counts as open

// ---------- students ----------
exports.list = async (req, res) => {
  const { q, type, mode } = req.query;
  const f = { status: 'open' };
  if (type) f.type = type;
  if (mode) f.mode = mode;
  if (q) { const r = new RegExp(esc(q), 'i'); f.$or = [{ title: r }, { company: r }, { skills: r }, { location: r }]; }
  const jobs = (await Job.find(f).sort({ createdAt: -1 }).populate('recruiter', 'name').populate('companyRef', 'name industry size website location about').lean()).filter(j => stillOpen(j.deadline));
  const mine = await JobApplication.find({ applicant: req.user._id }).select('job status');
  const map = Object.fromEntries(mine.map(a => [String(a.job), a.status]));
  const saved = new Set((req.user.savedJobs || []).map(String));
  res.json(jobs.map(j => ({ ...j, applied: map[String(j._id)] || null, saved: saved.has(String(j._id)) })));
};

exports.toggleSave = async (req, res) => {
  const has = (req.user.savedJobs || []).some(id => id.equals(req.params.id));
  await User.updateOne({ _id: req.user._id }, has ? { $pull: { savedJobs: req.params.id } } : { $addToSet: { savedJobs: req.params.id } });
  res.json({ saved: !has });
};

exports.apply = async (req, res) => {
  const job = await Job.findById(req.params.id);
  if (!job || job.status !== 'open' || !stillOpen(job.deadline)) throw httpError(404, 'This job is no longer open.');
  if (await JobApplication.exists({ job: job._id, applicant: req.user._id })) throw httpError(409, 'You have already applied to this job.');
  const order = await Application.countDocuments({ user: req.user._id, status: 'Applied' });
  const tracker = await Application.create({ user: req.user._id, company: job.company, role: job.title, status: 'Applied', location: job.location, salary: job.salary, notes: 'Applied through NextHire jobs board', order });
  const appl = await JobApplication.create({ job: job._id, applicant: req.user._id, coverNote: req.body.coverNote || '', resumeLink: req.body.resumeLink || '', trackerApp: tracker._id });
  await notify(io(req), job.recruiter, `${req.user.name} applied for ${job.title}`, '/recruiter');
  res.status(201).json(appl);
};

exports.myApplications = async (req, res) =>
  res.json(await JobApplication.find({ applicant: req.user._id }).populate('job', 'title company location type mode').sort({ createdAt: -1 }));

// ---------- recruiters ----------
exports.create = async (req, res) => {
  const { title, description } = req.body;
  const company = await Company.findOne({ owner: req.user._id });
  if (!company) throw httpError(400, 'Create your company profile first, then post jobs under it.');
  if (!title || !description || description.length < 20) throw httpError(400, 'Title and a description (20+ characters) are required.');
  const job = await Job.create({
    recruiter: req.user._id, companyRef: company._id, company: company.name, title, description, location: req.body.location || company.location,
    type: req.body.type, mode: req.body.mode, salary: req.body.salary, skills: skillsOf(req.body.skills), deadline: req.body.deadline || undefined
  });
  io(req).to('students').emit('jobs:new', { message: `New job: ${job.title} at ${company.name}` }); // live push to every online student
  res.status(201).json(job);
};

exports.mine = async (req, res) => {
  const jobs = await Job.find({ recruiter: req.user._id }).sort({ createdAt: -1 }).lean();
  const counts = await JobApplication.aggregate([
    { $match: { job: { $in: jobs.map(j => j._id) } } },
    { $group: { _id: '$job', total: { $sum: 1 }, shortlisted: { $sum: { $cond: [{ $eq: ['$status', 'Shortlisted'] }, 1, 0] } } } }
  ]);
  res.json(jobs.map(j => { const c = counts.find(x => String(x._id) === String(j._id)); return { ...j, applicants: c?.total || 0, shortlisted: c?.shortlisted || 0 }; }));
};

exports.stats = async (req, res) => {
  const jobs = await Job.find({ recruiter: req.user._id }).select('title').lean();
  const grouped = await JobApplication.aggregate([{ $match: { job: { $in: jobs.map(j => j._id) } } }, { $group: { _id: { job: '$job', status: '$status' }, n: { $sum: 1 } } }]);
  const statuses = ['Applied', 'Shortlisted', 'Interview', 'Offered', 'Rejected'];
  res.json({
    byStatus: statuses.map(s => ({ name: s, value: grouped.filter(g => g._id.status === s).reduce((a, g) => a + g.n, 0) })),
    perJob: jobs.map(j => ({ name: j.title.length > 18 ? j.title.slice(0, 17) + '…' : j.title, applicants: grouped.filter(g => String(g._id.job) === String(j._id)).reduce((a, g) => a + g.n, 0) }))
  });
};

const ownJob = async req => {
  const job = await Job.findOne({ _id: req.params.id, recruiter: req.user._id });
  if (!job) throw httpError(404, 'Job not found.');
  return job;
};

exports.update = async (req, res) => {
  const job = await ownJob(req);
  ['title', 'location', 'type', 'mode', 'salary', 'description', 'deadline', 'status'].forEach(k => { if (req.body[k] !== undefined) job[k] = req.body[k] || undefined; });
  if (req.body.skills !== undefined) job.skills = skillsOf(req.body.skills);
  res.json(await job.save());
};

exports.remove = async (req, res) => {
  const job = await ownJob(req);
  await JobApplication.deleteMany({ job: job._id });
  await job.deleteOne();
  res.json({ message: 'Deleted' });
};

exports.applicants = async (req, res) => {
  const job = await ownJob(req);
  res.json(await JobApplication.find({ job: job._id }).populate('applicant', 'name email profile').sort({ createdAt: -1 }));
};

exports.setStatus = async (req, res) => {
  const { status } = req.body;
  if (!TRACKER[status]) throw httpError(400, 'Invalid status.');
  const appl = await JobApplication.findById(req.params.id).populate('job');
  if (!appl || !appl.job.recruiter.equals(req.user._id)) throw httpError(404, 'Application not found.');
  appl.status = status; await appl.save();
  const tracker = appl.trackerApp && await Application.findById(appl.trackerApp);
  if (tracker) {
    tracker.status = TRACKER[status];
    tracker.order = await Application.countDocuments({ user: tracker.user, status: tracker.status });
    await tracker.save();
  }
  await notify(io(req), appl.applicant, `${appl.job.company}: your application for ${appl.job.title} is now "${status}"`, '/jobs');
  res.json(appl);
};
