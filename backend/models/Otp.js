const mongoose = require('mongoose');
const s = new mongoose.Schema({ email: String, purpose: String, hash: String, tries: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now, expires: 600 } });
module.exports = mongoose.model('Otp', s);
