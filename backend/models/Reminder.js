const mongoose = require('mongoose');
module.exports = mongoose.model('Reminder', new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  application: { type: mongoose.Schema.Types.ObjectId, ref: 'Application', default: null },
  title: { type: String, required: true, trim: true },
  dueDate: { type: Date, required: true },
  completed: { type: Boolean, default: false }
}, { timestamps: true }));
