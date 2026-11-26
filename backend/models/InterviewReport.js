const mongoose = require('mongoose');
module.exports = mongoose.model('InterviewReport', new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: String,
  jobDescription: String,
  matchScore: Number,
  summary: String,
  technicalQuestions: [mongoose.Schema.Types.Mixed],
  behavioralQuestions: [mongoose.Schema.Types.Mixed],
  skillGaps: [mongoose.Schema.Types.Mixed],
  preparationPlan: [mongoose.Schema.Types.Mixed]
}, { timestamps: true }));
