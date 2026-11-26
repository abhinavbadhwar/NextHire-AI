const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  job: { type: mongoose.Schema.Types.ObjectId, ref: 'Job', required: true },
  applicant: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  coverNote: { type: String, default: '' },
  resumeLink: { type: String, default: '' },
  status: { type: String, enum: ['Applied', 'Shortlisted', 'Interview', 'Offered', 'Rejected'], default: 'Applied' },
  trackerApp: { type: mongoose.Schema.Types.ObjectId, ref: 'Application', default: null }
}, { timestamps: true });
schema.index({ job: 1, applicant: 1 }, { unique: true });
module.exports = mongoose.model('JobApplication', schema);
