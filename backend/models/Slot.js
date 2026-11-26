const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  interviewer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  start: { type: Date, required: true },
  duration: { type: Number, enum: [30, 45, 60], default: 30 },
  price: { type: Number, required: true },
  status: { type: String, enum: ['open', 'booked'], default: 'open' }
}, { timestamps: true });
schema.index({ interviewer: 1, start: 1 }, { unique: true });
module.exports = mongoose.model('Slot', schema);
