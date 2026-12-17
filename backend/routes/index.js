const router = require('express').Router();
const multer = require('multer');
const { protect, allow } = require('../middleware/auth');
const { wrap } = require('../utils/status');
const auth = require('../controllers/auth.controller');
const apps = require('../controllers/application.controller');
const rem = require('../controllers/reminder.controller');
const stats = require('../controllers/analytics.controller');
const iv = require('../controllers/interview.controller');
const booking = require('../controllers/booking.controller');
const profile = require('../controllers/profile.controller');
const company = require('../controllers/company.controller');
const jobs = require('../controllers/job.controller');

const upload = multer({
  storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, f, cb) => f.mimetype === 'application/pdf' ? cb(null, true) : cb(Object.assign(new Error('Only PDF files are allowed.'), { status: 400 }))
});

// Auth
router.use(['/auth/register', '/auth/login', '/auth/verify', '/auth/forgot', '/auth/reset', '/auth/google', '/auth/apple'],
  require('express-rate-limit')({ windowMs: 15 * 60 * 1000, limit: 30, message: { message: 'Too many attempts. Try later.' } }));
for (const k of ['verify', 'forgot', 'reset', 'google', 'apple']) router.post(`/auth/${k}`, wrap(auth[k]));
router.post('/auth/register', wrap(auth.register));
router.post('/auth/login', wrap(auth.login));
router.post('/auth/logout', protect, wrap(auth.logout));
router.get('/auth/me', protect, auth.me);

// Everything below needs a logged-in user
router.use(protect);
const student = allow('user', 'admin');
const recruiter = allow('recruiter', 'admin');
const interviewer = allow('interviewer', 'admin');

// Tracker, reminders, analytics
router.get('/applications', student, wrap(apps.list));
router.post('/applications', student, wrap(apps.create));
router.put('/applications/:id', student, wrap(apps.update));
router.patch('/applications/:id/move', student, wrap(apps.move));
router.delete('/applications/:id', student, wrap(apps.remove));
router.get('/reminders', student, wrap(rem.list));
router.post('/reminders', student, wrap(rem.create));
router.patch('/reminders/:id/toggle', student, wrap(rem.toggle));
router.delete('/reminders/:id', student, wrap(rem.remove));
router.get('/analytics', student, wrap(stats.summary));

// AI interview suite
router.post('/interview/strategy', student, upload.single('resume'), wrap(iv.strategy));
router.get('/interview/reports', student, wrap(iv.reports));
router.delete('/interview/reports/:id', student, wrap(iv.removeReport));
router.post('/interview/mock/start', student, wrap(iv.startMock));
router.post('/interview/mock/:id/answer', student, wrap(iv.answer));
router.post('/interview/mock/:id/hint', student, wrap(iv.hint));
router.post('/interview/mock/:id/end', student, wrap(iv.endMock));
router.get('/interview/sessions', student, wrap(iv.sessions));
router.delete('/interview/sessions/:id', student, wrap(iv.removeSession));
router.post('/interview/practice', student, wrap(iv.practice));
router.post('/interview/resume', student, upload.single('resume'), wrap(iv.resume));

// Jobs board (note: fixed paths come before /:id paths)
router.get('/jobs', student, wrap(jobs.list));
router.get('/jobs/applications/mine', student, wrap(jobs.myApplications));
router.get('/jobs/mine', recruiter, wrap(jobs.mine));
router.get('/jobs/stats', recruiter, wrap(jobs.stats));
router.post('/jobs/:id/save', student, wrap(jobs.toggleSave));
router.patch('/jobs/applications/:id', recruiter, wrap(jobs.setStatus));
router.post('/jobs', recruiter, wrap(jobs.create));
router.put('/jobs/:id', recruiter, wrap(jobs.update));
router.delete('/jobs/:id', recruiter, wrap(jobs.remove));
router.get('/jobs/:id/applicants', recruiter, wrap(jobs.applicants));
router.post('/jobs/:id/apply', student, wrap(jobs.apply));

// Profile, overview, notifications (all roles)
router.get('/profile', profile.get);
router.put('/profile', wrap(profile.update));
router.get('/overview', wrap(profile.overview));
router.get('/notifications', wrap(profile.notifications));
router.post('/notifications/read', wrap(profile.readAll));

// Companies
router.get('/company/mine', recruiter, wrap(company.mine));
router.put('/company/mine', recruiter, wrap(company.save));
router.get('/companies', student, wrap(company.list));

// Expert interviews: browse, book, pay, feedback, reviews
router.get('/interviewers', student, wrap(booking.interviewers));
router.get('/interviewers/:id', student, wrap(booking.interviewer));
router.get('/slots/mine', interviewer, wrap(booking.mySlots));
router.post('/slots', interviewer, wrap(booking.addSlots));
router.delete('/slots/:id', interviewer, wrap(booking.removeSlot));
router.post('/bookings', student, wrap(booking.create));
router.get('/bookings/mine', wrap(booking.mine));
router.patch('/bookings/:id/cancel', wrap(booking.cancel));
router.post('/bookings/:id/complete', interviewer, wrap(booking.complete));
router.post('/bookings/:id/review', student, wrap(booking.review));
router.get('/earnings', interviewer, wrap(booking.earnings));

module.exports = router;
