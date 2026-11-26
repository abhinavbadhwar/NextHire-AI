const Application = require('../models/Application');
const Reminder = require('../models/Reminder');
const { STATUSES } = require('../utils/status');

exports.summary = async (req, res) => {
  const user = req.user._id;
  const grouped = await Application.aggregate([{ $match: { user } }, { $group: { _id: '$status', count: { $sum: 1 } } }]);
  const counts = Object.fromEntries(STATUSES.map(s => [s, grouped.find(g => g._id === s)?.count || 0]));
  const total = Object.values(counts).reduce((a, b) => a + b, 0);

  const funnel = [
    { stage: 'Applied', value: total },
    { stage: 'OA', value: counts.OA + counts.Interview + counts.Offer },
    { stage: 'Interview', value: counts.Interview + counts.Offer },
    { stage: 'Offer', value: counts.Offer }
  ];

  const start = new Date(); start.setDate(1); start.setHours(0, 0, 0, 0); start.setMonth(start.getMonth() - 5);
  const byMonth = await Application.aggregate([
    { $match: { user, appliedDate: { $gte: start } } },
    { $group: { _id: { y: { $year: '$appliedDate' }, m: { $month: '$appliedDate' } }, applications: { $sum: 1 }, offers: { $sum: { $cond: [{ $eq: ['$status', 'Offer'] }, 1, 0] } } } }
  ]);
  const monthly = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(start.getFullYear(), start.getMonth() + i, 1);
    const hit = byMonth.find(x => x._id.y === d.getFullYear() && x._id.m === d.getMonth() + 1);
    return { month: d.toLocaleString('en', { month: 'short' }), applications: hit?.applications || 0, offers: hit?.offers || 0 };
  });

  res.json({
    total, counts, funnel, monthly,
    successRate: total ? Math.round((counts.Offer / total) * 100) : 0,
    pendingReminders: await Reminder.countDocuments({ user, completed: false })
  });
};
