const mongoose = require('mongoose');

// One profile shape for every role; each role fills in the fields it needs.
const Profile = new mongoose.Schema({
  phone: String, about: String,
  // student
  college: String, degree: String, gradYear: Number, skills: [String], github: String, linkedin: String, resumeLink: String,
  // interviewer (rate = rupees per 30 minutes)
  headline: String, qualification: String, currentCompany: String, experienceYears: Number,
  expertise: [String], languages: [String], rate: Number,
  ratingAvg: { type: Number, default: 0 }, ratingCount: { type: Number, default: 0 }
}, { _id: false });

module.exports = mongoose.model('User', new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, select: false },
  emailVerified: { type: Boolean, default: false },
  passwordChangedAt: Date,
  role: { type: String, enum: ['user', 'interviewer', 'recruiter', 'admin'], default: 'user' },
  profile: { type: Profile, default: () => ({}) },
  savedJobs: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Job' }]
}, { timestamps: true }));
