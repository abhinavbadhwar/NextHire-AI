const mongoose = require('mongoose');
const Booking = require('../models/Booking');
const User = require('../models/User');
module.exports = async function recomputeRating(interviewerId) {
  const [r] = await Booking.aggregate([
    { $match: { interviewer: new mongoose.Types.ObjectId(String(interviewerId)), 'review.rating': { $exists: true } } },
    { $group: { _id: null, avg: { $avg: '$review.rating' }, count: { $sum: 1 } } }
  ]);
  await User.updateOne({ _id: interviewerId }, { $set: { 'profile.ratingAvg': Math.round((r?.avg || 0) * 10) / 10, 'profile.ratingCount': r?.count || 0 } });
};
