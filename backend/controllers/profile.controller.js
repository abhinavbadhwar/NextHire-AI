const Application = require('../models/Application');
const InterviewSession = require('../models/InterviewSession');
const JobApplication = require('../models/JobApplication');
const Job = require('../models/Job');
const Company = require('../models/Company');
const Slot = require('../models/Slot');
const Booking = require('../models/Booking');
const Notification = require('../models/Notification');

const LISTS = ['skills', 'expertise', 'languages'];
const NUMS = ['gradYear', 'experienceYears', 'rate'];
const STRS = ['phone', 'about', 'college', 'degree', 'github', 'linkedin', 'resumeLink', 'headline', 'qualification', 'currentCompany'];
const view = u => ({ id: u._id, name: u.name, email: u.email, role: u.role, profile: u.profile });

exports.get = (req, res) => res.json({ user: view(req.user) });

exports.update = async (req, res) => {
  const u = req.user;
  if (req.body.name?.trim()) u.name = req.body.name.trim();
  for (const k of STRS) if (req.body[k] !== undefined) u.profile[k] = String(req.body[k]).trim();
  for (const k of NUMS) if (req.body[k] !== undefined) u.profile[k] = req.body[k] === '' ? undefined : Number(req.body[k]);
  for (const k of LISTS) if (req.body[k] !== undefined) u.profile[k] = (Array.isArray(req.body[k]) ? req.body[k] : String(req.body[k]).split(',')).map(x => x.trim()).filter(Boolean);
  await u.save();
  res.json({ user: view(u) });
};

// Numbers that drive each role's "Getting started" checklist
exports.overview = async (req, res) => {
  const u = req.user, p = u.profile || {};
  if (u.role === 'recruiter') {
    const ids = (await Job.find({ recruiter: u._id }).select('_id')).map(j => j._id);
    return res.json({ company: !!(await Company.exists({ owner: u._id })), jobs: ids.length, applicants: await JobApplication.countDocuments({ job: { $in: ids } }) });
  }
  if (u.role === 'interviewer') {
    return res.json({
      profileDone: !!(p.headline && p.rate), slots: await Slot.countDocuments({ interviewer: u._id, status: 'open', start: { $gt: new Date() } }),
      completed: await Booking.countDocuments({ interviewer: u._id, status: 'completed' })
    });
  }
  const checks = [p.college, p.degree, p.gradYear, p.skills?.length, p.about, p.resumeLink, p.github || p.linkedin];
  res.json({
    profilePercent: Math.round((checks.filter(Boolean).length / checks.length) * 100),
    applications: await Application.countDocuments({ user: u._id }), jobApps: await JobApplication.countDocuments({ applicant: u._id }),
    mocks: await InterviewSession.countDocuments({ user: u._id, status: 'completed' }), bookings: await Booking.countDocuments({ student: u._id })
  });
};

exports.notifications = async (req, res) => {
  const items = await Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(30);
  res.json({ items, unread: await Notification.countDocuments({ user: req.user._id, read: false }) });
};
exports.readAll = async (req, res) => { await Notification.updateMany({ user: req.user._id, read: false }, { read: true }); res.json({ ok: true }); };
