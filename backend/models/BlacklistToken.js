const mongoose = require('mongoose');
// Logged-out JWTs; MongoDB removes each document automatically once the token has expired (TTL index).
module.exports = mongoose.model('BlacklistToken', new mongoose.Schema({
  token: { type: String, required: true, index: true },
  expiresAt: { type: Date, required: true, index: { expires: 0 } }
}));
