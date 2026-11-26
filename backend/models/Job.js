const mongoose = require('mongoose');
module.exports = mongoose.model('Job', new mongoose.Schema({
  recruiter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  companyRef: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', index: true },
  title: { type: String, required: true, trim: true },
  company: { type: String, required: true, trim: true }, // copy of Company.name for fast search
  location: { type: String, default: '' },
  type: { type: String, enum: ['Full-time', 'Internship', 'Contract'], default: 'Full-time' },
  mode: { type: String, enum: ['On-site', 'Remote', 'Hybrid'], default: 'On-site' },
  salary: { type: String, default: '' },
  skills: [String],
  description: { type: String, required: true },
  deadline: Date,
  status: { type: String, enum: ['open', 'closed'], default: 'open' }
}, { timestamps: true }));
