const mongoose = require('mongoose');
module.exports = mongoose.model('Booking', new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  interviewer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  slot: { type: mongoose.Schema.Types.ObjectId, ref: 'Slot' },
  start: { type: Date, required: true },
  duration: Number,
  topic: { type: String, default: 'Technical' },
  note: { type: String, default: '' },
  price: Number, fee: Number, earning: Number,            // student pays price; platform keeps fee; interviewer earns earning
  paymentRef: String,
  paymentMethod: String,
  paymentStatus: { type: String, enum: ['paid', 'refunded'], default: 'paid' },
  status: { type: String, enum: ['confirmed', 'completed', 'cancelled'], default: 'confirmed' },
  roomId: { type: String, required: true, unique: true },
  feedback: { technical: Number, communication: Number, problemSolving: Number, strengths: String, improvements: String, recommendation: String },
  review: { rating: Number, comment: String, createdAt: Date },
  completedAt: Date
}, { timestamps: true }));
