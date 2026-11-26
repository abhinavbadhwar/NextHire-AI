const crypto = require('crypto');
const User = require('../models/User');
const Slot = require('../models/Slot');
const Booking = require('../models/Booking');
const notify = require('../utils/notify');
const recomputeRating = require('../utils/rating');
const { httpError } = require('../utils/status');

const FEE_RATE = 0.1; // platform keeps 10%
const io = req => req.app.get('io');
const when = d => new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

// ---------- browsing experts (students) ----------
exports.interviewers = async (req, res) => {
  const { q = '', skill = '', sort = 'rating' } = req.query;
  let list = await User.find({ role: 'interviewer' }).select('name profile').lean();
  const slots = await Slot.aggregate([{ $match: { status: 'open', start: { $gt: new Date() } } }, { $group: { _id: '$interviewer', openSlots: { $sum: 1 }, nextSlot: { $min: '$start' } } }]);
  list = list.map(u => ({ ...u, openSlots: slots.find(s => String(s._id) === String(u._id))?.openSlots || 0, nextSlot: slots.find(s => String(s._id) === String(u._id))?.nextSlot || null }));
  const has = (arr = [], t) => arr.some(x => x.toLowerCase().includes(t.toLowerCase()));
  if (q) list = list.filter(u => `${u.name} ${u.profile?.headline} ${u.profile?.currentCompany}`.toLowerCase().includes(q.toLowerCase()) || has(u.profile?.expertise, q));
  if (skill) list = list.filter(u => has(u.profile?.expertise, skill));
  const p = u => u.profile || {};
  const sorters = { rating: (a, b) => p(b).ratingAvg - p(a).ratingAvg || p(b).ratingCount - p(a).ratingCount, price: (a, b) => (p(a).rate || 0) - (p(b).rate || 0), experience: (a, b) => (p(b).experienceYears || 0) - (p(a).experienceYears || 0) };
  res.json(list.sort(sorters[sort] || sorters.rating));
};

exports.interviewer = async (req, res) => {
  const interviewer = await User.findOne({ _id: req.params.id, role: 'interviewer' }).select('name profile').lean();
  if (!interviewer) throw httpError(404, 'Interviewer not found.');
  const reviews = await Booking.find({ interviewer: interviewer._id, 'review.rating': { $exists: true } }).populate('student', 'name').sort({ 'review.createdAt': -1 }).limit(20).select('review student topic');
  const slots = await Slot.find({ interviewer: interviewer._id, status: 'open', start: { $gt: new Date() } }).sort({ start: 1 }).limit(40);
  res.json({ interviewer, reviews, slots });
};

// ---------- availability (interviewers) ----------
exports.mySlots = async (req, res) =>
  res.json(await Slot.find({ interviewer: req.user._id, start: { $gt: new Date(Date.now() - 86400000) } }).sort({ start: 1 }));

exports.addSlots = async (req, res) => {
  const rate = req.user.profile?.rate;
  if (!rate) throw httpError(400, 'Set your session rate in your profile before adding slots.');
  const duration = [30, 45, 60].includes(Number(req.body.duration)) ? Number(req.body.duration) : 30;
  const starts = (req.body.starts || [req.body.start]).map(s => new Date(s)).filter(d => !isNaN(d) && d > new Date());
  if (!starts.length) throw httpError(400, 'Choose a date and time in the future.');
  const price = Math.round((rate * duration) / 30);
  let added = 0;
  for (const start of starts) { try { await Slot.create({ interviewer: req.user._id, start, duration, price }); added++; } catch { /* duplicate slot, skip */ } }
  if (!added) throw httpError(409, 'You already have slots at those times.');
  res.status(201).json({ added });
};

exports.removeSlot = async (req, res) => {
  const r = await Slot.deleteOne({ _id: req.params.id, interviewer: req.user._id, status: 'open' });
  if (!r.deletedCount) throw httpError(400, 'Only open slots can be removed.');
  res.json({ message: 'Removed' });
};

