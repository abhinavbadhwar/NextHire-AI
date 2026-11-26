const mongoose = require('mongoose');
const { STATUSES } = require('../utils/status');
module.exports = mongoose.model('Application', new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  company: { type: String, required: true, trim: true },
  role: { type: String, required: true, trim: true },
  status: { type: String, enum: STATUSES, default: 'Applied' },
  location: { type: String, default: '' },
  salary: { type: String, default: '' },
  link: { type: String, default: '' },
  notes: { type: String, default: '' },
  appliedDate: { type: Date, default: Date.now },
  order: { type: Number, default: 0 } // position inside its Kanban column
}, { timestamps: true }));
