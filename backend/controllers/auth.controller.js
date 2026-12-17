const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const BlacklistToken = require('../models/BlacklistToken');
const otp = require('../services/otp.service');
const { OAuth2Client } = require('google-auth-library');
const { createRemoteJWKSet, jwtVerify } = require('jose');
const { httpError } = require('../utils/status');

const sign = u => jwt.sign({ id: u._id }, process.env.JWT_SECRET, { expiresIn: '7d' });
const view = u => ({ id: u._id, name: u.name, email: u.email, role: u.role, profile: u.profile });

const clean = e => String(e || '').trim().toLowerCase();
const role = r => ['interviewer', 'recruiter'].includes(r) ? r : 'user'; // admin cannot be self-assigned
const session = u => ({ token: sign(u), user: view(u) });

exports.register = async (req, res) => {
  const { name, password = '' } = req.body, email = clean(req.body.email);
  if (!name || !email || password.length < 8) throw httpError(400, 'Name, email and a password of 8+ characters are required.');
  const old = await User.findOne({ email });
  if (old?.emailVerified) throw httpError(409, 'This email is already registered.');
  // accounts created before this update keep their password; they verify by logging in
  if (old) throw httpError(409, 'Account exists. Log in to verify it, or use Forgot password.');
  await User.create({ name, email, password: await bcrypt.hash(password, 12), role: role(req.body.role) });
  await otp.send(email, 'login');
  res.status(201).json({ otp: true });
};

exports.login = async (req, res) => {
  const email = clean(req.body.email);
  const user = await User.findOne({ email }).select('+password');
  if (!user?.password || !(await bcrypt.compare(String(req.body.password || ''), user.password))) throw httpError(401, 'Invalid email or password.');
  await otp.send(email, 'login');
  res.json({ otp: true });
};

exports.verify = async (req, res) => {
  const email = clean(req.body.email);
  await otp.check(email, 'login', req.body.code);
  const user = await User.findOneAndUpdate({ email }, { emailVerified: true }, { new: true });
  res.json(session(user));
};

exports.forgot = async (req, res) => {
  const email = clean(req.body.email);
  if (await User.exists({ email })) await otp.send(email, 'reset');
  res.json({ message: 'If that account exists, a code has been sent.' });
};

exports.reset = async (req, res) => {
  const email = clean(req.body.email), password = String(req.body.password || '');
  if (password.length < 8) throw httpError(400, 'Use 8+ characters.');
  await otp.check(email, 'reset', req.body.code);
  await User.updateOne({ email }, { password: await bcrypt.hash(password, 12), emailVerified: true, passwordChangedAt: new Date() });
  res.json({ message: 'Password changed. Please log in.' });
};

// Google / Apple: the provider has already checked the email
async function social(res, p, name, r) {
  if (!p.email || String(p.email_verified) !== 'true') throw httpError(401, 'Email not verified by provider.');
  const email = clean(p.email);
  let user = await User.findOne({ email });
  if (!user) user = await User.create({ name: name || email.split('@')[0], email, role: role(r), emailVerified: true });
  else if (!user.emailVerified) { // drop a password someone may have set without owning this email
    user.password = undefined; user.emailVerified = true; await user.save();
  }
  res.json(session(user));
}

exports.google = async (req, res) => {
  const audience = process.env.GOOGLE_CLIENT_ID;
  if (!audience) throw httpError(500, 'Google login is not configured.');
  const t = await new OAuth2Client().verifyIdToken({ idToken: req.body.token, audience }).catch(() => { throw httpError(401, 'Google login failed.'); });
  await social(res, t.getPayload(), t.getPayload().name, req.body.role);
};

const appleKeys = createRemoteJWKSet(new URL('https://appleid.apple.com/auth/keys'));
exports.apple = async (req, res) => {
  const audience = process.env.APPLE_CLIENT_ID;
  if (!audience) throw httpError(500, 'Apple login is not configured.');
  const { payload } = await jwtVerify(req.body.token, appleKeys, { issuer: 'https://appleid.apple.com', audience }).catch(() => { throw httpError(401, 'Apple login failed.'); });
  await social(res, payload, req.body.name, req.body.role);
};

exports.logout = async (req, res) => {
  const { exp } = jwt.decode(req.token);
  await BlacklistToken.create({ token: req.token, expiresAt: new Date(exp * 1000) });
  res.json({ message: 'Logged out' });
};

exports.me = (req, res) => res.json({ user: view(req.user) });