// ---------- bookings ----------
exports.create = async (req, res) => {
  const { slotId, topic = 'Technical', note = '', method = 'UPI' } = req.body;
  // atomic: only one student can grab an open slot
  const slot = await Slot.findOneAndUpdate({ _id: slotId, status: 'open', start: { $gt: new Date() } }, { status: 'booked' }, { new: true });
  if (!slot) throw httpError(409, 'Sorry, this slot was just taken or has passed.');
  let booking;
  try {
    const fee = Math.round(slot.price * FEE_RATE);
    booking = await Booking.create({
      student: req.user._id, interviewer: slot.interviewer, slot: slot._id, start: slot.start, duration: slot.duration, topic, note,
      price: slot.price, fee, earning: slot.price - fee, roomId: crypto.randomUUID(), paymentMethod: method, // demo payment: no real money moves
      paymentRef: 'PAY' + crypto.randomBytes(5).toString('hex').toUpperCase()
    });
  } catch (e) { await Slot.updateOne({ _id: slot._id }, { status: 'open' }); throw e; }
  await notify(io(req), slot.interviewer, `${req.user.name} booked a ${topic} interview on ${when(slot.start)}`, '/interviewer');
  res.status(201).json(booking);
};

exports.mine = async (req, res) =>
  res.json(await Booking.find({ $or: [{ student: req.user._id }, { interviewer: req.user._id }] })
    .populate('student', 'name profile.college profile.degree profile.skills').populate('interviewer', 'name profile.headline profile.qualification profile.currentCompany')
    .sort({ start: -1 }));

const mine = async (req, role) => {
  const b = await Booking.findOne({ _id: req.params.id, [role]: req.user._id });
  if (!b) throw httpError(404, 'Booking not found.');
  return b;
};

exports.cancel = async (req, res) => {
  const b = await Booking.findOne({ _id: req.params.id, $or: [{ student: req.user._id }, { interviewer: req.user._id }] });
  if (!b) throw httpError(404, 'Booking not found.');
  if (b.status !== 'confirmed') throw httpError(400, 'Only upcoming sessions can be cancelled.');
  const byStudent = b.student.equals(req.user._id);
  b.status = 'cancelled'; b.paymentStatus = 'refunded'; await b.save();
  if (byStudent && b.start > new Date()) await Slot.updateOne({ _id: b.slot }, { status: 'open' }); else await Slot.deleteOne({ _id: b.slot });
  await notify(io(req), byStudent ? b.interviewer : b.student, `${req.user.name} cancelled the ${b.topic} interview on ${when(b.start)}. Payment refunded.`, byStudent ? '/interviewer' : '/sessions');
  res.json(b);
};

exports.complete = async (req, res) => {
  const b = await mine(req, 'interviewer');
  if (b.status !== 'confirmed') throw httpError(400, 'This session is not active.');
  const f = req.body || {}, score = v => Math.max(1, Math.min(5, Number(v) || 0));
  if (![f.technical, f.communication, f.problemSolving].every(v => score(v) >= 1)) throw httpError(400, 'Please rate all three skills (1-5).');
  b.feedback = { technical: score(f.technical), communication: score(f.communication), problemSolving: score(f.problemSolving), strengths: f.strengths || '', improvements: f.improvements || '', recommendation: f.recommendation || 'Needs practice' };
  b.status = 'completed'; b.completedAt = new Date(); await b.save();
  await notify(io(req), b.student, `Your ${b.topic} interview feedback is ready. Please rate your interviewer.`, '/sessions');
  res.json(b);
};

exports.review = async (req, res) => {
  const b = await mine(req, 'student');
  const rating = Number(req.body.rating);
  if (b.status !== 'completed') throw httpError(400, 'You can review a session after it is completed.');
  if (b.review?.rating) throw httpError(409, 'You already reviewed this session.');
  if (!(rating >= 1 && rating <= 5)) throw httpError(400, 'Rating must be between 1 and 5.');
  b.review = { rating, comment: (req.body.comment || '').slice(0, 600), createdAt: new Date() }; await b.save();
  await recomputeRating(b.interviewer);
  await notify(io(req), b.interviewer, `${req.user.name} rated you ${rating}/5`, '/interviewer');
  res.json(b);
};

exports.earnings = async (req, res) => {
  const all = await Booking.find({ interviewer: req.user._id }).select('status earning');
  const sum = st => all.filter(b => b.status === st).reduce((a, b) => a + (b.earning || 0), 0);
  res.json({ earned: sum('completed'), upcoming: sum('confirmed'), completed: all.filter(b => b.status === 'completed').length, confirmed: all.filter(b => b.status === 'confirmed').length });
};
