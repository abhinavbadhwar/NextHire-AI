const mongoose = require('mongoose');
const Turn = new mongoose.Schema({
  question: String, answer: String, score: Number, feedback: String, ideal: String,
  hintUsed: { type: Boolean, default: false }
});
module.exports = mongoose.model('InterviewSession', new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  type: String, difficulty: String, context: String, total: Number,
  status: { type: String, enum: ['active', 'completed'], default: 'active' },
  turns: [Turn],
  overall: { score: Number, strengths: [String], improvements: [String], verdict: String }
}, { timestamps: true }));
