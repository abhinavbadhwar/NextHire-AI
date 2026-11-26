const mongoose = require('mongoose');
module.exports = mongoose.model('Company', new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  name: { type: String, required: true, trim: true },
  industry: String, size: String, website: String, location: String, about: String
}, { timestamps: true }));
